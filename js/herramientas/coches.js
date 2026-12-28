/* herramientas/coches.js — Coches: PINs de las tarjetas, asignar/liberar coche, historial de coches, reportes, revisión y vídeo.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== PINs TARJETAS / COCHES ==================== */
function savePines(){ safeStorage.set("uberCambioPines", JSON.stringify(pinesLista)); }
function saveCocheActual(){ safeStorage.set("uberCambioCocheActual", cocheActual); safeStorage.set("uberCambioTimestampCoche", String(timestampSeleccionCoche)); }
function saveHoraFinJornada(){ safeStorage.set("uberCambioHoraFinJornada", horaFinJornada); }

function abrirPinesPantalla(){
  const p = document.getElementById("pinesPantalla");
  if(p) p.style.display = "block";
  const inp = document.getElementById("pinesBuscador");
  if(inp){ inp.value = ""; setTimeout(() => inp.focus(), 150); }
  renderPinesResultados();
}
function cerrarPinesPantalla(){ const p = document.getElementById("pinesPantalla"); if(p) p.style.display = "none"; }

/** Nº de empleado (Sistema → Turno). Vacío = no se muestra. */
function cargarIdEmpleado(){ const v = safeStorage.get("uberCambioIdEmpleado"); return v === null ? "42487" : v; }
function htmlIdEmpleado(grande){
  const id = String(cargarIdEmpleado() || "").replace(/[^0-9A-Za-z-]/g, "");
  if(!id) return "";
  return grande
    ? `<div class="idchip grande" onclick="copiarIdEmpleado('${id}')" title="Mi ID de empleado (toca para copiar)">MI ID<b>${id}</b></div>`
    : `<div class="idchip" onclick="copiarIdEmpleado('${id}')" title="Mi ID de empleado (toca para copiar)">ID<b>${id}</b></div>`;
}

function copiarIdEmpleado(id){ try { navigator.clipboard.writeText(id).then(() => mostrarToast("✅ ID copiado: " + id)).catch(() => mostrarToast("🪪 Mi ID: " + id)); } catch(e){ mostrarToast("🪪 Mi ID: " + id); } }

