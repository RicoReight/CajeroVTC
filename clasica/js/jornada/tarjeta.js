/* jornada/tarjeta.js — Tarjeta de la pantalla principal: estado, reloj, 'Faltan para…' y resumen del mapa. */

function renderResumenJornada() {
  const box = document.getElementById("resumenJornadaBox");
  if(!box) return;

  const hoy = fechaLocalStr();
  const kms = calcularKmsTotales(hoy);
  const viajes = contarViajesDia(hoy);
  
  const T = tiemposHoy();
  let sLibre = T.libre, sOcupado = T.ocupado, sIncidencia = T.incidencia, sDescanso = T.descanso, sFuera = T.fuera;

  const formatTime = (totalSegs) => {
    const h = Math.floor(totalSegs / 3600);
    const m = Math.floor((totalSegs % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const totalApp = sLibre + sOcupado;

  box.innerHTML = `
    <div style="background:#1e3a8a; border:1px solid #3b82f6; border-radius:20px; padding:6px 14px; display:inline-flex; align-items:center; gap:12px; box-shadow:0 2px 8px rgba(59,130,246,0.3);">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:14px;">🛣️</span>
        <span style="font-size:14px; font-weight:900; color:#fff; letter-spacing:0.5px;">${kms} km</span>
      </div>
      <div style="width:1px; height:16px; background:#3b82f6;"></div>
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:14px;">💼</span>
        <span style="font-size:14px; font-weight:900; color:#fff; letter-spacing:0.5px;">${formatTime(totalApp)}</span>
      </div>
      <div style="width:1px; height:16px; background:#3b82f6;"></div>
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:14px;">📍</span>
        <span style="font-size:14px; font-weight:900; color:#fff; letter-spacing:0.5px;">${viajes}</span>
      </div>
    </div>
  `;
}

// Qué tipo de día libre es una fecha según el calendario (null si es día de trabajo)
function tipoDiaLibre(fechaStr) {
  try {
    const personal = (typeof diasPersonales !== 'undefined' ? diasPersonales : []).find(d => d.fecha === fechaStr);
    if (personal) return personal.tipo === "vacacion" ? "🏖️ Vacaciones" : (personal.tipo === "empresa" ? "🏢 Sin trabajo (empresa)" : "🗓️ Día personal");
    const lista = (typeof festivos !== 'undefined' ? festivos : []);
    if (lista.find(f => f.fechaDisfrute === fechaStr && f.solicitado)) return "🎉 Festivo";
    const fest = lista.find(f => f.fecha === fechaStr);
    if (fest && !fest.trabajado) return "🎉 Festivo";
    if (typeof esDiaNoTrabajado === 'function' && esDiaNoTrabajado(fechaStr) && !fest) return "😴 Día de descanso";
  } catch (e) {}
  return null;
}

function obtenerBotonEstadoHTML() {
  let color = "#475569", texto = "⚫ FUERA APP", colorFondo = "linear-gradient(135deg, #334155, #1e293b)";
  if (estadoApp === 'libre') { texto = "🟢 LIBRE"; colorFondo = "linear-gradient(135deg, #10b981, #059669)"; }
  if (estadoApp === 'ocupado') { texto = "🔴 OCUPADO"; colorFondo = "linear-gradient(135deg, #ef4444, #dc2626)"; }
  if (estadoApp === 'incidencia') { texto = "🟠 INCIDENCIA"; colorFondo = "linear-gradient(135deg, #f59e0b, #d97706)"; }
  if (estadoApp === 'descanso') { texto = "🟣 DESCANSO"; colorFondo = "linear-gradient(135deg, #a855f7, #7e22ce)"; }

  let crono = "00:00";
  const tieneCoche = (typeof cocheActual !== 'undefined' && cocheActual);
  
  const T = tiemposHoy();
  const segsActuales = T.tramo;
  
  if (estadoApp !== 'offline' && tieneCoche) {
    const h = Math.floor(segsActuales / 3600).toString().padStart(2, '0');
    const m = Math.floor((segsActuales % 3600) / 60).toString().padStart(2, '0');
    crono = `${h}:${m}`; 
  }

  const hoy = fechaLocalStr();
  let txtDescanso = "Libre";
  let txtFin = "Libre";

  // Si estamos en descanso, calculamos la cuenta atrás
  {
    // Cálculo normal (también en Descanso: así "Faltan para plegar" sigue saliendo)
    const tiempoEfectivoHoy = T.efectivo;
    const totalJornadaHoy = T.total;

    if (tiempoEfectivoHoy === 0 && totalJornadaHoy === 0) {
      let esFestivoHoy = false;
      try {
        if (typeof festivos !== 'undefined' && Array.isArray(festivos)) {
          esFestivoHoy = festivos.some(f => f.fecha === hoy && f.trabajado);
        }
      } catch(e){}
      txtDescanso = esFestivoHoy ? "Festivo" : "Libre";
      txtFin = esFestivoHoy ? "Festivo" : "Libre";
    } else {
      const restante6h = restanteParaDescanso(T);
      txtDescanso = restante6h > 0 ? formatoHM(restante6h) : "Completado";

      const restanteFin = restanteParaPlegar(T);
      txtFin = restanteFin > 0 ? formatoHM(restanteFin) : "Finalizado";

      // Con la jornada terminada ya no tiene sentido contar para el descanso
      if (restanteFin <= 0) txtDescanso = "Finalizado";
    }
  }
  if (estadoApp === 'descanso') {
    // Cuenta atrás del descanso, sumando los tramos que ya hayas hecho
    const restanteDescanso = restanteDescansoEnCurso();
    txtDescanso = restanteDescanso > DESCANSO_TOLERANCIA_SEG ? `Te quedan ${Math.ceil(restanteDescanso / 60)}min` : "Completado";
  }

  const viajesHoy = (typeof contarViajesDia === 'function') ? contarViajesDia(hoy) : 0;
  const kmsHoy = (typeof calcularKmsTotales === 'function') ? calcularKmsTotales(hoy) : "0.0";

  // En días libres (descanso semanal, festivo, vacaciones) sin coche asignado,
  // en vez de los contadores se muestra qué día es.
  const diaLibre = tipoDiaLibre(hoy);
  const trabajandoHoy = (typeof cocheActual !== 'undefined' && cocheActual);
  // Sin jornada en marcha (sin coche): un texto que diga en qué punto del día estás
  let textoSinJornada = diaLibre;
  if (!trabajandoHoy && !diaLibre) {
    const horaTurno = (typeof cargarMiTurnoEmpresa === 'function' ? cargarMiTurnoEmpresa() : "09:00") || "09:00";
    const [th, tm] = horaTurno.split(":").map(Number);
    const ahoraD = new Date();
    const minutosAhora = ahoraD.getHours() * 60 + ahoraD.getMinutes();
    const festivoTrabajado = (typeof festivos !== 'undefined' && Array.isArray(festivos)) && festivos.some(f => f.fecha === hoy && f.trabajado);
    if (T.total > 0) textoSinJornada = "🏁 Jornada terminada";
    else if (festivoTrabajado) textoSinJornada = `🎉 Festivo trabajado · empiezas a las ${horaTurno}`;
    else if (minutosAhora < (th || 0) * 60 + (tm || 0)) textoSinJornada = `🕘 Hoy empiezas a las ${horaTurno}`;
    else textoSinJornada = "🚗 Esperando asignación de coche";
  }
  const filaContadores = (estadoApp === 'descanso')
    ? `      <div style="display: flex; justify-content: center; align-items: center; background: rgba(0,0,0,0.15); padding: 10px; border-radius: 8px;">
        <span style="font-size: 16px; color: #fff; font-weight: 900; letter-spacing: 0.5px;">${txtDescanso === "Completado" ? "✅ Descanso completado" : "☕ " + txtDescanso}</span>
      </div>`
    : (!trabajandoHoy)
    ? `      <div style="display: flex; justify-content: center; align-items: center; background: rgba(0,0,0,0.15); padding: 10px; border-radius: 8px;">
        <span style="font-size: 16px; color: #fff; font-weight: 900; letter-spacing: 0.5px;">${textoSinJornada}</span>
      </div>`
    : `      <div style="display: flex; justify-content: space-between; background: rgba(0,0,0,0.15); padding: 6px 10px; border-radius: 8px;">
        <div style="display:flex; flex-direction:column; align-items:flex-start;">
          <span style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: 700; text-transform: uppercase;">${estadoApp === 'descanso' ? 'Tiempo de descanso' : 'Faltan para descanso'}</span>
          <span style="font-size: 14px; color: #fff; font-weight: 900;">${txtDescanso}</span>
        </div>
        <div style="width: 1px; background: rgba(255,255,255,0.2); margin: 0 8px;"></div>
        <div style="display:flex; flex-direction:column; align-items:flex-end;">
          <span style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: 700; text-transform: uppercase;">Faltan para plegar</span>
          <span style="font-size: 14px; color: #fff; font-weight: 900;">${txtFin}</span>
        </div>
      </div>`;

  return `
    <div onclick="abrirMenuEstado()" style="width: 100%; background: ${colorFondo}; border: 1px solid rgba(255,255,255,0.2); border-radius: 12px; padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.3); transition: all 0.2s; min-width: 0;">
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
        <span style="font-size: 18px; font-weight: 900; color: #fff; letter-spacing: 0.5px; white-space: nowrap;">${texto}</span>
        <span style="font-size: 20px; font-weight: 900; color: #fff; font-variant-numeric: tabular-nums; background: rgba(0,0,0,0.25); padding: 4px 10px; border-radius: 10px;">${crono}</span>
      </div>
${filaContadores}
      <div style="font-size: 12px; color: #fff; font-weight: 700; display: flex; justify-content: space-between;">
        <span>🛣️ ${kmsHoy} km</span>
        <span>📍 ${viajesHoy} viajes</span>
      </div>
    </div>`;
}
