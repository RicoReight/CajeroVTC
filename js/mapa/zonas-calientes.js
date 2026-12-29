/* mapa/zonas-calientes.js — Zonas calientes: cálculo, eventos, exclusiones, pantalla y aviso al pasar cerca. */

/* ==================== ZONAS CALIENTES Y MAPA DE CALOR ==================== */
let capaCalorActiva = null;

function toggleMapaCalorDesdeMapa() {
  if (!mapaInstance) return;
  
  if (capaCalorActiva) {
    mapaInstance.removeLayer(capaCalorActiva);
    capaCalorActiva = null;
    quitarZonasCalientesDelMapa();
    
    if (capaAMB && !mapaInstance.hasLayer(capaAMB)) capaAMB.addTo(mapaInstance);
    if (capaZBE && !mapaInstance.hasLayer(capaZBE)) capaZBE.addTo(mapaInstance);
    if (capaPROV && !mapaInstance.hasLayer(capaPROV)) capaPROV.addTo(mapaInstance);
    
    const inp = document.getElementById("fechaRutaInput");
    if(inp && inp.value) dibujarRecorridoEnMapa(inp.value);
    
    mostrarToast("Mapa de calor y zonas ocultos");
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

    // Zonas calientes (últimos 60 días): salen aunque no haya recogidas recientes para el calor
    let nZonas = 0;
    try { nZonas = obtenerZonasCalientes().zonas.length; } catch(e){}

    if (puntosHeat.length === 0 && nZonas === 0) {
      mostrarToast("No hay datos suficientes para el mapa de calor ni zonas calientes.");
      return;
    }

    if (capaAMB && mapaInstance.hasLayer(capaAMB)) mapaInstance.removeLayer(capaAMB);
    if (capaZBE && mapaInstance.hasLayer(capaZBE)) mapaInstance.removeLayer(capaZBE);
    if (capaPROV && mapaInstance.hasLayer(capaPROV)) mapaInstance.removeLayer(capaPROV);
    
    if (grupoRutaActual) {
      mapaInstance.removeLayer(grupoRutaActual);
      grupoRutaActual = null;
    }

    // Heatmap nítido (vacío si no hay recogidas recientes: así el interruptor sigue igual)
    // Si el complemento del calor no cargó (sin internet al abrir), al menos salen las zonas
    capaCalorActiva = (typeof L.heatLayer === "function" ? L.heatLayer(puntosHeat, {
      radius: 20, blur: 15, maxZoom: 15,
      gradient: { 0.0: '#00ff00', 0.3: '#ccff00', 0.5: '#ffff00', 0.7: '#ff9900', 1.0: '#ff0000' }
    }) : L.layerGroup()).addTo(mapaInstance);
    pintarZonasCalientesEnMapa();
    
    mostrarToast(puntosHeat.length
      ? (nZonas ? "Mapa de calor y " + nZonas + " zona" + (nZonas === 1 ? "" : "s") + " calientes" : "Mapa de calor activado")
      : nZonas + " zona" + (nZonas === 1 ? "" : "s") + " calientes (sin recogidas en los últimos " + dias + " días para el calor)");
  }
  
  const btn = document.getElementById("btnToggleHeatmap");
  if(btn) btn.classList.toggle("on", !!capaCalorActiva);
  try { pintarFiltrosMapaGrande(); } catch(e){}
  renderZonasCalientesModal();
}

