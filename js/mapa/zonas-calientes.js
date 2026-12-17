/* mapa/zonas-calientes.js — Zonas calientes: cálculo, eventos, exclusiones, pantalla y aviso al pasar cerca. */

/* ==================== ZONAS CALIENTES Y MAPA DE CALOR ==================== */
let capaCalorActiva = null;

function toggleMapaCalorDesdeMapa() {
  if (!mapaInstance) return;
  
  if (capaCalorActiva) {
    mapaInstance.removeLayer(capaCalorActiva);
    capaCalorActiva = null;
    
    if (capaAMB && !mapaInstance.hasLayer(capaAMB)) capaAMB.addTo(mapaInstance);
    if (capaZBE && !mapaInstance.hasLayer(capaZBE)) capaZBE.addTo(mapaInstance);
    if (capaPROV && !mapaInstance.hasLayer(capaPROV)) capaPROV.addTo(mapaInstance);
    
    const inp = document.getElementById("fechaRutaInput");
    if(inp && inp.value) dibujarRecorridoEnMapa(inp.value);
    
    mostrarToast("🔥 Mapa de calor oculto");
  } else {
    const dias = parseInt(safeStorage.get("uberCambioDiasZonas") || "7");
    let puntosHeat = [];
    const hoy = new Date();
    const limite = new Date(); limite.setDate(hoy.getDate() - dias);
    const limiteStr = limite.toISOString().split('T')[0];

    try {
      const marcadoresGlobales = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}");
      Object.keys(marcadoresGlobales).forEach(fecha => {
        if (dias === 0 || fecha >= limiteStr) {
          marcadoresGlobales[fecha].forEach(p => {
            if (p.tipo === 'A') puntosHeat.push([p.lat, p.lon, 1]);
          });
        }
      });
    } catch(e){}

    if (puntosHeat.length === 0) {
      mostrarToast("⚠️ No hay datos suficientes para el mapa de calor.");
      return;
    }

    if (capaAMB && mapaInstance.hasLayer(capaAMB)) mapaInstance.removeLayer(capaAMB);
    if (capaZBE && mapaInstance.hasLayer(capaZBE)) mapaInstance.removeLayer(capaZBE);
    if (capaPROV && mapaInstance.hasLayer(capaPROV)) mapaInstance.removeLayer(capaPROV);
    
    if (grupoRutaActual) {
      mapaInstance.removeLayer(grupoRutaActual);
      grupoRutaActual = null;
    }

    // 👇 Heatmap más nítido y preciso 👇
    capaCalorActiva = L.heatLayer(puntosHeat, {
      radius: 20, blur: 15, maxZoom: 15,
      gradient: { 0.0: '#00ff00', 0.3: '#ccff00', 0.5: '#ffff00', 0.7: '#ff9900', 1.0: '#ff0000' }
    }).addTo(mapaInstance);
    
    mostrarToast("🔥 Mapa de calor activado (preciso)");
  }
  
  const btn = document.getElementById("btnToggleHeatmap");
  if(btn) {
    btn.textContent = capaCalorActiva ? "🔥 Heatmap: ON" : "🔥 Heatmap: OFF";
    btn.style.background = capaCalorActiva ? "#e11d48" : "#1e293b";
    btn.style.color = capaCalorActiva ? "#fff" : "#94a3b8";
  }
  renderZonasCalientesModal();
}

// Las recogidas de hace más de estos días ya no cuentan para las zonas calientes
const ZONAS_DIAS_ANTIGUEDAD = 60;
const ZONA_RADIO_M = 400;              // recogidas a menos de esta distancia forman la misma zona
const ZONA_CALIBRADA_RECOGIDAS = 4;   // recogidas mínimas para calibrar una zona
const ZONA_CALIBRADA_CON_DATOS = 2;   // de ellas, cuántas con espera y km guardados

