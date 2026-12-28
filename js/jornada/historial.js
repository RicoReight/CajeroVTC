/* jornada/historial.js — Historial de jornadas, resumen de fin de jornada y detalle de cada día. */

function guardarJornadaEnHistorial(fechaObjetivo = null) {
  try {
    const hoy = fechaLocalStr();
    const fechaCalculo = fechaObjetivo || hoy; 
    
    // Hoy: con el tramo en curso. Otro día (p. ej. al cambiar de día): lo guardado.
    const T = (fechaCalculo === hoy) ? tiemposHoy()
      : { libre: segundosLibreHoy, ocupado: segundosOcupadoHoy, incidencia: segundosIncidenciaHoy, descanso: segundosDescansoHoy, fuera: segundosFueraHoy };
    let sLibre = T.libre, sOcupado = T.ocupado, sIncidencia = T.incidencia, sDescanso = T.descanso, sFuera = T.fuera;

    // Incluye lo ya depositado ese día (las operaciones se borran al depositar)
    const tot = totalesOpsDia(fechaCalculo);
    let efectivoHoy = tot.efectivo, propinasHoy = tot.propinas;

    const kms = (typeof calcularKmsTotales === "function") ? calcularKmsTotales(fechaCalculo) : "0.00";
    const viajes = (typeof contarViajesDia === "function") ? contarViajesDia(fechaCalculo) : 0;
    
    const totalHorasApp = sLibre + sOcupado;
    const totalJornada = totalHorasApp + sIncidencia + sFuera;

    if (totalJornada === 0 && sDescanso === 0 && efectivoHoy === 0 && propinasHoy === 0 && kms == 0 && viajes === 0) return;

    const registroHoy = { fecha: fechaCalculo, kms: parseFloat(kms), viajes: viajes, efectivo: efectivoHoy, propinas: propinasHoy, totalUberOn: totalHorasApp, totalJornada, sLibre, sOcupado, sIncidencia, sDescanso, sFuera };

    let historial = [];
    try { const raw = safeStorage.get("uberCambioHistorialJornadas"); const parsed = raw ? JSON.parse(raw) : []; if (Array.isArray(parsed)) historial = parsed; } catch(e) {}
    
    const idx = historial.findIndex(h => h && h.fecha === fechaCalculo);
    if (idx >= 0) {
      const existing = historial[idx];
      registroHoy.sLibre = Math.max(existing.sLibre || 0, registroHoy.sLibre);
      registroHoy.sOcupado = Math.max(existing.sOcupado || 0, registroHoy.sOcupado);
      registroHoy.sIncidencia = Math.max(existing.sIncidencia || 0, registroHoy.sIncidencia);
      registroHoy.sDescanso = Math.max(existing.sDescanso || 0, registroHoy.sDescanso);
      registroHoy.sFuera = Math.max(existing.sFuera || 0, registroHoy.sFuera);
      registroHoy.totalUberOn = registroHoy.sLibre + registroHoy.sOcupado;
      registroHoy.totalJornada = registroHoy.totalUberOn + registroHoy.sIncidencia + registroHoy.sFuera;
      registroHoy.kms = Math.max(existing.kms || 0, registroHoy.kms);
      registroHoy.viajes = Math.max(existing.viajes || 0, registroHoy.viajes);
      
      registroHoy.efectivo = efectivoHoy;
      registroHoy.propinas = propinasHoy;
      
      historial[idx] = registroHoy;
    } else {
      historial.push(registroHoy);
    }
    
    if (historial.length > 31) historial = historial.slice(-31);
    safeStorage.set("uberCambioHistorialJornadas", JSON.stringify(historial));
  } catch(err) { console.error("Error al guardar jornada:", err); }
}

function mostrarResumenFinJornada() {
  guardarJornadaEnHistorial();
  const hoy = fechaLocalStr();
  const T = tiemposHoy();
  let sLibre = T.libre, sOcupado = T.ocupado, sIncidencia = T.incidencia, sDescanso = T.descanso, sFuera = T.fuera;

  let efectivoHoy = 0, propinasHoy = 0;
  try { const tot = totalesOpsDia(hoy); efectivoHoy = tot.efectivo; propinasHoy = tot.propinas; } catch(e) {}

  const formatT = (segs) => `${Math.floor(segs / 3600)}h ${Math.floor((segs % 3600) / 60)}m`;
  const totalHorasApp = sLibre + sOcupado;
  const totalJornada = totalHorasApp + sIncidencia + sFuera;
  const kms = typeof calcularKmsTotales === "function" ? calcularKmsTotales(hoy) : "0.00";

  if (totalJornada < 60 && efectivoHoy === 0) { mostrarToast("No hay actividad suficiente."); return; }

  const viajes = typeof contarViajesDia === "function" ? contarViajesDia(hoy) : 0;
  const fila = (col, n, sg) => `<div class="ln"><span><i class="punto" style="background:${col}"></i>${n}</span><b>${formatT(sg)}</b></div>`;
  uiVentana("modalFinJornada", `
    <div class="fin-cab">${ico("flag")}<h3>Fin de jornada</h3></div>
    <div class="dos-cifras">
      <div class="verde"><span>EFECTIVO</span><b>${moneyText(efectivoHoy)}</b></div>
      <div class="ambar"><span>PROPINAS</span><b>${moneyText(propinasHoy)}</b></div>
    </div>
    <div class="card centro-c"><span class="lbl">JORNADA TOTAL</span><div class="big" style="font-size:32px">${formatT(totalJornada)}</div>
      <div class="pie-c">${ico("route")} ${kms} km · ${ico("map-pin")} ${viajes} viajes · <b style="color:var(--info)">${formatT(totalHorasApp)}</b> app</div></div>
    <div class="card" style="padding:4px 16px">
      ${fila("var(--libre)", "Libre", sLibre)}${fila("var(--ocup)", "Ocupado", sOcupado)}${fila("var(--inci)", "Incidencia", sIncidencia)}${fila("var(--desc)", "Descanso", sDescanso)}${fila("var(--fuera)", "Fuera App", sFuera)}
    </div>
    <button type="button" class="btn p ancho" onclick="document.getElementById('modalFinJornada').remove()">Entendido</button>`);
}

