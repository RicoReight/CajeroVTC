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
        <div style="font-size:11px; color:#94a3b8; font-weight:800; text-align:center; margin-bottom:8px;">RESUMEN DE HOY</div>
        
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
