/* ==================== NOTIFICACIONES DE ZONA ==================== */
const ID_NOTIF_ZONA = 9001;

async function lanzarNotificacionZona(texto){
  if(safeStorage.get("uberCambioSonidoZona") === "0") return;
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
    const LN = Cap.Plugins.LocalNotifications;
    
    // Recreamos el canal por si Android lo ha bloqueado
    await crearCanalNotificacionesZona();

    await LN.schedule({
      notifications: [{
        id: ID_NOTIF_ZONA,
        title: '📍 Cambio de zona',
        body: texto,
        channelId: 'zona-cambio',
        smallIcon: 'ic_stat_icon_config_sample',
        schedule: { at: new Date(Date.now() + 1000) } // 👈 ESTA ES LA LÍNEA MÁGICA QUE FALTABA
      }]
    });
  } catch(e){ console.warn('Error lanzando notificación de zona:', e); }
}

async function crearCanalNotificacionesZona(){
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
    const LN = Cap.Plugins.LocalNotifications;

    try { if(LN.deleteChannel) await LN.deleteChannel({ id: 'zona-cambio' }); } catch(e){}

    if(LN.createChannel){
      await LN.createChannel({
        id: 'zona-cambio',
        name: 'Cambios de zona',
        description: 'Avisa cuando entras o sales de la zona de trabajo',
        importance: 5, visibility: 1, sound: 'default',
        vibration: true, lights: true, lightColor: '#4ade80'
      });
      console.log('✅ Canal de notificaciones de zona recreado');
    }
  } catch(e){ console.warn('Error creando canal:', e); }
}

async function solicitarPermisoNotificaciones(){
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
    const LN = Cap.Plugins.LocalNotifications;
    const perm = await LN.checkPermissions();
    if(perm.display !== 'granted'){ await LN.requestPermissions(); }
  } catch(e){ console.warn('Error pidiendo permiso notificaciones:', e); }
}

/* ==================== VARIABLES GLOBALES DEL MAPA ==================== */
let leafletLoaded = false;
let leafletLoading = null;
let mapaInstance = null;
let mapaMarker = null;
let geoAMB = null;
let geoZBE = null;
let geoPROV = null;
let capaPROV = null;
let capaAMB = null;
let capaZBE = null;
let geoWatcherId = null;
let geoActivo = false;
let ultimaPosicion = null;
let zonaActual = null;
let zonaPendiente = null;
let capaRecorridoActual = null;
let capaFlechasRuta = null;
let procesandoZona = false;
let zonaCandidata = null;
let zonaCandidataCount = 0;
let capasSegmentosRuta = [];
let grupoRutaActual = null; 
const ZONA_CONFIRMACION_MUESTRAS = 2;
const ZONA_COOLDOWN_MS = 20000;
let ultimoCambioZonaMs = 0;
let autoZoomMapa = true;

const BUFFER_ZONA_METROS = 50;

let cacheRecorridoHoy = null;
let cacheFechaHoy = null;
let ultimoGuardadoRecorridoMs = 0;

