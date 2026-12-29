/* ==================== VARIABLES GLOBALES DEL CALENDARIO ==================== */
let diasAnioVista = new Date().getFullYear();
let diasMesVista = new Date().getMonth();
let festivoModalFecha = null;
let vacCalAnio = new Date().getFullYear();
let vacCalMes = new Date().getMonth();
let vacCalInicio = null;
let vacCalFin = null;

/* ==================== UTILIDADES DE FECHAS Y ESTADOS ==================== */
function fechaCaducidad(festivo){
  const fecha = (typeof festivo === "string") ? festivo : festivo.fecha;
  const p = fecha.split("-");
  const d = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2]));

  const enVac = diasPersonales.find(x => x.fecha === fecha && x.tipo === "vacacion");
  if(enVac) return null;

  // Festivo en día de libranza: caduca como las vacaciones, el último día de febrero del año siguiente.
  // Se puede solicitar cualquier día hasta entonces (no tiene el plazo de 2 meses de los trabajados).
  if(esDiaNoTrabajado(fecha)){
    return vacFinPlazo(parseInt(p[0]));
  }
  return sumarMesesExacto(d, 2);
}

/* ---- VACACIONES: las de un año se pueden gastar hasta el último día de febrero del año siguiente ---- */
function vacFinPlazo(anio){ return new Date(anio + 1, 2, 0, 23, 59, 59); } // día 0 de marzo = último de febrero
function vacAsignadas(anio){ return parseInt(diasVacacionesAsignados[String(anio)]) || 0; }
function vacDiasQueCuentan(anio){
  return diasPersonales.filter(d => d.tipo === "vacacion" && !d.noCuenta && parseInt(d.fecha.slice(0,4)) === anio).map(d => d.fecha);
}
// Días cogidos en enero-febrero de "anio" que se descuentan de lo que sobró del año anterior
// Cuando el año anterior se archiva, lo descontado queda fijado aquí para no perderlo
function vacDescontadosFijos(){ try { return JSON.parse(safeStorage.get("uberCambioVacDescontadasAnterior") || "{}") || {}; } catch(e){ return {}; } }
function vacDescontadosDelAnterior(anio, prof){
  prof = prof || 0;
  const fijos = vacDescontadosFijos();
  if(fijos[String(anio)] !== undefined) return parseInt(fijos[String(anio)]) || 0;
  if(prof > 5) return 0;
  const asigPrev = vacAsignadas(anio - 1);
  if(!asigPrev) return 0;
  const netosPrev = vacDiasQueCuentan(anio - 1).length - vacDescontadosDelAnterior(anio - 1, prof + 1);
  const sobrantePrev = Math.max(0, asigPrev - netosPrev);
  const eneFeb = vacDiasQueCuentan(anio).filter(f => f.slice(5,7) <= "02").length;
  return Math.min(eneFeb, sobrantePrev);
}
function vacResumen(anio){
  const asignadas = vacAsignadas(anio);
  const propios = vacDiasQueCuentan(anio).length;
  const deAnterior = vacDescontadosDelAnterior(anio);      // días de este año que gastan las del año anterior
  const delSiguiente = vacDescontadosDelAnterior(anio + 1); // días de ene-feb del año siguiente que gastan las de este
  const usadas = propios - deAnterior + delSiguiente;
  const plazo = vacFinPlazo(anio);
  return { asignadas, usadas, restantes: asignadas - usadas, deAnterior, delSiguiente, plazo, caducado: new Date() > plazo };
}

/** Día de la semana del festivo y si es tu día libre (decide qué regla de caducidad lleva). */
function diaSemanaFestivo(fecha){
  const p = fecha.split("-"), d = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2]));
  const nombre = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"][d.getDay()];
  return { nombre, libre: esDiaNoTrabajado(fecha) };
}
function etiquetaDiaFestivo(fecha){
  const x = diaSemanaFestivo(fecha);
  return x.libre ? `<span style="color:#22d3ee">${x.nombre} · tu día libre</span>` : `${x.nombre} · día de trabajo`;
}

function diasHastaCaducar(festivo){
  const cad = fechaCaducidad(festivo);
  if(cad === null) return Infinity;
  const ahora = new Date();
  ahora.setHours(0,0,0,0);
  cad.setHours(0,0,0,0);
  return Math.ceil((cad - ahora) / (1000*60*60*24));
}

/** Último día que se puede elegir para disfrutarlo: el mismo día que caduca.
    Libranza: hasta el último día de febrero del año siguiente (como las vacaciones). */
function fechaMaximaDisfrute(festivo){
  const cad = fechaCaducidad(festivo);
  if(!cad) return null;
  return cad;
}

function fechaMinimaSolicitud(fechaFestivo){
  const p = fechaFestivo.split("-");
  const d = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2]));
  d.setDate(d.getDate() + 1);
  return d;
}

function puedeSolicitarseHoy(festivo){
  // 👇 SI ES UN DÍA DE LIBRANZA (NO TRABAJADO), SE PUEDE PEDIR YA MISMO
  if(!festivo.trabajado) return true;

  const minima = fechaMinimaSolicitud(festivo.fecha);
  const hoy = new Date();
  hoy.setHours(0,0,0,0);
  minima.setHours(0,0,0,0);
  return hoy >= minima;
}