function renderPinesResultados(){
  const cont = document.getElementById("pinesResultados"); if(!cont) return;
  const inp = document.getElementById("pinesBuscador");
  const q = (inp ? inp.value : "").trim().toUpperCase();

  let lista = [...pinesLista];
  if(q){ lista = lista.filter(x => x.mat.toUpperCase().includes(q) || String(x.pin).includes(q)); }
  lista.sort((a,b) => a.mat.localeCompare(b.mat));

  const cocheData = cocheActual ? pinesLista.find(x => x.mat === cocheActual) : null;

  // Botones de extras: gasolina/batería (rojo si NO tiene), Barça (verde si tiene), sin peaje (rojo si no tiene tarjeta)
  const btnExtras = (x, grande) => {
    const cb = x.combustible, pb = x.pinturaBarca, sp = x.sinPeaje;
    if (grande) return `<div class="tg3">
      <button type="button" class="${cb ? "" : "r"}" onclick="togglePinCombustible('${x.mat}')">${ico(cb ? "fuel" : "fuel-off")} ${cb ? "Combustible" : "Sin comb."}</button>
      <button type="button" class="${pb ? "g" : ""}" onclick="togglePinBarca('${x.mat}')">${pb ? SVG_BARCA : ico("square")} ${pb ? "Barça" : "No Barça"}</button>
      <button type="button" class="${sp ? "r" : ""}" onclick="togglePinSinPeaje('${x.mat}')">${ico("ticket-x")} ${sp ? "Sin peaje" : "Con peaje"}</button>
    </div>`;
    return `<button type="button" class="ti${cb ? "" : " r"}" onclick="togglePinCombustible('${x.mat}')" title="Combustible: ${cb?'SÍ':'NO'}" aria-label="Combustible">${ico(cb ? "fuel" : "fuel-off")}</button>
      <button type="button" class="ti${pb ? " g" : ""}" onclick="togglePinBarca('${x.mat}')" title="Pintura Barça: ${pb?'SÍ':'NO'}" aria-label="Pintura Barça">${pb ? SVG_BARCA : ico("square")}</button>
      <button type="button" class="ti${sp ? " r" : ""}" onclick="togglePinSinPeaje('${x.mat}')" title="Sin tarjeta de peajes: ${sp?'SÍ':'NO'}" aria-label="Sin peaje">${ico("ticket-x")}</button>`;
  };

  let html = "";
  if (!q) {
    html += cocheData ? `
      <div class="mc">
        <div class="mc-cab"><span class="lbl" style="color:#a8f5d3">MI COCHE AHORA</span>${htmlIdEmpleado(true)}</div>
        <div class="m">${cocheData.mat}</div>
        <div class="pinr"><div class="pin">${cocheData.pin}</div><button type="button" class="cp" onclick="copiarPin('${cocheData.pin}')">${ico("copy")} Copiar</button></div>
        ${btnExtras(cocheData, true)}
        <div class="jacc" style="margin:10px 0 0">
          <button type="button" class="btn" onclick="abrirChecklistCoche('${cocheData.mat}', '${fechaLocalStr()}')">${ico("clipboard-check")} Revisar</button>
          <button type="button" class="btn fin" onclick="liberarCoche()">${ico("lock-open")} Liberar</button>
        </div>
      </div>` : `
      <div class="mc vacio"><div class="mc-cab"><span class="lbl">SIN COCHE ASIGNADO</span>${htmlIdEmpleado(true)}</div>
        <div style="padding:6px 0 2px">Pulsa <b class="ok">Usar</b> en una matrícula de la lista</div></div>`;

    // Esta semana: los días de trabajo de la semana (de lunes a domingo) con su coche y sus reportes
    const hist = loadHistorialCoches();
    const hoyD = new Date(fechaLocalStr() + "T12:00:00");
    const lunes = new Date(hoyD); lunes.setDate(hoyD.getDate() - ((hoyD.getDay() + 6) % 7));
    const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    let filas = "";
    for (let i = 0; i < 7; i++) {
      const d = new Date(lunes); d.setDate(lunes.getDate() + i);
      const f = fechaLocalStr(d);
      if (d > hoyD) break;
      const mats = obtenerCochesDelDia(f);
      const noTrabaja = (typeof esDiaNoTrabajado === "function") && esDiaNoTrabajado(f);
      if (!mats.length && noTrabaja) continue;
      const lineas = mats.length ? mats.map(mat => `<div class="sem-l" onclick="abrirChecklistCoche('${mat}', '${f}')"><b>${mat}</b>${htmlBadgesReporte(obtenerReporteCoche(f, mat))}${ico("chevron-right", "ar")}</div>`).join("")
        : `<div class="sem-l vacio-l"><span>Sin coche</span></div>`;
      filas += `<div class="sem-f"><div class="sem-d">${DIAS[d.getDay()]}<small>${d.getDate()}</small></div><div class="sem-c">${lineas}</div></div>`;
    }
    html += `<div class="fila-titulo"><span class="grp">ESTA SEMANA</span>${hist.length ? `<button type="button" class="vertodo" onclick="abrirHistorialCoches()">Ver todo ${ico("chevron-right")}</button>` : ""}</div>
      <div class="card sem">${filas || `<div class="vacio">Aún no has llevado coche esta semana.</div>`}</div>`;
  }

  if(lista.length === 0){
    html += `<div class="vacio">Sin resultados para "${q}"</div>`;
    cont.innerHTML = html; return;
  }

  html += `<div class="grp">${lista.length} ${lista.length === 1 ? "COCHE" : "COCHES"}</div><div class="card" style="padding:2px 12px">`;
  const hAll = loadHistorialCoches();
  lista.forEach(x => {
    const esActual = x.mat === cocheActual;
    const nRep = [...new Set(hAll.filter(hh => hh.mat === x.mat).map(hh => hh.fecha))].filter(f => obtenerReporteCoche(f, x.mat)).length;
    html += `
      <div class="pr${esActual ? " actual" : ""}">
        <div class="mt" onclick="abrirReportesMatricula('${x.mat}')"><b>${x.mat}</b>${nRep ? ` <span class="tag w">${ico("triangle-alert")} ${nRep}</span>` : ''}<div>${x.pin}</div></div>
        ${btnExtras(x, false)}
        ${esActual ? `<span class="actual-t">ACTUAL</span>` : `<button type="button" class="usar" onclick="seleccionarCoche('${x.mat}')">Usar</button>`}
        <button type="button" class="ti ed" onclick="editarPin('${x.mat}')" aria-label="Editar">${ico("pencil")}</button>
      </div>`;
  });
  html += `</div>`;
  cont.innerHTML = html;
}

function togglePinCombustible(mat){ const item = pinesLista.find(x => x.mat === mat); if(!item) return; item.combustible = !item.combustible; savePines(); renderPinesResultados(); actualizarBotonCochePrincipal(); }
function togglePinBarca(mat){ const item = pinesLista.find(x => x.mat === mat); if(!item) return; item.pinturaBarca = !item.pinturaBarca; savePines(); renderPinesResultados(); actualizarBotonCochePrincipal(); }
function togglePinSinPeaje(mat){ const item = pinesLista.find(x => x.mat === mat); if(!item) return; item.sinPeaje = !item.sinPeaje; savePines(); renderPinesResultados(); actualizarBotonCochePrincipal(); }