function obtenerZonasCalientes() {
  let puntosA = [];
  let totalViajes = 0;
  const limiteAntiguedad = new Date(); limiteAntiguedad.setDate(limiteAntiguedad.getDate() - ZONAS_DIAS_ANTIGUEDAD);
  const limiteAntiguedadStr = fechaLocalStr(limiteAntiguedad);
  
  try {
    const marcadoresGlobales = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}");
    Object.keys(marcadoresGlobales).forEach(fecha => {
       const dia = marcadoresGlobales[fecha];
       if(Array.isArray(dia)){
         dia.forEach(p => {
           if (p.tipo === 'A' && fecha >= limiteAntiguedadStr) { 
             puntosA.push({ lat: p.lat, lon: p.lon, fecha: fecha, espera: (typeof p.espera === 'number') ? p.espera : null, metros: (typeof p.metrosLibre === 'number') ? p.metrosLibre : null }); 
             totalViajes++; 
           }
         });
       }
    });
  } catch(e){}

  let zonasExcluidas = [];
  try { zonasExcluidas = JSON.parse(safeStorage.get("uberCambioZonasExcluidas") || "[]"); } catch(e){}

  let falsosEventos = [];
  try { falsosEventos = JSON.parse(safeStorage.get("uberCambioFalsosEventos") || "[]"); } catch(e){}

  const hoy = new Date();
  const hace3Dias = new Date(); hace3Dias.setDate(hoy.getDate() - 3);
  const hace7Dias = new Date(); hace7Dias.setDate(hoy.getDate() - 7);
  const hace7DiasStr = hace7Dias.toISOString().split('T')[0];

  let clusters = [];
  puntosA.forEach(p => {
    let peso = 1;
    const fechaP = new Date(p.fecha);
    if (fechaP >= hace3Dias) peso = 3;
    else if (fechaP >= hace7Dias) peso = 2;

    let encontrado = false;
    for (let c of clusters) {
      const dist = (typeof calcularDistanciaAproxMetros === 'function') 
        ? calcularDistanciaAproxMetros(p.lat, p.lon, c.lat, c.lon) : 9999;
      
      if (dist < ZONA_RADIO_M) {
        c.count++;
        c.pesoTotal += peso;
        c.lat = ((c.lat * (c.pesoTotal - peso)) + (p.lat * peso)) / c.pesoTotal;
        c.lon = ((c.lon * (c.pesoTotal - peso)) + (p.lon * peso)) / c.pesoTotal;
        encontrado = true;
        c.fechas.push(p.fecha);
        if (p.espera !== null) c.esperas.push(p.espera);
        if (p.metros !== null) c.metros.push(p.metros);
        break;
      }
    }
    if (!encontrado) {
      clusters.push({ lat: p.lat, lon: p.lon, count: 1, pesoTotal: peso, fechas: [p.fecha], esperas: (p.espera !== null ? [p.espera] : []), metros: (p.metros !== null ? [p.metros] : []) });
    }
  });

  clusters = clusters.filter(c => !zonasExcluidas.some(zx => calcularDistanciaAproxMetros(c.lat, c.lon, zx.lat, zx.lon) < 500));
  // Puntuación interna: además de cuántas recogidas (y lo recientes que son), premia
  // las zonas donde el viaje suele entrar rápido y sin muchos km en Libre.
  const medianaArr = (arr) => { const ord = [...arr].sort((a,b) => a - b); const mi = Math.floor(ord.length / 2); return ord.length % 2 ? ord[mi] : (ord[mi - 1] + ord[mi]) / 2; };
  clusters.forEach(c => {
    let factor = 1;
    if (c.esperas.length >= 3) {
      const minEspera = medianaArr(c.esperas) / 60;               // 10 min = neutro
      factor *= Math.min(1.4, Math.max(0.6, 1 + 0.5 * (10 - minEspera) / 10));
    }
    if (c.metros.length >= 3) {
      const km = medianaArr(c.metros) / 1000;                     // 1 km = neutro
      factor *= Math.min(1.05, Math.max(0.85, 1 - 0.05 * (km - 1)));
    }
    c.puntuacion = c.pesoTotal * factor;
  });
  clusters.sort((a,b) => b.puntuacion - a.puntuacion);
  
  let zonasValidas = clusters.filter(c => c.count >= 2).slice(0, 5);
  
  let eventosManuales = [];
  try { eventosManuales = JSON.parse(safeStorage.get("uberCambioEventosManuales") || "[]"); } catch(e){}
  const hoyStr = hoy.toISOString().split('T')[0];
  eventosManuales = eventosManuales.filter(ev => ev.fechaFin >= hoyStr);
  safeStorage.set("uberCambioEventosManuales", JSON.stringify(eventosManuales));

  zonasValidas.forEach(c => {
    // Espera media en Libre antes de coger viaje (mediana, para que un día raro no la dispare)
    const mediana = (arr) => { const ord = [...arr].sort((a,b) => a - b); const mi = Math.floor(ord.length / 2); return ord.length % 2 ? ord[mi] : (ord[mi - 1] + ord[mi]) / 2; };
    c.esperaMediaMin = (c.esperas.length >= 2) ? Math.max(1, Math.round(mediana(c.esperas) / 60)) : null;
    // Km que sueles hacer en Libre antes de coger viaje (0 = te entra parado o casi)
    c.kmLibreMedia = (c.metros.length >= 2) ? Math.round(mediana(c.metros) / 100) / 10 : null;
    c.estado = "Recopilando";
    c.eventoManual = null;
    c.zonaInfo = null;
    
    if (typeof detectarZona === 'function' && typeof geoZBE !== 'undefined' && geoZBE) {
      c.zonaInfo = detectarZona(c.lat, c.lon);
    }

    const eventoEncontrado = eventosManuales.find(ev => calcularDistanciaAproxMetros(ev.lat, ev.lon, c.lat, c.lon) < ZONA_RADIO_M);
    if (eventoEncontrado) {
      c.eventoManual = eventoEncontrado;
      c.estado = "Evento Manual";
    } else {
      // Comprobamos si es un falso evento reciente (últimos 7 días)
      const esFalso = falsosEventos.some(ev => {
        return calcularDistanciaAproxMetros(ev.lat, ev.lon, c.lat, c.lon) < ZONA_RADIO_M && ev.fecha >= hace7DiasStr;
      });

      if (!esFalso) {
        let conteoPorDia = {};
        c.fechas.forEach(f => { conteoPorDia[f] = (conteoPorDia[f] || 0) + 1; });
        let pico = Object.keys(conteoPorDia).find(f => conteoPorDia[f] >= 3);
        
        if (pico) {
          const fechaPico = new Date(pico);
          if (fechaPico >= hace7Dias) c.estado = "Evento Reciente";
        }
      }
      
      // Calibrada: 4 recogidas y al menos 2 con datos nuevos (espera y km en Libre)
      if (c.estado === "Recopilando" && c.count >= ZONA_CALIBRADA_RECOGIDAS && c.esperas.length >= ZONA_CALIBRADA_CON_DATOS) c.estado = "Calibrada";
    }
  });

  let fiabilidad = 0;
  let mensajeFiabilidad = "0% (Sin datos)";
  
  let detalleFiabilidad = "";
  if (totalViajes > 0 && zonasValidas.length > 0) {
    // 1) Cantidad de datos: con 100 recogidas en los últimos 60 días ya es suficiente
    const volumen = Math.min(1, totalViajes / 100);
    // 2) Concentración: qué parte de tus recogidas cae dentro de las zonas que te muestro
    const enZonas = zonasValidas.reduce((s, z) => s + z.count, 0);
    const concentracion = enZonas / totalViajes;
    // 3) Calidad: cuántas de esas recogidas tienen datos de espera/km (los que afinan el orden)
    const conDatos = zonasValidas.reduce((s, z) => s + z.esperas.length, 0);
    const calidad = enZonas > 0 ? conDatos / enZonas : 0;

    fiabilidad = Math.round((0.5 * volumen + 0.3 * concentracion + 0.2 * calidad) * 100);
    if (fiabilidad >= 70) mensajeFiabilidad = `${fiabilidad}% (Muy fiable)`;
    else if (fiabilidad >= 40) mensajeFiabilidad = `${fiabilidad}% (Bastante fiable)`;
    else mensajeFiabilidad = `${fiabilidad}% (Pocos datos)`;
    detalleFiabilidad = `${totalViajes} recogidas en ${ZONAS_DIAS_ANTIGUEDAD} días · ${Math.round(concentracion * 100)}% en estas zonas · ${Math.round(calidad * 100)}% con datos de espera y km`;
  }

  return { zonas: zonasValidas, totalViajes, fiabilidad, mensajeFiabilidad, detalleFiabilidad };
}

