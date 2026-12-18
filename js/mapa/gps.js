/* mapa/gps.js — GPS: procesar cada posición, permisos y geolocalización en segundo plano. */

/* ==================== PROCESAMIENTO DE POSICIÓN ==================== */
function procesarNuevaPosicion(lat, lon, acc){
  ultimaPosicion = { lat, lon };
  guardarPuntoRecorrido(lat, lon, acc);
  const zona = detectarZona(lat, lon);
  actualizarNotificacionZona(zona);
  try { comprobarZonaCalienteCerca(lat, lon); } catch(e){}
  if(mapaInstance){
    if(!mapaMarker){ mapaMarker = L.circleMarker([lat, lon], { radius: 8, color: "#fff", weight: 3, fillColor: "#38bdf8", fillOpacity: 1 }).addTo(mapaInstance); }
    else { mapaMarker.setLatLng([lat, lon]); }
    if (capaRecorridoActual) {
      const ahora = Date.now();
      if (ahora - (window.__ultimoDibujoRuta || 0) > 5000) {
        const inpF = document.getElementById("fechaRutaInput");
        if (inpF && inpF.value !== fechaLocalStr()) inpF.value = fechaLocalStr();
        dibujarRecorridoEnMapa((inpF?.value) || fechaLocalStr());
        window.__ultimoDibujoRuta = ahora;
      }
    }
    mapaInstance.panTo([lat, lon]);
    const elZona = document.getElementById("mapaZonaActual");
    if(elZona){
      elZona.innerHTML = "Zona: " + zona.nombre + "<div style='font-size:11px;color:#94a3b8;margin-top:4px;font-weight:600'>" + lat.toFixed(5) + ", " + lon.toFixed(5) + " · ±" + (acc||0) + "m</div>";
      elZona.style.color = zona.color;
    }
  }
}

function actualizarMapaConPosicion(lat, lon, acc){ procesarNuevaPosicion(lat, lon, acc); }

function setTestCoords(lat, lon){
  const latEl = document.getElementById("testLat"), lonEl = document.getElementById("testLon");
  if(latEl && lonEl){ latEl.value = lat; lonEl.value = lon; probarCoordenadasManuales(); }
}

function probarCoordenadasManuales(){
  const latEl = document.getElementById("testLat"), lonEl = document.getElementById("testLon");
  if(!latEl || !lonEl) return;
  const lat = parseFloat(latEl.value.replace(',','.')), lon = parseFloat(lonEl.value.replace(',','.'));
  if(isNaN(lat) || isNaN(lon)){ alert("Coordenadas inválidas. Usa números decimales (ej: 41.3874, 2.1686)"); return; }
  actualizarMapaConPosicion(lat, lon, 0);
}

/* ==================== PERMISOS ==================== */
async function pedirPermisosUbicacionYNotificaciones(){
  const Cap = window.Capacitor;
  if(!Cap || !Cap.Plugins){ alert('❌ Capacitor no disponible'); return false; }
  try {
    const Geo = Cap.Plugins.Geolocation;
    if(!Geo){ alert('❌ Plugin Geolocation no instalado'); return false; }
    const geoPerms = await Geo.requestPermissions();
    if(geoPerms.location !== 'granted'){ alert('⚠️ Necesito permiso de ubicación para rastrear zonas.'); return false; }
    const LN = Cap.Plugins.LocalNotifications;
    if(LN){ try { const notifPerms = await LN.requestPermissions(); if(notifPerms.display !== 'granted'){ mostrarToast('⚠️ Sin permiso de notificaciones no verás el aviso de zona'); } } catch(e){} }
    return true;
  } catch(e){ console.warn('Error pidiendo permisos:', e); alert('❌ Error al pedir permisos: ' + (e.message || e)); return false; }
}

async function pedirExencionBateria(){
  const Cap = window.Capacitor;
  if(!Cap || !Cap.Plugins) return false;
  const BO = Cap.Plugins.BatteryOptimization;
  if(!BO) return false;
  try {
    const { enabled } = await BO.isBatteryOptimizationEnabled();
    if(!enabled) return true;
    await BO.requestIgnoreBatteryOptimization();
    await new Promise(r => setTimeout(r, 1000));
    const check = await BO.isBatteryOptimizationEnabled();
    if(!check.enabled){ mostrarToast('✅ Batería: sin restricciones'); return true; }
    else { mostrarToast('⚠️ Acepta "Sin restricciones" para que el rastreo no se pare'); return false; }
  } catch(e){
    try { await BO.openBatteryOptimizationSettings(); } catch(e2){}
    return false;
  }
}

/* ==================== GEOLOCALIZACIÓN BACKGROUND ==================== */
async function iniciarGeolocalizacion(){
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.BackgroundGeolocation){ alert('❌ Plugin de geolocalización no instalado'); return; }
    const permisosOk = await pedirPermisosUbicacionYNotificaciones(); if(!permisosOk) return;
    await pedirExencionBateria();
    const BG = Cap.Plugins.BackgroundGeolocation;
    zonaActual = null; zonaPendiente = null; zonaCandidata = null; zonaCandidataCount = 0; procesandoZona = false; ultimoCambioZonaMs = 0;
    mostrarToast("🔎 Buscando tu posición...");
    if(navigator.geolocation){
      navigator.geolocation.getCurrentPosition(
        (pos) => { const lat = pos.coords.latitude, lon = pos.coords.longitude, acc = Math.round(pos.coords.accuracy || 0); actualizarMapaConPosicion(lat, lon, acc); mostrarToast("📍 Posición capturada"); },
        (err) => { console.warn('navigator.geolocation falló:', err && err.message); },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    }
    if(geoWatcherId){ try { await BG.removeWatcher({ id: geoWatcherId }); } catch(e){} geoWatcherId = null; }
    const onLocation = (location, error) => {
      if(error){ console.warn('Error geolocalización:', error); return; }
      if(!location) return;
      actualizarMapaConPosicion(location.latitude, location.longitude, Math.round(location.accuracy));
    };
    geoWatcherId = await BG.addWatcher({
      backgroundMessage: 'Rastreo de zonas activo', backgroundTitle: 'Mapa de zonas',
      requestPermissions: true, stale: false, distanceFilter: 15
    }, onLocation);
    geoActivo = true;
    safeStorage.set("uberCambioGeoEncendido", "1");
    actualizarEstadoGeo();
  } catch(e){ console.error('Error general:', e); alert('❌ Error: ' + (e.message || JSON.stringify(e))); geoActivo = false; actualizarEstadoGeo(); }
}

/* Si la app se cierra o se actualiza con el GPS encendido y la jornada en marcha,
   al volver a abrirla se enciende solo. */
document.addEventListener("DOMContentLoaded", () => {
  setTimeout(() => {
    try {
      if (safeStorage.get("uberCambioGeoEncendido") !== "1" || geoActivo) return;
      if (typeof jornadaEnMarcha === "function" && !jornadaEnMarcha()) return;
      if (!window.Capacitor || !window.Capacitor.Plugins || !window.Capacitor.Plugins.BackgroundGeolocation) return;
      iniciarGeolocalizacion();
    } catch(e){ console.warn("No se pudo reanudar el GPS:", e); }
  }, 2500);
});