/* ==================== ESTADO Y UI DEL MAPA ==================== */
function actualizarEstadoGeo(){
  const badge = document.getElementById("geoEstadoBadge");
  const btnIni = document.getElementById("btnGeoIniciar");
  const btnDet = document.getElementById("btnGeoDetener");
  if(!badge || !btnIni || !btnDet) return;

  if(geoActivo){
    badge.innerHTML = "🟢 RASTREO ACTIVO<div style='font-size:11px;font-weight:600;color:#a7f3d0;margin-top:4px'>La ubicación se actualiza en segundo plano</div>";
    badge.style.background = "linear-gradient(135deg,#064e3b,#065f46)";
    badge.style.color = "#4ade80"; badge.style.borderColor = "#059669";
    badge.style.boxShadow = "0 0 0 3px rgba(34,197,94,0.25)";
    btnIni.style.background = "#1e293b"; btnIni.style.color = "#475569"; btnIni.style.borderColor = "#334155";
    btnIni.style.cursor = "not-allowed"; btnIni.disabled = true;
    btnDet.style.background = "linear-gradient(135deg,#7f1d1d,#991b1b)"; btnDet.style.color = "#fca5a5";
    btnDet.style.borderColor = "#ef4444"; btnDet.style.cursor = "pointer"; btnDet.disabled = false;
  } else {
    badge.innerHTML = "⚫ RASTREO DETENIDO<div style='font-size:11px;font-weight:600;color:#94a3b8;margin-top:4px'>Pulsa INICIAR para empezar a rastrear</div>";
    badge.style.background = "linear-gradient(135deg,#1e293b,#0f172a)";
    badge.style.color = "#94a3b8"; badge.style.borderColor = "#475569"; badge.style.boxShadow = "none";
    btnIni.style.background = "linear-gradient(135deg,#0ea5e9,#0284c7)"; btnIni.style.color = "#fff";
    btnIni.style.borderColor = "#0ea5e9"; btnIni.style.cursor = "pointer"; btnIni.disabled = false;
    btnDet.style.background = "#1e293b"; btnDet.style.color = "#475569"; btnDet.style.borderColor = "#334155";
    btnDet.style.cursor = "not-allowed"; btnDet.disabled = true;
  }
}

function toggleDebugCoords(){
  const box = document.getElementById("debugCoordsBox");
  if(!box) return;
  box.style.display = (box.style.display === "none" || !box.style.display) ? "block" : "none";
}

function centrarEnMiUbicacion(){
  if(!mapaInstance) return;
  if(!ultimaPosicion){ mostrarToast("📍 Aún no hay ubicación. Pulsa INICIAR o prueba coordenadas manuales."); return; }
  mapaInstance.setView([ultimaPosicion.lat, ultimaPosicion.lon], 14);
  if(mapaMarker){ mapaMarker.setLatLng([ultimaPosicion.lat, ultimaPosicion.lon]); }
}

/* ==================== CARGA DE LEAFLET Y POLÍGONOS ==================== */
async function cargarLeaflet(){
  if(leafletLoaded) return;
  if(leafletLoading) return leafletLoading;
  
  leafletLoading = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { leafletLoading = null; reject(new Error("Timeout")); }, 20000);
    
    const css = document.createElement("link"); css.rel = "stylesheet";
    css.href = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);
    
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js";
    s.onload = () => { 
      const s2 = document.createElement("script");
      s2.src = "https://cdn.jsdelivr.net/npm/leaflet-polylinedecorator@1.6.0/dist/leaflet.polylineDecorator.js";
      s2.onload = () => {
        // 👇 CARGAMOS EL MAPA DE CALOR 👇
        const s3 = document.createElement("script");
        s3.src = "https://cdn.jsdelivr.net/npm/leaflet.heat@0.2.0/dist/leaflet-heat.js";
        s3.onload = () => {
          clearTimeout(timeout); leafletLoaded = true; resolve(); 
        };
        s3.onerror = () => { clearTimeout(timeout); leafletLoaded = true; resolve(); };
        document.head.appendChild(s3);
      };
      s2.onerror = () => { clearTimeout(timeout); leafletLoaded = true; resolve(); };
      document.head.appendChild(s2);
    };
    s.onerror = () => { clearTimeout(timeout); leafletLoading = null; reject(new Error("Error cargando mapa")); };
    document.head.appendChild(s);
  });
  return leafletLoading;
}

async function cargarPoligonos(){
  if(!geoAMB){
    try {
      const r1 = await fetch("VallasMap/AMB.json"); if(!r1.ok) throw new Error("HTTP "+r1.status);
      geoAMB = await r1.json();
    } catch(e){ console.warn("⚠️ AMB no cargado:", e); }
  }
  if(!geoZBE){
    try {
      const r2 = await fetch("VallasMap/ZBE.json"); if(!r2.ok) throw new Error("HTTP "+r2.status);
      geoZBE = await r2.json();
    } catch(e){ console.warn("⚠️ ZBE no cargado:", e); }
  }
  if(!geoPROV){
    try {
      const r3 = await fetch("VallasMap/ProvinciaBCN.json"); if(!r3.ok) throw new Error("HTTP "+r3.status);
      geoPROV = await r3.json();
    } catch(e){ console.warn("⚠️ Provincia BCN no cargada:", e); }
  }
}

