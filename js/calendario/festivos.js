/* calendario/festivos.js — Festivos: modal de cada festivo, añadir festivo nuevo e importar .ics. */

/* ==================== MODAL DE FESTIVO ==================== */
function abrirModalFestivo(fechaStr){
  const f = festivos.find(x => x.fecha === fechaStr);
  if(!f) return;
  festivoModalFecha = fechaStr;

  // Botón de opción: activo con su color
  const op = (on, col, txt, fn, icono) => `<button type="button" class="opc${on ? " on" : ""}" style="--c:${col}" onclick="${fn}">${ico(icono)} ${txt}</button>`;
  let info = "";
  if (f.trabajado) {
    const enVac = diasPersonales.find(x => x.fecha === f.fecha && x.tipo === "vacacion");
    if (enVac) info = `<div class="alert i">${ico("tree-palm")}<div>Este festivo cae en vacaciones.<br><b>No se puede solicitar.</b></div></div>`;
    else {
      const cad = fechaCaducidad(f);
      const d = diasHastaCaducar(f);
      let txtDias = "";
      if (d === Infinity) txtDias = "";
      else if (d < 0) txtDias = ` · <b class="mal">ya ha caducado</b>`;
      else txtDias = ` · quedan <b class="${d <= 15 ? "wr" : "ok"}">${d} días</b>`;
      const min = fechaMinimaSolicitud(f.fecha);
      const ds = diaSemanaFestivo(f.fecha);
      const regla = ds.libre
        ? `Cayó en <b style="color:#22d3ee">${ds.nombre}, tu día libre</b>: caduca como las vacaciones, a finales de febrero del año siguiente.`
        : `Cayó en <b style="color:var(--tx)">${ds.nombre}, día de trabajo</b>: caduca a los 2 meses y hay que solicitarlo dentro de ese plazo.`;
      info = `<div class="card nota" style="margin-bottom:12px">${regla}<br>Caduca el <b style="color:var(--tx)">${formatearFechaBonita(fechaLocalStr(cad))}</b>${txtDias}<br>Puedes solicitarlo desde el <b style="color:var(--tx)">${formatearFechaBonita(fechaLocalStr(min))}</b></div>`;
    }
  }

  uiVentana("modalFestivo", `
    <h3>${formatearFechaBonita(f.fecha)}</h3><div class="sub">${f.nombre} · ${etiquetaDiaFestivo(f.fecha)}</div>
    <div class="lbl" style="margin-bottom:8px">ESTADO</div>
    <div class="campos2" style="margin-bottom:14px">
      ${op(f.trabajado, "#4ade80", "Trabajado", "setFestivoTrabajado(true)", "briefcase")}
      ${op(!f.trabajado, "#94a3b8", "No trabajado", "setFestivoTrabajado(false)", "circle-dot")}
    </div>
    ${f.autoNoTrabajado ? `<div class="alert i" style="margin:-4px 0 14px">${ico("info")}<div>Puesto como no trabajado porque ese día no hiciste jornada en la app. Si sí trabajaste, pulsa <b>Trabajado</b>.</div></div>` : ""}
    ${f.trabajado ? `
      <div class="lbl" style="margin-bottom:8px">¿LO HAS SOLICITADO?</div>
      <div class="campos2" style="margin-bottom:14px">
        ${op(f.solicitado && !f.sacrificado, "#ec4899", "Sí", "setFestivoSolicitado(true)", "check")}
        ${op(!f.solicitado && !f.sacrificado, "#fbbf24", "No", "setFestivoSolicitado(false)", "x")}
      </div>
      ${f.solicitado && !f.sacrificado ? `
        <div class="lbl" style="margin-bottom:8px">APROBACIÓN DE LA EMPRESA</div>
        <div class="campos2" style="margin-bottom:14px;grid-template-columns:1fr 1fr 1fr">
          ${op(f.aprobado, "#4ade80", "Aprobado", "setFestivoAprobado(true)", "circle-check")}
          ${op(!f.aprobado, "#ec4899", "Pendiente", "setFestivoAprobado(false)", "hourglass")}
          ${op(false, "#ff5c5c", "Rechazado", "setFestivoRechazado()", "circle-x")}
        </div>` : ""}
      ${(f.rechazados || []).length ? `<div class="alert r" style="margin-bottom:14px">${ico("circle-x")}<div>Te rechazaron: <b>${f.rechazados.map(r => formatearFechaBonita(r.fecha)).join(", ")}</b><br>No vuelvas a pedir ${f.rechazados.length === 1 ? "ese día" : "esos días"}.</div></div>` : ""}
      <div class="lbl" style="margin-bottom:8px">O SACRIFICADO POR LA EMPRESA</div>
      <button type="button" class="opc ancho${f.sacrificado ? " on" : ""}" style="--c:#fbbf24;margin-bottom:14px" onclick="setFestivoSacrificado(${!f.sacrificado})">${ico("flame")} ${f.sacrificado ? "Sacrificado · toca para quitar" : "Marcar como sacrificado"}</button>
      ${f.sacrificado ? `<div class="alert w">${ico("flame")}<div>Este festivo fue <b>sacrificado</b> por la empresa. No cuenta como pendiente ni bloquea el año.</div></div>` : ""}
      ${!f.sacrificado && f.solicitado && f.fechaDisfrute ? `
        <div class="alert ${f.aprobado ? "g" : "r"}">${ico(f.aprobado ? "circle-check" : "hourglass")}<div>${f.aprobado ? "Aprobado por la empresa" : "Pendiente de aprobación"}<br>Disfrute: <b style="font-size:15px">${formatearFechaBonita(f.fechaDisfrute)}</b>${f.fechaDisfrute < fechaLocalStr() ? " (ya disfrutado)" : ""}</div></div>
        <button type="button" class="btn sec ancho" style="margin-bottom:12px" onclick="editarFechaDisfrute()">${ico("pencil")} Cambiar fecha de disfrute</button>` : ""}
      ${info}` : ""}
    <div class="cta">
      <button type="button" class="btn" onclick="cerrarModalFestivo()">Cerrar</button>
      <button type="button" class="btn rojo" style="flex:0 0 60px" onclick="borrarFestivo('${f.fecha}')" aria-label="Borrar festivo">${ico("trash-2")}</button>
    </div>`, { cerrarFuera: false });
  const m = document.getElementById("modalFestivo");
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
  f.confirmado = true; delete f.autoNoTrabajado;   // marcado a mano: la app ya no lo cambia sola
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
    // Quitar una solicitud borra también la aprobación y el día de disfrute: pedir confirmación
    if(f.solicitado && !confirm("¿Quitar la solicitud de este festivo?\n\nSe borra también " + (f.aprobado ? "la aprobación y " : "") + (f.fechaDisfrute ? "el día de disfrute (" + formatearFechaBonita(f.fechaDisfrute) + ")." : "la fecha de solicitud."))) return;
    f.solicitado = false; f.aprobado = false; f.fechaSolicitud = null; f.fechaDisfrute = null;
    saveFestivos();
    abrirModalFestivo(festivoModalFecha);
    renderDiasTrabajo();
  }
}

