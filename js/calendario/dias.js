/* calendario/dias.js — Días no trabajados (semana), días asignados y días personales. */

/* ==================== PANTALLA DÍAS NO TRABAJADOS ==================== */
const ORDEN_DIAS_VISUAL = [1, 2, 3, 4, 5, 6, 0];
const NOMBRES_DIAS_CORTOS = { 1:"L", 2:"M", 3:"X", 4:"J", 5:"V", 6:"S", 0:"D" };

function abrirDiasNoTrabajadosPantalla(){
  const d = document.getElementById("drawer"), o = document.getElementById("overlay");
  if(d) d.classList.remove("active"); if(o) o.classList.remove("active");
  const prev = document.getElementById("modalDiasNoTrab"); if(prev) prev.remove();
  const m = uiVentana("modalDiasNoTrab", "");
  const renderBotones = () => ORDEN_DIAS_VISUAL.map(dia => {
    const activo = diasNoTrabajados.includes(dia);
    return `<button type="button" data-dia="${dia}" class="opc${activo ? " on" : ""}" style="--c:#ff5c5c;flex:1;min-width:0;padding:0">${NOMBRES_DIAS_CORTOS[dia]}</button>`;
  }).join("");
  const textoTotales = () => { if(diasNoTrabajados.length === 0) return "No has marcado ningún día libre"; const ordenados = diasNoTrabajados.slice().sort((a,b) => ORDEN_DIAS_VISUAL.indexOf(a) - ORDEN_DIAS_VISUAL.indexOf(b)); return "Días libres: " + ordenados.map(d => NOMBRES_DIAS_CORTOS[d]).join(", "); };
  const pintar = () => {
    m.querySelector(".ventana-c").innerHTML = `<div class="grab"></div><h3>${ico("calendar-x")} Días no trabajados</h3><div class="sub">Marca los días que <b>no</b> trabajas. Los festivos que caigan en estos días caducan como las vacaciones: el último día de febrero del año siguiente.</div>
      <div id="diasNoTrabBotones" style="display:flex;gap:6px;margin-bottom:14px">${renderBotones()}</div>
      <div class="alert ${diasNoTrabajados.length ? "i" : "w"}">${ico("calendar-days")}<div>${textoTotales()}</div></div>
      <div class="cta"><button type="button" class="btn" id="diasNoTrabCancelar">Cancelar</button><button type="button" class="btn p" id="diasNoTrabGuardar">${ico("check")} Guardar</button></div>`;
    m.querySelectorAll("[data-dia]").forEach(btn => { btn.onclick = () => { const dia = parseInt(btn.dataset.dia); const idx = diasNoTrabajados.indexOf(dia); if(idx >= 0) diasNoTrabajados.splice(idx, 1); else diasNoTrabajados.push(dia); pintar(); }; });
    document.getElementById("diasNoTrabCancelar").onclick = () => m.remove();
    document.getElementById("diasNoTrabGuardar").onclick = () => { saveDiasNoTrabajados(); m.remove(); const txt = diasNoTrabajados.length ? diasNoTrabajados.slice().sort((a,b) => ORDEN_DIAS_VISUAL.indexOf(a) - ORDEN_DIAS_VISUAL.indexOf(b)).map(d => NOMBRES_DIAS_CORTOS[d]).join(", ") : "ninguno"; mostrarToast("✅ Días no trabajados: " + txt); try { renderDiasTrabajo(); } catch(e){} try { renderResetPanel(); } catch(e){} try { programarAvisosFestivos(); } catch(e){} };
  };
  pintar();
}