function copiarPin(pin){ try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(pin).then(() => { mostrarToast("✅ PIN copiado: " + pin); }).catch(() => { mostrarToast("PIN: " + pin); }); } else { mostrarToast("PIN: " + pin); } } catch(e){ mostrarToast("PIN: " + pin); } }
function editarPin(mat){ const item = pinesLista.find(x => x.mat === mat); if(!item) return; abrirModalPin(item); }
function abrirModalPinNuevo(){ abrirModalPin(null); }

function abrirModalPin(existente){
  const esNuevo = !existente, cb = existente ? (existente.combustible !== false) : true, pb = existente ? !!existente.pinturaBarca : false, sp = existente ? !!existente.sinPeaje : false;
  window.__pinModalState = { comb: cb, barca: pb, sinPeaje: sp };
  const m = uiVentana("modalPinEditar", `
    <h3>${esNuevo ? "Nueva tarjeta" : "Editar tarjeta"}</h3><div class="sub">Matrícula, PIN y extras del coche</div>
    <label class="campo">Matrícula<input type="text" id="pinEditMat" value="${existente ? existente.mat : ""}" placeholder="Ej: 9433NDF" maxlength="12" style="text-transform:uppercase;letter-spacing:2px;font-size:20px;font-weight:900"></label>
    <label class="campo">PIN (4 dígitos)<input type="text" id="pinEditPin" value="${existente ? existente.pin : ""}" placeholder="0000" maxlength="4" inputmode="numeric" style="font-size:30px;font-weight:900;text-align:center;letter-spacing:10px;color:var(--money)"></label>
    <div class="lbl" style="margin:8px 0">EXTRAS · toca para cambiar</div>
    <div class="tg3 grande">
      <button type="button" id="pinCombBtn" onclick="toggleModalCheck('comb')"></button>
      <button type="button" id="pinBarcaBtn" onclick="toggleModalCheck('barca')"></button>
      <button type="button" id="pinSinPeajeBtn" onclick="toggleModalCheck('sinPeaje')"></button>
    </div>
    <div class="cta">
      <button type="button" class="btn" onclick="cerrarModalPin()">Cancelar</button>
      <button type="button" class="btn p" onclick="guardarPin(${existente ? `'${existente.mat}'` : "null"})">${ico("check")} Guardar</button>
    </div>`);
  pintarExtrasModalPin();
  setTimeout(() => { const inp = document.getElementById("pinEditMat"); if(inp && esNuevo) inp.focus(); }, 150);
}

function pintarExtrasModalPin(){
  const st = window.__pinModalState || { comb:false, barca:false, sinPeaje:false };
  const comb = document.getElementById("pinCombBtn"), barca = document.getElementById("pinBarcaBtn"), sinPeaje = document.getElementById("pinSinPeajeBtn");
  if(comb){ comb.className = st.comb ? "" : "r"; comb.innerHTML = ico(st.comb ? "fuel" : "fuel-off") + (st.comb ? "Combustible" : "Sin comb."); }
  if(barca){ barca.className = st.barca ? "g" : ""; barca.innerHTML = (st.barca ? SVG_BARCA : ico("square")) + (st.barca ? "Barça" : "No Barça"); }
  if(sinPeaje){ sinPeaje.className = st.sinPeaje ? "r" : ""; sinPeaje.innerHTML = ico("ticket-x") + (st.sinPeaje ? "Sin peaje" : "Con peaje"); }
}

function toggleModalCheck(kind){
  if(!window.__pinModalState) window.__pinModalState = { comb:false, barca:false, sinPeaje:false };
  window.__pinModalState[kind] = !window.__pinModalState[kind];
  pintarExtrasModalPin();
}

function cerrarModalPin(){ const m = document.getElementById("modalPinEditar"); if(m) m.remove(); }