/** Etiquetas de los coches de un día: vídeo (azul), con reportes (rojo) o sin nada. Abren la revisión. */
function htmlCochesDia(fecha) {
  const coches = obtenerCochesDelDia(fecha);
  return coches.map(mat => {
    let tieneVideo = false, tieneChecks = false;
    try {
      const checkData = safeStorage.get("uberCambioCheck_" + fecha + "_" + mat);
      if (checkData) {
        const parsed = JSON.parse(checkData);
        if (parsed.video) tieneVideo = true;
        if (parsed.checks && (parsed.checks.sucio || parsed.checks.rayones || parsed.checks.golpes || parsed.checks.combustible)) tieneChecks = true;
      }
    } catch (e) {}
    const cls = tieneVideo ? "a" : (tieneChecks ? "r" : "");
    const icono = tieneVideo ? "video" : (tieneChecks ? "triangle-alert" : "clipboard-check");
    return `<button type="button" class="tag ${cls}" onclick="event.stopPropagation(); uiCerrar('modalDetalleJornada'); abrirChecklistCoche('${mat}', '${fecha}')">${mat} ${ico(icono)}</button>`;
  }).join("");
}

/** Una jornada en la lista (fecha, km, viajes, efectivo, propinas y coches). */
function htmlFilaJornada(dia) {
  const p = (dia.fecha || "").split("-");
  const fechaCorta = p.length === 3 ? `${p[2]}/${p[1]}` : dia.fecha;
  const coches = htmlCochesDia(dia.fecha);
  return `<div class="jfila" role="button" onclick="abrirDetalleJornada('${dia.fecha}')">
    <div class="f1"><b>${fechaCorta}</b><small>${Number(dia.kms || 0).toFixed(1).replace(".", ",")} km · ${dia.viajes || 0} viajes · ${formatoHM(dia.totalUberOn || 0)} app</small><span class="ef">${moneyText(dia.efectivo || 0)}</span></div>
    <div class="f2">${coches}${(dia.propinas || 0) > 0 ? `<span class="prop">+${moneyText(dia.propinas)} propinas</span>` : ""}</div>
  </div>`;
}

function abrirJornadaPantalla() { const p = document.getElementById("jornadaPantalla"); if(p) p.style.display = "block"; renderJornadaHistorial(); }

function cerrarJornadaPantalla() { const p = document.getElementById("jornadaPantalla"); if(p) p.style.display = "none"; }

function renderJornadaHistorial() {
  const cont = document.getElementById("jornadaContenido"); if(!cont) return;
  let historial = [];
  try { const raw = safeStorage.get("uberCambioHistorialJornadas"); const parsed = raw ? JSON.parse(raw) : []; if (Array.isArray(parsed)) historial = parsed; } catch(e) { historial = []; }

  historial = historial.filter(h => {
    if(!h) return false;
    const totalT = (h.sLibre||0) + (h.sOcupado||0) + (h.sIncidencia||0) + (h.sDescanso||0) + (h.sFuera||0);
    return totalT > 0 || (h.efectivo||0) > 0 || (h.propinas||0) > 0 || (h.kms||0) > 0 || (h.viajes||0) > 0;
  });

  let html = "";
  if (historial.length === 0) {
    html += `<div class="card vacio">No hay jornadas guardadas todavía.</div>`;
  } else {
    historial.sort((a,b) => (b.fecha || "").localeCompare(a.fecha || ""));
    html += `<div class="nota">Se guardan los últimos 31 días. Toca un día para ver el desglose.</div>`;
    historial.forEach(dia => { html += htmlFilaJornada(dia); });
    html += `<button type="button" class="btn rojo ancho" style="margin-top:6px" onclick="if(confirm('¿Borrar todo el historial de jornadas?')){ safeStorage.set('uberCambioHistorialJornadas', '[]'); renderJornadaHistorial(); }">${ico("trash-2")} Borrar historial completo</button>`;
  }
  cont.innerHTML = html;
}