function excluirZona(lat, lon) {
  let zonasExcluidas = [];
  try { zonasExcluidas = JSON.parse(safeStorage.get("uberCambioZonasExcluidas") || "[]"); } catch(e){}
  zonasExcluidas.push({ lat, lon });
  safeStorage.set("uberCambioZonasExcluidas", JSON.stringify(zonasExcluidas));
  mostrarToast("🚫 Zona excluida.");
  renderZonasCalientesModal(); 
}

function toggleMapaCalor() {
  if (!mapaInstance) return;
  
  if (capaCalorActiva) {
    mapaInstance.removeLayer(capaCalorActiva);
    capaCalorActiva = null;
    mostrarToast("🔥 Mapa de calor oculto");
    return;
  }

  const dias = parseInt(safeStorage.get("uberCambioDiasZonas") || "7");
  let puntosHeat = [];
  const hoy = new Date();
  const limite = new Date(); limite.setDate(hoy.getDate() - dias);
  const limiteStr = limite.toISOString().split('T')[0];

  try {
    const marcadoresGlobales = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}");
    Object.keys(marcadoresGlobales).forEach(fecha => {
      if (dias === 0 || fecha >= limiteStr) {
        marcadoresGlobales[fecha].forEach(p => {
          if (p.tipo === 'A') puntosHeat.push([p.lat, p.lon, 1]);
        });
      }
    });
  } catch(e){}

  if (puntosHeat.length === 0) {
    mostrarToast("⚠️ No hay datos suficientes para el mapa de calor.");
    return;
  }

  // 👇 ESCALA DE COLORES SOLICITADA (Verde -> Amarillo -> Naranja -> Rojo) 👇
  capaCalorActiva = L.heatLayer(puntosHeat, {
    radius: 35, blur: 25, maxZoom: 15,
    gradient: { 
      0.0: '#00ff00', // Verde (Baja demanda)
      0.3: '#ccff00', // Amarillo verdoso
      0.5: '#ffff00', // Amarillo (Demanda media)
      0.7: '#ff9900', // Naranja (Alta demanda)
      1.0: '#ff0000'  // Rojo (Máxima demanda)
    }
  }).addTo(mapaInstance);
  
  mostrarToast("🔥 Mapa de calor activado");
}

