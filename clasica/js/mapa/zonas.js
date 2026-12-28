/* mapa/zonas.js — Detección de zona (AMB, ZBE…) según la posición GPS. */

/* ==================== DETECCIÓN DE ZONA ==================== */
function contarCrucesRayo(lat, lon, coords){
  let count = 0;
  for(let i = 0; i < coords.length - 1; i++){
    const x1 = coords[i][0], y1 = coords[i][1];
    const x2 = coords[i+1][0], y2 = coords[i+1][1];
    const cruzaV = ((x1 > lon) !== (x2 > lon));
    if(!cruzaV) continue;
    const yInter = (y2 - y1) * (lon - x1) / (x2 - x1) + y1;
    if(yInter > lat) count++;
  }
  return count;
}

function aplanarGeometrias(geojson){
  if(!geojson) return [];
  const features = geojson.type === "FeatureCollection" ? geojson.features : [geojson];
  const out = [];
  for(const f of features){
    const g = f.geometry || f;
    if(!g || !g.type) continue;
    if(g.type === "GeometryCollection" && Array.isArray(g.geometries)){
      for(const sub of g.geometries){ if(sub && sub.type) out.push(sub); }
    } else { out.push(g); }
  }
  return out;
}

function puntoEnLineStrings(lat, lon, geojson){
  if(!geojson) return false;
  const geoms = aplanarGeometrias(geojson);
  let total = 0;
  for(const g of geoms){
    if(g.type === "LineString") total += contarCrucesRayo(lat, lon, g.coordinates);
    else if(g.type === "MultiLineString") for(const line of g.coordinates) total += contarCrucesRayo(lat, lon, line);
    else if(g.type === "Polygon") total += contarCrucesRayo(lat, lon, g.coordinates[0]);
    else if(g.type === "MultiPolygon") for(const poly of g.coordinates) total += contarCrucesRayo(lat, lon, poly[0]);
  }
  return (total % 2) === 1;
}

function enAnillo(lat, lon, ring){
  let inside = false;
  for(let i = 0, j = ring.length - 1; i < ring.length; j = i++){
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    const cruza = ((yi > lat) !== (yj > lat)) && (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi);
    if(cruza) inside = !inside;
  }
  return inside;
}

function enPoligonoSimple(lat, lon, coords){
  if(!coords || !coords.length) return false;
  if(!enAnillo(lat, lon, coords[0])) return false;
  for(let i = 1; i < coords.length; i++){ if(enAnillo(lat, lon, coords[i])) return false; }
  return true;
}

function puntoEnPoligono(lat, lon, geojson){
  if(!geojson) return false;
  const geoms = aplanarGeometrias(geojson);
  for(const g of geoms){
    if(g.type === "Polygon"){ if(enPoligonoSimple(lat, lon, g.coordinates)) return true; }
    else if(g.type === "MultiPolygon"){ for(const poly of g.coordinates){ if(enPoligonoSimple(lat, lon, poly)) return true; } }
  }
  return false;
}

function distanciaSegmentoMetros(lat, lon, lat1, lon1, lat2, lon2){
  const latRad = lat * Math.PI / 180;
  const mPorGradoLat = 111132, mPorGradoLon = 111320 * Math.cos(latRad);
  const x = (lon - lon1) * mPorGradoLon, y = (lat - lat1) * mPorGradoLat;
  const x2 = (lon2 - lon1) * mPorGradoLon, y2 = (lat2 - lat1) * mPorGradoLat;
  const len2 = x2*x2 + y2*y2;
  if(len2 === 0) return Math.sqrt(x*x + y*y);
  let t = (x*x2 + y*y2) / len2; t = Math.max(0, Math.min(1, t));
  const dx = x - t*x2, dy = y - t*y2;
  return Math.sqrt(dx*dx + dy*dy);
}

function distanciaAlPoligono(lat, lon, geojson){
  if(!geojson) return Infinity;
  const geoms = aplanarGeometrias(geojson);
  let min = Infinity;
  for(const g of geoms){
    let anillos = [];
    if(g.type === "Polygon") anillos = [g.coordinates[0]];
    else if(g.type === "MultiPolygon") anillos = g.coordinates.map(p => p[0]);
    for(const anillo of anillos){
      for(let i = 0; i < anillo.length - 1; i++){
        const d = distanciaSegmentoMetros(lat, lon, anillo[i][1], anillo[i][0], anillo[i+1][1], anillo[i+1][0]);
        if(d < min) min = d;
        if(min < 1) return min;
      }
    }
  }
  return min;
}

