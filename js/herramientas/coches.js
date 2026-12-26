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
    ? `<div onclick="copiarIdEmpleado('${id}')" title="Mi ID de empleado (toca para copiar)" style="flex-shrink:0;background:#0f172a;border:2px solid #38bdf8;border-radius:10px;padding:6px 10px;text-align:center;cursor:pointer"><div style="font-size:9px;color:#7dd3fc;font-weight:900;letter-spacing:1px">MI ID</div><div style="font-size:18px;font-weight:900;color:#fff;letter-spacing:1px;line-height:1.1">${id}</div></div>`
    : `<div onclick="copiarIdEmpleado('${id}')" title="Mi ID de empleado" style="flex-shrink:0;height:38px;box-sizing:border-box;background:#0f172a;border:1px solid #38bdf8;border-radius:10px;padding:2px 7px;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:pointer"><span style="font-size:8px;color:#7dd3fc;font-weight:900;letter-spacing:0.5px;line-height:1">ID</span><span style="font-size:12px;font-weight:900;color:#fff;line-height:1.2">${id}</span></div>`;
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

  const svgCombustible = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M3 22V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v18"/><path d="M3 13h10"/><path d="M13 8h2a2 2 0 0 1 2 2v6a2 2 0 0 0 4 0V9l-3-3"/></svg>`;
  const svgBarca = `<svg viewBox="0 0 20 13" width="18" height="12" style="display:inline-block;vertical-align:middle;border-radius:2px;box-shadow:0 0 0 1px rgba(255,255,255,0.35)"><rect width="20" height="13" fill="#004d98"/><rect x="4" width="4" height="13" fill="#a50044"/><rect x="12" width="4" height="13" fill="#a50044"/></svg>`;
  const svgSinPeaje = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M2 20 V10 L6 6 L10 10 V20"/><rect x="4.5" y="12" width="3" height="3"/><path d="M14 20 V9"/><path d="M14 9 L22 5"/><path d="M1 20 H23"/></svg>`;

  const styleDefault = "background:#1e293b;border:2px solid #475569;color:#fff";
  const styleRojo    = "background:#7f1d1d;border:2px solid #ef4444;color:#fff";
  const styleVerde   = "background:#14532d;border:2px solid #22c55e;color:#fff";
  const styleComb  = cb => cb ? styleDefault : styleRojo;
  const styleBarca = pb => pb ? styleVerde   : styleDefault;
  const styleSinPeaje = sp => sp ? styleRojo : styleDefault;

  let html = `
    <div style="background:${cocheData ? 'linear-gradient(135deg,#064e3b,#065f46)' : '#1e293b'};border:2px solid ${cocheData ? '#10b981' : '#475569'};border-radius:16px;padding:16px;margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:${cocheData ? '12px' : '4px'}"><div style="font-size:13px;color:${cocheData ? '#a7f3d0' : '#94a3b8'};font-weight:900;letter-spacing:1px">🚗 ${cocheData ? 'MI COCHE AHORA' : 'SIN COCHE ASIGNADO'}</div>${htmlIdEmpleado(true)}</div>
      ${cocheData ? `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px">
          <div style="flex:1;min-width:0"><div style="font-size:26px;font-weight:900;color:#fff;letter-spacing:2px;line-height:1">${cocheData.mat}</div><div style="font-size:44px;font-weight:900;color:#4ade80;letter-spacing:6px;margin-top:6px;line-height:1">${cocheData.pin}</div></div>
          <button type="button" onclick="copiarPin('${cocheData.pin}')" style="background:#10b981;color:#0f172a;border:none;border-radius:10px;padding:12px 14px;font-weight:900;font-size:14px;cursor:pointer;white-space:nowrap">📋 PIN</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
          <button type="button" onclick="togglePinCombustible('${cocheData.mat}')" style="display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:8px;${styleComb(cocheData.combustible)};font-weight:900;font-size:12px;cursor:pointer">${svgCombustible} <span>${cocheData.combustible?'Sí':'NO'}</span></button>
          <button type="button" onclick="togglePinBarca('${cocheData.mat}')" style="display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:8px;${styleBarca(cocheData.pinturaBarca)};font-weight:900;font-size:12px;cursor:pointer">${svgBarca} <span>${cocheData.pinturaBarca?'Sí':'No'} Barça</span></button>
          <button type="button" onclick="togglePinSinPeaje('${cocheData.mat}')" style="display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:8px;${styleSinPeaje(cocheData.sinPeaje)};font-weight:900;font-size:12px;cursor:pointer">${svgSinPeaje} <span>${cocheData.sinPeaje?'Sí':'No'} sin peaje</span></button>
        </div>
        
        <!-- 👇 BOTÓN DE REVISAR COCHE / VÍDEO AQUÍ 👇 -->
        <button type="button" onclick="abrirChecklistCoche('${cocheData.mat}', '${fechaLocalStr()}')" style="width:100%;background:#1e3a8a;color:#fff;border:1px solid #3b82f6;border-radius:10px;padding:12px;font-weight:900;font-size:13px;cursor:pointer;margin-bottom:10px;display:flex;align-items:center;justify-content:center;gap:8px;">
          📋 REVISAR COCHE (Vídeo / Incidencias)
        </button>

        <button type="button" onclick="liberarCoche()" style="width:100%;background:#7f1d1d;color:#fca5a5;border:1px solid #b91c1c;border-radius:10px;padding:10px;font-weight:800;font-size:13px;cursor:pointer">🔓 LIBERAR COCHE</button>
      ` : `<div style="font-size:12px;color:#64748b;line-height:1.4;text-align:center;padding:8px 0">Pulsa <b style="color:#4ade80">USAR</b> en una matrícula de la lista de abajo</div>`}
    </div>`;

  // Historial reciente arriba (los últimos 5 registros)
  if(!q){
    const hist = loadHistorialCoches();
    html += `<div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:12px;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div style="font-size:12px;color:#38bdf8;font-weight:900;letter-spacing:1px">📅 HISTORIAL DE COCHES</div>
        ${hist.length > 5 ? `<button type="button" onclick="abrirHistorialCoches()" style="background:none;border:none;color:#38bdf8;font-size:12px;font-weight:800;cursor:pointer">Ver todo ›</button>` : ''}
      </div>
      ${hist.length ? htmlFilasHistorialCoches([...hist].reverse().slice(0, 5)) : `<div style="font-size:12px;color:#64748b;padding:8px 0">Aún no tienes registros.</div>`}
    </div>`;
  }

  if(lista.length === 0){
    html += `<div style="text-align:center;color:#64748b;padding:30px;font-size:14px">Sin resultados para "${q}"</div>`;
    cont.innerHTML = html; return;
  }

  html += `<div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:6px 12px">`;
  lista.forEach(x => {
    const cb = x.combustible, pb = x.pinturaBarca, sp = x.sinPeaje, esActual = x.mat === cocheActual;
    html += `
      <div style="display:flex;align-items:center;gap:6px;padding:10px 0;border-bottom:1px solid #1e293b;${esActual ? 'background:rgba(16,185,129,0.08);margin:0 -12px;padding-left:12px;padding-right:12px;border-radius:6px' : ''}">
        <div onclick="abrirReportesMatricula('${x.mat}')" style="flex:1;min-width:0;cursor:pointer"><div style="font-size:15px;color:#fff;font-weight:800;letter-spacing:1px">${x.mat}${(() => { const n = [...new Set(loadHistorialCoches().filter(hh => hh.mat === x.mat).map(hh => hh.fecha))].filter(f => obtenerReporteCoche(f, x.mat)).length; return n ? ` <span style="font-size:10px;background:#422006;border:1px solid #b45309;color:#fde68a;border-radius:6px;padding:1px 5px;letter-spacing:0">⚠️ ${n}</span>` : ''; })()}</div><div style="font-size:16px;font-weight:900;color:#38bdf8;letter-spacing:3px">${x.pin}</div></div>
        <button type="button" onclick="togglePinCombustible('${x.mat}')" title="Combustible: ${cb?'SÍ':'NO'}" style="width:34px;height:34px;padding:0;border-radius:8px;${styleComb(cb)};cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0">${svgCombustible}</button>
        <button type="button" onclick="togglePinBarca('${x.mat}')" title="Pintura Barça: ${pb?'SÍ':'NO'}" style="width:34px;height:34px;padding:0;border-radius:8px;${styleBarca(pb)};cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0">${svgBarca}</button>
        <button type="button" onclick="togglePinSinPeaje('${x.mat}')" title="Sin tarjeta de peajes: ${sp?'SÍ':'NO'}" style="width:34px;height:34px;padding:0;border-radius:8px;${styleSinPeaje(sp)};cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0">${svgSinPeaje}</button>
        ${esActual ? `<div style="background:#10b981;color:#0f172a;font-size:10px;font-weight:900;padding:4px 8px;border-radius:6px;letter-spacing:0.5px;flex-shrink:0">ACTUAL</div>` : `<button type="button" onclick="seleccionarCoche('${x.mat}')" style="background:#16a34a;color:#fff;border:none;border-radius:8px;padding:8px 10px;font-size:12px;font-weight:900;cursor:pointer;flex-shrink:0">USAR</button>`}
        <button type="button" onclick="editarPin('${x.mat}')" style="background:#334155;color:#94a3b8;border:none;border-radius:8px;padding:6px 8px;font-size:12px;font-weight:700;cursor:pointer;flex-shrink:0">✏️</button>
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
  const prev = document.getElementById("modalPinEditar"); if(prev) prev.remove();
  const esNuevo = !existente, cb = existente ? (existente.combustible !== false) : true, pb = existente ? !!existente.pinturaBarca : false, sp = existente ? !!existente.sinPeaje : false;
  
  const m = document.createElement("div");
  m.id = "modalPinEditar";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  
  const svgCombustible = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M3 22V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v18"/><path d="M3 13h10"/><path d="M13 8h2a2 2 0 0 1 2 2v6a2 2 0 0 0 4 0V9l-3-3"/></svg>`;
  const svgBarca = `<svg viewBox="0 0 20 13" width="26" height="17" style="display:inline-block;vertical-align:middle;border-radius:2px;box-shadow:0 0 0 1px rgba(255,255,255,0.35)"><rect width="20" height="13" fill="#004d98"/><rect x="4" width="4" height="13" fill="#a50044"/><rect x="12" width="4" height="13" fill="#a50044"/></svg>`;
  const svgSinPeaje = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle"><path d="M2 20 V10 L6 6 L10 10 V20"/><rect x="4.5" y="12" width="3" height="3"/><path d="M14 20 V9"/><path d="M14 9 L22 5"/><path d="M1 20 H23"/></svg>`;

  const styleDefault = "background:#1e293b;border:2px solid #475569;color:#fff", styleRojo = "background:#7f1d1d;border:2px solid #ef4444;color:#fff", styleVerde = "background:#14532d;border:2px solid #22c55e;color:#fff";
  const styleComb = cb ? styleDefault : styleRojo, styleBarca = pb ? styleVerde : styleDefault, styleSinPeaje = sp ? styleRojo : styleDefault;

  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155">
      <div style="font-size:16px;font-weight:900;color:#38bdf8;text-align:center;margin-bottom:16px">${esNuevo ? "🔑 Nueva tarjeta" : "🔑 Editar tarjeta"}</div>
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">MATRÍCULA</div>
      <input type="text" id="pinEditMat" value="${existente ? existente.mat : ""}" placeholder="Ej: 9433NDF" maxlength="12" style="width:100%;font-size:18px;font-weight:800;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:14px;outline:none;box-sizing:border-box;text-transform:uppercase;letter-spacing:2px">
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px">PIN (4 dígitos)</div>
      <input type="text" id="pinEditPin" value="${existente ? existente.pin : ""}" placeholder="Ej: 8387" maxlength="4" inputmode="numeric" style="width:100%;font-size:28px;font-weight:900;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#4ade80;margin-bottom:16px;outline:none;box-sizing:border-box;text-align:center;letter-spacing:8px">
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:8px">EXTRAS · pulsa para cambiar</div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:16px">
        <button type="button" id="pinCombBtn" onclick="toggleModalCheck('comb')" style="padding:14px 4px;border-radius:10px;${styleComb};font-weight:900;cursor:pointer;font-size:11px;display:flex;flex-direction:column;align-items:center;gap:6px">${svgCombustible}<span>Comb.</span></button>
        <button type="button" id="pinBarcaBtn" onclick="toggleModalCheck('barca')" style="padding:14px 4px;border-radius:10px;${styleBarca};font-weight:900;cursor:pointer;font-size:11px;display:flex;flex-direction:column;align-items:center;gap:6px">${svgBarca}<span>Barça</span></button>
        <button type="button" id="pinSinPeajeBtn" onclick="toggleModalCheck('sinPeaje')" style="padding:14px 4px;border-radius:10px;${styleSinPeaje};font-weight:900;cursor:pointer;font-size:11px;display:flex;flex-direction:column;align-items:center;gap:6px">${svgSinPeaje}<span>Sin peaje</span></button>
      </div>
      <div style="display:flex;gap:8px">
        <button type="button" onclick="cerrarModalPin()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button>
        <button type="button" onclick="guardarPin(${existente ? `'${existente.mat}'` : "null"})" style="flex:1;background:#0891b2;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) cerrarModalPin(); });
  window.__pinModalState = { comb: cb, barca: pb, sinPeaje: sp };
  setTimeout(() => { const inp = document.getElementById("pinEditMat"); if(inp) inp.focus(); }, 150);
}

function toggleModalCheck(kind){
  if(!window.__pinModalState) window.__pinModalState = { comb:false, barca:false, sinPeaje:false };
  window.__pinModalState[kind] = !window.__pinModalState[kind];
  const st = window.__pinModalState;
  const styleDefault = { bg:'#1e293b', border:'#475569' }, styleRojo = { bg:'#7f1d1d', border:'#ef4444' }, styleVerde = { bg:'#14532d', border:'#22c55e' };
  const comb = document.getElementById("pinCombBtn"), barca = document.getElementById("pinBarcaBtn"), sinPeaje = document.getElementById("pinSinPeajeBtn");
  if(comb){ const s = st.comb ? styleDefault : styleRojo; comb.style.background = s.bg; comb.style.border = `2px solid ${s.border}`; comb.style.color = '#fff'; }
  if(barca){ const s = st.barca ? styleVerde : styleDefault; barca.style.background = s.bg; barca.style.border = `2px solid ${s.border}`; barca.style.color = '#fff'; }
  if(sinPeaje){ const s = st.sinPeaje ? styleRojo : styleDefault; sinPeaje.style.background = s.bg; sinPeaje.style.border = `2px solid ${s.border}`; sinPeaje.style.color = '#fff'; }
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
  let elTexto = null;
  const allEls = Array.from(document.querySelectorAll('div, span, h1, h2, h3, p'));
  for (let el of allEls) { if (el.textContent.trim().toUpperCase().includes('CAMBIO EN CAJA') && el.children.length <= 1) { elTexto = el; break; } }
  let target = null;
  if (elTexto) {
    target = elTexto;
    for (let i = 0; i < 5; i++) {
      if (!target.parentElement || target.parentElement === document.body) break;
      target = target.parentElement;
      const style = window.getComputedStyle(target);
      if (style.border.includes('rgb(59, 130, 246)') || style.border.includes('3b82f6') || target.className.includes('card')) break;
    }
  } else { target = document.querySelector('.container') || document.querySelector('main') || document.querySelector('.content'); }
  if(!target) return false;

  let widget = document.getElementById("widgetCochePrincipal");
  if(!widget){
    widget = document.createElement("div"); widget.id = "widgetCochePrincipal";
    widget.style.cssText = "margin-bottom: 12px; display: flex; flex-direction: column; gap: 8px; width: 100%;";
    target.parentNode.insertBefore(widget, target);
  }

  // --- COCHE CON ICONOS ---
  let carHtml = "";
  if(cocheActual){
    const cocheData = pinesLista.find(x => x.mat === cocheActual);
    const cb = cocheData ? cocheData.combustible : false;
    const pb = cocheData ? cocheData.pinturaBarca : false;
    const sp = cocheData ? cocheData.sinPeaje : false;
    
    const svgCombustible = !cb ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;"><path d="M3 22V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v18"/><path d="M3 13h10"/><path d="M13 8h2a2 2 0 0 1 2 2v6a2 2 0 0 0 4 0V9l-3-3"/></svg>` : "";
    const svgBarca = pb ? `<svg viewBox="0 0 20 13" width="14" height="10" style="vertical-align:middle; border-radius:2px; box-shadow:0 0 0 1px rgba(255,255,255,0.35);"><rect width="20" height="13" fill="#004d98"/><rect x="4" width="4" height="13" fill="#a50044"/><rect x="12" width="4" height="13" fill="#a50044"/></svg>` : "";
    const svgSinPeaje = sp ? `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#f87171" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;"><path d="M2 20 V10 L6 6 L10 10 V20"/><path d="M14 20 V9"/><path d="M14 9 L22 5"/><path d="M1 20 H23"/></svg>` : "";
    
    let iconosHtml = "";
    if(!cb || pb || sp) {
      iconosHtml = `<div style="display: flex; gap: 6px; align-items: center; border-left: 1px solid rgba(255,255,255,0.2); padding-left: 8px; margin-left: 2px;">${svgCombustible}${svgBarca}${svgSinPeaje}</div>`;
    }
    
    carHtml = `
      <div onclick="if(typeof abrirPinesPantalla==='function')abrirPinesPantalla()" style="flex: 1; min-width: 0; background: linear-gradient(135deg, #064e3b, #065f46); border: 1px solid #10b981; border-radius: 10px; padding: 8px 12px; display: flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer;">
        <span style="font-size: 16px;">🚗</span>
        <span style="font-size: 14px; font-weight: 900; color: #fff; letter-spacing: 0.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${cocheActual}</span>
        ${iconosHtml}
      </div>`;
  } else {
    carHtml = `
      <div onclick="if(typeof abrirPinesPantalla==='function')abrirPinesPantalla()" style="flex: 1; min-width: 0; background: #1e293b; border: 1px dashed #475569; border-radius: 10px; padding: 8px 12px; display: flex; align-items: center; justify-content: center; gap: 6px; cursor: pointer;">
        <span style="font-size: 16px;">🚗</span>
        <span style="font-size: 13px; font-weight: 700; color: #94a3b8; white-space: nowrap;">Asignar coche</span>
      </div>`;
  }

  // --- MAPA, AUDIO Y CAMPANA ---
  const btnStyle = "width: 44px; height: 38px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 20px; cursor: pointer; flex-shrink: 0;";
  
  const mapaHtml = `<button onclick="abrirMapaPantalla()" style="${btnStyle} background:#1e293b; border:1px solid #475569; color:#38bdf8;">🗺️</button>`;
  const audioHtml = `<button onclick="abrirSonidosPantalla()" style="${btnStyle} background:#1e293b; border:1px solid #475569; color:#fbbf24;">🔊</button>`;
  
  const avisos = obtenerAvisos();
  let campanaColor = "#475569", campanaBg = "#1e293b";
  if(avisos.length > 0) {
    const urgente = avisos.some(a => a.tipo === "urgente");
    campanaColor = urgente ? "#fca5a5" : "#fed7aa";
    campanaBg = urgente ? "#7f1d1d" : "#7c2d12";
  }
  // Si hay festivos por caducar, la campana se agita para que la veas al abrir la app
  const campanaAgita = avisos.some(a => a.tipo === "urgente");
  if (campanaAgita && !document.getElementById("estiloCampanaAgita")) {
    const st = document.createElement("style"); st.id = "estiloCampanaAgita";
    st.textContent = "@keyframes campanaAgita{0%,50%,100%{transform:rotate(0)}5%,15%,25%,35%{transform:rotate(-14deg)}10%,20%,30%,40%{transform:rotate(14deg)}}@keyframes campanaBrillo{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,0.7)}50%{box-shadow:0 0 0 6px rgba(239,68,68,0)}}.campana-agita{animation:campanaBrillo 1.6s infinite}.campana-agita .campana-icono{display:inline-block;animation:campanaAgita 2.4s infinite;transform-origin:50% 10%}";
    document.head.appendChild(st);
  }
  const campanaHtml = `<button onclick="abrirModalAvisos()" class="${campanaAgita ? 'campana-agita' : ''}" style="${btnStyle} background:${campanaBg}; border:1px solid ${campanaColor}; color:#fff; position:relative;"><span class="campana-icono">🔔</span>${avisos.length > 0 ? `<span style="position:absolute;top:-4px;right:-4px;background:#ef4444;color:#fff;font-size:10px;font-weight:900;padding:2px 5px;border-radius:10px;">${avisos.length}</span>` : ''}</button>`;

  // --- ESTADO (ANCHO COMPLETO) ---
  let estadoHtml = (typeof obtenerBotonEstadoHTML === "function") ? obtenerBotonEstadoHTML() : "";

  // Pintamos todo
  widget.innerHTML = `
    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; width: 100%;">
      ${htmlIdEmpleado(false)}
      ${carHtml}
      ${mapaHtml}
      ${audioHtml}
      ${campanaHtml}
    </div>
    ${estadoHtml}
  `;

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
    if (c.sucio) items.push({ ico: "🧽", txt: "Sucio" });
    if (c.rayones) items.push({ ico: "〰️", txt: "Rayones" });
    if (c.golpes) items.push({ ico: "💥", txt: "Golpes" });
    if (c.combustible) items.push({ ico: "⛽", txt: "Gasolina/Batería" });
    if (d.video) items.push({ ico: "🎥", txt: "Vídeo" });
    return items.length ? items : null;
  } catch (e) { return null; }
}