function abrirZonasCalientes() {
  const m = document.createElement("div");
  m.id = "modalZonasCalientes";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  
  let html = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155;max-height:85vh;overflow-y:auto;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <div style="font-size:16px;font-weight:900;color:#f59e0b;">🔥 ZONAS CALIENTES</div>
      <button onclick="document.getElementById('modalZonasCalientes').remove()" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;">✕</button>
    </div>
    <div id="zonasResultadosBox"></div>
  </div>`;
  
  m.innerHTML = html;
  document.body.appendChild(m);
  m.addEventListener("click", e => { if(e.target === m) m.remove(); });
  renderZonasCalientesModal();
}

function renderZonasCalientesModal() {
  const box = document.getElementById("zonasResultadosBox");
  if(!box) return;

  const resultado = obtenerZonasCalientes();
  const zonas = resultado.zonas;
  
  let colorFiabilidad = resultado.fiabilidad >= 70 ? "#10b981" : (resultado.fiabilidad >= 40 ? "#f59e0b" : "#ef4444");
  
  const avisoOn = safeStorage.get("uberCambioAvisoZonaCaliente") !== "0";
  let html = `
    <button type="button" onclick="toggleAvisoZonaCaliente()" style="width:100%;margin-bottom:10px;background:${avisoOn ? '#064e3b' : '#1e293b'};color:${avisoOn ? '#4ade80' : '#94a3b8'};border:1px solid ${avisoOn ? '#10b981' : '#475569'};border-radius:10px;padding:10px;font-weight:800;font-size:13px;cursor:pointer">
      🔔 Avisar al pasar cerca (en Libre): ${avisoOn ? 'SÍ' : 'NO'}
    </button>
    <div style="font-size:11px;color:#64748b;margin-bottom:10px;text-align:center">Solo cuentan las recogidas de los últimos ${ZONAS_DIAS_ANTIGUEDAD} días</div>
    <div style="background:#0f172a; border:1px solid #334155; border-radius:10px; padding:12px; margin-bottom:16px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
        <div style="font-size:12px; color:#94a3b8; font-weight:700;">Fiabilidad Dinámica:</div>
        <div style="font-size:12px; color:${colorFiabilidad}; font-weight:900;">${resultado.mensajeFiabilidad}</div>
      </div>
      <div style="width:100%; background:#1e293b; height:6px; border-radius:3px; overflow:hidden;">
        <div style="width:${resultado.fiabilidad}%; background:${colorFiabilidad}; height:100%;"></div>
      </div>
      ${resultado.detalleFiabilidad ? `<div style="font-size:10px; color:#64748b; margin-top:6px; line-height:1.4;">${resultado.detalleFiabilidad}</div>` : ''}
    </div>
  `;

  if (zonas.length === 0) {
    box.innerHTML = html + `<div style="text-align:center;color:#64748b;padding:20px;font-size:14px;">No hay zonas con 2 o más recogidas (o las has excluido).</div>`;
    return;
  }

  let base = null;
  const puntosHoy = (typeof obtenerRecorrido === 'function') ? obtenerRecorrido(fechaLocalStr()) : [];
  if (puntosHoy && puntosHoy.length > 0) base = { lat: puntosHoy[0].lat, lon: puntosHoy[0].lon };
  else if (typeof ultimaPosicion !== 'undefined' && ultimaPosicion) base = { lat: ultimaPosicion.lat, lon: ultimaPosicion.lon };

  if (zonas.length > 1 && base) {
    let zonasOrdenadas = [...zonas].sort((a, b) => {
      const distA = calcularDistanciaAproxMetros(base.lat, base.lon, a.lat, a.lon);
      const distB = calcularDistanciaAproxMetros(base.lat, base.lon, b.lat, b.lon);
      return distA - distB;
    });
    let waypoints = []; for (let i = 0; i < zonasOrdenadas.length - 1; i++) waypoints.push(`${zonasOrdenadas[i].lat},${zonasOrdenadas[i].lon}`);
    const dest = `${zonasOrdenadas[zonasOrdenadas.length - 1].lat},${zonasOrdenadas[zonasOrdenadas.length - 1].lon}`; 
    const wpStr = waypoints.length > 0 ? `&waypoints=${waypoints.join('|')}` : '';
    const urlCompleta = `https://www.google.com/maps/dir/?api=1&destination=${dest}${wpStr}&travelmode=driving`;

    html += `
      <div style="margin-bottom:16px; padding-bottom:16px; border-bottom:1px solid #334155;">
        <button onclick="window.open('${urlCompleta}', '_blank')" style="width:100%;background:linear-gradient(135deg,#3b82f6,#1d4ed8);color:#fff;border:none;padding:14px;border-radius:10px;font-weight:900;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;">
          🗺️ Ruta Completa (Base ➔ Zonas)
        </button>
      </div>
    `;
  }

  html += `<div style="font-size:12px;color:#94a3b8;margin-bottom:12px;line-height:1.4;">O ve manualmente a una zona concreta:</div>`;

  zonas.forEach((z, idx) => {
    let badgeBg = "#78350f"; 
    let badgeColor = "#f59e0b";
    const okRec = Math.min(z.count, ZONA_CALIBRADA_RECOGIDAS);
    const okDat = Math.min(z.esperas.length, ZONA_CALIBRADA_CON_DATOS);
    const totalNec = ZONA_CALIBRADA_RECOGIDAS + ZONA_CALIBRADA_CON_DATOS;
    const pct = Math.round((okRec + okDat) / totalNec * 100);
    let textoBadge = `Recopilando ${pct}%`;
    let barraProgreso = "";
    if (z.estado === "Recopilando") {
      const faltanRec = ZONA_CALIBRADA_RECOGIDAS - okRec, faltanDat = ZONA_CALIBRADA_CON_DATOS - okDat;
      const partes = [];
      if (faltanRec > 0) partes.push(`${faltanRec} recogida${faltanRec !== 1 ? 's' : ''}`);
      if (faltanDat > 0) partes.push(`${faltanDat} con datos nuevos (GPS encendido)`);
      barraProgreso = `<div style="margin-top:6px;width:100%;background:#1e293b;height:4px;border-radius:2px;overflow:hidden"><div style="width:${pct}%;background:#f59e0b;height:100%"></div></div>
        <div style="font-size:10px;color:#94a3b8;margin-top:3px">📍 ${okRec}/${ZONA_CALIBRADA_RECOGIDAS} recogidas · 🛰️ ${okDat}/${ZONA_CALIBRADA_CON_DATOS} con datos nuevos${partes.length ? '<br>Faltan ' + partes.join(' y ') : ''}</div>`;
    }

    if (z.estado === "Calibrada") {
      badgeBg = "#064e3b"; badgeColor = "#10b981"; textoBadge = "Calibrada";
    } else if (z.estado === "Evento Reciente") {
      badgeBg = "#4c1d95"; badgeColor = "#c4b5fd"; textoBadge = "Evento Reciente";
    } else if (z.estado === "Evento Manual") {
      badgeBg = "#7e22ce"; badgeColor = "#d8b4fe"; textoBadge = "Evento Especial";
    }

    let zonaTag = "";
    if (z.zonaInfo && z.zonaInfo.codigo !== 'bcn') {
       zonaTag = `<span style="background:${z.zonaInfo.color}20; color:${z.zonaInfo.color}; border:1px solid ${z.zonaInfo.color}; font-size:10px; font-weight:800; padding:2px 6px; border-radius:4px; margin-left:4px;">${z.zonaInfo.nombre.replace('🟢 ','').replace('🟡 ','').replace('🟠 ','').replace('🔴 ','')}</span>`;
    }

    let eventoHtml = "";
    if (z.eventoManual) {
      eventoHtml = `<div style="font-size:11px; color:#d8b4fe; margin-top:6px; font-weight:800; display:flex; align-items:center; justify-content:space-between; background:#3b0764; padding:6px 10px; border-radius:6px;">
        <span>🎉 ${z.eventoManual.nombre} (Hasta ${z.eventoManual.fechaFin.split('-').reverse().join('/')})</span>
        <button onclick="borrarEventoManual(${z.lat}, ${z.lon})" style="background:none; border:none; color:#f87171; font-weight:900; cursor:pointer;">✕</button>
      </div>`;
    }

    let botonNoEvento = "";
    if (z.estado === "Evento Reciente") {
      botonNoEvento = `<button onclick="marcarComoFalsoEvento(${z.lat}, ${z.lon})" style="margin-top:6px; width:100%; background:#334155; color:#94a3b8; border:1px dashed #475569; padding:6px; border-radius:6px; font-size:11px; font-weight:800; cursor:pointer;">❌ No es un evento (Ignorar 7 días)</button>`;
    }

    html += `
      <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px;margin-bottom:10px;position:relative;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
          <div style="flex:1;">
            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
              <div style="font-size:14px;font-weight:900;color:#fff;">Zona ${idx + 1}</div>
              <div style="background:${badgeBg};color:${badgeColor};font-size:10px;font-weight:900;padding:2px 6px;border-radius:4px;">${textoBadge}</div>
              ${zonaTag}
            </div>
            ${barraProgreso}
            <div style="font-size:11px;color:#38bdf8;font-weight:800;margin-top:4px;">📍 ${z.count} recogidas${z.kmLibreMedia !== null ? ` · <span style="color:#94a3b8">🚗 ~${z.kmLibreMedia.toString().replace('.', ',')} km en Libre</span>` : ''}</div>
          </div>
          <div style="display:flex; gap:4px;">
            ${!z.eventoManual ? `<button onclick="abrirModalEvento(${z.lat}, ${z.lon}, 'Zona ${idx+1}')" title="Añadir evento especial" style="background:#4c1d95;color:#c4b5fd;border:1px solid #7e22ce;border-radius:6px;padding:4px 8px;font-size:14px;font-weight:800;cursor:pointer;">🎉</button>` : ''}
            <button onclick="excluirZona(${z.lat}, ${z.lon})" title="Excluir esta zona" style="background:#7f1d1d;color:#fca5a5;border:1px solid #ef4444;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:800;cursor:pointer;">🚫</button>
          </div>
        </div>
        
        ${eventoHtml}
        ${botonNoEvento}

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-top:8px;">
          <button onclick="window.open('https://waze.com/ul?ll=${z.lat},${z.lon}&navigate=yes', '_blank')" style="background:linear-gradient(135deg,#38bdf8,#0ea5e9);color:#fff;border:none;padding:8px;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;">Waze</button>
          <button onclick="abrirEnGoogleMaps(${z.lat}, ${z.lon})" style="background:linear-gradient(135deg,#10b981,#059669);color:#fff;border:none;padding:8px;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;">Maps</button>
        </div>
      </div>`;
  });

  // 👇 BOTÓN PARA ABRIR LA LISTA DE EXCLUIDAS 👇
  html += `
    <div style="text-align:center; margin-top: 16px;">
      <button onclick="abrirListaZonasExcluidas()" style="background:none; border:none; color:#64748b; font-size:11px; font-weight:700; text-decoration:underline; cursor:pointer;">
        🔄 Gestionar zonas excluidas
      </button>
    </div>
  `;

  box.innerHTML = html;
}

