/* calendario/vacaciones.js — Modal para añadir vacaciones (calendario de selección y rangos). */

/* ==================== MODAL VACACIONES ==================== */

function abrirModalVacaciones(){
  const prev = document.getElementById("modalVacaciones"); if(prev) prev.remove();
  const hoy = new Date();
  vacCalAnio = hoy.getFullYear(); vacCalMes = hoy.getMonth(); vacCalInicio = null; vacCalFin = null;
  const m = document.createElement("div");
  m.id = "modalVacaciones"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:18px;max-width:420px;width:100%;border:1px solid #334155;margin:auto"><div style="font-size:16px;font-weight:900;color:#22d3ee;text-align:center;margin-bottom:4px">🏖️ Añadir vacaciones</div><div style="font-size:11px;color:#94a3b8;text-align:center;margin-bottom:14px">Pulsa el primer día y luego el último</div><div id="vacCalendarioBox"></div><div id="vacPreview" style="font-size:12px;color:#a7f3d0;background:#164e63;padding:10px 12px;border-radius:8px;margin:12px 0;line-height:1.4;text-align:center;min-height:20px"></div><div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap" id="vacRapidosBox"></div><div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">NOTA (OPCIONAL)</div><input type="text" id="vacNota" placeholder="Ej: Verano 2026" style="width:100%;font-size:14px;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:14px;outline:none;box-sizing:border-box"><div style="display:flex;gap:8px"><button type="button" onclick="cerrarModalVacaciones()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button><button type="button" onclick="guardarVacaciones()" style="flex:1;background:#0891b2;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Guardar</button></div></div>`;
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) cerrarModalVacaciones(); });
  renderVacCalendario(); renderVacPreview(); renderVacRapidos();
}
function cerrarModalVacaciones(){ const m = document.getElementById("modalVacaciones"); if(m) m.remove(); vacCalInicio = null; vacCalFin = null; }

