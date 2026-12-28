/* calendario/vacaciones.js — Modal para añadir vacaciones (calendario de selección y rangos). */

/* ==================== MODAL VACACIONES ==================== */

function abrirModalVacaciones(){
  const prev = document.getElementById("modalVacaciones"); if(prev) prev.remove();
  const hoy = new Date();
  vacCalAnio = hoy.getFullYear(); vacCalMes = hoy.getMonth(); vacCalInicio = null; vacCalFin = null;
  uiVentana("modalVacaciones", `<h3>${ico("tree-palm")} Añadir vacaciones</h3><div class="sub">Toca el primer día y luego el último</div>
    <div id="vacCalendarioBox"></div>
    <div id="vacPreview" class="alert i" style="margin:12px 0"></div>
    <div id="vacRapidosBox" class="rapidos"></div>
    <label class="campo">Nota (opcional)<input type="text" id="vacNota" placeholder="Ej: Verano 2026"></label>
    <div class="cta"><button type="button" class="btn" onclick="cerrarModalVacaciones()">Cancelar</button><button type="button" class="btn p" onclick="guardarVacaciones()">${ico("check")} Guardar</button></div>`, { cerrarFuera: false });
  renderVacCalendario(); renderVacPreview(); renderVacRapidos();
}
function cerrarModalVacaciones(){ const m = document.getElementById("modalVacaciones"); if(m) m.remove(); vacCalInicio = null; vacCalFin = null; }