function abrirEnGoogleMaps(lat, lon) {
  window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`, '_blank');
}

function abrirModalEvento(lat, lon, nombreZona) {
  const m = document.createElement("div");
  m.id = "modalEventoManual";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:340px;width:100%;border:1px solid #334155;">
      <div style="font-size:16px;font-weight:900;color:#c4b5fd;text-align:center;margin-bottom:16px;">🎉 Añadir Evento</div>
      <div style="font-size:12px;color:#94a3b8;margin-bottom:12px;text-align:center;">${nombreZona}</div>
      
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px;">NOMBRE DEL EVENTO</div>
      <input type="text" id="evNombre" placeholder="Ej: Mobile World Congress" style="width:100%;font-size:14px;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:12px;outline:none;">
      
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px;">FECHA DE FIN (Caduca)</div>
      <input type="date" id="evFechaFin" style="width:100%;font-size:14px;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:16px;outline:none;">
      
      <div style="display:flex;gap:8px;">
        <button onclick="document.getElementById('modalEventoManual').remove()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;">Cancelar</button>
        <button onclick="guardarEventoManual(${lat}, ${lon})" style="flex:1;background:#7c3aed;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;">✅ Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(m);
}

function guardarEventoManual(lat, lon) {
  const nombre = document.getElementById("evNombre").value.trim();
  const fechaFin = document.getElementById("evFechaFin").value;
  
  if (!nombre || !fechaFin) { alert("Rellena el nombre y la fecha de fin."); return; }
  
  let eventos = [];
  try { eventos = JSON.parse(safeStorage.get("uberCambioEventosManuales") || "[]"); } catch(e){}
  
  eventos.push({ lat, lon, nombre, fechaFin });
  safeStorage.set("uberCambioEventosManuales", JSON.stringify(eventos));
  
  document.getElementById('modalEventoManual').remove();
  renderZonasCalientesModal();
  mostrarToast("🎉 Evento añadido correctamente");
}

function borrarEventoManual(lat, lon) {
  if(!confirm("¿Quitar la etiqueta de evento de esta zona?")) return;
  let eventos = [];
  try { eventos = JSON.parse(safeStorage.get("uberCambioEventosManuales") || "[]"); } catch(e){}
  
  eventos = eventos.filter(ev => calcularDistanciaAproxMetros(ev.lat, ev.lon, lat, lon) > 50);
  safeStorage.set("uberCambioEventosManuales", JSON.stringify(eventos));
  
  renderZonasCalientesModal();
  mostrarToast("🗑️ Evento eliminado");
}

function marcarComoFalsoEvento(lat, lon) {
  if(!confirm("¿Quitar la etiqueta de evento a esta zona?\n\nLa app ignorará esta zona como evento durante los próximos 7 días.")) return;
  
  let falsosEventos = [];
  try { falsosEventos = JSON.parse(safeStorage.get("uberCambioFalsosEventos") || "[]"); } catch(e){}
  
  const hoy = fechaLocalStr();
  const nuevoFalso = { lat, lon, fecha: hoy };
  
  const idx = falsosEventos.findIndex(ev => calcularDistanciaAproxMetros(ev.lat, ev.lon, lat, lon) < 50);
  if (idx >= 0) falsosEventos[idx] = nuevoFalso;
  else falsosEventos.push(nuevoFalso);
  
  safeStorage.set("uberCambioFalsosEventos", JSON.stringify(falsosEventos));
  
  renderZonasCalientesModal();
  mostrarToast("✅ Zona marcada como 'No Evento' durante 7 días");
}

function restaurarZonasExcluidas() {
  if(!confirm("¿Quieres restaurar TODAS las zonas que has excluido?")) return;
  safeStorage.remove("uberCambioZonasExcluidas");
  mostrarToast("✅ Zonas restauradas correctamente");
  renderZonasCalientesModal();
}

function abrirListaZonasExcluidas() {
  let zonasExcluidas = [];
  try { zonasExcluidas = JSON.parse(safeStorage.get("uberCambioZonasExcluidas") || "[]"); } catch(e){}

  const m = document.createElement("div");
  m.id = "modalZonasExcluidas";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  
  let html = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:340px;width:100%;border:1px solid #334155;max-height:85vh;overflow-y:auto;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
        <div style="font-size:16px;font-weight:900;color:#fca5a5;">🚫 Zonas Excluidas</div>
        <button onclick="document.getElementById('modalZonasExcluidas').remove()" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;">✕</button>
      </div>
  `;

  if (zonasExcluidas.length === 0) {
    html += `<div style="text-align:center;color:#64748b;padding:20px;font-size:14px;">No has excluido ninguna zona todavía.</div>`;
  } else {
    html += `<div style="font-size:12px;color:#94a3b8;margin-bottom:12px;line-height:1.4;">Pulsa "Recuperar" para que vuelvan a aparecer en el mapa.</div>`;
    
    zonasExcluidas.forEach((z, idx) => {
      html += `
        <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
          <div style="font-size:12px; color:#94a3b8; font-weight:700;">
            📍 Lat: ${z.lat.toFixed(4)}<br>Lon: ${z.lon.toFixed(4)}
          </div>
          <button onclick="recuperarZonaExcluida(${z.lat}, ${z.lon})" style="background:linear-gradient(135deg,#10b981,#059669);color:#fff;border:none;padding:8px 12px;border-radius:8px;font-weight:800;font-size:12px;cursor:pointer;">
            🔄 Recuperar
          </button>
        </div>
      `;
    });
  }

  html += `</div>`;
  m.innerHTML = html;
  document.body.appendChild(m);
  m.addEventListener("click", e => { if(e.target === m) m.remove(); });
}

