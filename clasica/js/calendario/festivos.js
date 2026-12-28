/* calendario/festivos.js — Festivos: modal de cada festivo, añadir festivo nuevo e importar .ics. */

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
      const msg = "📥 IMPORTAR CALENDARIO\n\nAños detectados: " + aniosTxt + "\n📅 Festivos en día trabajado (caducan +2 meses): " + nuevosFestivosTrab.length + "\n📅 Festivos en día libre (caducan 31 dic): " + nuevosFestivosLibres.length + "\n👤 Personales/Vacaciones: " + nuevosPersonales.length + "\n\n¿Cómo quieres aplicar?\n\n👉 Aceptar = AÑADIR (fusiona con lo que ya tienes)\n👉 Cancelar = REEMPLAZAR el año del .ics";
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
  const m = document.createElement("div");
  m.id = "modalFestivoNuevo"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155"><div style="font-size:16px;font-weight:900;color:#38bdf8;text-align:center;margin-bottom:16px">📅 Nuevo festivo</div><div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">FECHA</div><input type="date" id="nfFecha" value="${fechaDefault}" onchange="onNuevaFechaFestivoChange()" style="width:100%;font-size:16px;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:12px;outline:none"><div id="nfAviso" style="font-size:12px;color:#a7f3d0;background:#164e63;padding:10px 12px;border-radius:8px;margin-bottom:12px;line-height:1.4;text-align:center"></div><div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">NOMBRE</div><input type="text" id="nfNombre" placeholder="Ej: Nochebuena" maxlength="40" style="width:100%;font-size:14px;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:16px;outline:none"><div style="display:flex;gap:8px"><button type="button" onclick="cerrarModalFestivoNuevo()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button><button type="button" onclick="guardarNuevoFestivo()" style="flex:1;background:#0891b2;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Guardar</button></div></div>`;
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) cerrarModalFestivoNuevo(); });
  onNuevaFechaFestivoChange(); setTimeout(() => { const inp = document.getElementById("nfNombre"); if(inp) inp.focus(); }, 150);
}
function cerrarModalFestivoNuevo(){ const m = document.getElementById("modalFestivoNuevo"); if(m) m.remove(); }
function onNuevaFechaFestivoChange(){
  const el = document.getElementById("nfAviso"), inp = document.getElementById("nfFecha"); if(!el || !inp) return;
  const v = inp.value; if(!/^\d{4}-\d{2}-\d{2}$/.test(v)){ el.innerHTML = ""; return; }
  const p = v.split("-"), d = new Date(parseInt(p[0]), parseInt(p[1])-1, parseInt(p[2])), dia = d.getDay();
  const dup = festivos.find(f => f.fecha === v);
  if(dup){ el.innerHTML = "⚠️ Ya existe un festivo ese día (" + dup.nombre + ")"; el.style.background = "#78350f"; el.style.color = "#fde68a"; }
  else if(dia === 0 || dia === 1){ el.innerHTML = "ℹ️ Cae en " + (dia === 0 ? "Domingo" : "Lunes") + " (día de descanso habitual)"; el.style.background = "#1e3a8a"; el.style.color = "#bfdbfe"; }
  else { el.innerHTML = "✅ Día laborable válido"; el.style.background = "#164e63"; el.style.color = "#a7f3d0"; }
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