function detectarZona(lat, lon){
  if(puntoEnPoligono(lat, lon, geoZBE)) return { codigo: "bcn", nombre: "🟢 Zona de trabajo", color: "#4ade80" };
  if(puntoEnLineStrings(lat, lon, geoAMB)) return { codigo: "amb", nombre: "🟡 Zona AMB", color: "#fbbf24" };
  if(puntoEnPoligono(lat, lon, geoPROV)) return { codigo: "prov", nombre: "🟠 Zona Interurbana", color: "#fb923c" };
  const d = distanciaAlPoligono(lat, lon, geoZBE);
  if(d < BUFFER_ZONA_METROS) return { codigo: "bcn", nombre: "🟢 Zona de trabajo", color: "#4ade80" };
  return { codigo: "fuera", nombre: "🔴 Fuera Provincia", color: "#ef4444" };
}

async function actualizarNotificacionZona(nuevaZona){
  if(procesandoZona){
    zonaPendiente = nuevaZona;
    return;
  }
 
  if(zonaActual === nuevaZona.codigo){
    zonaCandidata = null;
    zonaCandidataCount = 0;
    return;
  }
 
  if(zonaCandidata === nuevaZona.codigo){
    zonaCandidataCount++;
  } else {
    zonaCandidata = nuevaZona.codigo;
    zonaCandidataCount = 1;
  }
 
  if(zonaCandidataCount < ZONA_CONFIRMACION_MUESTRAS) return;
 
  procesandoZona = true;
  try {
    zonaActual = nuevaZona.codigo;
    zonaCandidata = null;
    zonaCandidataCount = 0;
    ultimoCambioZonaMs = Date.now();

    // Actualizar la pantalla si el mapa está abierto
    const elZona = document.getElementById("mapaZonaActual");
    if(elZona && ultimaPosicion){
      elZona.innerHTML = "Zona: " + nuevaZona.nombre + "<div style='font-size:11px;color:#94a3b8;margin-top:4px;font-weight:600'>" + ultimaPosicion.lat.toFixed(5) + ", " + ultimaPosicion.lon.toFixed(5) + " · ±" + (ultimaPosicion.acc || 0) + "m</div>";
      elZona.style.color = nuevaZona.color;
    }

    // 👇 LANZAMOS LA NOTIFICACIÓN NATIVA (Sin tocar el GPS) 👇
    if(typeof lanzarNotificacionZona === 'function') {
      lanzarNotificacionZona(nuevaZona.nombre);
    }

  } finally {
    procesandoZona = false;
    if(zonaPendiente){
      const zp = zonaPendiente;
      zonaPendiente = null;
      if(zp.codigo !== zonaActual){
        actualizarNotificacionZona(zp);
      }
    }
  }
}

async function reiniciarWatcherConTexto(texto){
  const Cap = window.Capacitor;
  if(!Cap || !Cap.Plugins || !Cap.Plugins.BackgroundGeolocation) return;
  const BG = Cap.Plugins.BackgroundGeolocation;
  try {
    if(geoWatcherId){ await BG.removeWatcher({ id: geoWatcherId }); geoWatcherId = null; }
    const onLocation = (location, error) => {
      if(error || !location) return;
      actualizarMapaConPosicion(location.latitude, location.longitude, Math.round(location.accuracy));
    };
    geoWatcherId = await BG.addWatcher({
      backgroundMessage: 'Estás en: ' + texto, backgroundTitle: 'Mapa de zonas',
      requestPermissions: false, stale: false, distanceFilter: 10,
      desiredAccuracy: 20, stationaryRadius: 25, stopOnTerminate: false,
      startOnBoot: true, preventSuspend: true, heartbeatInterval: 60,
      foregroundService: true, debug: false, pausesLocationUpdatesAutomatically: false
    }, onLocation);
    zonaPendiente = null;
  } catch(e){ console.warn('No se pudo actualizar la notificación:', e); }
}
