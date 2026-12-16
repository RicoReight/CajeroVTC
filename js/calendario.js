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

  if(esDiaNoTrabajado(fecha)){
    return new Date(parseInt(p[0]), 11, 31, 23, 59, 59);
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

function diasHastaCaducar(festivo){
  const cad = fechaCaducidad(festivo);
  if(cad === null) return Infinity;
  const ahora = new Date();
  ahora.setHours(0,0,0,0);
  cad.setHours(0,0,0,0);
  return Math.ceil((cad - ahora) / (1000*60*60*24));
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

/* ==================== AGRUPAR FECHAS (Para el nuevo diseño) ==================== */
function obtenerRangosFechas(fechas) {
  if (!fechas || fechas.length === 0) return [];
  const sorted = [...fechas].sort();
  const rangos = [];
  let inicio = sorted[0];
  let anterior = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const actual = sorted[i];
    const d1 = new Date(anterior);
    const d2 = new Date(actual);
    // Diferencia en días (añadimos 1 hora de margen por cambios de zona horaria)
    const diff = (d2 - d1) / (1000 * 60 * 60 * 24);
    
    if (diff > 0.9 && diff < 1.1) { // Son días consecutivos
      anterior = actual;
    } else {
      rangos.push({ inicio, fin: anterior });
      inicio = actual;
      anterior = actual;
    }
  }
  rangos.push({ inicio, fin: anterior });

  return rangos.map(r => {
    const p1 = r.inicio.split("-");
    const p2 = r.fin.split("-");
    let texto = "";
    if (r.inicio === r.fin) texto = `El ${p1[2]}/${p1[1]}`;
    else texto = `Del ${p1[2]}/${p1[1]} al ${p2[2]}/${p2[1]}`;
    
    const date1 = new Date(r.inicio);
    const date2 = new Date(r.fin);
    const dias = Math.round((date2 - date1) / (1000 * 60 * 60 * 24)) + 1;
    return { texto, dias };
  });
}

function renderDiasTrabajo(){
  const cont = document.getElementById("diasContenido");
  if(!cont) return;

  const anioActual = new Date().getFullYear();
  const anioSiguiente = anioActual + 1;
  const hoyStr = fechaLocalStr();

  const aniosBase = [anioActual, anioSiguiente];
  const aniosConPendientes = [];
  const aniosConFestivos = [...new Set(festivos.map(f => parseInt(f.fecha.slice(0,4))))];
  
  aniosConFestivos.forEach(a => {
    if(a >= anioActual) return;
    const lista = festivos.filter(f => parseInt(f.fecha.slice(0,4)) === a);
    if(lista.some(estaPendiente)) aniosConPendientes.push(a);
  });

  const aniosConPersonales = [...new Set(diasPersonales.map(d => parseInt(d.fecha.slice(0,4))))].filter(a => a >= anioActual);
  // El año anterior sigue visible mientras sus vacaciones no hayan caducado (hasta fin de febrero)
  const aniosConVacPendientes = (vacAsignadas(anioActual - 1) > 0 && new Date() <= vacFinPlazo(anioActual - 1)) ? [anioActual - 1] : [];
  const anios = [...new Set([...aniosBase, ...aniosConPendientes, ...aniosConPersonales, ...aniosConVacPendientes])].sort();

  if(!anios.includes(diasAnioVista)) diasAnioVista = anioActual;

  const festivosAnio = festivos.filter(f => parseInt(f.fecha.slice(0,4)) === diasAnioVista);

  const solicitados = festivosAnio.filter(f => estadoFestivo(f) === "solicitado").length;
  const aprobados   = festivosAnio.filter(f => estadoFestivo(f) === "aprobado").length;
  const completados = festivosAnio.filter(f => estadoFestivo(f) === "completado").length;
  const acumuladosTrab  = festivosAnio.filter(f => estadoFestivo(f) === "acumulado" && !esDiaNoTrabajado(f.fecha)).length;
  const acumuladosLibre = festivosAnio.filter(f => estadoFestivo(f) === "acumulado" &&  esDiaNoTrabajado(f.fecha)).length;
  const porCaducar  = festivosAnio.filter(f => estadoFestivo(f) === "porCaducar").length;

  const personalesAnio = diasPersonales.filter(d =>
    parseInt(d.fecha.slice(0,4)) === diasAnioVista && (!d.tipo || d.tipo === "personal")
  );
  const personalesRestantes = Math.max(0, 2 - personalesAnio.length);
  const vacacionesAnio = diasPersonales.filter(d =>
    parseInt(d.fecha.slice(0,4)) === diasAnioVista && d.tipo === "vacacion"
  );

  let html = "";

  // 1. BOTÓN MODO WEB (Oculto en PC por CSS)
  const btnTexto = modoWebActivo ? "🔴 DETENER MODO WEB" : "🌐 ACTIVAR MODO WEB (PC)";
  const btnBg = modoWebActivo ? "#7f1d1d" : "#0891b2";
  const ipDisplay = modoWebActivo ? "block" : "none";
  let ipHtml = "";
  if (modoWebActivo && servidorWeb) {
    let ipStr = "IP_DEL_MOVIL";
    if (servidorWeb.urls && servidorWeb.urls.length > 0) ipStr = servidorWeb.urls[0].split(':')[1].replace('//', '');
    else if (servidorWeb.url) ipStr = servidorWeb.url.split(':')[1].replace('//', '');
    ipHtml = `<div style="font-size:13px; color:#fff; margin-bottom:8px;">Abre esta dirección en el navegador de tu PC:</div><div style="font-size:22px; font-weight:900; color:#4ade80; letter-spacing:1px;">http://${ipStr}:8080</div>`;
  }

  html += `
    <div class="dias-modo-web" style="text-align:center; margin-bottom: 14px;">
      <div style="font-size:12px; color:#38bdf8; font-weight:900; margin-bottom:10px;">💻 GESTIÓN DESDE EL PC O TABLET</div>
      <button type="button" id="btnModoWeb" onclick="toggleModoWeb()" style="width:100%; background:${btnBg}; color:#fff; border:none; border-radius:10px; padding:12px; font-weight:800; font-size:14px; cursor:pointer;">
        ${btnTexto}
      </button>
      <div id="ipWebDisplay" style="display:${ipDisplay}; margin-top:14px; padding:12px; background:#0f172a; border:1px dashed #4ade80; border-radius:10px; line-height:1.5;">
        ${ipHtml}
      </div>
    </div>
  `;

  // 2. AÑOS
  html += `<div class="pc-anios" style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap">`;
  anios.forEach(a => {
    const act = a === diasAnioVista;
    const tienePend = aniosConPendientes.includes(a) && a < anioActual;
    html += `<button type="button" onclick="cambiarAnioVista(${a})"
      style="flex:1;min-width:70px;padding:10px;border-radius:10px;border:2px solid ${act?'#3b82f6':'#334155'};
             background:${act?'#1e40af':'#0f172a'};color:${act?'#fff':'#94a3b8'};
             font-weight:800;cursor:pointer;font-size:14px;position:relative">
      ${a}${tienePend ? '<span style="position:absolute;top:2px;right:6px;font-size:10px;color:#fbbf24">⚠</span>' : ''}
    </button>`;
  });
  html += `</div>`;

  // 3. ESTADÍSTICAS
  html += `
    <div class="pc-stats" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px">
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#f97316;font-weight:900">💼 TRABAJADOS</div>
        <div style="font-size:22px;font-weight:900;color:#f97316;margin-top:4px">${acumuladosTrab}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#22d3ee;font-weight:900">🏖️ LIBRANZA</div>
        <div style="font-size:22px;font-weight:900;color:#22d3ee;margin-top:4px">${acumuladosLibre}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#fbbf24;font-weight:900">🟡 CADUCAN</div>
        <div style="font-size:22px;font-weight:900;color:#fbbf24;margin-top:4px">${porCaducar}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#ec4899;font-weight:900">🟣 SOLICITADOS</div>
        <div style="font-size:22px;font-weight:900;color:#ec4899;margin-top:4px">${solicitados}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#4ade80;font-weight:900">🟢 APROBADOS</div>
        <div style="font-size:22px;font-weight:900;color:#4ade80;margin-top:4px">${aprobados}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#94a3b8;font-weight:900">⚪ COMPLETADOS</div>
        <div style="font-size:22px;font-weight:900;color:#94a3b8;margin-top:4px">${completados}</div>
      </div>
    </div>
  `;

  // 4. CALENDARIO
  const nombresMes = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  html += `
    <div class="pc-calendario" style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <button type="button" onclick="cambiarMesVista(-1)" style="background:#334155;color:#fff;border:none;width:36px;height:36px;border-radius:10px;font-size:18px;font-weight:900;cursor:pointer">◀</button>
        <div style="font-size:16px;font-weight:900;color:#38bdf8">${nombresMes[diasMesVista]} (${diasMesVista+1}) ${diasAnioVista}</div>
        <button type="button" onclick="cambiarMesVista(1)" style="background:#334155;color:#fff;border:none;width:36px;height:36px;border-radius:10px;font-size:18px;font-weight:900;cursor:pointer">▶</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:8px">
        ${["L","M","X","J","V","S","D"].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:900">${d}</div>`).join("")}
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">
        ${renderCalendarioMes()}
      </div>
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid #334155;font-size:11px;color:#94a3b8;">
        <div style="font-size:10px;color:#64748b;font-weight:900;letter-spacing:0.5px;margin-bottom:6px">📅 LEYENDA</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;">
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(56,189,248,0.7);border:2px solid #38bdf8"></div>Acumulado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(251,191,36,0.7);border:2px solid #fbbf24"></div>Por caducar</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(239,68,68,0.7);border:2px solid #ef4444"></div>Caducado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(236,72,153,0.7);border:2px solid #ec4899"></div>Solicitado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(74,222,128,0.7);border:2px solid #4ade80"></div>Aprobado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(148,163,184,0.7);border:2px solid #94a3b8"></div>Completado</div>
        </div>
      </div>
    </div>
  `;

  // 5. VACACIONES
  {
    const vr = vacResumen(diasAnioVista);
    const asignadas = vr.asignadas;
    const usadas = vr.usadas;
    const restantes = Math.max(0, asignadas - usadas);
    const pasadas = usadas > asignadas && asignadas > 0;
    const caducadas = vr.caducado && restantes > 0;
    const color = pasadas ? "#f87171" : (restantes === 0 && asignadas > 0 ? "#fbbf24" : "#22d3ee");
    const fmtPlazo = (d) => d.getDate() + " feb " + d.getFullYear();
    // Lo que sobró del año anterior y aún se puede gastar (hasta fin de febrero de este año)
    const vrPrev = vacResumen(diasAnioVista - 1);
    const pendientesPrev = (!vrPrev.caducado && vrPrev.asignadas > 0) ? Math.max(0, vrPrev.restantes) : 0;
    let htmlArrastreVac = "";
    if(pendientesPrev > 0){
      htmlArrastreVac += `<div style="margin-top:10px;background:#422006;border:1px solid #f59e0b;border-radius:8px;padding:8px 10px;font-size:12px;color:#fde68a;font-weight:700">📦 Te quedan <b>${pendientesPrev}</b> día${pendientesPrev!==1?"s":""} de ${diasAnioVista-1} · caducan el ${fmtPlazo(vrPrev.plazo)}</div>`;
    }
    if(vr.deAnterior > 0){
      htmlArrastreVac += `<div style="margin-top:6px;font-size:11px;color:#94a3b8">↪️ ${vr.deAnterior} día${vr.deAnterior!==1?"s":""} de ene-feb se descuentan de ${diasAnioVista-1}</div>`;
    }
    if(vr.delSiguiente > 0){
      htmlArrastreVac += `<div style="margin-top:6px;font-size:11px;color:#94a3b8">↪️ Incluye ${vr.delSiguiente} día${vr.delSiguiente!==1?"s":""} cogido${vr.delSiguiente!==1?"s":""} en ene-feb de ${diasAnioVista+1}</div>`;
    }
    if(asignadas > 0 && restantes > 0){
      htmlArrastreVac += `<div style="margin-top:6px;font-size:11px;color:${caducadas?"#f87171":"#94a3b8"}">${caducadas ? "❌ Caducaron el" : "⏳ Se pueden coger hasta el"} ${fmtPlazo(vr.plazo)}</div>`;
    }
    
    const fechasVac = vacacionesAnio.filter(d => !d.noCuenta).map(d => d.fecha);
    const rangosVac = obtenerRangosFechas(fechasVac);
    let htmlFechasVac = "";
    if (rangosVac.length > 0) {
      htmlFechasVac = `<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #164e63; display:flex; flex-direction:column; gap:6px;">`;
      htmlFechasVac += `<div style="font-size:10px; color:#22d3ee; font-weight:800; letter-spacing:0.5px;">📅 DÍAS COGIDOS</div>`;
      rangosVac.forEach(r => {
        htmlFechasVac += `<div style="display:flex; justify-content:space-between; background:#0f172a; padding:6px 8px; border-radius:6px;">
          <span style="font-size:12px; color:#fff; font-weight:700;">${r.texto}</span>
          <span style="font-size:12px; color:#22d3ee; font-weight:900;">${r.dias} ${r.dias===1?'día':'días'}</span>
        </div>`;
      });
      htmlFechasVac += `</div>`;
    }

    const sinDias = (restantes === 0 || asignadas === 0) && pendientesPrev === 0;
    const btnDisabled = sinDias ? "opacity:0.5; pointer-events:none;" : "";
    const btnDisAttr = sinDias ? "disabled" : "";

    html += `
      <div class="pc-vacaciones" style="background:#1e293b;border:1px solid #164e63;border-radius:12px;padding:14px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <div style="font-size:11px;color:#22d3ee;font-weight:900;letter-spacing:1px">🏖️ VACACIONES ${diasAnioVista}</div>
          <div style="display:flex;gap:6px">
            <button type="button" onclick="abrirModalDiasAsignados()"
              style="background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:6px;padding:4px 8px;font-weight:800;font-size:11px;cursor:pointer">
              ✏️ Asignados: ${asignadas}
            </button>
            <button type="button" onclick="abrirModalVacaciones()" style="background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:6px;padding:4px 8px;font-weight:800;font-size:11px;cursor:pointer; ${btnDisabled}" ${btnDisAttr}>+ Añadir</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <div>
            <div style="font-size:11px;color:#94a3b8;font-weight:700">USADAS</div>
            <div style="font-size:26px;font-weight:900;color:${color};line-height:1.1">${usadas}<span style="font-size:16px;color:#64748b">/${asignadas || "—"}</span></div>
          </div>
          <div style="text-align:right">
            <div style="font-size:11px;color:#94a3b8;font-weight:700">${pasadas ? "TE PASASTE" : (caducadas ? "CADUCADAS" : "TE QUEDAN")}</div>
            <div style="font-size:22px;font-weight:900;color:${pasadas || caducadas ? "#f87171" : "#4ade80"};line-height:1.1">
              ${pasadas ? "−" + (usadas - asignadas) : restantes}
            </div>
          </div>
        </div>
        ${htmlArrastreVac}
        ${htmlFechasVac}
      </div>
    `;
  }

  // 6. DÍAS PERSONALES
  {
    const fechasPer = personalesAnio.map(d => d.fecha);
    const rangosPer = obtenerRangosFechas(fechasPer);
    let htmlFechasPer = "";
    if (rangosPer.length > 0) {
      htmlFechasPer = `<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #334155; display:flex; flex-direction:column; gap:6px;">`;
      htmlFechasPer += `<div style="font-size:10px; color:#a78bfa; font-weight:800; letter-spacing:0.5px;">📅 DÍAS COGIDOS</div>`;
      rangosPer.forEach(r => {
        htmlFechasPer += `<div style="display:flex; justify-content:space-between; background:#0f172a; padding:6px 8px; border-radius:6px;">
          <span style="font-size:12px; color:#fff; font-weight:700;">${r.texto}</span>
          <span style="font-size:12px; color:#a78bfa; font-weight:900;">${r.dias} ${r.dias===1?'día':'días'}</span>
        </div>`;
      });
      htmlFechasPer += `</div>`;
    }

    const btnDisabledPer = (personalesRestantes === 0) ? "opacity:0.5; pointer-events:none;" : "";
    const btnDisAttrPer = (personalesRestantes === 0) ? "disabled" : "";

    html += `
      <div class="pc-personales" style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <div style="font-size:11px;color:#a78bfa;font-weight:900;letter-spacing:1px">👤 DÍAS PERSONALES ${diasAnioVista}</div>
          <button type="button" onclick="abrirModalDiaPersonal()" style="background:#0f172a;color:#a78bfa;border:1px solid #7c3aed;border-radius:6px;padding:4px 8px;font-weight:800;font-size:11px;cursor:pointer; ${btnDisabledPer}" ${btnDisAttrPer}>+ Añadir</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <div>
            <div style="font-size:11px;color:#94a3b8;font-weight:700">USADOS</div>
            <div style="font-size:26px;font-weight:900;color:#a78bfa;line-height:1.1">${personalesAnio.length}<span style="font-size:16px;color:#64748b">/2</span></div>
          </div>
          <div style="text-align:right">
            <div style="font-size:11px;color:#94a3b8;font-weight:700">TE QUEDAN</div>
            <div style="font-size:22px;font-weight:900;color:#a78bfa;line-height:1.1">${personalesRestantes}</div>
          </div>
        </div>
        ${htmlFechasPer}
      </div>
    `;
  }

  // 6b. DÍAS NO TRABAJADOS POR LA EMPRESA
  {
    const empresaAnio = diasPersonales.filter(d => d.tipo === "empresa" && parseInt(d.fecha.slice(0,4)) === diasAnioVista);
    if(empresaAnio.length > 0){
      html += `<div style="background:#1e293b;border:1px solid #9a3412;border-radius:12px;padding:14px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <div style="font-size:11px;color:#fb923c;font-weight:900;letter-spacing:1px">🏢 NO TRABAJADOS POR LA EMPRESA ${diasAnioVista}</div>
          <div style="font-size:16px;font-weight:900;color:#fb923c">${empresaAnio.length}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${empresaAnio.map(d => `<div onclick="abrirDiaEmpresa('${d.fecha}')" style="display:flex;justify-content:space-between;gap:10px;background:#0f172a;padding:8px;border-radius:6px;cursor:pointer">
            <span style="font-size:12px;color:#fff;font-weight:700;white-space:nowrap">${formatearFechaBonita(d.fecha)}</span>
            <span style="font-size:12px;color:#fdba74;text-align:right">${d.foto ? "📷 " : ""}${escapeHtmlEmpresa(d.nota || "Motivos de la empresa")}</span>
          </div>`).join("")}
        </div>
      </div>`;
    }
  }

  // 7. FESTIVOS
  html += `<div class="pc-festivos" style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;margin-bottom:14px">`;
  html += `<div style="font-size:12px;color:#94a3b8;font-weight:900;letter-spacing:1px;margin-bottom:10px">📅 FESTIVOS ${diasAnioVista}</div>`;

  if(festivosAnio.length === 0){
    html += `<div style="text-align:center;color:#64748b;font-size:13px;padding:14px">No hay festivos este año.</div>`;
  } else {
    html += `<div class="pc-festivos-list">`;
    festivosAnio.forEach(f => {
      const estaEnVacaciones = diasPersonales.find(d => d.fecha === f.fecha && d.tipo === "vacacion");
      const est = estadoFestivo(f);
      const col = estaEnVacaciones ? "#22d3ee" : colorEstadoFestivo(est);
      const dl = diasHastaCaducar(f);
      let txtDias = "";
      let txtDisfrute = "";

      if(est === "porCaducar") txtDias = `<span style="color:#fbbf24;font-weight:900;font-size:11px">${dl}d</span>`;
      else if(est === "caducado") txtDias = `<span style="color:#ef4444;font-weight:900;font-size:11px">caducado</span>`;
      else if(est === "acumulado") txtDias = `<span style="color:#64748b;font-weight:700;font-size:11px">${dl}d</span>`;

      if(f.solicitado && f.fechaDisfrute && !f.sacrificado){
        const disfrutado = f.fechaDisfrute < hoyStr;
        const icono = disfrutado ? '✓' : (f.aprobado ? '✅' : '⏳');
        const colorTxt = disfrutado ? '#64748b' : (f.aprobado ? '#4ade80' : '#ec4899');
        txtDisfrute = `<div style="font-size:10px;color:${colorTxt};margin-top:2px">${icono} Disfrute: ${formatearFechaBonita(f.fechaDisfrute)}</div>`;
      }
      if(f.sacrificado){
        txtDisfrute = `<div style="font-size:10px;color:#fde68a;margin-top:2px">🔥 Sacrificado</div>`;
      }

      html += `
        <div onclick="abrirModalFestivo('${f.fecha}')" style="display:flex;align-items:center;gap:10px;padding:10px;background:#0f172a;border-radius:10px;border:1px solid #1e293b;cursor:pointer">
          <div style="width:12px;height:12px;border-radius:50%;background:${col};flex-shrink:0"></div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;color:#fff;font-weight:700">${formatearFechaBonita(f.fecha)}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px">${f.nombre}</div>
            ${txtDisfrute}
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div style="font-size:10px;color:${col};font-weight:800;text-transform:uppercase">${estaEnVacaciones ? "🏖️ VACACIONES" : nombreEstado(est)}</div>
            ${txtDias}
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }
  html += `</div>`;

  // 8. BOTONES INFERIORES
  html += `
    <div class="pc-botones" style="display:flex;gap:8px;margin-bottom:14px">
      <button type="button" onclick="importarICS()" style="flex:1;background:#0e7490;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:13px;cursor:pointer">📥 Importar .ics</button>
      <button type="button" onclick="abrirModalFestivoNuevo()" style="flex:1;background:#334155;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:13px;cursor:pointer">+ Añadir festivo</button>
    </div>
  `;

  html += `<input type="file" id="icsInput" accept=".ics,text/calendar" style="display:none" onchange="onICSSeleccionado(event)">`;

  cont.innerHTML = html;
}

function renderCalendarioMes(){
  const primerDia = new Date(diasAnioVista, diasMesVista, 1);
  const totalDias = new Date(diasAnioVista, diasMesVista + 1, 0).getDate();
  const diaSemanaInicio = (primerDia.getDay() + 6) % 7;

  const hexToRgba = (hex, alpha) => {
    const h = hex.replace("#","");
    const r = parseInt(h.substring(0,2),16), g = parseInt(h.substring(2,4),16), b = parseInt(h.substring(4,6),16);
    return `rgba(${r},${g},${b},${alpha})`;
  };

  let html = "";
  for(let i = 0; i < diaSemanaInicio; i++) html += `<div style="aspect-ratio:1"></div>`;

  for(let d = 1; d <= totalDias; d++){
    const fechaStr = `${diasAnioVista}-${String(diasMesVista+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    
    const festivoOriginal = festivos.find(f => f.fecha === fechaStr);
    const festivoDisfrute = festivos.find(f => f.fechaDisfrute === fechaStr && f.solicitado);
    const festivo = festivoOriginal || festivoDisfrute;
    const diaPersonal = diasPersonales.find(f => f.fecha === fechaStr);

    let colorEstado = null, etiqueta = "";
    if(festivoOriginal && festivoOriginal.fechaDisfrute && (festivoOriginal.solicitado || festivoOriginal.aprobado)) {
      colorEstado = colorEstadoFestivo("solicitado");
    } else if(festivoDisfrute) {
      colorEstado = colorEstadoFestivo(estadoFestivo(festivoDisfrute));
      etiqueta = "DISF";
    } else if(diaPersonal){
      colorEstado = diaPersonal.tipo === "vacacion" ? "#22d3ee" : (diaPersonal.tipo === "empresa" ? "#fb923c" : "#a78bfa");
      etiqueta = diaPersonal.tipo === "vacacion" ? "VAC" : (diaPersonal.tipo === "empresa" ? "" : "PER");
    } else if(festivo){
      colorEstado = colorEstadoFestivo(estadoFestivo(festivo));
    }

    const hoy = new Date();
    const esHoy = (hoy.getFullYear() === diasAnioVista && hoy.getMonth() === diasMesVista && hoy.getDate() === d);

    let bg, border, colorNum, shadow, fontWeight;
    const esDiaLibre = esDiaNoTrabajado(fechaStr); // 👈 Comprobamos si es Lunes o Domingo

    if(colorEstado){
      bg = hexToRgba(colorEstado, 0.70);
      border = colorEstado;
      colorNum = "#fff";
      fontWeight = "900";
      shadow = "inset 0 0 0 1px rgba(0,0,0,0.2)";
    } else if(esDiaLibre) {
      // 👇 COLOR SUAVE PARA TUS DÍAS DE LIBRANZA 👇
      bg = "#1e293b";          // Fondo un poco más claro
      border = "#475569";      // Borde gris
      colorNum = "#94a3b8";    // Número más suave
      fontWeight = "800";
      shadow = "none";
    } else {
      bg = "#0f172a"; border = "#334155"; colorNum = "#cbd5e1"; fontWeight = "600"; shadow = "none";
    }

    if(esHoy){
      if(!colorEstado){ bg = "#1e3a8a"; border = "#3b82f6"; colorNum = "#fff"; }
      shadow = "0 0 0 3px rgba(59,130,246,0.7), inset 0 0 0 1px rgba(0,0,0,0.2)";
    }

    let click = "";
    if(festivoOriginal){
      if(festivoOriginal.fechaDisfrute && (festivoOriginal.solicitado || festivoOriginal.aprobado)){
        click = `onclick="irADiaDisfrute('${festivoOriginal.fechaDisfrute}')"`;
      } else {
        click = `onclick="abrirModalFestivo('${fechaStr}')"`;
      }
    } else if(festivoDisfrute){
      click = `onclick="abrirModalFestivo('${festivoDisfrute.fecha}')"`;
    } else if(diaPersonal){
      click = diaPersonal.tipo === "empresa"
        ? `onclick="abrirDiaEmpresa('${fechaStr}')"`
        : `onclick="borrarDiaPersonal('${fechaStr}')"`;
    } else if(!esDiaLibre){
      // Día normal de trabajo: se puede marcar como no trabajado por la empresa
      click = `onclick="abrirDiaEmpresa('${fechaStr}')"`;
    }

    html += `
      <div ${click} style="aspect-ratio:1;background:${bg};border:2px solid ${border};border-radius:8px;box-shadow:${shadow};display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px;position:relative;cursor:${colorEstado?'pointer':'default'};transition:transform 0.1s, background 0.15s;">
        <div style="font-size:13px;color:${colorNum};font-weight:${fontWeight};line-height:1;${(diaPersonal && diaPersonal.tipo === "empresa") ? "text-decoration:line-through;text-decoration-thickness:2px;" : ""}">${d}</div>
        ${etiqueta ? `<div style="font-size:7px;color:${colorEstado};font-weight:900;letter-spacing:0.3px;margin-top:2px;line-height:1;">${etiqueta}</div>` : ""}
      </div>
    `;
  }
  return html;
}

function irADiaDisfrute(fechaDisfrute) {
  if(!fechaDisfrute) return;
  const p = fechaDisfrute.split("-");
  diasAnioVista = parseInt(p[0]);
  diasMesVista = parseInt(p[1]) - 1;
  renderDiasTrabajo();
  mostrarToast("📅 Saltando al día de disfrute");
}

function cambiarAnioVista(a){
  // Al cambiar de año: el mes actual si es este año, si no enero
  const hoy = new Date();
  diasAnioVista = a;
  diasMesVista = (a === hoy.getFullYear()) ? hoy.getMonth() : 0;
  renderDiasTrabajo();
}
function cambiarMesVista(delta){
  diasMesVista += delta;
  if(diasMesVista < 0){ diasMesVista = 11; diasAnioVista--; }
  else if(diasMesVista > 11){ diasMesVista = 0; diasAnioVista++; }
  renderDiasTrabajo();
}

/* ==================== MODAL DE FESTIVO ==================== */
function abrirModalFestivo(fechaStr){
  const f = festivos.find(x => x.fecha === fechaStr);
  if(!f) return;
  festivoModalFecha = fechaStr;

  const prev = document.getElementById("modalFestivo");
  if(prev) prev.remove();

  const m = document.createElement("div");
  m.id = "modalFestivo";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";

  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155">
      <div style="font-size:16px;font-weight:900;color:#38bdf8;text-align:center;margin-bottom:4px">${formatearFechaBonita(f.fecha)}</div>
      <div style="font-size:13px;color:#94a3b8;text-align:center;margin-bottom:18px">${f.nombre}</div>

      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:8px">ESTADO</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
        <button type="button" onclick="setFestivoTrabajado(true)" style="padding:14px 8px;border-radius:10px;border:2px solid ${f.trabajado?'#22c55e':'#475569'};background:${f.trabajado?'linear-gradient(135deg,#14532d,#15803d)':'#0f172a'};color:${f.trabajado?'#4ade80':'#94a3b8'};font-weight:900;cursor:pointer;font-size:14px">✅ Trabajado</button>
        <button type="button" onclick="setFestivoTrabajado(false)" style="padding:14px 8px;border-radius:10px;border:2px solid ${!f.trabajado?'#64748b':'#475569'};background:${!f.trabajado?'#334155':'#0f172a'};color:${!f.trabajado?'#cbd5e1':'#94a3b8'};font-weight:900;cursor:pointer;font-size:14px">⚪ No trabajado</button>
      </div>

      ${f.trabajado ? `
        <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:8px">¿LO HAS SOLICITADO?</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
          <button type="button" onclick="setFestivoSolicitado(true)" style="padding:14px 8px;border-radius:10px;border:2px solid ${f.solicitado&&!f.sacrificado?'#ec4899':'#475569'};background:${f.solicitado&&!f.sacrificado?'linear-gradient(135deg,#831843,#be185d)':'#0f172a'};color:${f.solicitado&&!f.sacrificado?'#fbcfe8':'#94a3b8'};font-weight:900;cursor:pointer;font-size:14px">🌸 Sí</button>
          <button type="button" onclick="setFestivoSolicitado(false)" style="padding:14px 8px;border-radius:10px;border:2px solid ${!f.solicitado&&!f.sacrificado?'#fbbf24':'#475569'};background:${!f.solicitado&&!f.sacrificado?'#78350f':'#0f172a'};color:${!f.solicitado&&!f.sacrificado?'#fbbf24':'#94a3b8'};font-weight:900;cursor:pointer;font-size:14px">🟡 No</button>
        </div>

        ${f.solicitado && !f.sacrificado ? `
          <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:8px">APROBACIÓN DE LA EMPRESA</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px">
            <button type="button" onclick="setFestivoAprobado(true)" style="padding:14px 8px;border-radius:10px;border:2px solid ${f.aprobado?'#22c55e':'#475569'};background:${f.aprobado?'linear-gradient(135deg,#14532d,#15803d)':'#0f172a'};color:${f.aprobado?'#4ade80':'#94a3b8'};font-weight:900;cursor:pointer;font-size:14px">🟢 Aprobado</button>
            <button type="button" onclick="setFestivoAprobado(false)" style="padding:14px 8px;border-radius:10px;border:2px solid ${!f.aprobado?'#ec4899':'#475569'};background:${!f.aprobado?'#831843':'#0f172a'};color:${!f.aprobado?'#fbcfe8':'#94a3b8'};font-weight:900;cursor:pointer;font-size:14px">🌸 Pendiente</button>
          </div>
        ` : ""}

        <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:8px">O SACRIFICADO POR LA EMPRESA</div>
        <button type="button" onclick="setFestivoSacrificado(${!f.sacrificado})" style="width:100%;padding:14px 8px;border-radius:10px;border:2px solid ${f.sacrificado?'#78350f':'#475569'};background:${f.sacrificado?'linear-gradient(135deg,#451a03,#78350f)':'#0f172a'};color:${f.sacrificado?'#fde68a':'#94a3b8'};font-weight:900;cursor:pointer;font-size:14px;margin-bottom:16px">🔥 ${f.sacrificado ? "Sacrificado · pulsa para quitar" : "Marcar como sacrificado"}</button>

        ${f.sacrificado ? `<div style="background:#451a03;border:1px solid #78350f;border-radius:10px;padding:10px;margin-bottom:14px;font-size:12px;color:#fde68a;line-height:1.5;text-align:center">🔥 Este festivo fue <b>sacrificado</b> por la empresa<br>No cuenta como pendiente ni bloquea el año</div>` : ""}

        ${!f.sacrificado && f.solicitado && f.fechaDisfrute ? `
          <div style="background:${f.aprobado ? '#064e3b' : '#831843'};border:1px solid ${f.aprobado ? '#059669' : '#ec4899'};border-radius:10px;padding:10px;margin-bottom:14px;font-size:12px;color:${f.aprobado ? '#a7f3d0' : '#fbcfe8'};line-height:1.5;text-align:center">
            ${f.aprobado ? '✅ Aprobado por la empresa' : '🌸 Pendiente de aprobación'}<br>
            🎉 Disfrute: <b style="font-size:15px;color:#fff">${formatearFechaBonita(f.fechaDisfrute)}</b>
            ${f.fechaDisfrute < fechaLocalStr() ? `<br><span style="color:#64748b">(ya disfrutado)</span>` : ""}
          </div>
          <button type="button" onclick="editarFechaDisfrute()" style="width:100%;margin-bottom:10px;background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer">✏️ Cambiar fecha de disfrute</button>
        ` : ""}

        ${(() => {
          const enVac = diasPersonales.find(x => x.fecha === f.fecha && x.tipo === "vacacion");
          if(enVac) return `<div style="background:#164e63;border:1px solid #0891b2;border-radius:10px;padding:12px;margin-bottom:14px;font-size:13px;color:#a5f3fc;line-height:1.5;text-align:center">🏖️ Este festivo cae en vacaciones<br><span style="font-size:11px;color:#22d3ee">No se puede solicitar</span></div>`;
          const cad = fechaCaducidad(f);
          const d = diasHastaCaducar(f);
          let txtDias = "";
          if(d === Infinity) txtDias = "";
          else if(d < 0) txtDias = `<br><b style="color:#ef4444">Ya ha caducado</b>`;
          else txtDias = `<br>Quedan <b style="color:${d<=15?'#fbbf24':'#4ade80'}">${d} días</b>`;
          const min = fechaMinimaSolicitud(f.fecha);
          const etiqueta = esDiaNoTrabajado(f.fecha) ? "🎉 Día no trabajado · caduca el" : "📅 Caduca el";
          return `<div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:12px;margin-bottom:14px;font-size:12px;color:#94a3b8;line-height:1.6">${etiqueta} <b style="color:#fff">${formatearFechaBonita(fechaLocalStr(cad))}</b>${txtDias}<br><span style="font-size:11px;color:#64748b">Puedes solicitarlo desde el <b style="color:#94a3b8">${formatearFechaBonita(fechaLocalStr(min))}</b></span></div>`;
        })()}
      ` : ""}

      <div style="display:flex;gap:8px;margin-top:16px">
        <button type="button" onclick="cerrarModalFestivo()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cerrar</button>
        <button type="button" onclick="borrarFestivo('${f.fecha}')" style="flex:0 0 auto;background:#7f1d1d;color:#fca5a5;border:none;padding:12px 16px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">🗑️</button>
      </div>
    </div>
  `;

  document.body.appendChild(m);
  m.addEventListener("click", (e) => { if(e.target === m) cerrarModalFestivo(); });
}

function cerrarModalFestivo(){
  const m = document.getElementById("modalFestivo");
  if(m) m.remove();
  festivoModalFecha = null;
}

function setFestivoTrabajado(v){
  if(!festivoModalFecha) return;
  const f = festivos.find(x => x.fecha === festivoModalFecha);
  if(!f) return;
  f.trabajado = v;
  if(!v){ f.solicitado = false; f.aprobado = false; f.fechaDisfrute = null; }
  saveFestivos();
  abrirModalFestivo(festivoModalFecha);
  renderDiasTrabajo();
}

function setFestivoAprobado(v){
  if(!festivoModalFecha) return;
  const f = festivos.find(x => x.fecha === festivoModalFecha);
  if(!f) return;
  f.aprobado = !!v;
  saveFestivos();
  abrirModalFestivo(festivoModalFecha);
  renderDiasTrabajo();
}

function setFestivoSolicitado(v){
  if(!festivoModalFecha) return;
  const f = festivos.find(x => x.fecha === festivoModalFecha);
  if(!f) return;

  const enVac = diasPersonales.find(x => x.fecha === f.fecha && x.tipo === "vacacion");
  if(enVac){ mostrarToast("🏖️ Este festivo cae en vacaciones. No se puede solicitar."); return; }

  if(v){
    if(!puedeSolicitarseHoy(f)){
      const min = fechaMinimaSolicitud(f.fecha);
      mostrarToast("⏳ Podrás solicitarlo a partir del " + formatearFechaBonita(fechaLocalStr(min)));
      return;
    }

    pedirFechaDisfrute(f, (resp) => {
      if(resp === null) return;
      const hoy = new Date();
      const sugerido = hoy.getFullYear() + "-" + String(hoy.getMonth()+1).padStart(2,"0") + "-" + String(hoy.getDate()).padStart(2,"0");
      f.solicitado = true;
      f.fechaSolicitud = f.fechaSolicitud || sugerido;
      f.fechaDisfrute = resp;
      saveFestivos();
      abrirModalFestivo(festivoModalFecha);
      renderDiasTrabajo();
      try{ if(archivarAniosAntiguos()) renderDiasTrabajo(); }catch(e){}
    });
  } else {
    f.solicitado = false; f.aprobado = false; f.fechaSolicitud = null; f.fechaDisfrute = null;
    saveFestivos();
    abrirModalFestivo(festivoModalFecha);
    renderDiasTrabajo();
  }
}

function setFestivoSacrificado(v){
  if(!festivoModalFecha) return;
  const f = festivos.find(x => x.fecha === festivoModalFecha);
  if(!f) return;
  if(v){
    if(!confirm("🔥 MARCAR COMO SACRIFICADO\n\nEste festivo lo sacrificó la empresa.\n\n👉 No sumará días a tus vacaciones.\n👉 Solo queda registrado como sacrificado.")) return;
    f.sacrificado = true; f.solicitado = false; f.aprobado = false; f.fechaSolicitud = null; f.fechaDisfrute = null;
    mostrarToast("🔥 Marcado como sacrificado");
  } else { f.sacrificado = false; }
  saveFestivos();
  abrirModalFestivo(festivoModalFecha);
  renderDiasTrabajo();
  try{ if(archivarAniosAntiguos()) renderDiasTrabajo(); }catch(e){}
}

function pedirFechaDisfrute(f, callback){
  const prev = document.getElementById("modalFechaDisfrute");
  if(prev) prev.remove();

  const minDate = fechaMinimaSolicitud(f.fecha);
  const maxDate = fechaCaducidad(f);
  if(!maxDate){ alert("⚠️ Este festivo no se puede solicitar."); callback(null); return; }
  minDate.setHours(0,0,0,0); maxDate.setHours(23,59,59,999);

  const minStr = fechaLocalStr(minDate), maxStr = fechaLocalStr(maxDate);
  const hoy = new Date(); hoy.setHours(0,0,0,0);
  let sugeridoDate;
  if(f.fechaDisfrute) sugeridoDate = new Date(f.fechaDisfrute + "T00:00:00");
  else if(hoy < minDate) sugeridoDate = new Date(minDate);
  else if(hoy > maxDate) sugeridoDate = new Date(maxDate);
  else sugeridoDate = new Date(hoy);
  const sugerido = fechaLocalStr(sugeridoDate);

  const m = document.createElement("div");
  m.id = "modalFechaDisfrute";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155">
      <div style="font-size:16px;font-weight:900;color:#22d3ee;text-align:center;margin-bottom:6px">🎉 Día de disfrute</div>
      <div style="font-size:12px;color:#94a3b8;text-align:center;margin-bottom:18px;line-height:1.4">¿Qué día vas a disfrutar esta fiesta?<br><span style="color:#64748b;font-size:11px">${f.nombre} · ${formatearFechaBonita(f.fecha)}</span></div>
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">FECHA DE DISFRUTE</div>
      <input type="date" id="fdFecha" value="${sugerido}" min="${minStr}" max="${maxStr}" style="width:100%;font-size:18px;padding:14px;border-radius:10px;border:2px solid #0891b2;background:#0f172a;color:#fff;margin-bottom:16px;outline:none">
      <div style="font-size:11px;color:#22d3ee;font-weight:700;padding:10px 12px;background:#164e63;border-radius:8px;margin-bottom:16px;line-height:1.5;text-align:center">📅 Del <b>${formatearFechaBonita(minStr)}</b><br>al <b>${formatearFechaBonita(maxStr)}</b></div>
      <div style="display:flex;gap:8px">
        <button type="button" id="fdCancelar" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button>
        <button type="button" id="fdGuardar" style="flex:1;background:#0891b2;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Guardar</button>
      </div>
    </div>
  `;
  document.body.appendChild(m);
  const cerrar = () => m.remove();
  m.addEventListener("click", (e) => { if(e.target === m){ cerrar(); callback(null); } });
  document.getElementById("fdCancelar").onclick = () => { cerrar(); callback(null); };
  document.getElementById("fdGuardar").onclick = () => {
    const v = document.getElementById("fdFecha").value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ alert("Selecciona una fecha válida"); return; }
    const fecha = new Date(v + "T00:00:00");
    if(fecha < minDate || fecha > maxDate){ alert("⚠️ Fecha fuera del plazo\n\nDebe estar entre el " + formatearFechaBonita(minStr) + " y el " + formatearFechaBonita(maxStr) + "."); return; }
    cerrar(); callback(v);
  };
}

function editarFechaDisfrute(){
  if(!festivoModalFecha) return;
  const f = festivos.find(x => x.fecha === festivoModalFecha);
  if(!f) return;
  pedirFechaDisfrute(f, (resp) => {
    if(resp === null) return;
    f.fechaDisfrute = resp;
    saveFestivos(); abrirModalFestivo(festivoModalFecha); renderDiasTrabajo();
  });
}

function borrarFestivo(fecha){
  if(!confirm("¿Borrar este festivo?")) return;
  festivos = festivos.filter(f => f.fecha !== fecha);
  saveFestivos(); cerrarModalFestivo(); renderDiasTrabajo();
}

function cerrarDiasPantalla(){ 
  const p = document.getElementById("diasPantalla"); 
  if(p) p.style.display = "none"; 
  
  if (document.body.classList.contains('modo-desktop')) {
    location.reload();
  }
}

/* ==================== SERVIDOR WEB LOCAL (MODO PC) ==================== */
let modoWebActivo = false;
let servidorWeb = null;
let listenerHandle = null;

async function toggleModoWeb() {
  const btn = document.getElementById("btnModoWeb");
  const display = document.getElementById("ipWebDisplay");

  if (modoWebActivo) {
    if (listenerHandle) { try { await listenerHandle.remove(); } catch(e){} listenerHandle = null; }
    if (servidorWeb) { try { await servidorWeb.stop(); } catch(e){} servidorWeb = null; }
    modoWebActivo = false;
    if(btn) { btn.innerHTML = "🌐 ACTIVAR MODO WEB (PC)"; btn.style.background = "#0891b2"; }
    if(display) display.style.display = "none";
    mostrarToast("Modo Web desactivado");
    return;
  }

  try {
    const { HttpServer } = Capacitor.Plugins;
    if (!HttpServer) { alert("⚠️ El plugin no está compilado."); return; }

    listenerHandle = await HttpServer.addListener('request', async (req) => {
      console.log("📥 Petición recibida:", req.path);

      // 1. RECIBIR DATOS DEL PC Y GUARDARLOS EN EL MÓVIL
      if (req.path === '/sync' && req.method === 'POST') {
        try {
          const data = JSON.parse(req.bodyText || req.body);
          console.log("✅ Cambio recibido del PC:", data.key);
          
          if (data.key && data.value !== undefined) {
            safeStorage.set(data.key, data.value);
            
            // 👇 AQUÍ ACTUALIZAMOS LAS VARIABLES PARA QUE SE VEA EN DIRECTO 👇
            if (data.key === "uberCambioFestivos") festivos = loadFestivos();
            if (data.key === "uberCambioDiasPersonales") diasPersonales = loadDiasPersonales();
            if (data.key === "uberCambioVacacionesAsignadas") diasVacacionesAsignados = loadVacacionesAsignados();
            
            // Si estamos en el calendario, lo redibujamos
            if (data.key.includes("Festivos") || data.key.includes("DiasPersonales")) {
              setTimeout(() => { if(typeof renderDiasTrabajo === 'function') renderDiasTrabajo(); }, 100);
            }
          }
          await HttpServer.respond({ requestId: req.requestId, status: 200, bodyText: "OK" });
        } catch (e) {
          console.error("Error procesando sync:", e);
          await HttpServer.respond({ requestId: req.requestId, status: 500, bodyText: "Error" });
        }
        return;
      }

      // 2. ENVIAR TODOS LOS DATOS AL PC (Para que el PC se actualice)
      if (req.path === '/get-all-data' && req.method === 'GET') {
        try {
          const datos = {};
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key.startsWith("uberCambio")) {
              datos[key] = localStorage.getItem(key);
            }
          }
          await HttpServer.respond({ 
            requestId: req.requestId, 
            status: 200, 
            bodyText: JSON.stringify(datos), 
            headers: { "Content-Type": "application/json" } 
          });
        } catch (e) {
          await HttpServer.respond({ requestId: req.requestId, status: 500, bodyText: "{}" });
        }
        return;
      }

      // 3. SERVIR LOS ARCHIVOS DE LA APP AL PC (Para que cargue la web)
      let filePath = req.path === '/' ? 'index.html' : req.path;
      filePath = filePath.split('?')[0].replace(/^\//, ''); 

      try {
        const resp = await fetch(filePath);
        if (resp.ok) {
          const text = await resp.text();
          let mime = 'text/plain';
          if (filePath.endsWith('.html') || filePath === 'index.html') mime = 'text/html';
          else if (filePath.endsWith('.js')) mime = 'application/javascript';
          else if (filePath.endsWith('.css')) mime = 'text/css';
          else if (filePath.endsWith('.json')) mime = 'application/json';
          else if (filePath.endsWith('.png')) mime = 'image/png';
          else if (filePath.endsWith('.svg')) mime = 'image/svg+xml';
          else if (filePath.endsWith('.ico')) mime = 'image/x-icon';

          await HttpServer.respond({ 
            requestId: req.requestId, 
            status: 200, 
            bodyText: text, 
            headers: { "Content-Type": mime } 
          });
        } else {
          await HttpServer.respond({ requestId: req.requestId, status: 404, bodyText: "Not found" });
        }
      } catch (e) {
        console.error("Error sirviendo archivo:", e);
        await HttpServer.respond({ requestId: req.requestId, status: 500, bodyText: "Error" });
      }
    });

    // Arrancar servidor en el puerto 8080
    servidorWeb = await HttpServer.start({
      port: 8080, 
      android: {
        notificationTitle: 'CambioVTC - Modo Web',
        notificationText: 'Servidor local activo en el puerto 8080',
        channelId: 'modo_web',
        channelName: 'Modo Web'
      }
    });
    
    modoWebActivo = true;
    
    // Extraer la IP
    let ip = "IP_DEL_MOVIL";
    if (servidorWeb.urls && servidorWeb.urls.length > 0) {
        ip = servidorWeb.urls[0].split(':')[1].replace('//', '');
    } else if (servidorWeb.url) {
        ip = servidorWeb.url.split(':')[1].replace('//', '');
    }
    
    if(btn) { btn.innerHTML = "🔴 DETENER MODO WEB"; btn.style.background = "#7f1d1d"; }
    if(display) {
      display.style.display = "block";
      display.innerHTML = `
        <div style="font-size:13px; color:#fff; margin-bottom:8px;">Abre esta dirección en el navegador de tu PC:</div>
        <div style="font-size:22px; font-weight:900; color:#4ade80; letter-spacing:1px;">http://${ip}:8080</div>
        <div style="font-size:11px; color:#94a3b8; margin-top:8px;">Wi-Fi obligatorio.</div>
      `;
    }
    mostrarToast("🌐 Servidor Web activo en puerto 8080");
  } catch(e) {
    console.error(e);
    alert("❌ Error al iniciar el servidor: " + e.message);
  }
}

function abrirDiasPantalla(){ 
  try{ if(archivarAniosAntiguos()) renderDiasTrabajo(); }catch(e){} 
  const p = document.getElementById("diasPantalla"); 
  if(p)p.style.display = "block"; 
  renderDiasTrabajo(); 

  // 👇 OCULTAR LA CALCULADORA SI ESTAMOS EN EL PC 👇
  if (document.body.classList.contains('modo-desktop')) {
    const app = document.querySelector('.app');
    if (app) app.style.display = 'none';
  }
}

/* ==================== AGRUPAR FECHAS PARA LA TARJETA ==================== */
function agruparFechasParaMostrar(fechas) {
  if (!fechas || fechas.length === 0) return [];
  const sorted = [...fechas].sort();
  const rangos = [];
  let inicio = sorted[0];
  let anterior = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const actual = sorted[i];
    const d1 = new Date(anterior);
    const d2 = new Date(actual);
    const diff = (d2 - d1) / (1000 * 60 * 60 * 24);
    
    if (diff === 1) {
      anterior = actual;
    } else {
      rangos.push({ inicio, fin: anterior });
      inicio = actual;
      anterior = actual;
    }
  }
  rangos.push({ inicio, fin: anterior });

  return rangos.map(r => {
    const p1 = r.inicio.split("-");
    const txtIni = `${p1[2]}/${p1[1]}`;
    if (r.inicio === r.fin) return txtIni;
    const p2 = r.fin.split("-");
    return `${txtIni} al ${p2[2]}/${p2[1]}`;
  });
}


/* ==================== DÍAS NO TRABAJADOS POR LA EMPRESA ==================== */
function escapeHtmlEmpresa(t){
  return String(t).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

// La foto (captura del mensaje de la empresa) se guarda aparte para no inflar la lista de días
function claveFotoEmpresa(fechaStr){ return "uberCambioFotoEmpresa_" + fechaStr; }
function cargarFotoEmpresa(fechaStr){ return safeStorage.get(claveFotoEmpresa(fechaStr)) || null; }

// Reduce la imagen (máx. 1200 px, JPEG) para que quepa bien en el almacenamiento
function comprimirImagenEmpresa(file){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1200;
      const escala = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No se pudo abrir la imagen")); };
    img.src = url;
  });
}

// Compartir la foto (WhatsApp, guardar en galería, Drive…) igual que los vídeos de los coches
async function compartirFotoEmpresa(fechaStr, dataUrl, motivo){
  if(!dataUrl){ if(typeof mostrarToast === "function") mostrarToast("⚠️ No hay foto para compartir"); return; }
  const nombre = "comunicado_" + fechaStr + ".jpg";
  const texto = "🏢 No trabajado por la empresa · " + formatearFechaBonita(fechaStr) + (motivo ? "\n" + motivo : "");
  const Cap = window.Capacitor;
  try {
    if(Cap && Cap.Plugins && Cap.Plugins.Share && Cap.Plugins.Filesystem){
      const Fs = Cap.Plugins.Filesystem;
      await Fs.writeFile({ path: nombre, data: dataUrl.split(",")[1], directory: "CACHE" });
      const info = await Fs.getUri({ path: nombre, directory: "CACHE" });
      try {
        await Cap.Plugins.Share.share({ title: "Comunicado " + fechaStr, text: texto, url: info.uri, dialogTitle: "Compartir o guardar foto" });
      } catch(err){ if(!/cancel/i.test(err && err.message || "")) console.warn("Share error:", err); }
      try { await Fs.deleteFile({ path: nombre, directory: "CACHE" }); } catch(e){}
      return;
    }
    // Navegador: compartir nativo si se puede, si no descargar
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], nombre, { type: "image/jpeg" });
    if(navigator.canShare && navigator.canShare({ files: [file] })){
      try { await navigator.share({ files: [file], title: "Comunicado " + fechaStr, text: texto }); } catch(e){}
      return;
    }
    const a = document.createElement("a"); a.href = dataUrl; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  } catch(err){
    console.error("Error al compartir foto:", err);
    alert("❌ No se pudo compartir la foto: " + (err && err.message || err));
  }
}

function verFotoEmpresaGrande(dataUrl){
  const v = document.createElement("div");
  v.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.95);z-index:100000;display:flex;align-items:center;justify-content:center;padding:10px";
  v.innerHTML = `<img src="${dataUrl}" style="max-width:100%;max-height:100%;border-radius:8px">`;
  v.onclick = () => v.remove();
  document.body.appendChild(v);
}

// Resume un comunicado de la empresa para TU turno y flota
function resumirComunicadoEmpresa(texto, fechaStr, miTurno, miFlota){
  const norm = (texto || "").replace(/\s+/g, " ").trim();
  if(!norm) return "";
  const pad = (h, m) => String(parseInt(h,10)).padStart(2,"0") + ":" + m;
  const turno = (miTurno || "").trim();
  const flota = (miFlota || "").trim().toLowerCase();
  const frases = norm.split(/(?<=[.!?])\s+/).map(f => f.trim()).filter(Boolean);
  const horasDe = (f) => { const r = []; f.replace(/\b(\d{1,2})\s*[:.,]\s*(\d{2})\s*h?\b/gi, (_, h, m) => { r.push(pad(h, m)); }); return r; };
  const hTurno = turno ? parseInt(turno, 10) : null;
  const franja = hTurno === null ? null : (hTurno < 14 ? "mañana" : "tarde");
  const mencionaFlota = (f) => flota && f.toLowerCase().includes(flota);
  const textoMencionaFlota = flota && norm.toLowerCase().includes(flota);

  // Frases que hablan de ti: tu hora de turno, o tu flota si el comunicado distingue flotas
  let mias = frases.filter(f => turno && horasDe(f).includes(pad(turno.split(":")[0], turno.split(":")[1] || "00")));
  if(!mias.length && textoMencionaFlota) mias = frases.filter(mencionaFlota);
  if(!mias.length && franja) mias = frases.filter(f => new RegExp("turno(s)? (de (la )?)?" + franja, "i").test(f) && !horasDe(f).length);
  if(!mias.length){
    const primera = frases.find(f => !/^(buen[oa]s|hola)\b/i.test(f)) || frases[0];
    return "📩 Comunicado: " + (primera.length > 110 ? primera.slice(0, 107) + "…" : primera);
  }
  const f = mias[0];
  const negativo = /\bno\s+(deber[aá]n|deb[eé]is|tendr[aá]n|ten[eé]is|hay|trabaj|acud|vend|se presentar|tienen|saldr|sal[ea]n|circul|abr[ei])/i.test(f)
                || /\b(libran|librar[aá]n|sin servicio|anulad|cancelad|suspend)/i.test(f);
  const fm = f.match(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/);
  const dia = fm ? (fm[1].padStart(2,"0") + "/" + fm[2].padStart(2,"0")) : (fechaStr ? fechaStr.slice(8,10) + "/" + fechaStr.slice(5,7) : "");
  const quien = (turno ? "turno de las " + pad(turno.split(":")[0], turno.split(":")[1] || "00") : "mi turno") + (mencionaFlota(f) ? " (" + miFlota + ")" : "");
  return "📩 Comunicado: " + quien + (negativo ? " no trabaja" : " trabaja con normalidad") + (dia ? " el " + dia : "");
}

function cargarMiTurnoEmpresa(){ return safeStorage.get("uberCambioMiTurnoInicio") || "09:00"; }
function cargarMiFlotaEmpresa(){ const v = safeStorage.get("uberCambioMiFlota"); return v === null ? "Cupra" : v; }

function abrirDiaEmpresa(fechaStr){
  const existente = diasPersonales.find(d => d.fecha === fechaStr && d.tipo === "empresa");
  let fotoActual = existente ? cargarFotoEmpresa(fechaStr) : null;
  const prev = document.getElementById("modalDiaEmpresa"); if(prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalDiaEmpresa";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:400px;width:100%;border:1px solid #9a3412">
    <div style="font-size:16px;font-weight:900;color:#fb923c;text-align:center;margin-bottom:4px">🏢 No trabajado por la empresa</div>
    <div style="font-size:13px;color:#cbd5e1;text-align:center;margin-bottom:14px">${formatearFechaBonita(fechaStr)}</div>
    <div style="font-size:11px;color:#94a3b8;font-weight:800;margin-bottom:6px">MOTIVO (opcional)</div>
    <textarea id="diaEmpresaMotivo" rows="3" placeholder="Ej. Sin coche disponible, taller, me mandaron a casa…" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:10px;padding:10px;font-size:14px;resize:vertical">${existente ? escapeHtmlEmpresa(existente.nota || "") : ""}</textarea>

    <div style="font-size:11px;color:#94a3b8;font-weight:800;margin:12px 0 6px">📷 FOTO DEL MENSAJE (prueba)</div>
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px;font-size:11px;color:#94a3b8">
      <span>Tu turno empieza a las</span>
      <input id="diaEmpresaMiTurno" type="time" value="${cargarMiTurnoEmpresa()}" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;font-size:12px">
      <span>· flota</span>
      <input id="diaEmpresaMiFlota" type="text" value="${escapeHtmlEmpresa(cargarMiFlotaEmpresa())}" placeholder="Cupra" style="width:70px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;font-size:12px">
    </div>
    <div id="diaEmpresaFotoBox"></div>
    <input type="file" id="diaEmpresaFotoInput" accept="image/*" style="display:none">
    <div id="diaEmpresaOcrEstado" style="font-size:11px;color:#94a3b8;margin-top:6px;min-height:14px"></div>

    <div style="display:flex;gap:8px;margin-top:12px">
      <button type="button" id="diaEmpresaCancelar" style="flex:1;background:#334155;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;cursor:pointer">Cancelar</button>
      <button type="button" id="diaEmpresaGuardar" style="flex:1;background:#ea580c;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:900;cursor:pointer">${existente ? "Guardar" : "Marcar"}</button>
    </div>
    ${existente ? `<button type="button" id="diaEmpresaQuitar" style="width:100%;margin-top:8px;background:#7f1d1d;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:800;cursor:pointer">🗑️ Quitar la marca (lo trabajé)</button>` : ""}
  </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", (e) => { if(e.target === m) m.remove(); });

  const inputFoto = document.getElementById("diaEmpresaFotoInput");
  const estado = document.getElementById("diaEmpresaOcrEstado");
  const btnEstilo = "flex:1;border:none;border-radius:8px;padding:9px;font-weight:800;font-size:12px;cursor:pointer";

  function pintarFoto(){
    const box = document.getElementById("diaEmpresaFotoBox");
    if(!fotoActual){
      box.innerHTML = `<button type="button" id="diaEmpresaAddFoto" style="width:100%;background:#0f172a;color:#fdba74;border:1px dashed #9a3412;border-radius:10px;padding:12px;font-weight:800;cursor:pointer">📷 Añadir foto o captura</button>`;
      document.getElementById("diaEmpresaAddFoto").onclick = () => inputFoto.click();
      return;
    }
    box.innerHTML = `<img id="diaEmpresaFotoMini" src="${fotoActual}" style="width:100%;max-height:180px;object-fit:contain;background:#0f172a;border-radius:8px;cursor:pointer">
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" id="diaEmpresaLeer" style="${btnEstilo};background:#0e7490;color:#fff">📝 Escribir el motivo desde la foto</button>
      </div>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" id="diaEmpresaCompartir" style="${btnEstilo};background:#0891b2;color:#fff">📤 Compartir / guardar foto</button>
      </div>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" id="diaEmpresaCambiarFoto" style="${btnEstilo};background:#334155;color:#fff">🔄 Cambiar</button>
        <button type="button" id="diaEmpresaQuitarFoto" style="${btnEstilo};background:#334155;color:#fca5a5">✕ Quitar foto</button>
      </div>`;
    document.getElementById("diaEmpresaFotoMini").onclick = () => verFotoEmpresaGrande(fotoActual);
    document.getElementById("diaEmpresaCambiarFoto").onclick = () => inputFoto.click();
    document.getElementById("diaEmpresaQuitarFoto").onclick = () => { fotoActual = null; estado.textContent = ""; pintarFoto(); };
    document.getElementById("diaEmpresaLeer").onclick = leerTextoFoto;
    document.getElementById("diaEmpresaCompartir").onclick = () => compartirFotoEmpresa(fechaStr, fotoActual, (document.getElementById("diaEmpresaMotivo").value || "").trim());
  }

  async function leerTextoFoto(){
    estado.style.color = "#94a3b8";
    estado.textContent = "🔎 Leyendo la foto… (la primera vez tarda un poco)";
    try {
      const Tesseract = await cargarTesseract();
      const r = await Tesseract.recognize(fotoActual, "spa+eng", {
        logger: (mm) => { if(mm.status === "recognizing text") estado.textContent = "🔎 Leyendo… " + Math.round(mm.progress * 100) + "%"; }
      });
      const texto = ((r && r.data && r.data.text) || "").split("\n").map(l => l.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
      if(!texto){ estado.style.color = "#f87171"; estado.textContent = "❌ No he encontrado texto en la foto"; return; }
      const miTurno = document.getElementById("diaEmpresaMiTurno").value || "";
      const miFlota = (document.getElementById("diaEmpresaMiFlota").value || "").trim();
      safeStorage.set("uberCambioMiTurnoInicio", miTurno);
      safeStorage.set("uberCambioMiFlota", miFlota);
      const resumen = resumirComunicadoEmpresa(texto, fechaStr, miTurno, miFlota);
      document.getElementById("diaEmpresaMotivo").value = resumen;
      estado.style.color = "#4ade80"; estado.textContent = "✅ Resumen escrito en el motivo. Revísalo por si algo se ha leído mal.";
    } catch(e){
      estado.style.color = "#f87171"; estado.textContent = "❌ No se pudo leer la foto (¿sin conexión?)";
    }
  }

  inputFoto.onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if(!file) return;
    try { fotoActual = await comprimirImagenEmpresa(file); estado.textContent = ""; pintarFoto(); }
    catch(err){ estado.style.color = "#f87171"; estado.textContent = "❌ No se pudo abrir la imagen"; }
  };
  pintarFoto();

  document.getElementById("diaEmpresaCancelar").onclick = () => m.remove();
  document.getElementById("diaEmpresaGuardar").onclick = () => {
    const motivo = (document.getElementById("diaEmpresaMotivo").value || "").trim();
    if(fotoActual){
      try { safeStorage.set(claveFotoEmpresa(fechaStr), fotoActual); }
      catch(e){ alert("⚠️ No hay espacio para guardar la foto. Prueba con una captura más pequeña."); return; }
      if(safeStorage.get(claveFotoEmpresa(fechaStr)) !== fotoActual){ alert("⚠️ No hay espacio para guardar la foto. Prueba con una captura más pequeña."); return; }
    } else {
      safeStorage.remove(claveFotoEmpresa(fechaStr));
    }
    diasPersonales = diasPersonales.filter(d => d.fecha !== fechaStr);
    const nuevo = { fecha: fechaStr, nota: motivo || "Motivos de la empresa", tipo: "empresa" };
    if(fotoActual) nuevo.foto = true;
    diasPersonales.push(nuevo);
    diasPersonales.sort((a,b) => a.fecha.localeCompare(b.fecha));
    saveDiasPersonales(); m.remove(); renderDiasTrabajo();
    if(typeof mostrarToast === "function") mostrarToast("🏢 Día marcado como no trabajado por la empresa");
  };
  const q = document.getElementById("diaEmpresaQuitar");
  if(q) q.onclick = () => {
    diasPersonales = diasPersonales.filter(d => d.fecha !== fechaStr);
    safeStorage.remove(claveFotoEmpresa(fechaStr));
    saveDiasPersonales(); m.remove(); renderDiasTrabajo();
    if(typeof mostrarToast === "function") mostrarToast("✅ Marca quitada");
  };
}