// 👇 FUNCIÓN NUEVA PARA VER EL DETALLE 👇
// Corregir a mano el efectivo de un día (p. ej. si se perdió al depositar con una versión antigua)
function editarEfectivoDia(fechaStr) {
  const actual = totalesOpsDia(fechaStr).efectivo;
  const r = prompt("Efectivo cobrado el " + fechaStr.split("-").reverse().join("/") + " (€).\nDéjalo vacío para volver al cálculo automático.", (actual / 100).toFixed(2));
  if (r === null) return;
  const t = String(r).trim();
  if (t === "") safeStorage.remove("uberCambioEfectivoManual_" + fechaStr);
  else {
    const v = parseFloat(t.replace(",", "."));
    if (isNaN(v) || v < 0) { alert("Importe no válido."); return; }
    safeStorage.set("uberCambioEfectivoManual_" + fechaStr, String(Math.round(v * 100)));
  }
  // Actualizar el registro guardado de ese día
  try {
    const hist = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]");
    const d = hist.find(h => h.fecha === fechaStr);
    if (d) { d.efectivo = totalesOpsDia(fechaStr).efectivo; safeStorage.set("uberCambioHistorialJornadas", JSON.stringify(hist)); }
  } catch(e) {}
  const prev = document.getElementById("modalDetalleJornada"); if (prev) prev.remove();
  abrirDetalleJornada(fechaStr);
  if (typeof renderHistorialJornadas === 'function') { try { renderHistorialJornadas(); } catch(e){} }
}

function abrirDetalleJornada(fechaStr) {
  let historial = [];
  try { historial = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]"); } catch(e){}
  const dia = historial.find(h => h.fecha === fechaStr);
  if (!dia) return;

  const formatT = (segs) => `${Math.floor((segs || 0) / 3600)}h ${Math.floor(((segs || 0) % 3600) / 60)}m`;
  const p = fechaStr.split("-");
  const fechaBonita = `${p[2]}/${p[1]}/${p[0]}`;

  const coches = htmlCochesDia(fechaStr);
  const fila = (col, n, sg) => `<div class="ln"><span><i class="punto" style="background:${col}"></i>${n}</span><b>${formatT(sg)}</b></div>`;
  const d = new Date(fechaStr + "T12:00:00");
  const diaSemana = d.toLocaleDateString("es-ES", { weekday: "long" });
  uiVentana("modalDetalleJornada", `
    <h3 style="text-transform:capitalize">${diaSemana} ${fechaBonita}</h3>
    <div class="sub">${coches || "Sin coche asignado"}</div>
    <div class="dos-cifras">
      <div class="verde"><span>EFECTIVO</span><b>${moneyText(dia.efectivo || 0)} <button type="button" class="mini-edit" aria-label="Corregir efectivo" onclick="event.stopPropagation(); editarEfectivoDia('${fechaStr}')">${ico("pencil")}</button></b></div>
      <div class="ambar"><span>PROPINAS</span><b>${moneyText(dia.propinas || 0)}</b></div>
    </div>
    <div class="card centro-c"><span class="lbl">JORNADA TOTAL</span><div class="big" style="font-size:30px">${formatT(dia.totalJornada)}</div>
      <div class="pie-c">${ico("route")} ${dia.kms || 0} km · ${ico("map-pin")} ${dia.viajes || 0} viajes · <b style="color:var(--info)">${formatT(dia.totalUberOn)}</b> app</div></div>
    <div class="card" style="padding:4px 16px">
      ${fila("var(--libre)", "Libre", dia.sLibre)}${fila("var(--ocup)", "Ocupado", dia.sOcupado)}${fila("var(--inci)", "Incidencia", dia.sIncidencia)}${fila("var(--desc)", "Descanso", dia.sDescanso)}${fila("var(--fuera)", "Fuera App", dia.sFuera)}
    </div>
    <button type="button" class="btn ancho" onclick="document.getElementById('modalDetalleJornada').remove()">Cerrar</button>`);
}

async function finalizarJornadaCompleta() {
  if (!confirm("¿Finalizar la jornada actual?\n\nSe guardará la ruta del día y se liberará el coche.")) return;
  
  // 1. Detenemos el GPS para guardar la ruta
  if (typeof guardarRecorridoActualForzado === 'function') guardarRecorridoActualForzado();
  if (typeof detenerGeolocalizacion === 'function' && typeof geoActivo !== 'undefined' && geoActivo) {
    detenerGeolocalizacion();
  }
  
  // 2. Detenemos la jornada y guardamos el resumen
  if (typeof detenerJornada === 'function') {
    detenerJornada();
  }
  
  // 3. Liberamos el coche automáticamente
  if (typeof cocheActual !== 'undefined' && cocheActual) {
    cocheActual = ""; 
    timestampSeleccionCoche = 0; 
    if (typeof saveCocheActual === 'function') saveCocheActual();
    if (typeof renderPinesResultados === 'function') renderPinesResultados();
    if (typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
  }
  
  // 4. Cerramos el menú si está abierto
  cerrarMenuEstado();
  mostrarToast("🏁 Jornada finalizada y coche liberado");
}