/** La empresa rechazó el día pedido: se apunta ese día y el festivo vuelve a "sin solicitar" para pedir otro. */
function setFestivoRechazado(){
  if(!festivoModalFecha) return;
  const f = festivos.find(x => x.fecha === festivoModalFecha);
  if(!f || !f.solicitado) return;
  const dia = f.fechaDisfrute;
  if(!confirm("¿Te han rechazado " + (dia ? "el " + formatearFechaBonita(dia) : "la solicitud") + "?\n\nSe apunta como día rechazado y el festivo vuelve a sin solicitar, para que pidas otro día." + (dia ? "\nEn el calendario ese día saldrá marcado como rechazado." : ""))) return;
  if(dia){ f.rechazados = (f.rechazados || []).filter(r => r.fecha !== dia); f.rechazados.push({ fecha: dia, el: fechaLocalStr() }); }
  f.solicitado = false; f.aprobado = false; f.fechaSolicitud = null; f.fechaDisfrute = null;
  saveFestivos();
  mostrarToast(dia ? "Apuntado: te rechazaron el " + formatearFechaBonita(dia) : "Solicitud rechazada");
  abrirModalFestivo(festivoModalFecha);
  renderDiasTrabajo();
}

/** Días de disfrute que ya te rechazaron (de cualquier festivo). */
function diasRechazados(){
  const out = {};
  festivos.forEach(f => (f.rechazados || []).forEach(r => { out[r.fecha] = f; }));
  return out;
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
  const maxDate = fechaMaximaDisfrute(f);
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

  const m = uiVentana("modalFechaDisfrute", `
    <h3>${ico("party-popper")} Día de disfrute</h3>
    <div class="sub">¿Qué día vas a disfrutar esta fiesta?<br>${f.nombre} · ${formatearFechaBonita(f.fecha)}</div>
    <label class="campo">Fecha de disfrute<input type="date" id="fdFecha" value="${sugerido}" min="${minStr}" max="${maxStr}"></label>
    <div class="alert i">${ico("calendar-days")}<div>Del <b>${formatearFechaBonita(minStr)}</b><br>al <b>${formatearFechaBonita(maxStr)}</b></div></div>
    ${Object.keys(diasRechazados()).length ? `<div class="alert r">${ico("circle-x")}<div>Ya te rechazaron: <b>${Object.keys(diasRechazados()).sort().map(formatearFechaBonita).join(", ")}</b></div></div>` : ""}
    <div class="cta">
      <button type="button" class="btn" id="fdCancelar">Cancelar</button>
      <button type="button" class="btn p" id="fdGuardar">${ico("check")} Guardar</button>
    </div>`, { cerrarFuera: false });
  const cerrar = () => m.remove();
  m.addEventListener("click", (e) => { if(e.target === m){ cerrar(); callback(null); } });
  document.getElementById("fdCancelar").onclick = () => { cerrar(); callback(null); };
  document.getElementById("fdGuardar").onclick = () => {
    const v = document.getElementById("fdFecha").value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ alert("Selecciona una fecha válida"); return; }
    const fecha = new Date(v + "T00:00:00");
    if(fecha < minDate || fecha > maxDate){ alert("⚠️ Fecha fuera del plazo\n\nDebe estar entre el " + formatearFechaBonita(minStr) + " y el " + formatearFechaBonita(maxStr) + "."); return; }
    const rech = diasRechazados()[v];
    if(rech && !confirm("Ese día ya te lo rechazaron (" + rech.nombre + ").\n\n¿Pedirlo igual?")) return;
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
  const fb = festivos.find(f => f.fecha === fecha);
  if(!confirm("¿Borrar este festivo?\n\n" + (fb ? formatearFechaBonita(fb.fecha) + " · " + fb.nombre + "\n\n" : "") + "Desaparece de la lista y no se puede deshacer.")) return;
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

/* ==================== IMPORTAR ICS Y FESTIVO NUEVO ==================== */
function importarICS(){ const inp = document.getElementById("icsInput"); if(inp) inp.click(); }

function onICSSeleccionado(e){
  const file = e.target.files && e.target.files[0]; e.target.value = ""; if(!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const eventos = parseICS(rd.result);
      if(!eventos.length){ alert("⚠️ El archivo .ics no contiene eventos."); return; }
      const clavesPersonal = /vacacion|vacación|personal|asunto|libre|permiso/i;
      const nuevosFestivosTrab = [], nuevosFestivosLibres = [], nuevosPersonales = [], aniosAfectados = new Set();
      eventos.forEach(ev => {
        const anio = parseInt(ev.fecha.slice(0,4)); aniosAfectados.add(anio);
        if(clavesPersonal.test(ev.nombre)){ nuevosPersonales.push(ev); }
        else if(esDiaNoTrabajado(ev.fecha)){ nuevosFestivosLibres.push(ev); }
        else { nuevosFestivosTrab.push(ev); }
      });
      const nuevosFestivos = [...nuevosFestivosTrab, ...nuevosFestivosLibres];
      if(!nuevosFestivos.length && !nuevosPersonales.length){ alert("⚠️ El archivo .ics no contiene festivos ni días personales reconocibles."); return; }
      const aniosTxt = [...aniosAfectados].sort().join(", ");
      const msg = "📥 IMPORTAR CALENDARIO\n\nAños detectados: " + aniosTxt + "\n📅 Festivos en día trabajado (caducan +2 meses): " + nuevosFestivosTrab.length + "\n📅 Festivos en día libre (caducan a fin de febrero del año siguiente): " + nuevosFestivosLibres.length + "\n👤 Personales/Vacaciones: " + nuevosPersonales.length + "\n\n¿Cómo quieres aplicar?\n\n👉 Aceptar = AÑADIR (fusiona con lo que ya tienes)\n👉 Cancelar = REEMPLAZAR el año del .ics";
      const soloAnadir = confirm(msg);
      let festivosAñadidos = 0, festivosActualizados = 0, festivosBorrados = 0, personalesAñadidos = 0;
      if(soloAnadir){
        nuevosFestivos.forEach(ev => { const existente = festivos.find(f => f.fecha === ev.fecha); if(existente){ if(existente.nombre !== ev.nombre){ existente.nombre = ev.nombre; festivosActualizados++; } } else { festivos.push({ fecha: ev.fecha, nombre: ev.nombre, trabajado: true, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false }); festivosAñadidos++; } });
      } else {
        const fechasNuevas = new Set(nuevosFestivos.map(ev => ev.fecha)), añosDelIcs = [...aniosAfectados];
        festivos = festivos.filter(f => { const a = parseInt(f.fecha.slice(0,4)); if(!añosDelIcs.includes(a)) return true; if(fechasNuevas.has(f.fecha)) return true; festivosBorrados++; return false; });
        nuevosFestivos.forEach(ev => { const existente = festivos.find(f => f.fecha === ev.fecha); if(existente){ if(existente.nombre !== ev.nombre){ existente.nombre = ev.nombre; festivosActualizados++; } } else { festivos.push({ fecha: ev.fecha, nombre: ev.nombre, trabajado: true, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false }); festivosAñadidos++; } });
      }
      nuevosPersonales.forEach(ev => { const yaExiste = diasPersonales.find(d => d.fecha === ev.fecha); if(yaExiste){ if(yaExiste.nota !== ev.nombre) yaExiste.nota = ev.nombre; } else { diasPersonales.push({ fecha: ev.fecha, nota: ev.nombre, tipo: "personal" }); personalesAñadidos++; } });
      festivos.sort((a,b) => a.fecha.localeCompare(b.fecha)); diasPersonales.sort((a,b) => a.fecha.localeCompare(b.fecha));
      saveFestivos(); saveDiasPersonales(); renderDiasTrabajo();
      let resumen = "✅ Importación completa\n\nModo: " + (soloAnadir ? "AÑADIR" : "REEMPLAZAR") + "\n\n📅 Festivos:\n  + " + festivosAñadidos + " añadidos\n  ✏ " + festivosActualizados + " actualizados\n";
      if(festivosBorrados > 0) resumen += "  🗑 " + festivosBorrados + " borrados\n";
      if(personalesAñadidos > 0) resumen += "\n👤 Días personales añadidos: " + personalesAñadidos;
      alert(resumen);
    } catch(err){ alert("❌ Error al leer el .ics: " + (err.message || "")); }
  };
  rd.readAsText(file);
}

