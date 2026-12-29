/* mapa/recorridos.js — Historial de recorridos: guardar puntos, km, viajes, pintar rutas y map matching (OSRM). */

/* ==================== HISTORIAL DE RECORRIDOS ==================== */
function obtenerClaveRecorrido(fechaStr) { return "uberCambioRecorrido_" + fechaStr; }

function guardarPuntoRecorrido(lat, lon, acc) {
  if (acc && acc > 80) return; // Si la precisión es muy mala, no guardamos

  const hoy = fechaLocalStr();
  if (cacheFechaHoy !== hoy) {
    cacheFechaHoy = hoy;
    try { cacheRecorridoHoy = JSON.parse(safeStorage.get(obtenerClaveRecorrido(hoy)) || "[]"); } catch(e) { cacheRecorridoHoy = []; }
  }

  if (cacheRecorridoHoy.length > 0) {
    const ultimo = cacheRecorridoHoy[cacheRecorridoHoy.length - 1];
    const dist = Math.sqrt(Math.pow(ultimo.lat - lat, 2) + Math.pow(ultimo.lon - lon, 2)) * 111000;
    if (dist < 15) return; 
  }

  // 👇 AQUÍ GUARDAMOS EL ESTADO ACTUAL (libre/ocupado/repostando) 👇
  let est = (typeof estadoApp !== "undefined") ? estadoApp : "libre";
  cacheRecorridoHoy.push({ lat: lat, lon: lon, time: Date.now(), estado: est });

  if (cacheRecorridoHoy.length > 30000) {
    cacheRecorridoHoy.splice(0, 5000); 
  }

  const ahora = Date.now();
  if (ahora - ultimoGuardadoRecorridoMs > 20000) {
    try {
      safeStorage.set(obtenerClaveRecorrido(hoy), JSON.stringify(cacheRecorridoHoy));
      ultimoGuardadoRecorridoMs = ahora;
    } catch(e) { console.error("Error guardando ruta:", e); }
  }
}

function obtenerRecorrido(fechaStr) {
  if (cacheFechaHoy === fechaStr && cacheRecorridoHoy) return cacheRecorridoHoy;
  return JSON.parse(safeStorage.get(obtenerClaveRecorrido(fechaStr)) || "[]");
}

let puntosRutaActualGlobal = [];
let puntosRutaFechaCache = null;
let timeoutMapaVisual = null;
function actualizarMapaVisual() {
  const slFull = document.getElementById("rutaSliderFull");
  const slNormal = document.getElementById("rutaSlider");
  if (slFull && slNormal) slFull.value = slNormal.value;
  
  if(timeoutMapaVisual) clearTimeout(timeoutMapaVisual);
  timeoutMapaVisual = setTimeout(() => {
    const inp = document.getElementById("fechaRutaInput");
    if (inp && inp.value) dibujarRecorridoEnMapa(inp.value);
  }, 100); 
}