function htmlBadgesReporte(items) {
  if (!items) return `<span style="font-size:11px;color:#475569">Sin reportes</span>`;
  return items.map(i => `<span title="${i.txt}" style="display:inline-block;background:#422006;border:1px solid #b45309;border-radius:6px;padding:2px 5px;font-size:11px;color:#fde68a;margin-left:3px">${i.ico}</span>`).join("");
}

// Filas del historial (más reciente arriba). Cada fila abre la revisión de ese día y coche.
function htmlFilasHistorialCoches(lista) {
  return lista.map(item => {
    const d = new Date(item.fecha + "T12:00:00");
    const fechaBonita = d.toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short' });
    const rep = obtenerReporteCoche(item.fecha, item.mat);
    return `<div onclick="abrirChecklistCoche('${item.mat}', '${item.fecha}')" style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid #334155;cursor:pointer">
      <div style="min-width:0"><div style="font-size:12px;color:#94a3b8;text-transform:capitalize">${fechaBonita}${item.hora ? ' · ' + item.hora : ''}</div>
      <div style="font-size:15px;font-weight:900;color:#fff;letter-spacing:1px">${item.mat}</div></div>
      <div style="text-align:right;flex-shrink:0">${htmlBadgesReporte(rep)} <span style="color:#475569;font-size:14px;margin-left:4px">›</span></div>
    </div>`;
  }).join("");
}