function renderVacCalendario(){
  const box = document.getElementById("vacCalendarioBox"); if(!box) return;
  const nombresMes = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  const primerDia = new Date(vacCalAnio, vacCalMes, 1), totalDias = new Date(vacCalAnio, vacCalMes + 1, 0).getDate(), diaSemanaInicio = (primerDia.getDay() + 6) % 7;
  let html = `<div style="background:#0f172a;border:1px solid #334155;border-radius:12px;padding:12px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><button type="button" onclick="cambiarMesVacCal(-1)" style="background:#334155;color:#fff;border:none;width:34px;height:34px;border-radius:8px;font-size:16px;font-weight:900;cursor:pointer">◀</button><div style="font-size:15px;font-weight:900;color:#38bdf8">${nombresMes[vacCalMes]} (${vacCalMes+1}) ${vacCalAnio}</div><button type="button" onclick="cambiarMesVacCal(1)" style="background:#334155;color:#fff;border:none;width:34px;height:34px;border-radius:8px;font-size:16px;font-weight:900;cursor:pointer">▶</button></div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-bottom:6px">${["L","M","X","J","V","S","D"].map(d => `<div style="text-align:center;font-size:10px;color:#64748b;font-weight:900">${d}</div>`).join("")}</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px">`;
  for(let i = 0; i < diaSemanaInicio; i++) html += `<div style="aspect-ratio:1"></div>`;
  for(let d = 1; d <= totalDias; d++){
    const fechaStr = `${vacCalAnio}-${String(vacCalMes+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    const dia = new Date(vacCalAnio, vacCalMes, d).getDay();
    const esFinde = (dia === 0 || dia === 1);
    const festivo = festivos.find(f => f.fecha === fechaStr && f.trabajado), festivoNoTrab = festivos.find(f => f.fecha === fechaStr && !f.trabajado);
    const yaEsPersonal = diasPersonales.find(x => x.fecha === fechaStr);
    let enRango = false, esExtremo = false;
    if(vacCalInicio && vacCalFin){ enRango = fechaStr >= vacCalInicio && fechaStr <= vacCalFin; esExtremo = (fechaStr === vacCalInicio || fechaStr === vacCalFin); }
    else if(vacCalInicio){ enRango = fechaStr === vacCalInicio; esExtremo = true; }
    let bg, color, border;
    if(esExtremo){ bg = "#22d3ee"; color = "#0f172a"; border = "#0891b2"; }
    else if(enRango){ bg = "#164e63"; color = "#a5f3fc"; border = "#0891b2"; }
    else if(yaEsPersonal){ bg = "#1e293b"; color = "#64748b"; border = "#334155"; }
    else if(festivo){ bg = "#78350f"; color = "#fbbf24"; border = "#b45309"; }
    else if(festivoNoTrab){ bg = "#1e293b"; color = "#64748b"; border = "#334155"; }
    else if(esFinde){ bg = "#0f172a"; color = "#475569"; border = "#1e293b"; }
    else { bg = "#1e293b"; color = "#cbd5e1"; border = "#334155"; }
    const hoy = new Date(), esHoy = (hoy.getFullYear() === vacCalAnio && hoy.getMonth() === vacCalMes && hoy.getDate() === d);
    const clickable = !yaEsPersonal && !festivoNoTrab;
    const onclick = clickable ? `onclick="clickDiaVac('${fechaStr}')"` : "";
    html += `<div ${onclick} style="aspect-ratio:1;background:${bg};border:1px solid ${border};border-radius:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:${clickable?'pointer':'default'};position:relative;${esHoy ? "box-shadow:0 0 0 2px #3b82f6 inset;" : ""}"><div style="font-size:12px;color:${color};font-weight:${esHoy||esExtremo?'900':'600'}">${d}</div>${festivo && !enRango && !esExtremo ? `<div style="width:5px;height:5px;border-radius:50%;background:#fbbf24;margin-top:1px"></div>` : ""}</div>`;
  }
  html += `</div></div><div style="display:flex;justify-content:center;gap:12px;font-size:10px;color:#94a3b8;margin-top:8px;flex-wrap:wrap"><span style="display:flex;align-items:center;gap:3px"><span style="display:inline-block;width:10px;height:10px;background:#1e293b;border:1px solid #334155;border-radius:2px"></span>Laborable</span><span style="display:flex;align-items:center;gap:3px"><span style="display:inline-block;width:10px;height:10px;background:#78350f;border:1px solid #b45309;border-radius:2px"></span>Festivo</span><span style="display:flex;align-items:center;gap:3px"><span style="display:inline-block;width:10px;height:10px;background:#0f172a;border:1px solid #1e293b;border-radius:2px"></span>Descanso (D-L)</span></div>`;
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
  if(!vacCalInicio){ el.innerHTML = "👆 Pulsa el <b>primer día</b> en el calendario"; return; }
  if(!vacCalFin){ el.innerHTML = "📍 Inicio: <b>" + formatearFechaBonita(vacCalInicio) + "</b><br>Pulsa el <b>último día</b>"; return; }
  const a = new Date(vacCalInicio + "T00:00:00"), b = new Date(vacCalFin + "T00:00:00");
  let nat = 0, lab = 0, fest = 0;
  const cursor = new Date(a);
  while(cursor <= b){ nat++; const dia = cursor.getDay(); if(dia !== 0 && dia !== 1){ const s = cursor.getFullYear() + "-" + String(cursor.getMonth()+1).padStart(2,"0") + "-" + String(cursor.getDate()).padStart(2,"0"); if(festivos.find(f => f.fecha === s && f.trabajado)) fest++; else lab++; } cursor.setDate(cursor.getDate() + 1); }
  const rango = (vacCalInicio === vacCalFin) ? formatearFechaBonita(vacCalInicio) : formatearFechaBonita(vacCalInicio) + " → " + formatearFechaBonita(vacCalFin);
  let txt = "📅 <b>" + rango + "</b><br>"; txt += nat + " día" + (nat !== 1 ? "s" : "") + " naturales · "; txt += "<span style='color:#4ade80'>" + lab + " laborable" + (lab !== 1 ? "s" : "") + "</span>"; if(fest > 0) txt += " · <span style='color:#fbbf24'>" + fest + " festivo" + (fest !== 1 ? "s" : "") + "</span>";
  el.innerHTML = txt;
}
function renderVacRapidos(){
  const box = document.getElementById("vacRapidosBox"); if(!box) return;
  if(!vacCalInicio){ box.innerHTML = ""; return; }
  box.innerHTML = `<div style="font-size:10px;color:#64748b;font-weight:800;width:100%;margin-bottom:2px">ATAJOS · CUENTAN DESDE EL INICIO</div><button type="button" onclick="vacRangoDesdeInicio(1)" style="flex:1;min-width:60px;background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:8px;padding:8px;font-weight:800;font-size:12px;cursor:pointer">1 día</button><button type="button" onclick="vacRangoDesdeInicio(2)" style="flex:1;min-width:60px;background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:8px;padding:8px;font-weight:800;font-size:12px;cursor:pointer">2 días</button><button type="button" onclick="vacRangoDesdeInicio(3)" style="flex:1;min-width:60px;background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:8px;padding:8px;font-weight:800;font-size:12px;cursor:pointer">3 días</button><button type="button" onclick="vacRangoDesdeInicio(5)" style="flex:1;min-width:60px;background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:8px;padding:8px;font-weight:800;font-size:12px;cursor:pointer">5 días</button><button type="button" onclick="vacRangoDesdeInicio(7)" style="flex:1;min-width:60px;background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:8px;padding:8px;font-weight:800;font-size:12px;cursor:pointer">7 días</button><button type="button" onclick="resetVacSeleccion()" style="flex:1;min-width:60px;background:#7f1d1d;color:#fca5a5;border:1px solid #b91c1c;border-radius:8px;padding:8px;font-weight:800;font-size:12px;cursor:pointer">🗑️</button>`;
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