function dibujarRecorridoEnMapa(fechaStr) {
  if (!mapaInstance) return;
  
  let puntos;
  if (puntosRutaActualGlobal && puntosRutaActualGlobal.length > 0 && puntosRutaFechaCache === fechaStr) {
    puntos = puntosRutaActualGlobal;
  } else {
    const claveMatched = "uberCambioRecorridoMatched_" + fechaStr;
    let puntosStr = safeStorage.get(claveMatched);
    puntos = puntosStr ? JSON.parse(puntosStr) : obtenerRecorrido(fechaStr);
    puntosRutaFechaCache = fechaStr; 
  }
  
  if (!puntos || puntos.length < 2) return;
  puntosRutaActualGlobal = puntos;

  if (grupoRutaActual) { mapaInstance.removeLayer(grupoRutaActual); grupoRutaActual = null; }
  grupoRutaActual = L.featureGroup().addTo(mapaInstance);
  capasSegmentosRuta = [];

  const filtros = {
    libre: document.getElementById("filtro_libre")?.checked ?? true,
    ocupado: document.getElementById("filtro_ocupado")?.checked ?? true,
    incidencia: document.getElementById("filtro_incidencia")?.checked ?? true,
    descanso: document.getElementById("filtro_descanso")?.checked ?? true,
    fuera: document.getElementById("filtro_fuera")?.checked ?? true
  };
  
  const pct = parseInt(document.getElementById("rutaSlider")?.value || 100);
  const numPuntosAMostrar = Math.floor(puntos.length * (pct / 100));
  const puntosVisibles = puntos.slice(0, numPuntosAMostrar);
  
  const idxActual = Math.max(0, numPuntosAMostrar - 1);
  const puntoActual = puntos[idxActual];
  const timeActual = puntoActual ? (puntoActual.time || Date.now()) : Date.now();

  if (pct < 100) {
    const coordsFantasma = puntos.map(p => [p.lat, p.lon]);
    const lineaFantasma = L.polyline(coordsFantasma, { color: '#334155', weight: 3, opacity: 0.3, dashArray: '5, 10' }).addTo(grupoRutaActual);
    capasSegmentosRuta.push(lineaFantasma);
  }

  let segmentos = [];
  let tramoActual = null;

  puntosVisibles.forEach((p) => {
    let est = p.estado || "libre";
    if (!tramoActual || tramoActual.estado !== est) {
      if (tramoActual && tramoActual.coords.length > 0) {
        tramoActual.coords.push([p.lat, p.lon]); 
        segmentos.push(tramoActual);
      }
      tramoActual = { estado: est, coords: [[p.lat, p.lon]] };
    } else {
      tramoActual.coords.push([p.lat, p.lon]);
    }
  });
  if (tramoActual && tramoActual.coords.length > 1) segmentos.push(tramoActual);

  segmentos.forEach(seg => {
    if (seg.coords.length < 2) return;
    if (!filtros[seg.estado]) return; 

    let color = "#38bdf8"; 
    if (seg.estado === "ocupado") color = "#ef4444"; 
    if (seg.estado === "incidencia") color = "#f59e0b"; 
    if (seg.estado === "descanso") color = "#a855f7"; 
    if (seg.estado === "fuera") color = "#94a3b8"; 
    let peso = seg.estado === "ocupado" ? 6 : 5;

    const linea = L.polyline(seg.coords, { color: color, weight: peso, opacity: 0.9, lineJoin: 'round', smoothFactor: 1.5 }).addTo(grupoRutaActual);
    capasSegmentosRuta.push(linea);

    if (L.polylineDecorator) {
      const flechas = L.polylineDecorator(linea, {
        patterns: [{ offset: 20, repeat: 70, symbol: L.Symbol.arrowHead({ pixelSize: 10, polygon: false, pathOptions: { stroke: true, color: color, weight: 3, opacity: 1 } }) }]
      }).addTo(grupoRutaActual);
      capasSegmentosRuta.push(flechas);
    }
  });

  let marcadoresViajes = {};
  try { marcadoresViajes = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}"); } catch(e){}
  
  if (marcadoresViajes[fechaStr]) {
    let contadorViaje = 0;
    
    marcadoresViajes[fechaStr].forEach(punto => {
      const esA = punto.tipo === 'A';
      const esB = punto.tipo === 'B';
      const esD = punto.tipo === 'D';
      const esI = punto.tipo === 'I';

      if (esA && !filtros.ocupado) return; 
      if (esB && !filtros.ocupado) return; 
      if (esD && !filtros.descanso) return;
      if (esI && !filtros.incidencia) return;

      if (esA) contadorViaje++;

      if (pct < 100 && punto.time && punto.time > timeActual) return;

      // Recogida (persona), dejada (bandera), descanso (taza) e incidencia (surtidor), con el nº de viaje
      let color = "#ff5c5c";
      let icon = "flag";
      let numBadge = contadorViaje;

      if (esA) { color = '#2ee59d'; icon = "user"; }
      if (esD) { color = '#b07cff'; icon = "coffee"; numBadge = ''; }
      if (esI) { color = '#ffb340'; icon = "fuel"; numBadge = ''; }

      const icono = L.divIcon({
        className: 'custom-marker',
        html: `<div class="mk" style="--mk:${color}">${ico(icon)}${numBadge ? `<b>${numBadge}</b>` : ''}</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });
      
      const marcador = L.marker([punto.lat, punto.lon], { icon: icono }).addTo(grupoRutaActual);
      capasSegmentosRuta.push(marcador);
    });
  }
  
  if (autoZoomMapa) {
    if (pct < 100 && puntoActual) {
      const zoomActual = mapaInstance.getZoom();
      mapaInstance.setView([puntoActual.lat, puntoActual.lon], zoomActual, { animate: true });
    } else if (grupoRutaActual.getLayers().length > 0) {
      mapaInstance.fitBounds(grupoRutaActual.getBounds(), { padding: [30, 30], maxZoom: 12 });
    }
  }
}

function toggleHistorialRutas(){
  const cont = document.getElementById("historialRutasContenedor");
  const flecha = document.getElementById("historialRutasFlecha");
  if(!cont || !flecha) return;
  const abierto = cont.style.display !== "none";
  if(abierto){ cont.style.display = "none"; flecha.style.transform = "rotate(0deg)"; safeStorage.set("uberCambioHistorialRutasAbierto", "0"); }
  else { cont.style.display = "block"; flecha.style.transform = "rotate(90deg)"; safeStorage.set("uberCambioHistorialRutasAbierto", "1"); }
}
function aplicarEstadoHistorialRutas(){
  const cont = document.getElementById("historialRutasContenedor");
  const flecha = document.getElementById("historialRutasFlecha");
  if(!cont || !flecha) return;
  const abierto = safeStorage.get("uberCambioHistorialRutasAbierto") === "1";
  if(abierto){ cont.style.display = "block"; flecha.style.transform = "rotate(90deg)"; }
  else { cont.style.display = "none"; flecha.style.transform = "rotate(0deg)"; }
}

function renderListaRutasHistorial() {
  const cont = document.getElementById("listaRutasHistorial"); if (!cont) return;
  const fechas = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("uberCambioRecorrido_") && !k.includes("_Matched")) {
      const fecha = k.replace("uberCambioRecorrido_", "");
      if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) fechas.push(fecha);
    }
  }
  fechas.sort().reverse();
  if (fechas.length === 0) { cont.innerHTML = "<div class='vacio'>No hay rutas guardadas</div>"; return; }
  
  const fechaActual = document.getElementById("fechaRutaInput")?.value || "";
  let html = "";
  
  let marcadoresViajes = {};
  try { marcadoresViajes = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}"); } catch(e){}

  fechas.forEach(f => {
    const tieneMatched = localStorage.getItem("uberCambioRecorridoMatched_" + f);
    const esActual = (f === fechaActual && grupoRutaActual !== null && grupoRutaActual !== undefined); 
    
    const p = f.split("-"), dateObj = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2]));
    const dias = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const kms = typeof calcularKmsTotales === 'function' ? calcularKmsTotales(f) : "0.0";
    let numParadas = 0;
    if (marcadoresViajes[f]) numParadas = marcadoresViajes[f].filter(m => m.tipo === 'A').length;
    // Los coches de ese día, en orden
    const coches = (typeof obtenerCochesDelDia === 'function') ? obtenerCochesDelDia(f) : [];
    const txtCoches = coches.length > 0 ? coches.join(" › ") : "";

    html += `<div class="ruta-it${esActual ? " activa" : ""}">
      <div class="ri-t">
        <b>${p[2]}/${p[1]}/${p[0]} <small>${dias[dateObj.getDay()]}</small>${tieneMatched ? ' <span class="tag a">MAPA</span>' : ''}</b>
        ${txtCoches ? `<div class="ri-c">${ico("car")} ${txtCoches}</div>` : ''}
        <div class="ri-d">${ico("route")} ${kms} km · ${ico("map-pin")} ${numParadas} parada${numParadas !== 1 ? 's' : ''}</div>
      </div>
      <button type="button" class="btn-mini${esActual ? "" : " gris"}" onclick="verRutaHistorial('${f}')">${esActual ? ico("check") + " Activo" : "Ver"}</button>
      <button type="button" class="icon rojo-i" onclick="borrarRutaHistorial('${f}')" aria-label="Borrar ruta">${ico("trash-2")}</button>
    </div>`;
  });
  cont.innerHTML = html;
}

function verRutaHistorial(fechaStr) {
  const inp = document.getElementById("fechaRutaInput"); if (!inp || !mapaInstance) return;
  
  if (inp.value === fechaStr && grupoRutaActual) { 
    // Deseleccionar
    inp.value = ""; 
    if (grupoRutaActual) { mapaInstance.removeLayer(grupoRutaActual); grupoRutaActual = null; }
    capasSegmentosRuta = [];
    capaRecorridoActual = null;
    puntosRutaActualGlobal = [];
    puntosRutaFechaCache = null;
    const sl = document.getElementById("rutaSlider"); if(sl) sl.value = 100;
    const slF = document.getElementById("rutaSliderFull"); if(slF) slF.value = 100;
  } else { 
    // Seleccionar nueva ruta
    inp.value = fechaStr; 
    puntosRutaActualGlobal = [];
    puntosRutaFechaCache = null;
    const sl = document.getElementById("rutaSlider"); if(sl) sl.value = 100;
    const slF = document.getElementById("rutaSliderFull"); if(slF) slF.value = 100;
    
    // 👇 COMPROBACIÓN CLAVE: Ver si realmente hay puntos grabados 👇
    const claveMatched = "uberCambioRecorridoMatched_" + fechaStr;
    let puntosStr = safeStorage.get(claveMatched);
    let puntos = puntosStr ? JSON.parse(puntosStr) : obtenerRecorrido(fechaStr);
    
    if (!puntos || puntos.length < 2) {
       // Si hay menos de 2 puntos, no se puede dibujar una línea
       mostrarToast("⚠️ No hay trayecto grabado de este día (el GPS no guardó la ruta)");
       inp.value = ""; // Desmarcamos el día para que no parezca que está seleccionado
    } else {
       dibujarRecorridoEnMapa(fechaStr); 
    }
  }
  renderListaRutasHistorial();
}


function borrarRutaHistorial(fechaStr) {
  if(!confirm("¿Borrar la ruta del " + fechaStr + "?\n\nEsta acción no se puede deshacer.")) return;
  localStorage.removeItem("uberCambioRecorrido_" + fechaStr);
  localStorage.removeItem("uberCambioRecorridoMatched_" + fechaStr);
  
  // (Opcional) Borrar también los marcadores A y B de este día
  try {
    let marcadoresViajes = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}");
    if (marcadoresViajes[fechaStr]) {
      delete marcadoresViajes[fechaStr];
      safeStorage.set("uberCambioMarcadoresViajes", JSON.stringify(marcadoresViajes));
    }
  } catch(e){}

  const inp = document.getElementById("fechaRutaInput");
  if (inp && inp.value === fechaStr && capaRecorridoActual) { 
    if (typeof capasSegmentosRuta !== 'undefined') {
      capasSegmentosRuta.forEach(capa => mapaInstance.removeLayer(capa));
      capasSegmentosRuta = [];
    }
    capaRecorridoActual = null; 
  }
  renderListaRutasHistorial(); mostrarToast("🗑️ Ruta borrada");
}

/* ==================== MAP MATCHING (OSRM) ==================== */
async function ajustarRutaACalles(puntosOriginales) {
  if (!puntosOriginales || puntosOriginales.length < 2) return puntosOriginales;
  try {
    let rutasFinales = []; const maxPoints = 100;
    for (let i = 0; i < puntosOriginales.length; i += maxPoints) {
      const inicio = Math.max(0, i - 1);
      const bloque = puntosOriginales.slice(inicio, i + maxPoints);
      if (bloque.length < 2) continue;
      const coords = bloque.map(p => `${p.lon},${p.lat}`).join(';');
      const url = `https://router.project-osrm.org/match/v1/driving/${coords}?geometries=geojson&overview=full`;
      const response = await fetch(url); if (!response.ok) throw new Error("OSRM falló");
      const data = await response.json();
      if (data.code === "Ok" && data.matchings && data.matchings.length > 0) {
        const rutaAjustada = data.matchings[0].geometry.coordinates.map(c => ({ lat: c[1], lon: c[0] }));
        rutasFinales = rutasFinales.concat(rutaAjustada);
      } else { rutasFinales = rutasFinales.concat(bloque); }
    }
    return rutasFinales;
  } catch (e) { console.warn("No se pudo ajustar a calles:", e); return puntosOriginales; }
}

async function procesarRutaFinalDia() {
  const hoy = fechaLocalStr(), puntos = obtenerRecorrido(hoy);
  if (!puntos || puntos.length < 2) return;
  mostrarToast("🪄 Dibujando mapa...");
  const puntosAjustados = await ajustarRutaACalles(puntos);
  if (puntosAjustados && puntosAjustados.length > 1) {
    const claveMatched = "uberCambioRecorridoMatched_" + hoy;
    safeStorage.set(claveMatched, JSON.stringify(puntosAjustados));
    mostrarToast("✅ Mapa dibujado");
    if (mapaInstance && document.getElementById("fechaRutaInput")?.value === hoy) { dibujarRecorridoEnMapa(hoy); }
  }
}

function guardarRecorridoActualForzado() {
  if(typeof cacheRecorridoHoy !== 'undefined' && cacheRecorridoHoy && typeof cacheFechaHoy !== 'undefined' && cacheFechaHoy){
    try {
      safeStorage.set(obtenerClaveRecorrido(cacheFechaHoy), JSON.stringify(cacheRecorridoHoy));
      safeStorage.remove("uberCambioRecorridoMatched_" + cacheFechaHoy);
      console.log("💾 Guardado forzado desde liberarCoche");
    } catch(e){ console.warn("Error guardando recorrido forzado", e); }
  }
}

async function detenerGeolocalizacion(){
  safeStorage.set("uberCambioGeoEncendido", "0");
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.BackgroundGeolocation) return;
    const BG = Cap.Plugins.BackgroundGeolocation;

    guardarRecorridoActualForzado();

    if(geoWatcherId){
      await BG.removeWatcher({ id: geoWatcherId });
      geoWatcherId = null;
      mostrarToast('⏹️ Rastreo detenido');
    }
    geoActivo = false;
    safeStorage.set("uberCambioGeoActivo", "0");
    actualizarEstadoGeo();
    procesarRutaFinalDia();
  } catch(e){
    console.warn('Error deteniendo:', e);
    geoActivo = false;
    safeStorage.set("uberCambioGeoActivo", "0");
    actualizarEstadoGeo();
    procesarRutaFinalDia();
  }
}

function limpiarRutasAntiguas(diasAConservar = 3) {
  try {
    const hoy = new Date();
    hoy.setHours(0,0,0,0);
    const limite = new Date(hoy.getTime());
    limite.setDate(limite.getDate() - diasAConservar);

    const clavesABorrar = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("uberCambioRecorrido")) {
        const fechaStr = k.replace("uberCambioRecorridoMatched_", "").replace("uberCambioRecorrido_", "");
        const p = fechaStr.split("-");
        if (p.length === 3) {
          const fecha = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2]));
          if (!isNaN(fecha.getTime()) && fecha < limite) {
            clavesABorrar.push(k);
          }
        }
      }
    }

    clavesABorrar.forEach(k => safeStorage.remove(k));
    if (clavesABorrar.length > 0) {
      console.log("🧹 Borradas " + clavesABorrar.length + " rutas (> " + diasAConservar + " días)");
    }
  } catch(e) {
    console.warn("Error limpiando rutas antiguas:", e);
  }
}

