/* calendario/dias.js — Días no trabajados (semana), días asignados y días personales. */

/* ==================== PANTALLA DÍAS NO TRABAJADOS ==================== */
const ORDEN_DIAS_VISUAL = [1, 2, 3, 4, 5, 6, 0];
const NOMBRES_DIAS_CORTOS = { 1:"L", 2:"M", 3:"X", 4:"J", 5:"V", 6:"S", 0:"D" };

function abrirDiasNoTrabajadosPantalla(){
  const d = document.getElementById("drawer"), o = document.getElementById("overlay");
  if(d) d.classList.remove("active"); if(o) o.classList.remove("active");
  const prev = document.getElementById("modalDiasNoTrab"); if(prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalDiasNoTrab"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  const renderBotones = () => ORDEN_DIAS_VISUAL.map(dia => {
    const activo = diasNoTrabajados.includes(dia);
    const bg = activo ? "#7f1d1d" : "#1e293b", borde = activo ? "#ef4444" : "#475569", color = activo ? "#fca5a5" : "#94a3b8";
    return `<button type="button" data-dia="${dia}" style="flex:1;min-width:0;padding:14px 4px;border-radius:10px;border:2px solid ${borde};background:${bg};color:${color};font-weight:900;font-size:15px;cursor:pointer">${NOMBRES_DIAS_CORTOS[dia]}</button>`;
  }).join("");
  const textoTotales = () => { if(diasNoTrabajados.length === 0) return "⚠️ No has marcado ningún día libre"; const ordenados = diasNoTrabajados.slice().sort((a,b) => ORDEN_DIAS_VISUAL.indexOf(a) - ORDEN_DIAS_VISUAL.indexOf(b)); return "Días libres: " + ordenados.map(d => NOMBRES_DIAS_CORTOS[d]).join(", "); };
  const pintar = () => {
    m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:400px;width:100%;border:1px solid #334155"><div style="font-size:16px;font-weight:900;color:#fca5a5;text-align:center;margin-bottom:6px">📅 Días no trabajados</div><div style="font-size:12px;color:#94a3b8;text-align:center;margin-bottom:18px;line-height:1.4">Marca los días que <b>NO</b> trabajas.<br>Los festivos que caigan en estos días caducan el <b>31 de diciembre</b>.</div><div id="diasNoTrabBotones" style="display:flex;gap:6px;margin-bottom:18px">${renderBotones()}</div><div style="font-size:12px;color:#a7f3d0;background:#164e63;padding:10px 12px;border-radius:8px;margin-bottom:16px;line-height:1.4;text-align:center">${textoTotales()}</div><div style="display:flex;gap:8px"><button type="button" id="diasNoTrabCancelar" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button><button type="button" id="diasNoTrabGuardar" style="flex:1;background:#0891b2;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Guardar</button></div></div>`;
    m.querySelectorAll("[data-dia]").forEach(btn => { btn.onclick = () => { const dia = parseInt(btn.dataset.dia); const idx = diasNoTrabajados.indexOf(dia); if(idx >= 0) diasNoTrabajados.splice(idx, 1); else diasNoTrabajados.push(dia); pintar(); }; });
    document.getElementById("diasNoTrabCancelar").onclick = () => m.remove();
    document.getElementById("diasNoTrabGuardar").onclick = () => { saveDiasNoTrabajados(); m.remove(); const txt = diasNoTrabajados.length ? diasNoTrabajados.slice().sort((a,b) => ORDEN_DIAS_VISUAL.indexOf(a) - ORDEN_DIAS_VISUAL.indexOf(b)).map(d => NOMBRES_DIAS_CORTOS[d]).join(", ") : "ninguno"; mostrarToast("✅ Días no trabajados: " + txt); try { renderDiasTrabajo(); } catch(e){} try { renderResetPanel(); } catch(e){} try { programarAvisosFestivos(); } catch(e){} };
  };
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) m.remove(); }); pintar();
}

/* ==================== MODALES DEL CALENDARIO ==================== */
function abrirModalDiasAsignados(){
  const anio = diasAnioVista, actuales = parseInt(diasVacacionesAsignados[String(anio)]) || 0;
  const prev = document.getElementById("modalDiasAsignados"); if(prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalDiasAsignados"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155"><div style="font-size:16px;font-weight:900;color:#22d3ee;text-align:center;margin-bottom:6px">🏖️ Días de vacaciones</div><div style="font-size:13px;color:#94a3b8;text-align:center;margin-bottom:18px">Año ${anio}</div><div style="font-size:12px;color:#94a3b8;font-weight:700;margin-bottom:8px;line-height:1.4;text-align:center">¿Cuántos días te ha asignado la empresa este año?</div><input type="number" id="diasAsignadosInput" min="0" max="365" value="${actuales}" style="width:100%;font-size:36px;font-weight:900;padding:16px;border-radius:12px;border:2px solid #0891b2;background:#0f172a;color:#22d3ee;text-align:center;outline:none;margin-bottom:8px"><div style="display:flex;justify-content:center;gap:6px;margin-bottom:18px"><button type="button" onclick="setDiasAsignadosQuick(20)" style="background:#1e293b;color:#94a3b8;border:1px solid #334155;border-radius:8px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer">20</button><button type="button" onclick="setDiasAsignadosQuick(22)" style="background:#1e293b;color:#94a3b8;border:1px solid #334155;border-radius:8px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer">22</button><button type="button" onclick="setDiasAsignadosQuick(25)" style="background:#1e293b;color:#94a3b8;border:1px solid #334155;border-radius:8px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer">25</button><button type="button" onclick="setDiasAsignadosQuick(30)" style="background:#1e293b;color:#94a3b8;border:1px solid #334155;border-radius:8px;padding:6px 12px;font-weight:700;font-size:13px;cursor:pointer">30</button></div><div style="display:flex;gap:8px"><button type="button" onclick="cerrarModalDiasAsignados()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button><button type="button" onclick="guardarDiasAsignados()" style="flex:1;background:#0891b2;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Guardar</button></div></div>`;
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) cerrarModalDiasAsignados(); });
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
  const m = document.createElement("div");
  m.id = "modalDiaPersonal"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155"><div style="font-size:16px;font-weight:900;color:#a78bfa;text-align:center;margin-bottom:16px">${esNuevo ? "👤 Nuevo día personal" : "👤 Editar día personal"}</div><div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">FECHA</div><input type="date" id="dpFecha" value="${fecha}" style="width:100%;font-size:16px;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:14px;outline:none"><div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">NOTA (OPCIONAL)</div><input type="text" id="dpNota" placeholder="Ej: fiesta familiar" value="${existente && existente.nota ? existente.nota : ''}" style="width:100%;font-size:14px;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:16px;outline:none"><div style="display:flex;gap:8px"><button type="button" onclick="cerrarModalDiaPersonal()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button><button type="button" onclick="guardarDiaPersonal('${fechaExistente || ''}')" style="flex:1;background:#7c3aed;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Guardar</button></div></div>`;
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) cerrarModalDiaPersonal(); });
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