function parseICS(texto){
  const eventos = [];
  const lineasRaw = texto.split(/\r?\n/); const lineas = [];
  for(let i = 0; i < lineasRaw.length; i++){ const l = lineasRaw[i]; if((l.startsWith(" ") || l.startsWith("\t")) && lineas.length > 0) lineas[lineas.length-1] += l.slice(1); else lineas.push(l); }
  let actual = null;
  for(const l of lineas){
    if(l.startsWith("BEGIN:VEVENT")) actual = {};
    else if(l.startsWith("END:VEVENT")){ if(actual && actual.fecha && actual.nombre) eventos.push(actual); actual = null; }
    else if(actual){
      if(l.startsWith("DTSTART")){ const m = l.match(/(\d{8})/); if(m){ const s = m[1]; actual.fecha = s.slice(0,4) + "-" + s.slice(4,6) + "-" + s.slice(6,8); } }
      else if(l.startsWith("SUMMARY")){ const idx = l.indexOf(":"); if(idx >= 0){ let v = l.slice(idx+1).replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\n/gi, " "); actual.nombre = v.trim(); } }
    }
  }
  return eventos;
}

function abrirModalFestivoNuevo(){
  const prev = document.getElementById("modalFestivoNuevo"); if(prev) prev.remove();
  const hoy = new Date(); const fechaDefault = hoy.getFullYear() + "-" + String(hoy.getMonth()+1).padStart(2,"0") + "-" + String(hoy.getDate()).padStart(2,"0");
  uiVentana("modalFestivoNuevo", `<h3>${ico("calendar-plus")} Nuevo festivo</h3><div class="sub">Fecha y nombre</div>
    <label class="campo">Fecha<input type="date" id="nfFecha" value="${fechaDefault}" onchange="onNuevaFechaFestivoChange()"></label>
    <div id="nfAviso" class="alert i" style="margin-top:4px"></div>
    <label class="campo">Nombre<input type="text" id="nfNombre" placeholder="Ej: Nochebuena" maxlength="40"></label>
    <div class="cta"><button type="button" class="btn" onclick="cerrarModalFestivoNuevo()">Cancelar</button><button type="button" class="btn p" onclick="guardarNuevoFestivo()">${ico("check")} Guardar</button></div>`);
  onNuevaFechaFestivoChange(); setTimeout(() => { const inp = document.getElementById("nfNombre"); if(inp) inp.focus(); }, 150);
}
function cerrarModalFestivoNuevo(){ const m = document.getElementById("modalFestivoNuevo"); if(m) m.remove(); }
function onNuevaFechaFestivoChange(){
  const el = document.getElementById("nfAviso"), inp = document.getElementById("nfFecha"); if(!el || !inp) return;
  const v = inp.value; if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ el.innerHTML = ""; el.className = ""; return; }
  const p = v.split("-"), d = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2])), dia = d.getDay();
  const dup = festivos.find(f => f.fecha === v);
  if(dup){ el.className = "alert w"; el.innerHTML = ico("triangle-alert") + "<div>Ya existe un festivo ese día (" + dup.nombre + ")</div>"; }
  else if(dia === 0 || dia === 1){ el.className = "alert i"; el.innerHTML = ico("info") + "<div>Cae en " + (dia === 0 ? "domingo" : "lunes") + " (día de descanso habitual)</div>"; }
  else { el.className = "alert g"; el.innerHTML = ico("circle-check") + "<div>Día laborable válido</div>"; }
}
function guardarNuevoFestivo(){
  const fecha = document.getElementById("nfFecha").value, nombre = (document.getElementById("nfNombre").value || "").trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)){ alert("Selecciona una fecha válida."); return; }
  if(!nombre){ alert("Escribe un nombre para el festivo."); return; }
  if(festivos.find(f => f.fecha === fecha)){ alert("Ya existe un festivo en esa fecha."); return; }
  const p = fecha.split("-"), d = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2])), dia = d.getDay();
  if(dia === 0 || dia === 1){ if(!confirm("⚠️ Esa fecha cae en " + (dia === 0 ? "Domingo" : "Lunes") + ".\n\nNormalmente no cuenta como laborable, pero puedes guardarlo igualmente.\n\n¿Quieres añadirlo de todas formas?")) return; }
  festivos.push({ fecha, nombre, trabajado: true, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false });
  festivos.sort((a,b) => a.fecha.localeCompare(b.fecha));
  saveFestivos(); cerrarModalFestivoNuevo(); renderDiasTrabajo(); mostrarToast("✅ Festivo añadido: " + nombre);
}