function recuperarZonaExcluida(lat, lon) {
  let zonasExcluidas = [];
  try { zonasExcluidas = JSON.parse(safeStorage.get("uberCambioZonasExcluidas") || "[]"); } catch(e){}

  // Filtramos para quitar la zona que acabamos de recuperar
  zonasExcluidas = zonasExcluidas.filter(z => 
    calcularDistanciaAproxMetros(z.lat, z.lon, lat, lon) > 50
  );
  
  safeStorage.set("uberCambioZonasExcluidas", JSON.stringify(zonasExcluidas));
  
  // Cerramos el modal de excluidas y actualizamos la lista principal
  document.getElementById('modalZonasExcluidas').remove();
  renderZonasCalientesModal();
  mostrarToast("✅ Zona recuperada correctamente");
}

/* ==================== AVISO AL PASAR CERCA DE UNA ZONA CALIENTE ==================== */
function toggleAvisoZonaCaliente(){
  const on = safeStorage.get("uberCambioAvisoZonaCaliente") !== "0";
  safeStorage.set("uberCambioAvisoZonaCaliente", on ? "0" : "1");
  renderZonasCalientesModal();
}
const ZONA_CALIENTE_RADIO_AVISO_M = 400;          // a cuántos metros avisa
const ZONA_CALIENTE_REPETIR_MS = 2 * 60 * 60 * 1000; // no repetir la misma zona en 2 h
let cacheZonasCalientes = { t: 0, zonas: [] };
let ultimoAvisoZonaCaliente = {};