function guardarPin(matOriginal){
  const matInp = document.getElementById("pinEditMat"), pinInp = document.getElementById("pinEditPin");
  if(!matInp || !pinInp) return;
  const mat = (matInp.value || "").trim().toUpperCase(), pin = (pinInp.value || "").trim();
  const st = window.__pinModalState || { comb:false, barca:false, sinPeaje:false };
  if(!mat){ alert("Escribe una matrícula."); return; }
  if(!/^\d{4}$/.test(pin)){ alert("El PIN debe ser de 4 dígitos."); return; }
  const dup = pinesLista.find(x => x.mat === mat && x.mat !== matOriginal);
  if(dup){ alert("⚠️ Ya existe una tarjeta con esa matrícula."); return; }

  if(matOriginal){
    const idx = pinesLista.findIndex(x => x.mat === matOriginal);
    if(idx >= 0) pinesLista[idx] = { mat, pin, combustible: !!st.comb, pinturaBarca: !!st.barca, sinPeaje: !!st.sinPeaje };
  } else { pinesLista.push({ mat, pin, combustible: !!st.comb, pinturaBarca: !!st.barca, sinPeaje: !!st.sinPeaje }); }
  pinesLista.sort((a,b) => a.mat.localeCompare(b.mat));
  savePines(); window.__pinModalState = null; cerrarModalPin(); renderPinesResultados();
  mostrarToast(matOriginal ? "✅ Tarjeta actualizada" : "✅ Tarjeta añadida");
}

function seleccionarCoche(mat){
  const item = pinesLista.find(x => x.mat === mat);
  if(!item) return;
  cocheActual = mat; timestampSeleccionCoche = Date.now(); saveCocheActual();
  if (typeof avisarSWJornada === "function") avisarSWJornada();
  registrarCocheDia(mat); renderPinesResultados(); actualizarBotonCochePrincipal(); mostrarToast("✅ Coche actual: " + mat);
  
  // Solo iniciamos si estábamos Offline (para no resetear los contadores si cambiamos de coche a media jornada)
  if(typeof estadoApp !== 'undefined' && estadoApp === 'offline') {
    if(typeof iniciarJornada === 'function') iniciarJornada();
  }
}

function liberarCoche(){
  if(!cocheActual) return;
  if(!confirm("¿Liberar el coche actual?\n\nTendrás que volver a seleccionarlo la próxima vez.")) return;
  cocheActual = ""; timestampSeleccionCoche = 0; saveCocheActual(); 
  renderPinesResultados(); actualizarBotonCochePrincipal(); mostrarToast("🔓 Coche liberado");

  if (typeof guardarRecorridoActualForzado === 'function') guardarRecorridoActualForzado(); 
  if (typeof geoActivo !== 'undefined' && geoActivo && typeof detenerGeolocalizacion === 'function') {
    detenerGeolocalizacion();
  }
  if(typeof detenerJornada === 'function') detenerJornada();
}

function checkResetCoche(){
  if(!cocheActual) return;
  if(!timestampSeleccionCoche) { timestampSeleccionCoche = Date.now(); saveCocheActual(); return; }
  const ahora = new Date(), [hh, mm] = horaFinJornada.split(":").map(Number);
  let ultimoReset = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), hh, mm, 0);
  if(ahora < ultimoReset) ultimoReset.setDate(ultimoReset.getDate() - 1);
  if(timestampSeleccionCoche < ultimoReset.getTime()){
    // La jornada se apaga contando solo hasta la hora de fin (si la app estuvo cerrada
    // desde el día anterior no se suma nada a hoy)
    if (typeof detenerJornada === 'function') detenerJornada({ hasta: ultimoReset.getTime(), silencioso: true });
    cocheActual = ""; timestampSeleccionCoche = 0; saveCocheActual();
  if (typeof avisarSWJornada === "function") avisarSWJornada();
    if(document.getElementById("pinesResultados")) renderPinesResultados();
    actualizarBotonCochePrincipal(); mostrarToast("🔓 Coche liberado (fin de jornada " + horaFinJornada + ")");
  }
}

