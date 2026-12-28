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

  const m = document.createElement("div");
  m.id = "modalFinJornada";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:22px;max-width:360px;width:100%;border:2px solid #3b82f6; box-shadow: 0 10px 40px rgba(0,0,0,0.5); max-height: 90vh; overflow-y: auto;">
      <div style="text-align:center; margin-bottom:16px;">
        <div style="font-size:36px; margin-bottom:8px;">🏁</div>
        <div style="font-size:18px; font-weight:900; color:#fff;">FIN DE JORNADA</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
        <div style="background:#064e3b; border:1px solid #059669; border-radius:12px; padding:12px; text-align:center;">
          <div style="font-size:11px; color:#a7f3d0; font-weight:800; margin-bottom:4px;">💶 EFECTIVO</div>
          <div style="font-size:22px; color:#4ade80; font-weight:900;">${typeof moneyText === 'function' ? moneyText(efectivoHoy) : efectivoHoy}</div>
        </div>
        <div style="background:#78350f; border:1px solid #f59e0b; border-radius:12px; padding:12px; text-align:center;">
          <div style="font-size:11px; color:#fcd34d; font-weight:800; margin-bottom:4px;">💶 PROPINAS</div>
          <div style="font-size:22px; color:#fbbf24; font-weight:900;">${typeof moneyText === 'function' ? moneyText(propinasHoy) : propinasHoy}</div>
        </div>
      </div>
      <div style="background:#0f172a; border:1px solid #475569; border-radius:12px; padding:16px; text-align:center; margin-bottom:12px;">
        <div style="font-size:12px; color:#94a3b8; font-weight:800; margin-bottom:4px;">⏱️ JORNADA TOTAL</div>
        <div style="font-size:32px; color:#f8fafc; font-weight:900;">${formatT(totalJornada)}</div>
        <div style="font-size:11px; color:#38bdf8; font-weight:700; margin-top:4px;">🛣️ ${kms} km · 📍 ${viajes} viajes</div>
      </div>
      <div style="background:#064e3b; border:1px solid #059669; border-radius:12px; padding:12px; text-align:center; margin-bottom:12px;">
        <div style="font-size:12px; color:#a7f3d0; font-weight:800; margin-bottom:4px;">💼 HORAS APP (Efectivas)</div>
        <div style="font-size:20px; color:#4ade80; font-weight:900;">${formatT(totalHorasApp)}</div>
      </div>
      <div style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:12px; margin-bottom:16px;">
        <div style="font-size:11px; color:#94a3b8; font-weight:800; margin-bottom:8px; text-align:center;">DESGLOSE</div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#4ade80; font-weight:700;">🟢 Libre</span><span style="color:#fff; font-weight:800;">${formatT(sLibre)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#f87171; font-weight:700;">🔴 Ocupado</span><span style="color:#fff; font-weight:800;">${formatT(sOcupado)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#fbbf24; font-weight:700;">🟠 Incidencia</span><span style="color:#fff; font-weight:800;">${formatT(sIncidencia)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#c084fc; font-weight:700;">🟣 Descanso</span><span style="color:#fff; font-weight:800;">${formatT(sDescanso)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0;"><span style="color:#94a3b8; font-weight:700;">⚫ Fuera App</span><span style="color:#fff; font-weight:800;">${formatT(sFuera)}</span></div>
      </div>
      <button onclick="document.getElementById('modalFinJornada').remove()" style="width:100%;padding:14px;border-radius:10px;border:none;background:#3b82f6;color:#fff;font-weight:900;font-size:15px;cursor:pointer;">ENTENDIDO</button>
    </div>`;
  document.body.appendChild(m);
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

  let html = `<div style="text-align:center;margin-bottom:16px;"><div style="font-size:32px;margin-bottom:8px;">📅</div><div style="font-size:16px;font-weight:900;color:#fff;">HISTORIAL DE JORNADAS</div><div style="font-size:12px;color:#94a3b8;">Se guardan los últimos 31 días</div></div>`;

  if (historial.length === 0) {
    html += `<div style="text-align:center;color:#64748b;font-size:14px;padding:20px;background:#1e293b;border-radius:12px;">No hay jornadas guardadas todavía.</div>`;
  } else {
    historial.sort((a,b) => (b.fecha || "").localeCompare(a.fecha || ""));
    const formatT = (segs) => `${Math.floor((segs || 0) / 3600)}h ${Math.floor(((segs || 0) % 3600) / 60)}m`;
    
    historial.forEach(dia => {
      const p = (dia.fecha || "").split("-");
      const fechaBonita = p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : dia.fecha;
      
      const coches = obtenerCochesDelDia(dia.fecha);
      
      // 👇 COMPROBAMOS SI HAY CHECKLIST/VIDEO PARA ESTE DÍA 👇
      let cochesHtml = "";
      if (coches.length > 0) {
        coches.forEach(mat => {
          let tieneVideo = false;
          let tieneChecks = false;
          try {
            const checkData = safeStorage.get("uberCambioCheck_" + dia.fecha + "_" + mat);
            if(checkData) {
              const parsed = JSON.parse(checkData);
              if(parsed.video) tieneVideo = true;
              if(parsed.checks && (parsed.checks.sucio || parsed.checks.rayones || parsed.checks.golpes || parsed.checks.combustible)) tieneChecks = true;
            }
          } catch(e){}

          const iconoAviso = tieneVideo ? "📹" : (tieneChecks ? "⚠️" : "📋");
          const colorAviso = tieneVideo ? "#38bdf8" : (tieneChecks ? "#ef4444" : "#64748b");

          cochesHtml += `
            <button onclick="event.stopPropagation(); abrirChecklistCoche('${mat}', '${dia.fecha}')" style="background:#1e293b; border:1px solid ${colorAviso}; border-radius:6px; padding:4px 8px; color:#fff; font-size:11px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:4px; margin-right:4px; margin-top:4px;">
              🚗 ${mat} <span style="color:${colorAviso}; font-size:14px;">${iconoAviso}</span>
            </button>
          `;
        });
      }

      html += `
      <div onclick="abrirDetalleJornada('${dia.fecha}')" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:14px; margin-bottom:12px; cursor:pointer; transition:all 0.2s;" onmouseover="this.style.borderColor='#38bdf8'" onmouseout="this.style.borderColor='#334155'">
        
        <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid #334155; padding-bottom:10px; margin-bottom:10px;">
          <div>
            <div style="font-size:16px;font-weight:900;color:#38bdf8;">📅 ${fechaBonita}</div>
            <div style="margin-top:4px;">${cochesHtml}</div>
          </div>
          <div style="font-size:12px;font-weight:800;color:#4ade80;background:#064e3b;padding:4px 8px;border-radius:6px;">🛣️ ${dia.kms || 0} km</div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div style="background:#0f172a; padding:10px; border-radius:8px;">
            <div style="font-size:10px; color:#94a3b8; font-weight:700; margin-bottom:4px;">💶 EFECTIVO</div>
            <div style="font-size:15px; color:#fff; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.efectivo || 0) : dia.efectivo}</div>
          </div>
          <div style="background:#0f172a; padding:10px; border-radius:8px;">
            <div style="font-size:10px; color:#94a3b8; font-weight:700; margin-bottom:4px;">💶 PROPINAS</div>
            <div style="font-size:15px; color:#fbbf24; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.propinas || 0) : dia.propinas}</div>
          </div>
        </div>
        
        <div style="display:flex; justify-content:space-between; margin-top:10px;">
          <div style="font-size:12px; color:#38bdf8; font-weight:800;">💼 Horas APP: <span style="color:#fff;">${formatT(dia.totalUberOn || 0)}</span></div>
          <div style="font-size:12px; color:#fbbf24; font-weight:800;">📍 Viajes: <span style="color:#fff;">${dia.viajes || 0}</span></div>
        </div>
        
        <div style="text-align:center; font-size:11px; color:#64748b; margin-top:12px; font-weight:700;">Pulsa para ver el desglose completo ›</div>
      </div>`;
    });
    html += `<button onclick="if(confirm('¿Borrar todo el historial de jornadas?')){ safeStorage.set('uberCambioHistorialJornadas', '[]'); renderJornadaHistorial(); }" style="width:100%;padding:12px;border-radius:10px;border:none;background:#7f1d1d;color:#fca5a5;font-weight:800;font-size:14px;cursor:pointer;margin-bottom:12px;">🗑️ Borrar historial completo</button>`;
  }
  html += `<button onclick="cerrarJornadaPantalla()" style="width:100%;padding:14px;border-radius:10px;border:none;background:#334155;color:#fff;font-weight:900;font-size:15px;cursor:pointer;">✖ Volver</button>`;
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

  const coches = obtenerCochesDelDia(fechaStr);
  
  // 👇 GENERAMOS LOS BOTONES DEL COCHE Y CHECKLIST 👇
  let cochesHtml = "";
  if (coches.length > 0) {
    coches.forEach(mat => {
      // Comprobamos si ya tiene video o incidencias para poner el icono correspondiente
      let icono = "✏️";
      try {
        const checkData = safeStorage.get("uberCambioCheck_" + fechaStr + "_" + mat);
        if(checkData) {
          const parsed = JSON.parse(checkData);
          if(parsed.video) icono = "📹";
          else if(parsed.checks && (parsed.checks.sucio || parsed.checks.rayones || parsed.checks.golpes || parsed.checks.combustible)) icono = "⚠️";
        }
      } catch(e){}

      cochesHtml += `
        <div style="display:inline-flex; align-items:center; gap:8px; background:#0f172a; border:1px solid #334155; padding:6px 10px; border-radius:8px; margin: 4px;">
          <span style="font-size:13px; color:#e2e8f0; font-weight:700;">🚗 ${mat}</span>
          <button onclick="event.stopPropagation(); document.getElementById('modalDetalleJornada').remove(); abrirChecklistCoche('${mat}', '${fechaStr}')" style="background:#334155; color:#38bdf8; border:1px solid #475569; border-radius:6px; padding:4px 8px; font-size:11px; font-weight:800; cursor:pointer; display:flex; align-items:center; gap:4px;">
            ${icono} Revisar
          </button>
        </div>
      `;
    });
  } else {
    cochesHtml = `<div style="font-size:12px;color:#94a3b8;font-weight:700;padding:6px 10px;">Sin coche asignado</div>`;
  }

  const m = document.createElement("div");
  m.id = "modalDetalleJornada";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:340px;width:100%;border:1px solid #334155;max-height:90vh;overflow-y:auto;">
      <div style="text-align:center;margin-bottom:16px;">
        <div style="font-size:24px;margin-bottom:4px;">📅</div>
        <div style="font-size:16px;font-weight:900;color:#38bdf8;">${fechaBonita}</div>
        
        <!-- AQUÍ SE MUESTRAN LOS COCHES Y EL BOTÓN DE CHECKLIST -->
        <div style="margin-top:8px; display:flex; flex-wrap:wrap; justify-content:center;">
          ${cochesHtml}
        </div>
      </div>
      
      <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px; text-align:center; margin-bottom:16px;">
        <div style="font-size:12px; color:#94a3b8; font-weight:800; margin-bottom:4px;">⏱️ JORNADA TOTAL</div>
        <div style="font-size:28px; color:#fff; font-weight:900;">${formatT(dia.totalJornada)}</div>
      </div>

      <div style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:14px; margin-bottom:16px;">
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#4ade80; font-weight:700;">🟢 Libre</span><span style="color:#fff; font-weight:800;">${formatT(dia.sLibre)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#f87171; font-weight:700;">🔴 Ocupado</span><span style="color:#fff; font-weight:800;">${formatT(dia.sOcupado)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#fbbf24; font-weight:700;">🟠 Incidencia</span><span style="color:#fff; font-weight:800;">${formatT(dia.sIncidencia)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#c084fc; font-weight:700;">🟣 Descanso</span><span style="color:#fff; font-weight:800;">${formatT(dia.sDescanso)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0;"><span style="color:#94a3b8; font-weight:700;">⚫ Fuera App</span><span style="color:#fff; font-weight:800;">${formatT(dia.sFuera)}</span></div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:16px;">
        <div style="background:#0f172a; padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; font-weight:700;">EFECTIVO</div>
          <div style="font-size:16px; color:#fff; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.efectivo || 0) : dia.efectivo} <span onclick="event.stopPropagation(); editarEfectivoDia('${fechaStr}')" style="cursor:pointer;font-size:13px">✏️</span></div>
        </div>
        <div style="background:#0f172a; padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; font-weight:700;">PROPINAS</div>
          <div style="font-size:16px; color:#fbbf24; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.propinas || 0) : dia.propinas}</div>
        </div>
      </div>

      <button onclick="document.getElementById('modalDetalleJornada').remove()" style="width:100%;padding:12px;border-radius:10px;border:none;background:#334155;color:#fff;font-weight:900;font-size:14px;cursor:pointer;">Cerrar</button>
    </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", e => { if(e.target === m) m.remove(); });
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
