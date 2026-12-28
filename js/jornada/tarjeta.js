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
  const ETIQUETAS = { libre: "LIBRE", ocupado: "OCUPADO", incidencia: "INCIDENCIA", descanso: "DESCANSO" };
  const texto = ETIQUETAS[estadoApp] || "FUERA APP";
  const claseEstado = ETIQUETAS[estadoApp] ? estadoApp : "fuera";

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
  // Franja de estado: toca (o desliza desde el borde izquierdo) para cambiar de estado
  let franja;
  if (estadoApp === 'descanso') {
    franja = `<div class="status descanso" onclick="abrirMenuEstado()"><span class="pill">${texto}</span><span class="clock">${crono}</span>
      <div class="dtx">${txtDescanso === "Completado" ? "Descanso completado" : txtDescanso}</div></div>`;
  } else if (!trabajandoHoy) {
    const t = sinEmoji(textoSinJornada || "");
    const esFest = /Festivo/.test(t), esVac = /Vacaciones|personal|empresa|descanso/i.test(t);
    const pill = esFest ? "FESTIVO" : (diaLibre ? "DÍA LIBRE" : (T.total > 0 ? "TERMINADA" : "HOY"));
    franja = `<div class="status ${esFest ? "fest" : (esVac || T.total > 0 ? "" : "dia")}" onclick="abrirMenuEstado()"><span class="pill">${pill}</span><div class="dtx">${t}</div></div>`;
  } else {
    franja = `<div class="status ${claseEstado}" onclick="abrirMenuEstado()"><span class="pill">${texto}</span><span class="clock">${crono}</span>
      <div class="meta">Descanso <b>${txtDescanso}</b><br>Plegar <b>${txtFin}</b></div></div>`;
  }
  return franja + `<div class="status-pie"><span>${ico("route")} ${kmsHoy} km</span><span>${ico("map-pin")} ${viajesHoy} viajes</span></div>`;
}
