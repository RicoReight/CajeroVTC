/* calendario/pantalla.js — Pantalla del calendario (resumen del año, mes, cambiar mes/año) y modo PC. */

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

/** Lista de días cogidos agrupados en tramos (Del 03/08 al 07/08 · 5 días). */
function htmlRangosDias(fechas) {
  const rangos = obtenerRangosFechas(fechas);
  if (!rangos.length) return "";
  return `<div class="rangos"><div class="lbl">DÍAS COGIDOS</div>` + rangos.map(r => `<div class="ln"><span>${r.texto}</span><b>${r.dias} ${r.dias===1?'día':'días'}</b></div>`).join("") + `</div>`;
}
function htmlIpModoWeb(ip) {
  return `<div class="nota" style="margin:0 0 4px">Abre esta dirección en el navegador de tu PC:</div><div class="ip">http://${ip}:8080</div><div class="nota" style="margin:4px 0 0">Wi-Fi obligatorio.</div>`;
}

function renderDiasTrabajo(){
  const cont = document.getElementById("diasContenido");
  if(!cont) return;

  try { revisarFestivosNoTrabajados(); } catch(e){}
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
  let ipHtml = "";
  if (modoWebActivo && servidorWeb) {
    let ipStr = "IP_DEL_MOVIL";
    if (servidorWeb.urls && servidorWeb.urls.length > 0) ipStr = servidorWeb.urls[0].split(':')[1].replace('//', '');
    else if (servidorWeb.url) ipStr = servidorWeb.url.split(':')[1].replace('//', '');
    ipHtml = htmlIpModoWeb(ipStr);
  }

  // 2. AÑOS
  html += `<div class="pc-anios seg">`;
  anios.forEach(a => {
    const tienePend = aniosConPendientes.includes(a) && a < anioActual;
    html += `<button type="button" class="${a === diasAnioVista ? "on" : ""}" onclick="cambiarAnioVista(${a})">${a}${tienePend ? ' <span class="wr">•</span>' : ''}</button>`;
  });
  html += `</div>`;

  // 3. ESTADÍSTICAS
  const stat = (n, t, col) => `<div class="cstat" style="--c:${col}"><b>${n}</b><span>${t}</span></div>`;
  html += `<div class="pc-stats cstats">
    ${stat(acumuladosTrab, "Trabajados", "#fb923c")}${stat(acumuladosLibre, "Libranza", "#22d3ee")}${stat(porCaducar, "Caducan", "#fbbf24")}
    ${stat(solicitados, "Solicitados", "#ec4899")}${stat(aprobados, "Aprobados", "#4ade80")}${stat(completados, "Completados", "#94a3b8")}
  </div>`;

  // 4. CALENDARIO
  const nombresMes = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const ley = (col, t) => `<span><i style="background:${col}"></i>${t}</span>`;
  html += `
    <div class="pc-calendario card">
      <div class="cal-cab">
        <button type="button" class="icon" onclick="cambiarMesVista(-1)" aria-label="Mes anterior">${ico("chevron-left")}</button>
        <b>${nombresMes[diasMesVista]} ${diasAnioVista}</b>
        <button type="button" class="icon" onclick="cambiarMesVista(1)" aria-label="Mes siguiente">${ico("chevron-right")}</button>
      </div>
      <div class="cal-sem">${["L","M","X","J","V","S","D"].map(d => `<span>${d}</span>`).join("")}</div>
      <div class="cal-g">${renderCalendarioMes()}</div>
      <div class="cal-ley">
        ${ley("#38bdf8","Acumulado")}${ley("#fbbf24","Por caducar")}${ley("#ef4444","Caducado")}${ley("#ec4899","Solicitado")}${ley("#4ade80","Aprobado")}${ley("#94a3b8","Completado")}${ley("#22d3ee","Vacaciones")}${ley("#a78bfa","Personal")}${ley("#fb923c","Empresa")}${ley("#ff5c5c","Rechazado")}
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
      htmlArrastreVac += `<div class="alert w" style="margin:10px 0 0">${ico("archive")}<div>Te quedan <b>${pendientesPrev}</b> día${pendientesPrev!==1?"s":""} de ${diasAnioVista-1} · caducan el ${fmtPlazo(vrPrev.plazo)}</div></div>`;
    }
    if(vr.deAnterior > 0){
      htmlArrastreVac += `<div class="nota-c">${vr.deAnterior} día${vr.deAnterior!==1?"s":""} de ene-feb se descuentan de ${diasAnioVista-1}</div>`;
    }
    if(vr.delSiguiente > 0){
      htmlArrastreVac += `<div class="nota-c">Incluye ${vr.delSiguiente} día${vr.delSiguiente!==1?"s":""} cogido${vr.delSiguiente!==1?"s":""} en ene-feb de ${diasAnioVista+1}</div>`;
    }
    if(asignadas > 0 && restantes > 0){
      htmlArrastreVac += `<div class="nota-c ${caducadas?"mal":""}">${caducadas ? "Caducaron el" : "Se pueden coger hasta el"} ${fmtPlazo(vr.plazo)}</div>`;
    }

    const fechasVac = vacacionesAnio.filter(d => !d.noCuenta).map(d => d.fecha);
    const sinDias = (restantes === 0 || asignadas === 0) && pendientesPrev === 0;

    html += `
      <div class="pc-vacaciones card dcard" style="--c:#22d3ee">
        <div class="dc-cab"><span class="lbl">${ico("tree-palm")} VACACIONES ${diasAnioVista}</span>
          <span class="dc-acc"><button type="button" class="btn-mini gris" onclick="abrirModalDiasAsignados()">${ico("pencil")} ${asignadas}</button>
          <button type="button" class="btn-mini" onclick="abrirModalVacaciones()" ${sinDias ? "disabled" : ""}>${ico("plus")} Añadir</button></span></div>
        <div class="dc-num">
          <div><span>USADAS</span><b style="color:${color}">${usadas}<small>/${asignadas || "—"}</small></b></div>
          <div class="der"><span>${pasadas ? "TE PASASTE" : (caducadas ? "CADUCADAS" : "TE QUEDAN")}</span><b style="color:${pasadas || caducadas ? "var(--bad)" : "var(--money)"}">${pasadas ? "−" + (usadas - asignadas) : restantes}</b></div>
        </div>
        ${htmlArrastreVac}
        ${htmlRangosDias(fechasVac)}
      </div>
    `;
  }

  // 6. DÍAS PERSONALES
  html += `
    <div class="pc-personales card dcard" style="--c:#a78bfa">
      <div class="dc-cab"><span class="lbl">${ico("user")} DÍAS PERSONALES ${diasAnioVista}</span>
        <button type="button" class="btn-mini" onclick="abrirModalDiaPersonal()" ${personalesRestantes === 0 ? "disabled" : ""}>${ico("plus")} Añadir</button></div>
      <div class="dc-num">
        <div><span>USADOS</span><b style="color:#a78bfa">${personalesAnio.length}<small>/2</small></b></div>
        <div class="der"><span>TE QUEDAN</span><b style="color:#a78bfa">${personalesRestantes}</b></div>
      </div>
      ${htmlRangosDias(personalesAnio.map(d => d.fecha))}
    </div>
  `;

  // 6b. DÍAS NO TRABAJADOS POR LA EMPRESA
  {
    const empresaAnio = diasPersonales.filter(d => d.tipo === "empresa" && parseInt(d.fecha.slice(0,4)) === diasAnioVista);
    if(empresaAnio.length > 0){
      html += `<div class="card dcard" style="--c:#fb923c">
        <div class="dc-cab"><span class="lbl">${ico("briefcase")} NO TRABAJADOS POR LA EMPRESA ${diasAnioVista}</span><b style="color:#fb923c;font-size:18px">${empresaAnio.length}</b></div>
        ${empresaAnio.map(d => `<div class="ln" style="cursor:pointer" onclick="abrirDiaEmpresa('${d.fecha}')"><b style="font-size:13px;white-space:nowrap">${formatearFechaBonita(d.fecha)}</b><span style="text-align:right;color:#fdba74">${d.foto ? ico("camera") + " " : ""}${escapeHtmlEmpresa(sinEmoji(d.nota || "Motivos de la empresa"))}</span></div>`).join("")}
      </div>`;
    }
  }

  // 6c. AÑOS CERRADOS (resúmenes)
  {
    const res = cargarResumenesAnios();
    if(res.length && diasAnioVista === anioActual){
      html += `<div class="card" style="margin-top:12px"><div class="lbl">${ico("archive")} AÑOS CERRADOS</div>
        <div class="menu" style="margin-top:8px">${res.map(r => `<button type="button" class="it" onclick="verResumenAnio(${r.anio})"><span class="ic">${ico("calendar-check")}</span><div>${r.anio}<small>${r.trabajo ? r.trabajo.dias + " jornadas · " + r.trabajo.km.toLocaleString("es-ES") + " km · " : ""}${r.disfrutados} festivos disfrutados</small></div>${ico("chevron-right")}</button>`).join("")}</div></div>`;
    }
  }

  // 7. FESTIVOS
  html += `<div class="pc-festivos card"><div class="dc-cab"><span class="lbl">${ico("party-popper")} FESTIVOS ${diasAnioVista}</span></div>`;
  if(festivosAnio.length === 0){
    html += `<div class="vacio">No hay festivos este año.</div>`;
  } else {
    html += `<div class="pc-festivos-list">`;
    festivosAnio.forEach(f => {
      const estaEnVacaciones = diasPersonales.find(d => d.fecha === f.fecha && d.tipo === "vacacion");
      const est = estadoFestivo(f);
      const col = estaEnVacaciones ? "#22d3ee" : colorEstadoFestivo(est);
      const dl = diasHastaCaducar(f);
      let txtDias = "", txtDisfrute = "";
      if(est === "porCaducar") txtDias = `<small class="wr">${dl} d</small>`;
      else if(est === "caducado") txtDias = `<small class="mal">caducado</small>`;
      else if(est === "acumulado") txtDias = `<small>${dl} d</small>`;
      else if(est === "hoy") txtDias = `<small>sin trabajar aún</small>`;
      else if(est === "hoyTrabajando") txtDias = `<small>en jornada</small>`;
      if(f.solicitado && f.fechaDisfrute && !f.sacrificado){
        const disfrutado = f.fechaDisfrute < hoyStr;
        const colorTxt = disfrutado ? 'var(--tx3)' : (f.aprobado ? '#4ade80' : '#ec4899');
        txtDisfrute = `<div class="fe-dis" style="color:${colorTxt}">${ico(disfrutado ? "check" : (f.aprobado ? "circle-check" : "hourglass"))} Disfrute: ${formatearFechaBonita(f.fechaDisfrute)}</div>`;
      }
      if(f.sacrificado) txtDisfrute = `<div class="fe-dis" style="color:#fde68a">${ico("flame")} Sacrificado</div>`;
      html += `
        <div class="fe" onclick="abrirModalFestivo('${f.fecha}')">
          ${fichaFechaFestivo(f.fecha, col)}
          <div class="fe-t"><b>${f.nombre}</b><small>${etiquetaDiaCorta(f.fecha)}</small>${txtDisfrute}</div>
          <div class="fe-e"><span style="color:${col}">${estaEnVacaciones ? "VACACIONES" : nombreEstado(est)}</span>${txtDias}</div>
        </div>`;
    });
    html += `</div>`;
  }
  html += `</div>`;

  // 8. BOTONES INFERIORES
  html += `
    <div class="pc-botones jacc">
      <button type="button" class="btn" onclick="abrirModalFestivoNuevo()">${ico("plus")} Añadir festivo</button>
      <button type="button" class="btn" onclick="importarICS()">${ico("download")} Importar .ics</button>
    </div>
    <div class="dias-modo-web card fila-ajuste" style="margin-top:6px">
      <div><b>${ico("smartphone")} Gestionar desde el PC</b><small>Abre el calendario en el navegador del ordenador (mismo Wi-Fi)</small></div>
      <button type="button" id="btnModoWeb" class="btn-mini${modoWebActivo ? " rojo-b" : ""}" onclick="toggleModoWeb()">${modoWebActivo ? "Detener" : "Activar"}</button>
    </div>
    <div id="ipWebDisplay" class="card ip-web" style="display:${modoWebActivo ? "block" : "none"}">${ipHtml}</div>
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
  for(let i = 0; i < diaSemanaInicio; i++) html += `<div class="cd vacia"></div>`;

  // ¿Ese día se pinta como vacaciones? (misma prioridad que abajo: los festivos y disfrutes van por delante)
  const fechaDia = (d) => `${diasAnioVista}-${String(diasMesVista+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  const pintaVac = (d) => {
    if(d < 1 || d > totalDias) return false;
    const fs = fechaDia(d);
    const fo = festivos.find(f => f.fecha === fs);
    if(fo && fo.fechaDisfrute && (fo.solicitado || fo.aprobado)) return false;
    if(festivos.find(f => f.fechaDisfrute === fs && f.solicitado)) return false;
    const dp = diasPersonales.find(f => f.fecha === fs);
    return !!(dp && dp.tipo === "vacacion");
  };

  const rechazadosMes = (typeof diasRechazados === "function") ? diasRechazados() : {};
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

    const esDiaLibre = esDiaNoTrabajado(fechaStr); // Lunes / domingo (días que no trabajas)
    // Día de disfrute que te rechazaron: se marca para no volver a pedirlo
    const rechazado = !colorEstado && rechazadosMes[fechaStr];
    if(rechazado) etiqueta = "RECH";
    let clase = "cd";
    if (rechazado) clase += " rech";
    if (colorEstado) clase += " marca"; else if (esDiaLibre) clase += " libre";
    if (esHoy) clase += " hoy";
    if (diaPersonal && diaPersonal.tipo === "empresa") clase += " tachado";
    // Vacaciones seguidas: se unen en una barra dentro de la misma semana [ 12 | 13 | 14 ]
    if (pintaVac(d)) {
      const col = (diaSemanaInicio + d - 1) % 7;   // 0 = lunes … 6 = domingo
      const izq = col > 0 && pintaVac(d - 1), der = col < 6 && pintaVac(d + 1);
      if (izq) clase += " vj-i";
      if (der) clase += " vj-d";
      if (izq) etiqueta = "";   // "VAC" solo en el primer día del tramo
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

    html += `<div ${click} class="${clase}"${colorEstado ? ` style="--c:${colorEstado};--cf:${hexToRgba(colorEstado, 0.7)}"` : ""}><b>${d}</b>${etiqueta ? `<small>${etiqueta}</small>` : ""}</div>`;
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
    if(btn) { btn.textContent = "Activar"; btn.classList.remove("rojo-b"); }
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
    
    if(btn) { btn.textContent = "Detener"; btn.classList.add("rojo-b"); }
    if(display) {
      display.style.display = "block";
      display.innerHTML = htmlIpModoWeb(ip);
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