/* ==================== MODALES DEL CALENDARIO ==================== */
function abrirModalDiasAsignados(){
  const anio = diasAnioVista, actuales = parseInt(diasVacacionesAsignados[String(anio)]) || 0;
  const prev = document.getElementById("modalDiasAsignados"); if(prev) prev.remove();
  uiVentana("modalDiasAsignados", `<h3>${ico("tree-palm")} Días de vacaciones</h3><div class="sub">Año ${anio} · ¿cuántos días te ha asignado la empresa?</div>
    <input type="number" id="diasAsignadosInput" min="0" max="365" value="${actuales}" style="font-size:38px;font-weight:900;text-align:center;color:#22d3ee">
    <div class="rapidos" style="justify-content:center">${[20,22,25,30].map(n => `<button type="button" class="btn-mini gris" onclick="setDiasAsignadosQuick(${n})">${n}</button>`).join("")}</div>
    <div class="cta"><button type="button" class="btn" onclick="cerrarModalDiasAsignados()">Cancelar</button><button type="button" class="btn p" onclick="guardarDiasAsignados()">${ico("check")} Guardar</button></div>`);
}
function cerrarModalDiasAsignados(){ const m = document.getElementById("modalDiasAsignados"); if(m) m.remove(); }
function setDiasAsignadosQuick(n){ const inp = document.getElementById("diasAsignadosInput"); if(inp) inp.value = n; }
function guardarDiasAsignados(){
  const inp = document.getElementById("diasAsignadosInput"); if(!inp) return;
  const n = parseInt(inp.value) || 0;
  diasVacacionesAsignados[String(diasAnioVista)] = Math.max(0, n); saveVacacionesAsignados();
  cerrarModalDiasAsignados(); renderDiasTrabajo(); mostrarToast("🏖️ Guardado: " + n + " días en " + diasAnioVista);
}

function abrirModalDiaPersonal(fechaExistente){
  const prev = document.getElementById("modalDiaPersonal"); if(prev) prev.remove();
  const esNuevo = !fechaExistente; const hoy = new Date();
  const fechaDefault = hoy.getFullYear() + "-" + String(hoy.getMonth()+1).padStart(2,"0") + "-" + String(hoy.getDate()).padStart(2,"0");
  const fecha = fechaExistente || fechaDefault; const existente = fechaExistente ? diasPersonales.find(d => d.fecha === fechaExistente) : null;
  uiVentana("modalDiaPersonal", `<h3>${ico("user")} ${esNuevo ? "Nuevo día personal" : "Editar día personal"}</h3><div class="sub">Tienes 2 al año</div>
    <label class="campo">Fecha<input type="date" id="dpFecha" value="${fecha}"></label>
    <label class="campo">Nota (opcional)<input type="text" id="dpNota" placeholder="Ej: fiesta familiar" value="${existente && existente.nota ? existente.nota : ''}"></label>
    <div class="cta"><button type="button" class="btn" onclick="cerrarModalDiaPersonal()">Cancelar</button><button type="button" class="btn p" onclick="guardarDiaPersonal('${fechaExistente || ''}')">${ico("check")} Guardar</button></div>`);
}
function cerrarModalDiaPersonal(){ const m = document.getElementById("modalDiaPersonal"); if(m) m.remove(); }
function guardarDiaPersonal(fechaVieja){
  const fecha = document.getElementById("dpFecha").value, nota = document.getElementById("dpNota").value.trim();
  if(!fecha){ alert("Elige una fecha."); return; }
  const anio = parseInt(fecha.slice(0,4));
  const otros = diasPersonales.filter(d => d.fecha !== fechaVieja && parseInt(d.fecha.slice(0,4)) === anio && (!d.tipo || d.tipo === "personal"));
  if(otros.length >= 2){ alert("⚠️ Ya tienes 2 días personales en " + anio + "."); return; }
  if(fechaVieja) diasPersonales = diasPersonales.filter(d => d.fecha !== fechaVieja);
  diasPersonales = diasPersonales.filter(d => d.fecha !== fecha);
  diasPersonales.push({ fecha, nota, tipo: "personal" }); diasPersonales.sort((a,b) => a.fecha.localeCompare(b.fecha));
  saveDiasPersonales(); cerrarModalDiaPersonal(); renderDiasTrabajo(); mostrarToast("✅ Día personal guardado");
}
function borrarDiaPersonal(fecha){
  const item = diasPersonales.find(d => d.fecha === fecha); if(!item) return;
  const esVacacion = item.tipo === "vacacion";
  const txt = esVacacion ? "¿Borrar este día de vacaciones?" : "¿Borrar este día personal?";
  if(!confirm(txt)) return;
  diasPersonales = diasPersonales.filter(d => d.fecha !== fecha); saveDiasPersonales(); renderDiasTrabajo();
  mostrarToast(esVacacion ? "🏖️ Día de vacaciones borrado" : "👤 Día personal borrado");
}