/* Zonas calientes dibujadas en el mapa: un círculo por zona con su número (el mismo que en la lista) */
let capaZonasCalientesMapa = null;
function quitarZonasCalientesDelMapa(){
  if (capaZonasCalientesMapa && mapaInstance) { try { mapaInstance.removeLayer(capaZonasCalientesMapa); } catch(e){} }
  capaZonasCalientesMapa = null;
}
function pintarZonasCalientesEnMapa(){
  quitarZonasCalientesDelMapa();
  if (!mapaInstance || typeof L === "undefined") return 0;
  let zonas = [];
  try { zonas = obtenerZonasCalientes().zonas; } catch(e){ return 0; }
  if (!zonas.length) return 0;
  const hoyMs = new Date(fechaLocalStr() + "T12:00:00");
  capaZonasCalientesMapa = L.layerGroup();
  zonas.forEach((z, idx) => {
    const evento = z.estado === "Evento Reciente" || z.estado === "Evento Manual";
    const color = evento ? "#e879f9" : (z.estado === "Calibrada" ? "#2ee59d" : "#ffb020");
    const estadoTxt = z.estado === "Calibrada" ? "Calibrada" : (z.estado === "Evento Manual" ? "Evento especial" : (z.estado === "Evento Reciente" ? "Evento reciente" : "Recopilando"));
    let ultima = "";
    if (z.ultimaFecha) { const d = Math.round((hoyMs - new Date(z.ultimaFecha + "T12:00:00")) / 86400000); ultima = " · última " + (d <= 0 ? "hoy" : d === 1 ? "ayer" : "hace " + d + " días"); }
    const extra = [z.esperaMediaMin ? "espera ~" + z.esperaMediaMin + " min" : "", z.kmLibreMedia ? "~" + z.kmLibreMedia + " km en Libre" : ""].filter(Boolean).join(" · ");
    const pop = `<div class="pop-zona"><b>Zona ${idx + 1}</b> <span style="color:${color}">${estadoTxt}</span><br>${z.count} recogidas${ultima}${extra ? "<br>" + extra : ""}
      <div class="pop-acc"><a href="https://waze.com/ul?ll=${z.lat},${z.lon}&navigate=yes" target="_blank">Waze</a><a href="#" onclick="abrirEnGoogleMaps(${z.lat}, ${z.lon});return false">Maps</a></div></div>`;
    L.circle([z.lat, z.lon], { radius: ZONA_RADIO_M, color, weight: 2, opacity: .9, fillColor: color, fillOpacity: .16 }).bindPopup(pop).addTo(capaZonasCalientesMapa);
    L.marker([z.lat, z.lon], { icon: L.divIcon({ className: "zona-num", html: `<span style="background:${color}">${idx + 1}</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }) }).bindPopup(pop).addTo(capaZonasCalientesMapa);
  });
  capaZonasCalientesMapa.addTo(mapaInstance);
  return zonas.length;
}

// Las recogidas de hace más de estos días ya no cuentan para las zonas calientes
const ZONAS_DIAS_ANTIGUEDAD = 60;
const ZONA_VIDA_MEDIA_DIAS = 21;      // cada 21 días una recogida cuenta la mitad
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
  // Las recogidas recientes pesan más: el peso se reduce a la mitad cada 3 semanas
  // (hoy = 1, hace 3 semanas = 0,5, hace 6 semanas = 0,25…). Así una zona que deja de
  // funcionar va bajando poco a poco y una nueva sube rápido.
  const hoy12 = new Date(fechaLocalStr() + "T12:00:00");
  puntosA.forEach(p => {
    const edadDias = Math.max(0, Math.round((hoy12 - new Date(p.fecha + "T12:00:00")) / 86400000));
    const peso = Math.pow(0.5, edadDias / ZONA_VIDA_MEDIA_DIAS);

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
    c.ultimaFecha = c.fechas.slice().sort().pop();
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
  uiVentana("modalZonasCalientes", `
    <div class="v-cab"><h3>${ico("flame")} Zonas calientes</h3><button type="button" class="icon" onclick="document.getElementById('modalZonasCalientes').remove()" aria-label="Cerrar">${ico("x")}</button></div>
    <div class="sub">Recogidas de los últimos ${ZONAS_DIAS_ANTIGUEDAD} días</div>
    <div id="zonasResultadosBox"></div>`);
  renderZonasCalientesModal();
}

function renderZonasCalientesModal() {
  const box = document.getElementById("zonasResultadosBox");
  if(!box) return;

  const resultado = obtenerZonasCalientes();
  const zonas = resultado.zonas;
  const colorFiabilidad = resultado.fiabilidad >= 70 ? "var(--money)" : (resultado.fiabilidad >= 40 ? "var(--warn)" : "var(--bad)");
  const avisoOn = safeStorage.get("uberCambioAvisoZonaCaliente") !== "0";

  let html = `
    <div class="card fila-ajuste" style="padding:12px 14px">
      <div style="display:flex;align-items:center;gap:10px">${ico("bell")}<b style="font-size:14.5px">Avisarme al pasar cerca (en Libre)</b></div>
      <button type="button" class="toggle${avisoOn ? " on" : ""}" onclick="toggleAvisoZonaCaliente()" aria-label="Avisar al pasar cerca"></button>
    </div>
    <div class="card">
      <div class="fila-titulo" style="margin:0 0 8px"><span class="lbl">FIABILIDAD</span><b style="color:${colorFiabilidad};font-size:13px">${resultado.mensajeFiabilidad}</b></div>
      <div class="barra"><i style="width:${resultado.fiabilidad}%;background:${colorFiabilidad}"></i></div>
      ${resultado.detalleFiabilidad ? `<div class="nota" style="margin:8px 0 0">${resultado.detalleFiabilidad}</div>` : ''}
    </div>`;

  if (zonas.length === 0) {
    box.innerHTML = html + `<div class="vacio">No hay zonas con 2 o más recogidas (o las has excluido).</div>
      <button type="button" class="btn sec ancho" onclick="abrirListaZonasExcluidas()">${ico("eye-off")} Zonas excluidas</button>`;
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
    html += `<button type="button" class="btn ancho ruta-total" onclick="window.open('${urlCompleta}', '_blank')">${ico("navigation")} Ruta completa (base → zonas)</button>`;
  }

  html += `<div class="grp">O VE A UNA ZONA CONCRETA</div>`;

  zonas.forEach((z, idx) => {
    const okRec = Math.min(z.count, ZONA_CALIBRADA_RECOGIDAS);
    const okDat = Math.min(z.esperas.length, ZONA_CALIBRADA_CON_DATOS);
    const totalNec = ZONA_CALIBRADA_RECOGIDAS + ZONA_CALIBRADA_CON_DATOS;
    const pct = Math.round((okRec + okDat) / totalNec * 100);
    let textoBadge = `Recopilando ${pct}%`, claseBadge = "w";
    let barraProgreso = "";
    if (z.estado === "Recopilando") {
      const faltanRec = ZONA_CALIBRADA_RECOGIDAS - okRec, faltanDat = ZONA_CALIBRADA_CON_DATOS - okDat;
      const partes = [];
      if (faltanRec > 0) partes.push(`${faltanRec} recogida${faltanRec !== 1 ? 's' : ''}`);
      if (faltanDat > 0) partes.push(`${faltanDat} con datos nuevos (GPS encendido)`);
      barraProgreso = `<div class="barra fina"><i style="width:${pct}%;background:var(--warn)"></i></div>
        <div class="z-det">${okRec}/${ZONA_CALIBRADA_RECOGIDAS} recogidas · ${okDat}/${ZONA_CALIBRADA_CON_DATOS} con datos nuevos${partes.length ? ' · faltan ' + partes.join(' y ') : ''}</div>`;
    }
    if (z.estado === "Calibrada") { claseBadge = "g"; textoBadge = "Calibrada"; }
    else if (z.estado === "Evento Reciente") { claseBadge = "m"; textoBadge = "Evento reciente"; }
    else if (z.estado === "Evento Manual") { claseBadge = "m"; textoBadge = "Evento especial"; }

    let zonaTag = "";
    if (z.zonaInfo && z.zonaInfo.codigo !== 'bcn') {
      zonaTag = `<span class="tag" style="color:${z.zonaInfo.color};border-color:${z.zonaInfo.color}">${sinEmoji(z.zonaInfo.nombre)}</span>`;
    }

    let eventoHtml = "";
    if (z.eventoManual) {
      eventoHtml = `<div class="z-evento">${ico("party-popper")}<span>${z.eventoManual.nombre} · hasta ${z.eventoManual.fechaFin.split('-').reverse().join('/')}</span>
        <button type="button" onclick="borrarEventoManual(${z.lat}, ${z.lon})" aria-label="Quitar evento">${ico("x")}</button></div>`;
    }

    let botonNoEvento = "";
    if (z.estado === "Evento Reciente") {
      botonNoEvento = `<button type="button" class="btn-enlace" style="margin:8px 0 0" onclick="marcarComoFalsoEvento(${z.lat}, ${z.lon})">${ico("circle-x")} No es un evento (ignorar 7 días)</button>`;
    }

    html += `
      <div class="card zona-c">
        <div class="z-cab">
          <b>Zona ${idx + 1}</b><span class="estado-z ${claseBadge}">${textoBadge}</span>${zonaTag}
          <span class="z-acc">
            ${!z.eventoManual ? `<button type="button" class="icon" onclick="abrirModalEvento(${z.lat}, ${z.lon}, 'Zona ${idx+1}')" title="Añadir evento especial" aria-label="Añadir evento">${ico("party-popper")}</button>` : ''}
            <button type="button" class="icon rojo-i" onclick="if(confirm('¿Excluir la Zona ${idx + 1}?\\n\\nDejará de salir en la lista y en los avisos. La puedes recuperar en Zonas excluidas.')) excluirZona(${z.lat}, ${z.lon})" title="Excluir esta zona" aria-label="Excluir zona">${ico("eye-off")}</button>
          </span>
        </div>
        ${barraProgreso}
        <div class="z-det">${ico("map-pin")} ${z.count} recogidas${z.ultimaFecha ? (() => { const d = Math.round((new Date(fechaLocalStr() + "T12:00:00") - new Date(z.ultimaFecha + "T12:00:00")) / 86400000); return " · última " + (d <= 0 ? "hoy" : d === 1 ? "ayer" : "hace " + d + " días"); })() : ""}${z.kmLibreMedia !== null ? ` · ${ico("car")} ~${z.kmLibreMedia.toString().replace('.', ',')} km en Libre` : ''}</div>
        ${eventoHtml}
        ${botonNoEvento}
        <div class="campos2" style="margin-top:10px">
          <button type="button" class="btn sec" onclick="window.open('https://waze.com/ul?ll=${z.lat},${z.lon}&navigate=yes', '_blank')">${ico("navigation")} Waze</button>
          <button type="button" class="btn sec" onclick="abrirEnGoogleMaps(${z.lat}, ${z.lon})">${ico("map")} Maps</button>
        </div>
      </div>`;
  });

  let nExcl = 0;
  try { nExcl = JSON.parse(safeStorage.get("uberCambioZonasExcluidas") || "[]").length; } catch(e){}
  html += `<button type="button" class="btn sec ancho" onclick="abrirListaZonasExcluidas()">${ico("eye-off")} Zonas excluidas${nExcl ? " (" + nExcl + ")" : ""}</button>`;
  box.innerHTML = html;
}

function abrirEnGoogleMaps(lat, lon) {
  window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`, '_blank');
}

function abrirModalEvento(lat, lon, nombreZona) {
  uiVentana("modalEventoManual", `
    <h3>${ico("party-popper")} Añadir evento</h3><div class="sub">${nombreZona}</div>
    <label class="campo">Nombre del evento<input type="text" id="evNombre" placeholder="Ej: Mobile World Congress"></label>
    <label class="campo">Fecha de fin (caduca)<input type="date" id="evFechaFin"></label>
    <div class="cta">
      <button type="button" class="btn" onclick="document.getElementById('modalEventoManual').remove()">Cancelar</button>
      <button type="button" class="btn p" onclick="guardarEventoManual(${lat}, ${lon})">${ico("check")} Guardar</button>
    </div>`);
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
  let html = `<div class="v-cab"><h3>${ico("eye-off")} Zonas excluidas</h3><button type="button" class="icon" onclick="document.getElementById('modalZonasExcluidas').remove()" aria-label="Cerrar">${ico("x")}</button></div>`;
  if (zonasExcluidas.length === 0) {
    html += `<div class="vacio">No has excluido ninguna zona todavía.</div>`;
  } else {
    html += `<div class="sub">Recupera una para que vuelva a salir.</div><div class="card" style="padding:2px 14px">`;
    zonasExcluidas.forEach((z) => {
      html += `<div class="ln"><span>${ico("map-pin")} ${z.lat.toFixed(4)}, ${z.lon.toFixed(4)}</span>
        <button type="button" class="btn-mini" onclick="recuperarZonaExcluida(${z.lat}, ${z.lon})">${ico("rotate-ccw")} Recuperar</button></div>`;
    });
    html += `</div>`;
  }
  uiVentana("modalZonasExcluidas", html);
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