/* ==================== PANTALLA DEL MAPA ==================== */
async function abrirMapaPantalla(){
  const d=document.getElementById("drawer"),o=document.getElementById("overlay");
  if(d)d.classList.remove("active"); if(o)o.classList.remove("active");
  const p=document.getElementById("mapaPantalla"); if(p)p.style.display="block";
  const cont = document.getElementById("mapaContenido");
  
  if (!leafletLoaded || !geoAMB || !geoZBE || !geoPROV) {
    cont.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:60vh;text-align:center;">
        <div style="font-size:48px;margin-bottom:16px;animation:spin 2s linear infinite;display:inline-block;">🌍</div>
        <div id="loadingText" style="font-size:16px;color:#38bdf8;font-weight:800;margin-bottom:16px;">Iniciando motor...</div>
        <div style="width:80%;max-width:300px;background:#1e293b;border-radius:10px;height:12px;overflow:hidden;border:1px solid #334155;">
          <div id="loadingBar" style="width:0%;height:100%;background:linear-gradient(90deg, #0ea5e9, #38bdf8);transition:width 0.8s ease-in-out;"></div>
        </div>
      </div>
      <style>@keyframes spin { 100% { transform: rotate(360deg); } }</style>
    `;

    const setLoad = (txt, pct) => {
      const t = document.getElementById("loadingText"), b = document.getElementById("loadingBar");
      if(t) t.textContent = txt;
      if(b) b.style.width = pct + "%";
    };

    setLoad("Cargando motor del mapa...", 10);
    try { await cargarLeaflet(); } 
    catch(e){ cont.innerHTML = "<div style='text-align:center;color:#ef4444;padding:30px;background:#1e293b;border-radius:12px;'>❌ Error: "+e.message+"<br><br><button onclick='abrirMapaPantalla()' style='margin-top:12px;padding:10px 20px;border-radius:8px;border:none;background:#334155;color:#fff;font-weight:800;'>Reintentar</button></div>"; return; }

    setLoad("Descargando zona AMB...", 30);
    await new Promise(r => setTimeout(r, 400)); 
    setLoad("Descargando ZBE (Rondas)...", 50);
    await new Promise(r => setTimeout(r, 400));
    setLoad("Descargando provincia...", 70);
    await cargarPoligonos(); 
    setLoad("Dibujando mapa...", 90);
    await new Promise(r => setTimeout(r, 400)); 
    setLoad("¡Listo!", 100);
    await new Promise(r => setTimeout(r, 400)); 
  } else {
    cont.innerHTML = "";
  }

  cont.innerHTML = `
    <div id="geoEstadoBadge" style="text-align:center;margin-bottom:12px;padding:14px;border-radius:12px;border:2px solid #475569;background:linear-gradient(135deg,#1e293b,#0f172a);color:#94a3b8;font-size:15px;font-weight:900;letter-spacing:0.5px;transition:all 0.3s">⚫ RASTREO DETENIDO<div style='font-size:11px;font-weight:600;color:#94a3b8;margin-top:4px'>Pulsa INICIAR para empezar</div></div>
    <div id="resumenJornadaBox" style="display:flex; justify-content:center; gap:8px; margin-bottom:12px;"></div>
    
    <div style="margin-bottom:12px;">
      <button type="button" onclick="abrirZonasCalientes()" style="width:100%;background:linear-gradient(135deg,#ea580c,#c2410c);color:#fff;border:none;border-radius:10px;padding:14px;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(234,88,12,0.3);display:flex;align-items:center;justify-content:center;gap:8px;">
        🔥 VER ZONAS CALIENTES (Demanda)
      </button>
    </div>

    <div id="mapaWrapper" style="position:relative; margin-bottom:12px; transition:all 0.3s;">
      <div id="mapa-leaflet" style="width:100%;height:50vh;min-height:300px;border-radius:12px;background:#1e293b;border:1px solid #334155;"></div>
      <button type="button" onclick="toggleFullscreenMapa()" style="position:absolute;right:10px;top:10px;z-index:500;width:40px;height:40px;border-radius:8px;background:rgba(30,41,59,0.8);backdrop-filter:blur(4px);border:1px solid #475569;color:#fff;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;">⛶</button>
      <button type="button" onclick="centrarEnMiUbicacion()" title="Mi ubicación" style="position:absolute;right:10px;bottom:20px;z-index:500;width:46px;height:46px;border-radius:50%;border:2px solid #0ea5e9;background:linear-gradient(135deg,#0ea5e9,#0284c7);color:#fff;font-size:22px;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;padding:0;line-height:1">◎</button>
      
      <div id="controlesFlotantes" style="display:none; position:absolute; bottom:0; left:0; right:0; z-index:500; background:linear-gradient(0deg, rgba(15,23,42,0.95) 0%, rgba(15,23,42,0) 100%); padding:20px 15px 15px; border-radius:0 0 12px 12px;">
        <div style="display:flex; align-items:center; gap:10px;">
          <button type="button" id="btnPlayRuta" onclick="togglePlayRuta()" style="width:40px;height:40px;border-radius:50%;border:none;background:#38bdf8;color:#0f172a;font-size:18px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">▶️</button>
          <input type="range" id="rutaSliderFull" min="0" max="100" value="100" oninput="sincronizarSlider()" style="flex:1;accent-color:#38bdf8;cursor:pointer;">
        </div>
      </div>
    </div>

    <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;margin-bottom:12px;overflow:hidden;">
      <div onclick="this.nextElementSibling.style.display = this.nextElementSibling.style.display==='none'?'block':'none'; this.querySelector('span').textContent = this.nextElementSibling.style.display==='none'?'▼':'▲';" style="padding:12px;background:#0f172a;cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
        <div style="font-size:12px;color:#38bdf8;font-weight:900;letter-spacing:0.5px;">🎛️ FILTROS Y REPRODUCTOR</div>
        <span style="color:#64748b;font-size:14px;">▼</span>
      </div>
      <div style="display:none;padding:12px;">
        <div style="font-size:11px;color:#94a3b8;font-weight:800;margin-bottom:8px;">MOSTRAR COLORES:</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
          <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#fff;background:#0f172a;padding:6px 10px;border-radius:8px;cursor:pointer;"><input type="checkbox" id="filtro_libre" checked onchange="actualizarMapaVisual()"> 🟢 Libre</label>
          <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#fff;background:#0f172a;padding:6px 10px;border-radius:8px;cursor:pointer;"><input type="checkbox" id="filtro_ocupado" checked onchange="actualizarMapaVisual()"> 🔴 Ocupado</label>
          <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#fff;background:#0f172a;padding:6px 10px;border-radius:8px;cursor:pointer;"><input type="checkbox" id="filtro_incidencia" checked onchange="actualizarMapaVisual()"> 🟠 Incid.</label>
          <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#fff;background:#0f172a;padding:6px 10px;border-radius:8px;cursor:pointer;"><input type="checkbox" id="filtro_descanso" checked onchange="actualizarMapaVisual()"> 🟣 Desc.</label>
          <label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#fff;background:#0f172a;padding:6px 10px;border-radius:8px;cursor:pointer;"><input type="checkbox" id="filtro_fuera" checked onchange="actualizarMapaVisual()"> ⚫ Fuera</label>
        </div>
        
        <!-- 👇 BOTÓN DE HEATMAP AQUÍ 👇 -->
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
          <button type="button" id="btnToggleHeatmap" onclick="toggleMapaCalorDesdeMapa()" style="flex:1;background:${capaCalorActiva ? '#e11d48' : '#1e293b'};color:${capaCalorActiva ? '#fff' : '#94a3b8'};border:1px solid ${capaCalorActiva ? '#e11d48' : '#334155'};padding:8px;border-radius:8px;font-size:12px;font-weight:900;cursor:pointer;">
            🔥 Heatmap: ${capaCalorActiva ? 'ON' : 'OFF'}
          </button>
          <button type="button" id="btnAutoZoom" onclick="toggleAutoZoom()" style="background:#1e3a8a;color:#38bdf8;border:1px solid #3b82f6;padding:8px;border-radius:8px;font-size:12px;font-weight:900;cursor:pointer;">AUTO-ZOOM: ON</button>
        </div>
        
        <div style="font-size:11px;color:#94a3b8;font-weight:800;margin-top:12px;margin-bottom:8px;">REPRODUCIR RECORRIDO:</div>
        <input type="range" id="rutaSlider" min="0" max="100" value="100" oninput="actualizarMapaVisual()" style="width:100%;accent-color:#38bdf8;cursor:pointer;">
      </div>
    </div>

    <div id="mapaZonaActual" style="text-align:center;margin-bottom:12px;padding:12px;background:#1e293b;border-radius:12px;font-size:15px;font-weight:800;color:#94a3b8;border:1px solid #334155">Zona: —</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
      <button type="button" id="btnGeoIniciar" onclick="iniciarGeolocalizacion()" style="background:linear-gradient(135deg,#10b981,#059669);color:#fff;border:none;border-radius:10px;padding:14px;font-weight:900;font-size:15px;cursor:pointer;letter-spacing:0.5px;box-shadow:0 4px 10px rgba(16,185,129,0.3)">▶ INICIAR</button>
      <button type="button" id="btnGeoDetener" onclick="detenerGeolocalizacion()" style="background:#1e293b;color:#64748b;border:1px solid #334155;border-radius:10px;padding:14px;font-weight:900;font-size:15px;cursor:not-allowed;letter-spacing:0.5px">⏹ DETENER</button>
    </div>
    <div style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:14px; margin-bottom:12px;">
      <div onclick="toggleHistorialRutas()" style="display:flex; align-items:center; justify-content:space-between; cursor:pointer; user-select:none;">
        <div style="font-size:11px; color:#94a3b8; font-weight:800; letter-spacing:0.5px;">🗺️ HISTORIAL DE RUTAS</div>
        <span id="historialRutasFlecha" style="font-size:14px; color:#64748b; transition:transform 0.2s; display:inline-block;">▶</span>
      </div>
      <div id="historialRutasContenedor" style="display:none; margin-top:12px;">
        <input type="hidden" id="fechaRutaInput" value="">
        <div id="listaRutasHistorial" style="max-height: 250px; overflow-y: auto; display: flex; flex-direction: column; gap: 8px;"></div>
      </div>
    </div>
    
    <div style="text-align:center;margin-top:10px;margin-bottom:20px"><button type="button" onclick="toggleDebugCoords()" style="background:transparent;color:#64748b;border:1px dashed #475569;border-radius:10px;padding:8px 14px;font-size:12px;font-weight:700;cursor:pointer">🐞 Probar coordenadas</button></div>
    <div id="debugCoordsBox" style="display:none;margin-top:10px;padding:12px;background:#1e293b;border:1px dashed #475569;border-radius:10px">
      <div style="font-size:11px;color:#64748b;font-weight:700;margin-bottom:8px;letter-spacing:0.5px">DEBUG · PRUEBA RÁPIDA</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px">
        <button type="button" onclick="setTestCoords(41.410627, 2.150158)" style="background:#14532d;color:#4ade80;border:1px solid #22c55e;border-radius:8px;padding:8px;font-size:12px;font-weight:800;cursor:pointer">🟢 BCN</button>
        <button type="button" onclick="setTestCoords(41.474148, 2.088923)" style="background:#78350f;color:#fbbf24;border:1px solid #f59e0b;border-radius:8px;padding:8px;font-size:12px;font-weight:800;cursor:pointer">🟡 AMB</button>
        <button type="button" onclick="setTestCoords(41.561185, 2.012338)" style="background:#9a3412;color:#fdba74;border:1px solid #fb923c;border-radius:8px;padding:8px;font-size:12px;font-weight:800;cursor:pointer">🟠 Interurbana</button>
        <button type="button" onclick="setTestCoords(41.137103, 1.199737)" style="background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:8px;padding:8px;font-size:12px;font-weight:800;cursor:pointer">🔴 Fuera</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:8px">
        <input type="text" id="testLat" placeholder="Lat" style="flex:1;font-size:14px;padding:10px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;outline:none;min-width:0">
        <input type="text" id="testLon" placeholder="Lon" style="flex:1;font-size:14px;padding:10px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;outline:none;min-width:0">
      </div>
      <button type="button" onclick="probarCoordenadasManuales()" style="width:100%;background:#7c3aed;color:#fff;border:none;border-radius:8px;padding:10px;font-weight:700;font-size:13px;cursor:pointer">Probar esta posición</button>
    </div>`;

  setTimeout(() => {
    try {
      const limitesTrabajo = L.latLngBounds([40.80, 0.30], [42.80, 3.20]);
      mapaInstance = L.map("mapa-leaflet", { zoomControl: true, maxBounds: limitesTrabajo, maxBoundsViscosity: 1.0, minZoom: 9, maxZoom: 18, preferCanvas: true }).setView([41.3874, 2.1686], 11);
      L.tileLayer("https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png?api_key=041dfb21-2b3c-44a9-99cf-2895e73db293", { attribution: "&copy; Stadia Maps &copy; OpenMapTiles &copy; OpenStreetMap", maxZoom: 20 }).addTo(mapaInstance);
      if(geoAMB) capaAMB = L.geoJSON(geoAMB, { style: { color: "#38bdf8", weight: 2, fillColor: "#38bdf8", fillOpacity: 0.15 } }).addTo(mapaInstance);
      if(geoZBE) capaZBE = L.geoJSON(geoZBE, { style: { color: "#4ade80", weight: 3, fillColor: "#4ade80", fillOpacity: 0.25 } }).addTo(mapaInstance);
      if(geoPROV) capaPROV = L.geoJSON(geoPROV, { style: { color: "#fb923c", weight: 3, fillColor: "#fb923c", fillOpacity: 0.1, dashArray: "5,5" } }).addTo(mapaInstance);
      setTimeout(() => { if(mapaInstance) mapaInstance.invalidateSize(); }, 200);
      actualizarEstadoGeo();
      if(ultimaPosicion) actualizarMapaConPosicion(ultimaPosicion.lat, ultimaPosicion.lon, 0);
    } catch(e){ console.error("Error montando el mapa:", e); }
  }, 100);
  
  const inpFecha = document.getElementById("fechaRutaInput");
  if(inpFecha) inpFecha.value = ""; 
  puntosRutaActualGlobal = [];
  puntosRutaFechaCache = null;
  
  const sl = document.getElementById("rutaSlider"); if(sl) sl.value = 100;
  const slF = document.getElementById("rutaSliderFull"); if(slF) slF.value = 100;
  
  autoZoomMapa = true;
  const btnAZ = document.getElementById("btnAutoZoom");
  if(btnAZ) { btnAZ.textContent = "AUTO-ZOOM: ON"; btnAZ.style.background = "#1e3a8a"; btnAZ.style.color = "#38bdf8"; }

  renderListaRutasHistorial();
  aplicarEstadoHistorialRutas();
  if(typeof renderResumenJornada === "function") {
    renderResumenJornada();
    setInterval(() => { if(document.getElementById("resumenJornadaBox")) renderResumenJornada(); }, 60000);
  }
}
function cerrarMapaPantalla(){
  const p = document.getElementById("mapaPantalla"); if(p) p.style.display = "none";
  mapaInstance = null; mapaMarker = null;
}

function toggleAutoZoom() {
  autoZoomMapa = !autoZoomMapa;
  const btn = document.getElementById("btnAutoZoom");
  if (btn) {
    if (autoZoomMapa) {
      btn.textContent = "AUTO-ZOOM: ON";
      btn.style.background = "#1e3a8a";
      btn.style.color = "#38bdf8";
      btn.style.borderColor = "#3b82f6";
    } else {
      btn.textContent = "AUTO-ZOOM: OFF";
      btn.style.background = "#334155";
      btn.style.color = "#94a3b8";
      btn.style.borderColor = "#475569";
    }
  }
}