function actualizarBotonCochePrincipal(){
  // La barra de arriba (ID, coche, sonidos, campana) y la franja de estado van en su sitio fijo
  let widget = document.getElementById("widgetCochePrincipal");
  if(!widget) return false;

  // --- COCHE: matrícula centrada y, a la derecha de la barra, los iconos que tenga ---
  let carHtml = "";
  if(cocheActual){
    const cocheData = pinesLista.find(x => x.mat === cocheActual);
    const cb = cocheData ? cocheData.combustible : false;
    const pb = cocheData ? cocheData.pinturaBarca : false;
    const sp = cocheData ? cocheData.sinPeaje : false;
    let ics = "";
    if(!cb) ics += `<span title="Sin gasolina / batería">${ico("fuel-off")}</span>`;
    if(sp) ics += `<span title="Sin peaje">${ico("ticket-x")}</span>`;
    if(pb) ics += `<span title="Pintura Barça">${SVG_BARCA}</span>`;
    carHtml = `<div class="car" onclick="irPestana('coche')" title="Coche"><span class="dot"></span><span class="mat">${cocheActual}</span>${ics ? `<span class="ics">${ics}</span>` : ""}</div>`;
  } else {
    carHtml = `<div class="car vacio" onclick="irPestana('coche')">${ico("car")} Asignar coche</div>`;
  }

  // --- SONIDOS Y CAMPANA (el mapa está en la barra de abajo) ---
  const audioHtml = `<button type="button" class="icon" onclick="abrirSonidosPantalla()" aria-label="Sonidos">${ico("volume-2")}</button>`;
  const avisos = obtenerAvisos();
  const urgente = avisos.some(a => a.tipo === "urgente");
  // Si hay festivos por caducar, la campana se agita para que la veas al abrir la app
  const campanaAgita = urgente;
  const claseCampana = "icon" + (avisos.length ? (urgente ? " urgente" : " aviso") : "") + (campanaAgita ? " campana-agita" : "");
  const campanaHtml = `<button type="button" onclick="abrirModalAvisos()" class="${claseCampana}" aria-label="Avisos">${ico(avisos.length ? "bell-ring" : "bell")}${avisos.length > 0 ? `<span class="num">${avisos.length}</span>` : ''}</button>`;

  // --- ESTADO ---
  let estadoHtml = (typeof obtenerBotonEstadoHTML === "function") ? obtenerBotonEstadoHTML() : "";

  widget.innerHTML = `<div class="top">${htmlIdEmpleado(false)}${carHtml}${audioHtml}${campanaHtml}</div>${estadoHtml}`;

  return true;
}

function registrarCocheDia(mat) {
  const hoy = fechaLocalStr();
  const h = loadHistorialCoches ? loadHistorialCoches() : [];
  if (h.length > 0 && h[h.length - 1].fecha === hoy && h[h.length - 1].mat === mat) return;
  h.push({ fecha: hoy, mat: mat, hora: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) });
  if (h.length > 300) h.shift();
  safeStorage.set("uberCambioHistorialCoches", JSON.stringify(h));
}

function loadHistorialCoches() {
  const s = safeStorage.get("uberCambioHistorialCoches");
  if (s) { try { return JSON.parse(s) || []; } catch(e) { return []; } }
  return [];
}

function obtenerCochesDelDia(fechaStr) {
  try {
    const h = (typeof loadHistorialCoches === 'function') ? loadHistorialCoches() : [];
    const delDia = h.filter(item => item && item.fecha === fechaStr);
    const mats = [];
    // Quitamos duplicados consecutivos (si el coche fue el mismo todo el día, sale 1 sola vez)
    delDia.forEach(item => {
      if (mats.length === 0 || mats[mats.length - 1] !== item.mat) {
        mats.push(item.mat);
      }
    });
    return mats;
  } catch(e) { return []; }
}

/* ---- Reportes de cada coche (revisión del día: sucio, rayones, golpes, gasolina/batería, vídeo) ---- */
function obtenerReporteCoche(fecha, mat) {
  try {
    const d = JSON.parse(safeStorage.get("uberCambioCheck_" + fecha + "_" + mat) || "null");
    if (!d) return null;
    const c = d.checks || {};
    const items = [];
    if (c.sucio) items.push({ ico: "spray-can", txt: "Sucio" });
    if (c.rayones) items.push({ ico: "scissors", txt: "Rayones" });
    if (c.golpes) items.push({ ico: "shield-alert", txt: "Golpes" });
    if (c.combustible) items.push({ ico: "fuel", txt: "Gasolina/Batería" });
    if (d.video) items.push({ ico: "video", txt: "Vídeo" });
    return items.length ? items : null;
  } catch (e) { return null; }
}

function htmlBadgesReporte(items) {
  if (!items) return `<span class="sin-rep">Sin reportes</span>`;
  return `<span class="reps">` + items.map(i => `<span class="rep${i.ico === "video" ? " v" : ""}" title="${i.txt}">${ico(i.ico)}</span>`).join("") + `</span>`;
}

// Filas del historial (más reciente arriba). Cada fila abre la revisión de ese día y coche.
function htmlFilasHistorialCoches(lista) {
  return lista.map(item => {
    const d = new Date(item.fecha + "T12:00:00");
    const fechaBonita = d.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' });
    const rep = obtenerReporteCoche(item.fecha, item.mat);
    return `<div class="hc-f" onclick="uiCerrar('modalReportesMat'); uiCerrar('modalHistorialCoches'); abrirChecklistCoche('${item.mat}', '${item.fecha}')">
      <div><small>${fechaBonita}${item.hora ? ' · ' + item.hora : ''}</small><b>${item.mat}</b></div>
      ${htmlBadgesReporte(rep)}${ico("chevron-right", "ar")}
    </div>`;
  }).join("");
}

