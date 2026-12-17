/* ==================== TIEMPO DE JORNADA ====================
   Todas las cuentas de tiempo de la jornada en un solo sitio. La tarjeta, el menú
   de estado, el resumen, el historial y los avisos usan estas funciones, así que
   siempre dan los mismos números.

   Cómo se guarda el tiempo:
   - uberCambioTiempo{Libre,Ocupado,Incidencia,Descanso,Fuera}_<fecha> (y las
     variables segundosXHoy de jornada.js) llevan SOLO los tramos ya terminados.
   - El tramo en curso se calcula siempre desde tiempoInicioEstado.
   Se carga antes que jornada.js; las variables de estado (estadoApp,
   tiempoInicioEstado, segundosXHoy) están declaradas allí.
   =========================================================== */

const LIMITE_SIN_DESCANSO_SEG = 6 * 3600;   // 6 h de trabajo efectivo (Libre + Ocupado) sin descansar
const DESCANSO_MINIMO_SEG = 30 * 60;        // descanso obligatorio
const DESCANSO_TOLERANCIA_SEG = 30;         // salir unos segundos antes de los 30 min también vale
const AVISO_DESCANSO_ANTES_SEG = 15 * 60;   // el aviso de descanso salta 15 min antes de las 6 h
const AVISO_PLEGAR_ANTES_SEG = 15 * 60;     // el aviso de fin de jornada salta 15 min antes de plegar

/** ¿Hay jornada en marcha? Sin coche asignado no hay jornada y no cuenta el tiempo. */
function jornadaEnMarcha() {
  return estadoApp !== 'offline' && typeof cocheActual !== 'undefined' && !!cocheActual;
}

/** Segundos que llevas en el estado actual (0 si no hay jornada en marcha). */
function segundosTramoActual() {
  if (!jornadaEnMarcha()) return 0;
  return Math.max(0, Math.floor((Date.now() - tiempoInicioEstado) / 1000));
}

/**
 * Tiempos de hoy por estado, incluido el tramo en curso.
 * efectivo = Libre + Ocupado (horas de app) · total = efectivo + Incidencia + Fuera (jornada; el descanso no cuenta)
 */
function tiemposHoy() {
  const t = {
    libre: segundosLibreHoy, ocupado: segundosOcupadoHoy, incidencia: segundosIncidenciaHoy,
    descanso: segundosDescansoHoy, fuera: segundosFueraHoy
  };
  const tramo = segundosTramoActual();
  if (t[estadoApp] !== undefined) t[estadoApp] += tramo;
  t.tramo = tramo;
  t.efectivo = t.libre + t.ocupado;
  t.total = t.efectivo + t.incidencia + t.fuera;
  return t;
}

/** Tiempo efectivo que llevabas al acabar el último descanso válido de hoy (0 si no has descansado). */
function efectivoAlUltimoDescanso() {
  return parseInt(safeStorage.get("uberCambioEfectivoTrasDescanso_" + fechaLocalStr())) || 0;
}

/** Descanso total de hoy en el momento del último descanso completo. */
function descansoBaseHoy() {
  return parseInt(safeStorage.get("uberCambioDescansoTrasUltimoCompleto_" + fechaLocalStr())) || 0;
}

/** Descanso acumulado desde el último descanso completo (los tramos cortos se van sumando). */
function descansoAcumuladoSeg(segsTramoActual) {
  return Math.max(0, segundosDescansoHoy + (segsTramoActual || 0) - descansoBaseHoy());
}

/** ¿El descanso hecho (ya sumado a segundosDescansoHoy) llega a los 30 min? */
function descansoCompletoAlSalir() {
  return descansoAcumuladoSeg(0) >= DESCANSO_MINIMO_SEG - DESCANSO_TOLERANCIA_SEG;
}

/** Segundos de descanso que faltan mientras estás en Descanso (≤ tolerancia = completado). */
function restanteDescansoEnCurso() {
  return DESCANSO_MINIMO_SEG - descansoAcumuladoSeg(estadoApp === 'descanso' ? segundosTramoActual() : 0);
}

/** Hora de plegar configurada, en segundos de jornada (por defecto 6h 30m). */
function segundosHoraPlegar() {
  const [hh, mm] = (safeStorage.get("uberCambioAvisoFinJornada") || "06:30").split(":").map(Number);
  return (hh || 0) * 3600 + (mm || 0) * 60;
}

/** Segundos que faltan para las 6 h sin descanso (se reinicia tras cada descanso completo). */
function restanteParaDescanso(t) {
  t = t || tiemposHoy();
  return LIMITE_SIN_DESCANSO_SEG - (t.efectivo - efectivoAlUltimoDescanso());
}

/** Segundos que faltan para la hora de plegar. */
function restanteParaPlegar(t) {
  t = t || tiemposHoy();
  return segundosHoraPlegar() - t.total;
}

/** "2h 05m" → formato corto usado en la app ("2h 5m"). */
function formatoHM(segs) {
  segs = Math.max(0, segs || 0);
  return `${Math.floor(segs / 3600)}h ${Math.floor((segs % 3600) / 60)}m`;
}
