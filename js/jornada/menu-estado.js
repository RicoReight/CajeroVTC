/* jornada/menu-estado.js — Menú deslizante 'Estado de la jornada' (resumen de hoy y botones de estado). */

function abrirMenuEstado() {
  let drawer = document.getElementById("drawerEstado");
  let overlay = document.getElementById("overlayEstado");

  if (!drawer) {
    overlay = document.createElement("div");
    overlay.id = "overlayEstado";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99998;display:none;opacity:0;transition:opacity 0.3s;";
    overlay.onclick = cerrarMenuEstado;
    document.body.appendChild(overlay);

    drawer = document.createElement("div");
    drawer.id = "drawerEstado";
    drawer.style.cssText = "position:fixed;top:0;left:0;bottom:0;width:85%;max-width:340px;background:#1e293b;z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease-in-out;display:flex;flex-direction:column;box-shadow:2px 0 10px rgba(0,0,0,0.5);";
    document.body.appendChild(drawer);
  }

  const T = tiemposHoy();
  let sLibre = T.libre, sOcupado = T.ocupado, sIncidencia = T.incidencia, sDescanso = T.descanso, sFuera = T.fuera;

  const formatT = (totalSegs) => {
    const h = Math.floor(totalSegs / 3600);
    const m = Math.floor((totalSegs % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const horasApp = sLibre + sOcupado;
  const jornadaTotal = horasApp + sIncidencia + sFuera;

  const gpsOn = (typeof geoActivo !== 'undefined' && geoActivo);
  const btnIniciarStyle = gpsOn 
    ? "background:#1e293b; color:#475569; border:1px solid #334155; cursor:not-allowed;"
    : "background:linear-gradient(135deg,#10b981,#059669); color:#fff; border:none; cursor:pointer; box-shadow:0 4px 10px rgba(16,185,129,0.3);";
  const btnDetenerStyle = gpsOn 
    ? "background:linear-gradient(135deg,#7f1d1d,#991b1b); color:#fca5a5; border:1px solid #ef4444; cursor:pointer;"
    : "background:#1e293b; color:#475569; border:1px solid #334155; cursor:not-allowed;";

  drawer.innerHTML = `
    <div style="padding:20px; border-bottom:1px solid #334155; display:flex; justify-content:space-between; align-items:center; background:#0f172a;">
      <div style="font-size:16px;font-weight:900;color:#fff;">ESTADO DE LA JORNADA</div>
      <button onclick="cerrarMenuEstado()" style="background:none;border:none;color:#94a3b8;font-size:24px;cursor:pointer;">✕</button>
    </div>
    
    <div style="padding:20px; overflow-y:auto; flex:1;">
      <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:12px; margin-bottom:20px;">
        <div style="display:flex; align-items:center; justify-content:center; gap:8px; margin-bottom:8px;"><span style="font-size:11px; color:#94a3b8; font-weight:800;">RESUMEN DE HOY</span><button type="button" onclick="abrirCorregirTiemposHoy()" style="background:#1e293b;border:1px solid #475569;border-radius:6px;color:#fff;font-size:11px;font-weight:800;padding:2px 8px;cursor:pointer">✏️ Corregir</button></div>
        
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#4ade80; font-weight:700;">🟢 Libre:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sLibre)}</span></div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#f87171; font-weight:700;">🔴 Ocupado:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sOcupado)}</span></div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#fbbf24; font-weight:700;">🟠 Incidencia:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sIncidencia)}</span></div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#94a3b8; font-weight:700;">⚫ Fuera App:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sFuera)}</span></div>

        <div style="display:flex; justify-content:space-between; border-top:1px solid #334155; padding-top:6px; margin-top:6px;">
          <span style="font-size:12px; color:#38bdf8; font-weight:800;">💼 Horas APP:</span>
          <span style="font-size:12px; color:#38bdf8; font-weight:900;">${formatT(horasApp)}</span>
        </div>
        <div style="display:flex; justify-content:space-between; margin-top:4px;">
          <span style="font-size:12px; color:#e2e8f0; font-weight:800;">⏱️ Total Jornada:</span>
          <span style="font-size:12px; color:#e2e8f0; font-weight:900;">${formatT(jornadaTotal)}</span>
        </div>
        
        <div style="display:flex; justify-content:space-between; margin-top:6px; padding-top:6px; border-top:1px dashed #334155;">
          <span style="font-size:12px; color:#c084fc; font-weight:800;">🟣 Descanso:</span>
          <span style="font-size:12px; color:#c084fc; font-weight:900;">${formatT(sDescanso)}</span>
        </div>
      </div>

      <div style="font-size:14px;font-weight:900;color:#fff;text-align:center;margin-bottom:12px;">CAMBIAR ESTADO</div>
      
      <button onclick="cambiarEstadoApp('libre')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#10b981;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(16,185,129,0.3);">🟢 LIBRE (APP ON)</button>
      <button onclick="cambiarEstadoApp('ocupado')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#ef4444;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(239,68,68,0.3);">🔴 OCUPADO (Cliente)</button>
      <button onclick="cambiarEstadoApp('incidencia')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#f59e0b;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(245,158,11,0.3);">🟠 INCIDENCIA (Repostar)</button>
      <button onclick="cambiarEstadoApp('descanso')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#a855f7;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(168,85,247,0.3);">🟣 DESCANSO (Pausa)</button>
      <button onclick="cambiarEstadoApp('fuera')" style="width:100%;padding:14px;margin-bottom:16px;border-radius:10px;border:none;background:#475569;color:#fff;font-weight:900;font-size:15px;cursor:pointer;">⚫ FUERA DE LA APP (Extras)</button>

      <div style="border-top: 1px solid #334155; padding-top: 16px; margin-top: 8px;">
        <div style="font-size:11px; color:#64748b; font-weight:800; text-align:center; margin-bottom:8px;">CONTROL DE RASTREO GPS</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
          <button onclick="iniciarGeolocalizacion(); cerrarMenuEstado();" ${gpsOn ? 'disabled' : ''} style="width:100%; padding:12px; border-radius:10px; font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center; gap:6px; ${btnIniciarStyle}">▶ INICIAR</button>
          <button onclick="detenerGeolocalizacion(); cerrarMenuEstado();" ${!gpsOn ? 'disabled' : ''} style="width:100%; padding:12px; border-radius:10px; font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center; gap:6px; ${btnDetenerStyle}">⏹ DETENER</button>
        </div>
      </div>

      <div style="border-top: 1px solid #334155; padding-top: 16px; margin-top: 12px;">
        <button onclick="finalizarJornadaCompleta()" style="width:100%; padding:14px; border-radius:10px; border:none; background:linear-gradient(135deg,#dc2626,#991b1b); color:#fff; font-weight:900; font-size:15px; cursor:pointer; box-shadow:0 4px 10px rgba(220,38,38,0.4); display:flex; align-items:center; justify-content:center; gap:8px;">
          🏁 FINALIZAR JORNADA
        </button>
      </div>

    </div>
  `;

  overlay.style.display = "block";
  setTimeout(() => { overlay.style.opacity = "1"; drawer.style.transform = "translateX(0)"; }, 10);
}

function cerrarMenuEstado() {
  const drawer = document.getElementById("drawerEstado");
  const overlay = document.getElementById("overlayEstado");
  if (drawer && overlay) {
    drawer.style.transform = "translateX(-100%)";
    overlay.style.opacity = "0";
    setTimeout(() => { overlay.style.display = "none"; }, 300);
  }
}


/* ==================== CORREGIR TIEMPOS DE HOY ====================
   Por si los contadores se pierden (p. ej. memoria llena): se ponen a mano los totales
   de hoy. El tramo en curso sigue contando encima. */
function abrirCorregirTiemposHoy(){
  const T = tiemposHoy();
  const v = sg => ({ h: Math.floor(sg / 3600), m: Math.floor((sg % 3600) / 60) });
  const filas = [["libre","🟢 Libre",T.libre],["ocupado","🔴 Ocupado",T.ocupado],["incidencia","🟠 Incidencia",T.incidencia],["fuera","⚫ Fuera App",T.fuera],["descanso","🟣 Descanso",T.descanso]];
  const inp = "width:56px;font-size:18px;font-weight:900;padding:6px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#fff;text-align:center";
  const prev = document.getElementById("modalCorregirTiempos"); if (prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalCorregirTiempos";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:18px;max-width:360px;width:100%;border:1px solid #334155">
    <div style="font-size:16px;font-weight:900;color:#fff;text-align:center;margin-bottom:4px">✏️ Corregir tiempos de hoy</div>
    <div style="font-size:11px;color:#94a3b8;text-align:center;margin-bottom:12px">Pon el total de hoy de cada estado (horas y minutos).</div>
    ${filas.map(([k, n, sg]) => { const x = v(sg); return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px"><span style="flex:1;color:#e2e8f0;font-weight:800;font-size:13px">${n}</span><input id="corrH_${k}" type="number" inputmode="numeric" min="0" max="23" value="${x.h}" style="${inp}"><span style="color:#94a3b8">h</span><input id="corrM_${k}" type="number" inputmode="numeric" min="0" max="59" value="${x.m}" style="${inp}"><span style="color:#94a3b8">m</span></div>`; }).join("")}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin:12px 0 8px;border-top:1px solid #334155;padding-top:10px"><span style="flex:1;color:#e2e8f0;font-weight:800;font-size:13px">📍 Viajes</span><input id="corrViajes" type="number" inputmode="numeric" min="0" value="${typeof contarViajesDia === 'function' ? contarViajesDia(fechaLocalStr()) : 0}" style="${inp}"></div>
    <button type="button" onclick="guardarCorregirTiemposHoy()" style="width:100%;background:#16a34a;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:900;font-size:14px;cursor:pointer;margin-top:6px">💾 Guardar</button>
    <button type="button" onclick="document.getElementById('modalCorregirTiempos').remove()" style="width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:800;font-size:13px;cursor:pointer;margin-top:8px">Cancelar</button>
  </div>`;
  document.body.appendChild(m);
}

function guardarCorregirTiemposHoy(){
  const hoy = fechaLocalStr();
  const leer = k => {
    const h = parseInt((document.getElementById("corrH_" + k) || {}).value) || 0;
    const mi = parseInt((document.getElementById("corrM_" + k) || {}).value) || 0;
    // El tramo en curso se suma solo: lo guardado es el total menos ese tramo
    const tramo = (estadoApp === k) ? segundosTramoActual() : 0;
    return Math.max(0, Math.max(0, h) * 3600 + Math.max(0, mi) * 60 - tramo);
  };
  segundosLibreHoy = leer("libre"); segundosOcupadoHoy = leer("ocupado"); segundosIncidenciaHoy = leer("incidencia");
  segundosFueraHoy = leer("fuera"); segundosDescansoHoy = leer("descanso");
  safeStorage.set("uberCambioTiempoLibre_" + hoy, segundosLibreHoy);
  safeStorage.set("uberCambioTiempoOcupado_" + hoy, segundosOcupadoHoy);
  safeStorage.set("uberCambioTiempoIncidencia_" + hoy, segundosIncidenciaHoy);
  safeStorage.set("uberCambioTiempoDescanso_" + hoy, segundosDescansoHoy);
  safeStorage.set("uberCambioTiempoFuera_" + hoy, segundosFueraHoy);
  const viajes = parseInt((document.getElementById("corrViajes") || {}).value);
  if (!isNaN(viajes) && viajes >= 0) safeStorage.set("uberCambioViajes_" + hoy, String(viajes));
  // El historial guarda el máximo: se reescribe la entrada de hoy con lo corregido
  try {
    const h = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]");
    const i = Array.isArray(h) ? h.findIndex(x => x && x.fecha === hoy) : -1;
    if (i >= 0) { h.splice(i, 1); safeStorage.set("uberCambioHistorialJornadas", JSON.stringify(h)); }
  } catch(e){}
  if (typeof guardarJornadaEnHistorial === "function") guardarJornadaEnHistorial();
  const mo = document.getElementById("modalCorregirTiempos"); if (mo) mo.remove();
  if (typeof renderResumenJornada === "function") renderResumenJornada();
  if (typeof actualizarBotonCochePrincipal === "function") actualizarBotonCochePrincipal();
  abrirMenuEstado();
  if (typeof mostrarToast === "function") mostrarToast("✅ Tiempos de hoy corregidos");
}
