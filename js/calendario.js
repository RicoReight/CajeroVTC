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

/** Línea de debajo del nombre en la lista: "Viernes · día de trabajo" o "Lunes · tu día libre" (en azul). */
function etiquetaDiaCorta(fecha){
  const x = diaSemanaFestivo(fecha), n = x.nombre.charAt(0).toUpperCase() + x.nombre.slice(1);
  return x.libre ? `<span class="fe-libre">${n} · tu día libre</span>` : `${n} · día de trabajo`;
}
/** Ficha de fecha de la lista (día grande + mes), con el color del estado; si es tu día libre, marco azul. */
function fichaFechaFestivo(fecha, color){
  const p = fecha.split("-"), mes = ["ENE","FEB","MAR","ABR","MAY","JUN","JUL","AGO","SEP","OCT","NOV","DIC"][parseInt(p[1]) - 1];
  const libre = esDiaNoTrabajado(fecha);
  return `<div class="fe-fecha${libre ? " libre" : ""}" style="--c:${color}"><b>${parseInt(p[2])}</b><small>${mes}</small></div>`;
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

/* ---------- Festivo de hoy y festivos que no se trabajaron ----------
   Un festivo en día de trabajo solo pasa a "acumulado" cuando acabas la jornada de ese día.
   Si el día pasa y no hiciste jornada en la app, se marca solo como "no trabajado"
   (solo desde 2027 y nunca si lo has marcado tú a mano). */
const FESTIVO_AUTO_DESDE = "2027-01-01";
function fechasConJornada(){
  try {
    const h = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]");
    return new Set((Array.isArray(h) ? h : []).map(x => x && x.fecha).filter(Boolean));
  } catch(e){ return new Set(); }
}
function revisarFestivosNoTrabajados(){
  const hoyStr = fechaLocalStr(), con = fechasConJornada();
  if(!con.size) return false;                         // sin historial no se decide nada
  const primera = [...con].sort()[0];
  let cambio = false;
  festivos.forEach(f => {
    if(!f.trabajado || f.confirmado || f.solicitado || f.sacrificado) return;
    if(f.fecha >= hoyStr || f.fecha < FESTIVO_AUTO_DESDE || f.fecha < primera) return;
    if(esDiaNoTrabajado(f.fecha)) return;              // libranza: no se trabaja y sí cuenta
    if(diasPersonales.some(d => d.fecha === f.fecha && d.tipo === "vacacion")) return;
    if(con.has(f.fecha)) return;                       // ese día hubo jornada: trabajado
    f.trabajado = false; f.autoNoTrabajado = true; cambio = true;
  });
  if(cambio) saveFestivos();
  return cambio;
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

  // Festivo hoy en día de trabajo: aún no cuenta hasta que acabes la jornada
  if(f.fecha === fechaLocalStr() && !esDiaNoTrabajado(f.fecha)){
    const enMarcha = (typeof jornadaEnMarcha === "function") && jornadaEnMarcha();
    if(enMarcha) return "hoyTrabajando";
    if(!fechasConJornada().has(f.fecha)) return "hoy";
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
    libre:"#fb923c", sacrificado:"#78350f", futuro:"#fcd34d", vacaciones:"#22d3ee",
    hoy:"#fcd34d", hoyTrabajando:"#2ee59d"
  };
  return c[estado] || "#64748b";
}