// Todos los días con reporte de una matrícula
function abrirReportesMatricula(mat) {
  const h = loadHistorialCoches().filter(x => x.mat === mat);
  const fechas = [...new Set(h.map(x => x.fecha))].sort().reverse();
  const conRep = fechas.map(f => ({ fecha: f, mat, rep: obtenerReporteCoche(f, mat) }));
  const filas = conRep.length
    ? htmlFilasHistorialCoches(conRep.map(x => ({ fecha: x.fecha, mat: x.mat })))
    : "<div class='vacio'>Aún no has llevado este coche.</div>";
  const nRep = conRep.filter(x => x.rep).length;
  uiVentana("modalReportesMat", `
    <div class="v-cab"><h3>${ico("car")} ${mat}</h3><button type="button" class="icon" onclick="uiCerrar('modalReportesMat')" aria-label="Cerrar">${ico("x")}</button></div>
    <div class="sub">${fechas.length} día${fechas.length !== 1 ? 's' : ''} con este coche · ${nRep} con reportes</div>
    <div class="card" style="padding:2px 14px">${filas}</div>`);
}

function abrirHistorialCoches() {
  const h = loadHistorialCoches();
  const htmlItems = h.length === 0 ? "<div class='vacio'>Aún no tienes registros.</div>" : htmlFilasHistorialCoches([...h].reverse());
  uiVentana("modalHistorialCoches", `
    <div class="v-cab"><h3>${ico("history")} Historial de coches</h3><button type="button" class="icon" onclick="uiCerrar('modalHistorialCoches')" aria-label="Cerrar">${ico("x")}</button></div>
    <div class="sub">Qué coche llevaste cada día. Toca uno para ver su revisión.</div>
    <div class="card" style="padding:2px 14px">${htmlItems}</div>`);
}