function renderVacCalendario(){
  const box = document.getElementById("vacCalendarioBox"); if(!box) return;
  const nombresMes = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const primerDia = new Date(vacCalAnio, vacCalMes, 1), totalDias = new Date(vacCalAnio, vacCalMes + 1, 0).getDate(), diaSemanaInicio = (primerDia.getDay() + 6) % 7;
  let html = `<div class="card" style="padding:12px"><div class="cal-cab"><button type="button" class="icon" onclick="cambiarMesVacCal(-1)" aria-label="Mes anterior">${ico("chevron-left")}</button><b>${nombresMes[vacCalMes]} ${vacCalAnio}</b><button type="button" class="icon" onclick="cambiarMesVacCal(1)" aria-label="Mes siguiente">${ico("chevron-right")}</button></div><div class="cal-sem">${["L","M","X","J","V","S","D"].map(d => `<span>${d}</span>`).join("")}</div><div class="cal-g">`;
  for(let i = 0; i < diaSemanaInicio; i++) html += `<div class="cd vacia"></div>`;
  for(let d = 1; d <= totalDias; d++){
    const fechaStr = `${vacCalAnio}-${String(vacCalMes+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const dia = new Date(vacCalAnio, vacCalMes, d).getDay();
    const esFinde = (dia === 0 || dia === 1);
    const festivo = festivos.find(f => f.fecha === fechaStr && f.trabajado), festivoNoTrab = festivos.find(f => f.fecha === fechaStr && !f.trabajado);
    const yaEsPersonal = diasPersonales.find(x => x.fecha === fechaStr);
    let enRango = false, esExtremo = false;
    if(vacCalInicio && vacCalFin){ enRango = fechaStr >= vacCalInicio && fechaStr <= vacCalFin; esExtremo = (fechaStr === vacCalInicio || fechaStr === vacCalFin); }
    else if(vacCalInicio){ enRango = fechaStr === vacCalInicio; esExtremo = true; }
    let clase = "cd";
    if(esExtremo) clase += " v-ext"; else if(enRango) clase += " v-rango";
    else if(yaEsPersonal || festivoNoTrab) clase += " v-off";
    else if(festivo) clase += " v-fest";
    else if(esFinde) clase += " libre";
    const hoy = new Date(), esHoy = (hoy.getFullYear() === vacCalAnio && hoy.getMonth() === vacCalMes && hoy.getDate() === d);
    if(esHoy) clase += " hoy";
    const clickable = !yaEsPersonal && !festivoNoTrab;
    const onclick = clickable ? `onclick="clickDiaVac('${fechaStr}')"` : "";
    html += `<div ${onclick} class="${clase}"><b>${d}</b>${festivo && !enRango && !esExtremo ? `<i class="pfest"></i>` : ""}</div>`;
  }
  html += `</div><div class="cal-ley"><span><i style="background:var(--s2)"></i>Laborable</span><span><i style="background:#fbbf24"></i>Festivo</span><span><i style="background:#10151c;border:1px solid var(--line)"></i>Descanso (D-L)</span></div></div>`;
  box.innerHTML = html;
}
function cambiarMesVacCal(delta){ vacCalMes += delta; if(vacCalMes < 0){ vacCalMes = 11; vacCalAnio--; } else if(vacCalMes > 11){ vacCalMes = 0; vacCalAnio++; } renderVacCalendario(); }
function clickDiaVac(fechaStr){
  if(!vacCalInicio){ vacCalInicio = fechaStr; vacCalFin = null; renderVacCalendario(); renderVacPreview(); renderVacRapidos(); return; }
  if(vacCalInicio && !vacCalFin){
    if(fechaStr === vacCalInicio) vacCalFin = fechaStr;
    else if(fechaStr < vacCalInicio){ vacCalFin = vacCalInicio; vacCalInicio = fechaStr; }
    else vacCalFin = fechaStr;
    renderVacCalendario(); renderVacPreview(); renderVacRapidos(); return;
  }
  vacCalInicio = fechaStr; vacCalFin = null; renderVacCalendario(); renderVacPreview(); renderVacRapidos();
}
function renderVacPreview(){
  const el = document.getElementById("vacPreview"); if(!el) return;
  if(!vacCalInicio){ el.innerHTML = ico("info") + "<div>Toca el <b>primer día</b> en el calendario</div>"; return; }
  if(!vacCalFin){ el.innerHTML = ico("calendar-days") + "<div>Inicio: <b>" + formatearFechaBonita(vacCalInicio) + "</b><br>Toca el <b>último día</b></div>"; return; }
  const a = new Date(vacCalInicio + "T00:00:00"), b = new Date(vacCalFin + "T00:00:00");
  let nat = 0, lab = 0, fest = 0;
  const cursor = new Date(a);
  while(cursor <= b){ nat++; const dia = cursor.getDay(); if(dia !== 0 && dia !== 1){ const s = cursor.getFullYear() + "-" + String(cursor.getMonth()+1).padStart(2,"0") + "-" + String(cursor.getDate()).padStart(2,"0"); if(festivos.find(f => f.fecha === s && f.trabajado)) fest++; else lab++; } cursor.setDate(cursor.getDate() + 1); }
  const rango = (vacCalInicio === vacCalFin) ? formatearFechaBonita(vacCalInicio) : formatearFechaBonita(vacCalInicio) + " → " + formatearFechaBonita(vacCalFin);
  let txt = ico("calendar-check") + "<div><b>" + rango + "</b><br>"; txt += nat + " día" + (nat !== 1 ? "s" : "") + " naturales · "; txt += "<span class='ok'>" + lab + " laborable" + (lab !== 1 ? "s" : "") + "</span>"; if(fest > 0) txt += " · <span class='wr'>" + fest + " festivo" + (fest !== 1 ? "s" : "") + "</span>";
  el.innerHTML = txt + "</div>";
}
function renderVacRapidos(){
  const box = document.getElementById("vacRapidosBox"); if(!box) return;
  if(!vacCalInicio){ box.innerHTML = ""; return; }
  box.innerHTML = `<div class="lbl" style="width:100%">ATAJOS · DESDE EL INICIO</div>` + [1,2,3,5,7].map(n => `<button type="button" class="btn-mini gris" onclick="vacRangoDesdeInicio(${n})">${n} día${n>1?"s":""}</button>`).join("") + `<button type="button" class="btn-mini rojo-b" onclick="resetVacSeleccion()" aria-label="Quitar selección">${ico("trash-2")}</button>`;
}
function vacRangoDesdeInicio(n){ if(!vacCalInicio) return; const d = new Date(vacCalInicio + "T00:00:00"); d.setDate(d.getDate() + (n - 1)); const y = d.getFullYear(), mm = String(d.getMonth()+1).padStart(2,"0"), dd = String(d.getDate()).padStart(2,"0"); vacCalFin = y + "-" + mm + "-" + dd; renderVacCalendario(); renderVacPreview(); renderVacRapidos(); }
function resetVacSeleccion(){ vacCalInicio = null; vacCalFin = null; renderVacCalendario(); renderVacPreview(); renderVacRapidos(); }

function guardarVacaciones(){
  const nota = (document.getElementById("vacNota") || {}).value || ""; const notaFinal = nota.trim() || "Vacaciones";
  if(!vacCalInicio || !vacCalFin){ alert("Selecciona un rango en el calendario."); return; }
  const ini = new Date(vacCalInicio + "T00:00:00"), fin = new Date(vacCalFin + "T00:00:00");
  const laborables = [], festivosEnRango = [];
  const cursor = new Date(ini);
  while(cursor <= fin){
    const dia = cursor.getDay();
    const s = cursor.getFullYear() + "-" + String(cursor.getMonth()+1).padStart(2,"0") + "-" + String(cursor.getDate()).padStart(2,"0");
    const fest = festivos.find(f => f.fecha === s && f.trabajado);
    const yaEsPersonal = diasPersonales.find(d => d.fecha === s);
    if(dia !== 0 && dia !== 1){ if(fest){ if(!yaEsPersonal) festivosEnRango.push({ fecha: s, nombre: fest.nombre }); } else if(!yaEsPersonal){ laborables.push(s); } }
    else { if(fest && !yaEsPersonal){ festivosEnRango.push({ fecha: s, nombre: fest.nombre }); } }
    cursor.setDate(cursor.getDate() + 1);
  }
  let festivosAVisualizar = [];
  if(festivosEnRango.length > 0){
    const lista = festivosEnRango.map(f => "· " + formatearFechaBonita(f.fecha) + " (" + f.nombre + ")").join("\n");
    const msg = "🎉 Hay " + festivosEnRango.length + " festivo" + (festivosEnRango.length !== 1 ? "s" : "") + " dentro del rango:\n\n" + lista + "\n\n¿Quieres marcarlos como vacaciones también?\n\n👉 Aceptar = SÍ (se ven como vacación, pero NO cuentan como día gastado)\n👉 Cancelar = NO (siguen como festivos normales)";
    if(confirm(msg)) festivosAVisualizar = festivosEnRango.map(f => f.fecha);
  }
  laborables.forEach(fecha => { diasPersonales.push({ fecha, nota: notaFinal, tipo: "vacacion" }); });
  festivosAVisualizar.forEach(fecha => { diasPersonales.push({ fecha, nota: notaFinal, tipo: "vacacion", noCuenta: true }); });
  if(laborables.length === 0 && festivosAVisualizar.length === 0){ alert("⚠️ No hay días nuevos que añadir en ese rango.\n\n(Puede que ya estuvieran todos)"); return; }
  diasPersonales.sort((a,b) => a.fecha.localeCompare(b.fecha));
  saveDiasPersonales(); cerrarModalVacaciones(); renderDiasTrabajo();
  let toast = "🏖️ " + laborables.length + " día(s) de vacaciones añadido(s)";
  if(festivosAVisualizar.length > 0) toast += " · " + festivosAVisualizar.length + " festivo(s) marcados como vacación (sin contar)";
  mostrarToast(toast);
}