function nombreEstado(est){
  const n = {
    solicitado:"Solicitado", aprobado:"Aprobado", completado:"Completado",
    acumulado:"Acumulado", porCaducar:"Por caducar", caducado:"Caducado",
    libre:"No trabajado", sacrificado:"Sacrificado", futuro:"Próximo",
    vacaciones:"En vacaciones", hoy:"Hoy", hoyTrabajando:"Trabajando"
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

/* ---------- Resumen de cada año cuando se cierra (se borra del calendario) ---------- */
function cargarResumenesAnios(){ try { const r = JSON.parse(safeStorage.get("uberCambioResumenesAnios") || "[]"); return Array.isArray(r) ? r : []; } catch(e){ return []; } }
/** Jornadas del año sacadas del historial de jornadas: días, km, viajes, horas, efectivo y propinas. */
function resumenTrabajoAnio(a){
  let h = [];
  try { h = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]") || []; } catch(e){}
  const del = h.filter(x => x && x.fecha && parseInt(x.fecha.slice(0,4)) === a);
  if(!del.length) return null;
  const suma = (k) => del.reduce((t, x) => t + (parseFloat(x[k]) || 0), 0);
  return {
    dias: del.length, desde: del.map(x => x.fecha).sort()[0],
    km: Math.round(suma("kms")), viajes: Math.round(suma("viajes")),
    segJornada: suma("totalJornada"), segApp: suma("totalUberOn"),
    efectivo: Math.round(suma("efectivo")), propinas: Math.round(suma("propinas"))
  };
}

function resumenDeAnio(a){
  const lista = festivos.filter(f => parseInt(f.fecha.slice(0,4)) === a);
  const cuenta = (fn) => lista.filter(fn).length;
  const est = (f) => estadoFestivo(f);
  const v = vacResumen(a);
  return {
    anio: a, cerrado: fechaLocalStr(),
    festivos: lista.length,
    disfrutados: cuenta(f => est(f) === "completado"),
    sacrificados: cuenta(f => f.sacrificado),
    caducados: cuenta(f => est(f) === "caducado"),
    enVacaciones: cuenta(f => est(f) === "vacaciones"),
    noTrabajados: cuenta(f => !f.trabajado),
    rechazos: lista.reduce((t, f) => t + (f.rechazados || []).length, 0),
    vacAsignadas: v.asignadas, vacUsadas: Math.min(v.asignadas, v.usadas), vacPerdidas: Math.max(0, v.restantes),
    personales: diasPersonales.filter(d => parseInt(d.fecha.slice(0,4)) === a && (!d.tipo || d.tipo === "personal")).length,
    trabajo: resumenTrabajoAnio(a),
    empresa: diasPersonales.filter(d => parseInt(d.fecha.slice(0,4)) === a && d.tipo === "empresa").length
  };
}
function htmlResumenAnio(r){
  const fila = (icono, txt, val, col) => `<div class="sr"><span>${ico(icono)} ${txt}</span><b${col ? ` style="color:${col}"` : ""}>${val}</b></div>`;
  const t = r.trabajo, horas = (seg) => { const m = Math.round(seg / 60); return Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " min"; };
  const trabajo = t ? `<div class="lbl" style="margin:4px 0 6px">TRABAJO${t.desde.slice(5) !== "01-01" ? " · DESDE EL " + formatearFechaBonita(t.desde).split(" ")[0] : ""}</div>
    ${fila("calendar-check", "Jornadas", t.dias, "#2ee59d")}
    ${fila("route", "Kilómetros", t.km.toLocaleString("es-ES") + " km")}
    ${fila("map-pin", "Viajes", t.viajes.toLocaleString("es-ES"))}
    ${fila("clock", "Horas de jornada", horas(t.segJornada))}
    ${t.segApp ? fila("car", "Horas en la app (Libre + Ocupado)", horas(t.segApp)) : ""}
    ${fila("banknote", "Efectivo cobrado", moneyText(t.efectivo), "#2ee59d")}
    ${fila("hand-coins", "Propinas", moneyText(t.propinas), "#fbbf24")}
    ${t.dias ? fila("gauge", "Media por jornada", Math.round(t.km / t.dias) + " km · " + (t.viajes / t.dias).toFixed(1).replace(".", ",") + " viajes") : ""}
    <div style="height:8px"></div>` : "";
  return trabajo + `<div class="lbl" style="margin:4px 0 6px">FESTIVOS</div>
    ${fila("party-popper", "Festivos del año", r.festivos)}
    ${fila("circle-check", "Disfrutados", r.disfrutados, "#4ade80")}
    ${r.enVacaciones ? fila("tree-palm", "Cayeron en vacaciones", r.enVacaciones, "#22d3ee") : ""}
    ${r.noTrabajados ? fila("circle-dot", "No trabajados", r.noTrabajados) : ""}
    ${r.sacrificados ? fila("flame", "Sacrificados", r.sacrificados, "#fde68a") : ""}
    ${r.caducados ? fila("circle-x", "Caducados sin disfrutar", r.caducados, "#ef4444") : ""}
    ${r.rechazos ? fila("circle-x", "Días que te rechazaron", r.rechazos, "#ff5c5c") : ""}
    <div class="lbl" style="margin:12px 0 6px">VACACIONES Y DÍAS</div>
    ${fila("tree-palm", "Vacaciones usadas", r.vacUsadas + " / " + r.vacAsignadas, "#22d3ee")}
    ${r.vacPerdidas ? fila("circle-x", "Vacaciones que caducaron", r.vacPerdidas, "#ef4444") : ""}
    ${fila("user", "Días personales", r.personales + " / 2", "#a78bfa")}
    ${r.empresa ? fila("briefcase", "Días sin trabajar por la empresa", r.empresa, "#fb923c") : ""}`;
}
function verResumenAnio(anio){
  const r = cargarResumenesAnios().find(x => x.anio === anio); if(!r) return;
  uiVentana("modalResumenAnio", `<h3>Resumen de ${r.anio}</h3><div class="sub">Año cerrado el ${formatearFechaBonita(r.cerrado)}: ya estaba todo completado o caducado</div>
    ${htmlResumenAnio(r)}
    <div class="cta"><button type="button" class="btn p ancho" onclick="uiCerrar('modalResumenAnio')">Vale</button></div>`);
}
function mostrarResumenesPendientes(){
  let pend = [];
  try { pend = JSON.parse(safeStorage.get("uberCambioResumenPendiente") || "[]") || []; } catch(e){}
  if(!pend.length) return;
  safeStorage.set("uberCambioResumenPendiente", "[]");
  verResumenAnio(pend[0]);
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

  // Antes de borrar el año se guarda su resumen (y se enseña una vez)
  try {
    const res = cargarResumenesAnios();
    aniosABorrar.forEach(a => { if(!res.some(r => r.anio === a)) res.push(resumenDeAnio(a)); });
    res.sort((x, y) => y.anio - x.anio);
    safeStorage.set("uberCambioResumenesAnios", JSON.stringify(res));
    safeStorage.set("uberCambioResumenPendiente", JSON.stringify(aniosABorrar));
    setTimeout(mostrarResumenesPendientes, 800);
  } catch(e){ console.warn("Resumen del año:", e); }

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