function limpiarTodasLasRutas(dias) {
  limpiarRutasAntiguas(dias);
}

// 1. Botón de Pantalla Completa
function toggleFullscreenMapa() {
  const wrapper = document.getElementById("mapaWrapper");
  const controles = document.getElementById("controlesFlotantes");
  if (!wrapper || !controles) return;
  const activo = !wrapper.classList.contains("fullscreen-active");
  wrapper.classList.toggle("fullscreen-active", activo);
  controles.style.display = activo ? "flex" : "none";
  // En grande se esconde la barra de pestañas para que se vea la barra de reproducción
  document.body.classList.toggle("mapa-grande", activo);
  if (activo) pintarFiltrosMapaGrande();
  const b = wrapper.querySelector(".mapa-btn.arriba"); if (b) b.innerHTML = ico(activo ? "minimize" : "maximize");
  if(mapaInstance) setTimeout(() => mapaInstance.invalidateSize(), 200);
}

/* Mapa en grande: los mismos filtros de colores y el mapa de calor, encima de la barra de reproducción.
   Son atajos a los de abajo (mismo estado), no una copia aparte. */
function pintarFiltrosMapaGrande(){
  const box = document.getElementById("cfFiltros"); if(!box) return;
  const filtros = [["filtro_libre","var(--libre)","Libre"],["filtro_ocupado","var(--ocup)","Ocupado"],["filtro_incidencia","var(--inci)","Incid."],["filtro_descanso","var(--desc)","Desc."],["filtro_fuera","var(--fuera)","Fuera"]];
  let html = `<button type="button" class="cf-chip calor${capaCalorActiva ? " on" : ""}" onclick="toggleMapaCalorDesdeMapa()">${ico("flame")}Calor y zonas</button>`;
  html += filtros.map(([id, col, txt]) => { const cb = document.getElementById(id); const on = !cb || cb.checked;
    return `<button type="button" class="cf-chip${on ? " on" : ""}" onclick="toggleFiltroMapaGrande('${id}')"><i style="background:${col}"></i>${txt}</button>`; }).join("");
  box.innerHTML = html;
}
function toggleFiltroMapaGrande(id){
  const cb = document.getElementById(id); if(!cb) return;
  cb.checked = !cb.checked; actualizarMapaVisual(); pintarFiltrosMapaGrande();
}