/* ==================== CHECKLIST Y VÍDEO DEL COCHE ==================== */
function abrirChecklistCoche(mat, fecha) {
  const clave = "uberCambioCheck_" + fecha + "_" + mat;
  
  let datos = { checks: {}, video: null };
  try {
    const guardado = safeStorage.get(clave);
    if(guardado) datos = JSON.parse(guardado);
  } catch(e){}

  uiVentana("modalChecklistCoche", `
    <h3>${ico("clipboard-check")} Revisión del coche</h3>
    <div class="sub"><b>${mat}</b> · ${fecha.split('-').reverse().join('/')}</div>
    <div class="lbl" style="margin-bottom:8px">ESTADO DEL COCHE · toca lo que tenga</div>
    <div class="chk-g">
      <label class="chk-c"><input type="checkbox" id="chkSucio" ${datos.checks.sucio ? 'checked' : ''}>${ico("spray-can")}<span>Sucio</span></label><label class="chk-c"><input type="checkbox" id="chkRayones" ${datos.checks.rayones ? 'checked' : ''}>${ico("scissors")}<span>Rayones</span></label><label class="chk-c"><input type="checkbox" id="chkGolpes" ${datos.checks.golpes ? 'checked' : ''}>${ico("shield-alert")}<span>Golpes</span></label><label class="chk-c"><input type="checkbox" id="chkCombustible" ${datos.checks.combustible ? 'checked' : ''}>${ico("fuel")}<span>Gasolina / batería</span></label>
    </div>
    <div class="lbl" style="margin:14px 0 8px">VÍDEO DE SEGURIDAD</div>
    <div class="card">
      ${datos.video ? `
        <div class="ok" style="font-size:13px;font-weight:800;margin-bottom:10px;display:flex;align-items:center;gap:6px">${ico("circle-check")} Vídeo guardado a las ${new Date(datos.video.fecha).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"})}</div>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn" style="flex:1" onclick="reproducirVideo('${mat}', '${fecha}')">${ico("play")} Ver vídeo</button>
          <button type="button" class="btn" onclick="compartirVideo('${mat}', '${fecha}')" aria-label="Compartir">${ico("share-2")}</button>
          <button type="button" class="btn rojo" onclick="borrarVideoCoche('${mat}', '${fecha}')" aria-label="Borrar vídeo">${ico("trash-2")}</button>
        </div>
      ` : `
        <div class="nota" style="text-align:center">No hay vídeo grabado</div>
        <input type="file" id="videoInput" accept="video/*" style="display:none" onchange="subirVideoCoche(event, '${mat}', '${fecha}')">
        <button type="button" class="btn ancho" onclick="document.getElementById('videoInput').click()">${ico("video")} Grabar o subir vídeo</button>
      `}
    </div>
    <div class="cta">
      <button type="button" class="btn" onclick="document.getElementById('modalChecklistCoche').remove()">Cerrar</button>
      <button type="button" class="btn p" onclick="guardarChecklistCoche('${mat}', '${fecha}')">${ico("check")} Guardar</button>
    </div>`);
}

function guardarChecklistCoche(mat, fecha) {
  const hoy = fecha || fechaLocalStr();
  const clave = "uberCambioCheck_" + hoy + "_" + mat;
  
  let datos = { checks: {}, video: null };
  try {
    const guardado = safeStorage.get(clave);
    if(guardado) datos = JSON.parse(guardado);
  } catch(e){}

  datos.checks = {
    sucio: document.getElementById("chkSucio").checked,
    rayones: document.getElementById("chkRayones").checked,
    golpes: document.getElementById("chkGolpes").checked,
    combustible: document.getElementById("chkCombustible").checked
  };

  safeStorage.set(clave, JSON.stringify(datos));
  document.getElementById('modalChecklistCoche').remove();
  mostrarToast("✅ Checklist guardado");
  if (document.getElementById("pinesResultados")) renderPinesResultados();
  if (document.getElementById("modalHistorialCoches")) abrirHistorialCoches();
}

async function subirVideoCoche(e, mat, fecha) {
  const file = e.target.files && e.target.files[0];
  if(!file) return;
  
  const clave = "uberCambioCheck_" + fecha + "_" + mat;
  const fileName = `video_${fecha}_${mat}_${Date.now()}.mp4`;
  const relativePath = 'videos/' + fileName;
  mostrarToast("⏳ Guardando vídeo...");

  try {
    const Cap = window.Capacitor;
    let uriGuardado = "";

    if(Cap && Cap.Plugins && Cap.Plugins.Filesystem) {
      const { default: write_blob } = await import('https://unpkg.com/capacitor-blob-writer@1.1.20?module');
      const { Directory } = await import('https://unpkg.com/@capacitor/filesystem@8.1.5?module');

      // 👇 GUARDAMOS EN LA MEMORIA INTERNA DE LA APP (Directory.Data) 👇
      await write_blob({
        path: relativePath,
        directory: Directory.Data,
        blob: file,
        recursive: true,
      });

      // Obtenemos la URI nativa de la carpeta interna
      const Fs = Cap.Plugins.Filesystem;
      const fileInfo = await Fs.getUri({
        path: relativePath,
        directory: 'DATA'
      });
      uriGuardado = fileInfo.uri;

    } else {
      uriGuardado = URL.createObjectURL(file);
    }

    let datos = { checks: {}, video: null };
    try {
      const guardado = safeStorage.get(clave);
      if(guardado) datos = JSON.parse(guardado);
    } catch(e){}

    datos.video = { path: relativePath, uri: uriGuardado, fecha: new Date().toISOString() };
    if (!safeStorage.set(clave, JSON.stringify(datos))) {
      alert("❌ El vídeo se ha grabado pero no se ha podido apuntar: la memoria de la app está llena.\nVe a ⚙️ Sistema → 💾 Memoria de la app para liberar espacio.");
      return;
    }

    mostrarToast("✅ Vídeo guardado correctamente");
    document.getElementById('modalChecklistCoche').remove();
    abrirChecklistCoche(mat, fecha);
    
  } catch(err) {
    console.error(err);
    alert("❌ Error al guardar el vídeo: " + err.message);
  }
}

async function borrarVideoCoche(mat, fecha) {
  if(!confirm("¿Borrar el vídeo de este día permanentemente?")) return;
  const clave = "uberCambioCheck_" + fecha + "_" + mat;
  
  let datos = { checks: {}, video: null };
  try {
    const guardado = safeStorage.get(clave);
    if(guardado) datos = JSON.parse(guardado);
  } catch(e){}

  if (datos.video && datos.video.path) {
    try {
      const Cap = window.Capacitor;
      if (Cap && Cap.Plugins && Cap.Plugins.Filesystem) {
        const Fs = Cap.Plugins.Filesystem;
        await Fs.deleteFile({
          path: 'Documents/CambioVTC/videos/' + datos.video.path,
          directory: 'DOCUMENTS'
        });
      }
    } catch(e) {
      console.warn("No se pudo borrar el archivo físico", e);
    }
  }
  
  datos.video = null;
  safeStorage.set(clave, JSON.stringify(datos));
  
  document.getElementById('modalChecklistCoche').remove(); 
  abrirChecklistCoche(mat, fecha);
  mostrarToast("🗑️ Vídeo borrado permanentemente");
}

async function reproducirVideo(mat, fecha) {
  const clave = "uberCambioCheck_" + fecha + "_" + mat;
  let datos = null;
  try { datos = JSON.parse(safeStorage.get(clave)); } catch(e){}
  
  if(!datos || !datos.video) return;

  mostrarToast("⏳ Cargando vídeo...");

  try {
    const Cap = window.Capacitor;
    let videoUrl = "";

    if (datos.video.path && Cap && Cap.Plugins && Cap.Plugins.Filesystem) {
      const Fs = Cap.Plugins.Filesystem;
      const fileInfo = await Fs.getUri({
        path: datos.video.path,
        directory: 'DATA'
      });
      videoUrl = Cap.convertFileSrc(fileInfo.uri);
    } else {
      videoUrl = Cap && Cap.convertFileSrc ? Cap.convertFileSrc(datos.video.uri) : datos.video.uri;
    }

    const m = document.createElement("div");
    m.id = "modalVideoPlayer";
    m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.95);z-index:999999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px;";
    
    m.innerHTML = `
      <video id="playerVideo" controls autoplay playsinline style="max-width:100%; max-height:75vh; border-radius:14px; border:1px solid var(--line); background:#000;">
        <source src="${videoUrl}" type="video/mp4">
        Tu móvil no soporta este formato de vídeo.
      </video>
      <div style="display:flex; gap:10px; margin-top:16px;">
        <button type="button" onclick="compartirVideo('${mat}', '${fecha}')" class="btn p">${ico("share-2")} Compartir / guardar</button>
        <button type="button" onclick="const p=document.getElementById('playerVideo'); if(p) p.pause(); document.getElementById('modalVideoPlayer').remove();" class="btn">${ico("x")} Cerrar</button>
      </div>
    `;
    document.body.appendChild(m);
  } catch (err) {
     console.error("Error leyendo archivo:", err);
     mostrarToast("❌ No se pudo cargar el vídeo");
  }
}