// Todos los días con reporte de una matrícula
function abrirReportesMatricula(mat) {
  const h = loadHistorialCoches().filter(x => x.mat === mat);
  const fechas = [...new Set(h.map(x => x.fecha))].sort().reverse();
  const conRep = fechas.map(f => ({ fecha: f, mat, rep: obtenerReporteCoche(f, mat) }));
  const prev = document.getElementById("modalReportesMat"); if (prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalReportesMat";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  const filas = conRep.length
    ? htmlFilasHistorialCoches(conRep.map(x => ({ fecha: x.fecha, mat: x.mat })))
    : "<div style='text-align:center;color:#64748b;font-size:14px;padding:20px'>Aún no has llevado este coche.</div>";
  const nRep = conRep.filter(x => x.rep).length;
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:400px;width:100%;border:1px solid #334155;max-height:85vh;display:flex;flex-direction:column">
    <div style="font-size:16px;font-weight:900;color:#38bdf8;text-align:center">🚗 ${mat}</div>
    <div style="font-size:12px;color:#94a3b8;text-align:center;margin:4px 0 12px">${fechas.length} día${fechas.length !== 1 ? 's' : ''} con este coche · ${nRep} con reportes</div>
    <div style="overflow-y:auto;flex:1">${filas}</div>
    <button type="button" onclick="document.getElementById('modalReportesMat').remove()" style="width:100%;margin-top:14px;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cerrar</button>
  </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", (e) => { if (e.target === m) m.remove(); });
}

function abrirHistorialCoches() {
  const h = loadHistorialCoches();
  const prev = document.getElementById("modalHistorialCoches");
  if(prev) prev.remove();
  let htmlItems = "";
  if (h.length === 0) htmlItems = "<div style='text-align:center;color:#64748b;font-size:14px;padding:20px'>Aún no tienes registros.</div>";
  else htmlItems = htmlFilasHistorialCoches([...h].reverse());
  const m = document.createElement("div");
  m.id = "modalHistorialCoches";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:400px;width:100%;border:1px solid #334155;max-height:85vh;display:flex;flex-direction:column;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><div style="font-size:16px;font-weight:900;color:#38bdf8;">📅 Historial de Coches</div><button type="button" onclick="document.getElementById('modalHistorialCoches').remove()" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;font-size:13px">✕</button></div>
      <div style="overflow-y:auto;flex:1;padding-right:4px;">${htmlItems}</div>
      <button type="button" onclick="document.getElementById('modalHistorialCoches').remove()" style="width:100%;margin-top:16px;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cerrar</button>
    </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", (e) => { if(e.target === m) m.remove(); });
}

/* ==================== CHECKLIST Y VÍDEO DEL COCHE ==================== */
function abrirChecklistCoche(mat, fecha) {
  const clave = "uberCambioCheck_" + fecha + "_" + mat;
  
  let datos = { checks: {}, video: null };
  try {
    const guardado = safeStorage.get(clave);
    if(guardado) datos = JSON.parse(guardado);
  } catch(e){}

  const m = document.createElement("div");
  m.id = "modalChecklistCoche";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:340px;width:100%;border:1px solid #334155;max-height:90vh;overflow-y:auto;">
      <div style="font-size:16px;font-weight:900;color:#38bdf8;text-align:center;margin-bottom:4px;">📋 Revisión del Coche</div>
      <div style="font-size:12px;color:#94a3b8;text-align:center;margin-bottom:16px;">Matrícula: <b>${mat}</b> · Fecha: <b>${fecha.split('-').reverse().join('/')}</b></div>

      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:8px;">ESTADO DEL VEHÍCULO</div>
      
      <!-- 👇 AQUÍ ESTÁ EL ARREGLO VISUAL: GRID DE 2x2 👇 -->
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:16px;">
        <label style="display:flex; align-items:center; justify-content:center; gap:6px; background:#0f172a; padding:12px 8px; border-radius:8px; border:1px solid #334155; cursor:pointer;">
          <input type="checkbox" id="chkSucio" ${datos.checks.sucio ? 'checked' : ''} style="accent-color:#f59e0b; width:16px; height:16px;"> 
          <span style="font-size:13px; color:#fff; font-weight:700;">Sucio</span>
        </label>
        <label style="display:flex; align-items:center; justify-content:center; gap:6px; background:#0f172a; padding:12px 8px; border-radius:8px; border:1px solid #334155; cursor:pointer;">
          <input type="checkbox" id="chkRayones" ${datos.checks.rayones ? 'checked' : ''} style="accent-color:#ef4444; width:16px; height:16px;"> 
          <span style="font-size:13px; color:#fff; font-weight:700;">Rayones</span>
        </label>
        <label style="display:flex; align-items:center; justify-content:center; gap:6px; background:#0f172a; padding:12px 8px; border-radius:8px; border:1px solid #334155; cursor:pointer;">
          <input type="checkbox" id="chkGolpes" ${datos.checks.golpes ? 'checked' : ''} style="accent-color:#ef4444; width:16px; height:16px;"> 
          <span style="font-size:13px; color:#fff; font-weight:700;">Golpes</span>
        </label>
        <label style="display:flex; align-items:center; justify-content:center; gap:6px; background:#0f172a; padding:12px 8px; border-radius:8px; border:1px solid #334155; cursor:pointer;">
          <input type="checkbox" id="chkCombustible" ${datos.checks.combustible ? 'checked' : ''} style="accent-color:#38bdf8; width:16px; height:16px;"> 
          <span style="font-size:13px; color:#fff; font-weight:700; text-align:center;">Gasolina/ Batería</span>
        </label>
      </div>

      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:8px;">VÍDEO DE SEGURIDAD</div>
      <div style="background:#0f172a; padding:12px; border-radius:8px; border:1px solid #334155; margin-bottom:16px;">
        ${datos.video ? `
          <div style="font-size:12px; color:#10b981; font-weight:800; margin-bottom:8px;">✅ Vídeo guardado el ${new Date(datos.video.fecha).toLocaleTimeString()}</div>
          <div style="display:flex; gap:6px;">
            <button onclick="reproducirVideo('${mat}', '${fecha}')" style="flex:1; background:#1e293b; color:#38bdf8; border:1px solid #3b82f6; padding:8px; border-radius:6px; font-weight:800; font-size:12px; cursor:pointer;">▶ Ver Vídeo</button>
            <!-- 👇 NUEVO BOTÓN DE COMPARTIR 👇 -->
            <button onclick="compartirVideo('${mat}', '${fecha}')" style="background:#0891b2; color:#fff; border:none; padding:8px 12px; border-radius:6px; font-weight:800; font-size:12px; cursor:pointer;">📤</button>
            <button onclick="borrarVideoCoche('${mat}', '${fecha}')" style="background:#7f1d1d; color:#fca5a5; border:none; padding:8px 12px; border-radius:6px; font-weight:800; font-size:12px; cursor:pointer;">🗑️</button>
          </div>
        ` : `
          <div style="font-size:12px; color:#94a3b8; text-align:center; margin-bottom:8px;">No hay vídeo grabado</div>
          <input type="file" id="videoInput" accept="video/*" style="display:none" onchange="subirVideoCoche(event, '${mat}', '${fecha}')">
          <button onclick="document.getElementById('videoInput').click()" style="width:100%; background:#334155; color:#fff; border:none; padding:10px; border-radius:6px; font-weight:800; font-size:13px; cursor:pointer;">📷 Grabar / Subir Vídeo</button>
        `}
      </div>

      <div style="display:flex;gap:8px;">
        <button onclick="document.getElementById('modalChecklistCoche').remove()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;">Cerrar</button>
        <button onclick="guardarChecklistCoche('${mat}', '${fecha}')" style="flex:1;background:#0891b2;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;">✅ Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(m);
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
      <video id="playerVideo" controls autoplay playsinline style="max-width:100%; max-height:75vh; border-radius:12px; border:1px solid #334155; background:#000;">
        <source src="${videoUrl}" type="video/mp4">
        Tu móvil no soporta este formato de vídeo.
      </video>
      <div style="display:flex; gap:10px; margin-top:16px;">
        <button onclick="compartirVideo('${mat}', '${fecha}')" style="background:#0891b2; color:#fff; border:none; padding:12px 24px; border-radius:10px; font-weight:800; font-size:14px; cursor:pointer;">📤 Compartir / Guardar</button>
        <button onclick="const p=document.getElementById('playerVideo'); if(p) p.pause(); document.getElementById('modalVideoPlayer').remove();" style="background:#334155; color:#fff; border:none; padding:12px 24px; border-radius:10px; font-weight:800; font-size:14px; cursor:pointer;">✖ Cerrar</button>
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
