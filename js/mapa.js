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
  badge.className = "geo-badge" + (geoActivo ? " on" : "");
  badge.innerHTML = `<i></i>${geoActivo ? "RASTREO ACTIVO" : "RASTREO DETENIDO"}`;
  badge.title = geoActivo ? "La ubicación se actualiza en segundo plano" : "Pulsa Iniciar para empezar a rastrear";
  btnIni.disabled = !!geoActivo; btnDet.disabled = !geoActivo;
  btnIni.classList.toggle("p", !geoActivo); btnDet.classList.toggle("rojo", !!geoActivo);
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
      <div class="carga-mapa">
        ${ico("map")}
        <div id="loadingText">Iniciando motor...</div>
        <div class="splash-barra"><div id="loadingBar"></div></div>
      </div>`;

    const setLoad = (txt, pct) => {
      const t = document.getElementById("loadingText"), b = document.getElementById("loadingBar");
      if(t) t.textContent = txt;
      if(b) b.style.width = pct + "%";
    };

    setLoad("Cargando motor del mapa...", 10);
    try { await cargarLeaflet(); } 
    catch(e){ cont.innerHTML = `<div class="card vacio"><div class="mal" style="font-weight:800;margin-bottom:12px">No se pudo cargar el mapa: ${e.message}</div><button type="button" class="btn" onclick="abrirMapaPantalla()">${ico("refresh-cw")} Reintentar</button></div>`; return; }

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
    <div id="geoEstadoBadge" class="geo-badge"><i></i>RASTREO DETENIDO</div>
    <div id="resumenJornadaBox" class="resumen-mapa"></div>

    <div id="mapaWrapper" class="mapa-wrap">
      <div id="mapa-leaflet"></div>
      <button type="button" class="mapa-btn arriba" onclick="toggleFullscreenMapa()" aria-label="Pantalla completa">${ico("maximize")}</button>
      <button type="button" class="mapa-btn abajo" onclick="centrarEnMiUbicacion()" title="Mi ubicación" aria-label="Mi ubicación">${ico("locate-fixed")}</button>
      <div id="controlesFlotantes" style="display:none">
        <div id="cfFiltros" class="cf-filtros"></div>
        <div class="cf-barra">
          <button type="button" id="btnPlayRuta" class="mapa-play" onclick="togglePlayRuta()" aria-label="Reproducir">${ico("play")}</button>
          <input type="range" id="rutaSliderFull" min="0" max="100" value="100" oninput="sincronizarSlider()">
        </div>
      </div>
    </div>

    <div id="mapaZonaActual" class="zona-actual">Zona: —</div>
    <div class="jacc">
      <button type="button" id="btnGeoIniciar" class="btn p" onclick="iniciarGeolocalizacion()">${ico("play")} Iniciar</button>
      <button type="button" id="btnGeoDetener" class="btn" onclick="detenerGeolocalizacion()" disabled>${ico("square")} Detener</button>
    </div>

    <button type="button" class="btn ancho calientes" onclick="abrirZonasCalientes()">${ico("flame")} Zonas calientes</button>

    <div class="card plegable">
      <button type="button" class="pl-cab" onclick="const c=this.nextElementSibling; const ab=c.style.display==='none'; c.style.display=ab?'block':'none'; this.classList.toggle('abierto', ab);">
        ${ico("sliders-horizontal")}<span>Filtros y reproductor</span>${ico("chevron-down", "pl-fl")}
      </button>
      <div style="display:none">
        <div class="lbl" style="margin:4px 0 8px">MOSTRAR COLORES</div>
        <div class="chips-f"><label class="chip-f"><input type="checkbox" id="filtro_libre" checked onchange="actualizarMapaVisual()"><i style="background:var(--libre)"></i>Libre</label><label class="chip-f"><input type="checkbox" id="filtro_ocupado" checked onchange="actualizarMapaVisual()"><i style="background:var(--ocup)"></i>Ocupado</label><label class="chip-f"><input type="checkbox" id="filtro_incidencia" checked onchange="actualizarMapaVisual()"><i style="background:var(--inci)"></i>Incid.</label><label class="chip-f"><input type="checkbox" id="filtro_descanso" checked onchange="actualizarMapaVisual()"><i style="background:var(--desc)"></i>Desc.</label><label class="chip-f"><input type="checkbox" id="filtro_fuera" checked onchange="actualizarMapaVisual()"><i style="background:var(--fuera)"></i>Fuera</label></div>
        <div class="ln"><span>${ico("flame")} Mapa de calor y zonas</span><button type="button" id="btnToggleHeatmap" class="toggle${capaCalorActiva ? " on" : ""}" onclick="toggleMapaCalorDesdeMapa()" aria-label="Mapa de calor"></button></div>
        <div class="ln"><span>${ico("maximize")} Auto-zoom</span><button type="button" id="btnAutoZoom" class="toggle on" onclick="toggleAutoZoom()" aria-label="Auto-zoom"></button></div>
        <div class="lbl" style="margin:10px 0 6px">REPRODUCIR RECORRIDO</div>
        <input type="range" id="rutaSlider" min="0" max="100" value="100" oninput="actualizarMapaVisual()" class="rango">
      </div>
    </div>

    <div class="card plegable">
      <button type="button" class="pl-cab" onclick="toggleHistorialRutas()">
        ${ico("history")}<span>Historial de rutas</span><span id="historialRutasFlecha" class="pl-fl2">${ico("chevron-right")}</span>
      </button>
      <div id="historialRutasContenedor" style="display:none">
        <input type="hidden" id="fechaRutaInput" value="">
        <div id="listaRutasHistorial"></div>
      </div>
    </div>

    <button type="button" class="btn-enlace" onclick="toggleDebugCoords()">${ico("bug")} Probar coordenadas</button>
    <div id="debugCoordsBox" class="card" style="display:none">
      <div class="lbl" style="margin-bottom:8px">PRUEBA RÁPIDA</div>
      <div class="campos2" style="margin-bottom:10px">
        <button type="button" class="btn sec" onclick="setTestCoords(41.410627, 2.150158)"><i class="punto" style="background:#2ee59d"></i>BCN</button>
        <button type="button" class="btn sec" onclick="setTestCoords(41.474148, 2.088923)"><i class="punto" style="background:#facc15"></i>AMB</button>
        <button type="button" class="btn sec" onclick="setTestCoords(41.561185, 2.012338)"><i class="punto" style="background:#fb923c"></i>Interurbana</button>
        <button type="button" class="btn sec" onclick="setTestCoords(41.137103, 1.199737)"><i class="punto" style="background:#ff5c5c"></i>Fuera</button>
      </div>
      <div class="campos2">
        <input type="text" id="testLat" placeholder="Lat">
        <input type="text" id="testLon" placeholder="Lon">
      </div>
      <button type="button" class="btn ancho" onclick="probarCoordenadasManuales()">Probar esta posición</button>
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
  if(btnAZ) btnAZ.classList.add("on");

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
  if (btn) btn.classList.toggle("on", autoZoomMapa);
}