async function compartirVideo(mat, fecha) {
  const clave = "uberCambioCheck_" + fecha + "_" + mat;
  let datos = null;
  try { datos = JSON.parse(safeStorage.get(clave)); } catch(e){}
  
  if(!datos || !datos.video) {
    mostrarToast("⚠️ No hay vídeo para compartir");
    return;
  }

  mostrarToast("⏳ Preparando vídeo para compartir...");

  try {
    const Cap = window.Capacitor;
    if (!Cap || !Cap.Plugins || !Cap.Plugins.Share || !Cap.Plugins.Filesystem) {
      alert("Los plugins necesarios no están disponibles.");
      return;
    }

    const Fs = Cap.Plugins.Filesystem;
    const { Directory } = await import('https://unpkg.com/@capacitor/filesystem@8.1.5?module');
    const { default: write_blob } = await import('https://unpkg.com/capacitor-blob-writer@1.1.20?module');

    // 1. Obtenemos la URI del archivo original en DATA
    const fileInfo = await Fs.getUri({
      path: datos.video.path,
      directory: Directory.Data
    });

    // 2. Convertimos la URI para poder leerla como un Blob
    const videoUrl = Cap.convertFileSrc(fileInfo.uri);
    const response = await fetch(videoUrl);
    const blob = await response.blob();

    // 3. Escribimos una copia temporal del Blob en la carpeta CACHE
    const tempFileName = 'compartir_' + Date.now() + '.mp4';
    await write_blob({
      path: tempFileName,
      directory: Directory.Cache,
      blob: blob,
      recursive: true
    });

    // 4. Obtenemos la URI de la copia en CACHE
    const cacheFileInfo = await Fs.getUri({
      path: tempFileName,
      directory: Directory.Cache
    });

    // 5. Compartimos el archivo de CACHE
    try {
      await Cap.Plugins.Share.share({
        title: 'Vídeo Coche ' + mat,
        url: cacheFileInfo.uri,
        dialogTitle: 'Compartir o Guardar Vídeo'
      });
    } catch (err) {
      if (err.message !== "Share canceled") {
        console.warn("Share error:", err);
      }
    }

    // 6. Borramos la copia temporal
    try {
      await Fs.deleteFile({
        path: tempFileName,
        directory: Directory.Cache
      });
    } catch (cleanupErr) {
      console.warn("No se pudo borrar el archivo temporal", cleanupErr);
    }

  } catch(err) {
    console.error("Error al compartir:", err);
    alert("❌ Error al preparar el vídeo: " + err.message);
  }
}