async function comprobarZonaCalienteCerca(lat, lon){
  if (typeof estadoApp === 'undefined' || estadoApp !== 'libre') return;
  if (safeStorage.get("uberCambioAvisoZonaCaliente") === "0") return;

  // Recalcular las zonas como mucho cada 10 minutos
  if (Date.now() - cacheZonasCalientes.t > 10 * 60 * 1000) {
    const r = obtenerZonasCalientes();
    cacheZonasCalientes = { t: Date.now(), zonas: r.zonas.filter(z => z.estado !== "Recopilando") };
  }

  for (let i = 0; i < cacheZonasCalientes.zonas.length; i++) {
    const z = cacheZonasCalientes.zonas[i];
    const dist = calcularDistanciaAproxMetros(lat, lon, z.lat, z.lon);
    if (dist > ZONA_CALIENTE_RADIO_AVISO_M) continue;
    const clave = z.lat.toFixed(3) + "," + z.lon.toFixed(3);
    if (Date.now() - (ultimoAvisoZonaCaliente[clave] || 0) < ZONA_CALIENTE_REPETIR_MS) continue;
    ultimoAvisoZonaCaliente[clave] = Date.now();

    let cuerpo = `A ${Math.round(dist / 10) * 10} m · ${z.count} recogidas`;
    if (z.kmLibreMedia !== null) cuerpo += ` · ~${z.kmLibreMedia.toString().replace('.', ',')} km`;
    if (z.eventoManual) cuerpo += ` · 🎉 ${z.eventoManual.nombre}`;

    try {
      const Cap = window.Capacitor;
      if (Cap && Cap.Plugins && Cap.Plugins.LocalNotifications) {
        await crearCanalNotificacionesZona();
        await Cap.Plugins.LocalNotifications.schedule({ notifications: [{
          id: 9002, title: '🔥 Zona caliente cerca', body: cuerpo,
          channelId: 'zona-cambio', smallIcon: 'ic_stat_icon_config_sample',
          schedule: { at: new Date(Date.now() + 1000) }
        }]});
      } else if (typeof mostrarToast === 'function') {
        mostrarToast('🔥 Zona caliente cerca · ' + cuerpo);
      }
    } catch(e){ console.warn('Error aviso zona caliente', e); }
    break; // un aviso cada vez
  }
}