// 2. Sincronizar la barra flotante con el dibujado
function sincronizarSlider() {
  const slFull = document.getElementById("rutaSliderFull");
  const slNormal = document.getElementById("rutaSlider");
  if (slFull && slNormal) slNormal.value = slFull.value;
  
  if(timeoutMapaVisual) clearTimeout(timeoutMapaVisual);
  timeoutMapaVisual = setTimeout(() => {
    const inp = document.getElementById("fechaRutaInput");
    if (inp && inp.value) dibujarRecorridoEnMapa(inp.value);
  }, 30); 
}

// 3. Reproducción automática (tipo vídeo)
let playRutaInterval = null;
function togglePlayRuta() {
  const btn = document.getElementById("btnPlayRuta");
  const slider = document.getElementById("rutaSliderFull");
  const slNormal = document.getElementById("rutaSlider");
  
  if (!btn || !slider) return;

  if (playRutaInterval) {
    clearInterval(playRutaInterval);
    playRutaInterval = null;
    btn.innerHTML = ico("play");
  } else {
    if (parseInt(slider.value) >= 100) {
      slider.value = 0;
      if(slNormal) slNormal.value = 0;
    }
    btn.innerHTML = ico("pause");
    
    playRutaInterval = setInterval(() => {
      let val = parseInt(slider.value) + 1;
      
      if (val >= 100) {
        val = 100;
        clearInterval(playRutaInterval);
        playRutaInterval = null;
        btn.innerHTML = ico("play");
      }
      
      slider.value = val;
      if (slNormal) slNormal.value = val;
      
      const inp = document.getElementById("fechaRutaInput");
      if (inp && inp.value) dibujarRecorridoEnMapa(inp.value);
      
    }, 100);
  }
}

// Los recorridos GPS ocupan mucho: al abrir la app se borran los de más de 7 días
// (antes solo se borraban en el reset y llenaban la memoria).
setTimeout(() => { try { limpiarRutasAntiguas(7); } catch(e){} }, 4000);