function estadoFestivo(f){
  const enVac = diasPersonales.find(x => x.fecha === f.fecha && x.tipo === "vacacion");
  if(enVac) return "vacaciones";

  if(!f.trabajado) return "libre";
  if(f.sacrificado) return "sacrificado";

  if(f.solicitado){
    if(!f.aprobado) return "solicitado";
    if(f.fechaDisfrute){
      const hoyStr = fechaLocalStr();
      if(f.fechaDisfrute < hoyStr) return "completado";
    }
    return "aprobado";
  }

  const hoy = new Date();
  hoy.setHours(0,0,0,0);
  const p = f.fecha.split("-");
  const fechaFest = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2]));
  if(fechaFest > hoy) return "futuro";

  const d = diasHastaCaducar(f);
  if(d === Infinity) return "vacaciones";
  if(d < 0) return "caducado";
  if(d <= 15) return "porCaducar";
  return "acumulado";
}

function colorEstadoFestivo(estado){
  const c = {
    solicitado:"#ec4899", aprobado:"#4ade80", completado:"#94a3b8",
    acumulado:"#38bdf8", porCaducar:"#fbbf24", caducado:"#ef4444",
    libre:"#fb923c", sacrificado:"#78350f", futuro:"#fcd34d", vacaciones:"#22d3ee"
  };
  return c[estado] || "#64748b";
}

function nombreEstado(est){
  const n = {
    solicitado:"Solicitado", aprobado:"Aprobado", completado:"Completado",
    acumulado:"Acumulado", porCaducar:"Por caducar", caducado:"Caducado",
    libre:"No trabajado", sacrificado:"Sacrificado", futuro:"Aún no trabajado",
    vacaciones:"En vacaciones"
  };
  return n[est] || est;
}

function estaPendiente(f){
  const enVac = diasPersonales.find(x => x.fecha === f.fecha && x.tipo === "vacacion");
  if(enVac) return false;
  // Solicitado con el día de disfrute aún por llegar: pendiente aunque sea de libranza
  // (para no archivarlo al cambiar de año)
  if(f.solicitado && f.fechaDisfrute && !f.sacrificado && f.fechaDisfrute >= fechaLocalStr()) return true;
  if(!f.trabajado) return false;
  if(f.sacrificado) return false;
  if(!f.solicitado){
    const d = diasHastaCaducar(f);
    return d !== Infinity && d >= 0;
  }
  if(!f.fechaDisfrute) return true;
  const hoyStr = fechaLocalStr();
  return f.fechaDisfrute >= hoyStr;
}

function archivarAniosAntiguos(){
  const anioActual = new Date().getFullYear();
  const porAnio = {};
  festivos.forEach(f => {
    const a = parseInt(f.fecha.slice(0,4));
    if(!porAnio[a]) porAnio[a] = [];
    porAnio[a].push(f);
  });

  const aniosABorrar = [];
  Object.keys(porAnio).forEach(aStr => {
    const a = parseInt(aStr);
    if(a >= anioActual) return;
    // Sus vacaciones se pueden gastar hasta fin de febrero del año siguiente: no archivar antes
    if(new Date() <= vacFinPlazo(a)) return;
    const lista = porAnio[a];
    const pendientes = lista.filter(estaPendiente);
    if(pendientes.length === 0) aniosABorrar.push(a);
  });

  if(aniosABorrar.length === 0) return false;

  // Antes de borrar un año, fijamos cuántos días de ene-feb del siguiente se gastaron de él
  const fijos = vacDescontadosFijos();
  aniosABorrar.forEach(a => { if(fijos[String(a + 1)] === undefined) fijos[String(a + 1)] = vacDescontadosDelAnterior(a + 1); });
  safeStorage.set("uberCambioVacDescontadasAnterior", JSON.stringify(fijos));

  festivos = festivos.filter(f => !aniosABorrar.includes(parseInt(f.fecha.slice(0,4))));
  saveFestivos();

  diasPersonales = diasPersonales.filter(d => !aniosABorrar.includes(parseInt(d.fecha.slice(0,4))));
  saveDiasPersonales();

  let cambiosVac = false;
  aniosABorrar.forEach(a => {
    if(diasVacacionesAsignados[String(a)] !== undefined){
      delete diasVacacionesAsignados[String(a)];
      cambiosVac = true;
    }
  });
  if(cambiosVac) saveVacacionesAsignados();

  return true;
}

/* ==================== CÁLCULO DEL LÍMITE DE DEPÓSITO ==================== */
function calcularLimiteDepositoReal(proxReset) {
  let limite = new Date(proxReset.getTime());
  let seguridad = 15;

  while (seguridad > 0) {
    const fechaStr = fechaLocalStr(limite);
    const esLibre = esDiaNoTrabajado(fechaStr);
    const enVac = diasPersonales.find(d => d.fecha === fechaStr && d.tipo === "vacacion");
    const esDisfrute = festivos.find(f => f.fechaDisfrute === fechaStr && f.solicitado);
    const esFestivoLibre = festivos.find(f => f.fecha === fechaStr && !f.trabajado);

    if (!esLibre && !enVac && !esDisfrute && !esFestivoLibre) {
      break; 
    }
    limite.setDate(limite.getDate() - 1);
    seguridad--;
  }

  limite.setHours(10, 0, 0, 0);
  return limite;
}
