/* sistema/ajustes.js — Ajustes: reservas mínimas, topes y panel de reseteos (día de reset, recordatorios). */

/* ==================== LÍMITES Y RESERVAS ==================== */
function abrirLimitePantalla(){
  const d=document.getElementById("drawer"),o=document.getElementById("overlay");
  if(d)d.classList.remove("active"); if(o)o.classList.remove("active");
  const p=document.getElementById("limitePantalla"); if(p)p.style.display="block";
  
  const inpFactor = document.getElementById("factorLlenadoInput");
  if(inpFactor) inpFactor.value = Math.round(FACTOR_LLENADO * 100);
  if(typeof actualizarTextoMargen === "function") actualizarTextoMargen();

  renderReservaList();
  renderTopesList();
}
function cerrarLimitePantalla(){ const p=document.getElementById("limitePantalla"); if(p)p.style.display="none"; }

function renderReservaList(){
  const box=document.getElementById("reservaList"); if(!box)return;
  box.innerHTML=""; reservaInputs=[];
  denominations.forEach((d,i)=>{
    const row=document.createElement("div"); row.className="stock-item";
    const t=document.createElement("span"); t.textContent=d.n; t.style.fontWeight="700";
    const ctrl=document.createElement("div"); ctrl.className="stock-ctrl";
    const bm=document.createElement("button"); bm.textContent="-"; bm.onclick=()=>updateReservaVal(i,(reservaMinima[d.c]||0)-1);
    const inp=document.createElement("input"); inp.type="number"; inp.min="0"; inp.value=reservaMinima[d.c]||0;
    inp.onchange=(e)=>updateReservaVal(i,parseInt(e.target.value)||0);
    const bp=document.createElement("button"); bp.textContent="+"; bp.onclick=()=>updateReservaVal(i,(reservaMinima[d.c]||0)+1);
    ctrl.appendChild(bm); ctrl.appendChild(inp); ctrl.appendChild(bp);
    row.appendChild(t); row.appendChild(ctrl); box.appendChild(row); reservaInputs[i]=inp;
  });
}
function updateReservaVal(i,v){
  const d=denominations[i]; reservaMinima[d.c]=Math.max(0,v);
  if(reservaInputs[i]) reservaInputs[i].value=reservaMinima[d.c];
  saveReserva();
}
function resetReserva(){
  if(!confirm("¿Restaurar la reserva mínima a los valores por defecto?"))return;
  reservaMinima=Object.assign({},RESERVA_DEFAULT); saveReserva(); renderReservaList();
}

function renderTopesList(){
  const box=document.getElementById("topesList"); if(!box)return;
  box.innerHTML="";
  denominations.forEach(d=>{
    const row=document.createElement("div"); row.className="stock-item";
    const t=document.createElement("span"); t.textContent=d.n; t.style.fontWeight="700";
    const ctrl=document.createElement("div"); ctrl.className="stock-ctrl";
    const bm=document.createElement("button"); bm.textContent="-"; bm.onclick=()=>updateTopeVal(d.c,(topesRecibir[d.c]||0)-1);
    const inp=document.createElement("input"); inp.type="number"; inp.min="0"; inp.value=topesRecibir[d.c]||0;
    inp.onchange=(e)=>updateTopeVal(d.c,parseInt(e.target.value)||0);
    const bp=document.createElement("button"); bp.textContent="+"; bp.onclick=()=>updateTopeVal(d.c,(topesRecibir[d.c]||0)+1);
    ctrl.appendChild(bm); ctrl.appendChild(inp); ctrl.appendChild(bp);
    row.appendChild(t); row.appendChild(ctrl); box.appendChild(row);
  });
}
function updateTopeVal(c,v){ topesRecibir[c]=Math.max(0,v); saveTopes(); renderTopesList(); }
function resetTopes(){
  if(!confirm("¿Restaurar los topes máximos a los valores por defecto?"))return;
  topesRecibir=Object.assign({},TOPES_DEFAULT); saveTopes(); renderTopesList();
}

/* ==================== PANEL RESET (Sistema) ==================== */
function renderResetPanel(){
  const inp = document.getElementById("resetDia");
  if(inp) inp.value = diaReset;

  const box = document.getElementById("resetPanelBox"), title = document.getElementById("resetPanelTitle");
  const sub = document.getElementById("resetPanelSub"), foot = document.getElementById("resetPanelFoot");

  if(box && title && sub && foot){
    if(diaReset === 0){
      box.style.background = "linear-gradient(135deg,#7f1d1d,#991b1b)"; box.style.borderColor = "#ef4444";
      title.textContent = "🔕 RESET AUTOMÁTICO DESACTIVADO"; title.style.color = "#fca5a5";
      sub.textContent = "Las propinas no se resetearán solas"; sub.style.color = "#fecaca";
      foot.innerHTML = "Pon un día (1-31) para activarlo"; foot.style.color = "#fecaca";
      if(inp){ inp.style.borderColor = "#ef4444"; inp.style.color = "#f87171"; }
    } else {
      box.style.background = "#064e3b"; box.style.borderColor = "#059669";
      title.textContent = "🔄 RESET AUTOMÁTICO DE PROPINAS"; title.style.color = "#4ade80";
      sub.textContent = "Se reseteará el día"; sub.style.color = "#a7f3d0";
      foot.innerHTML = "de cada mes · <b style='color:#fbbf24'>0 = desactivado</b>"; foot.style.color = "#a7f3d0";
      if(inp){ inp.style.borderColor = "#059669"; inp.style.color = "#4ade80"; }
    }
  }

  const proxEl = document.getElementById("resetProximo");
  if(proxEl){
    if(diaReset === 0){
      proxEl.innerHTML = "🔕 Sin reset programado"; proxEl.style.color = "#fca5a5"; proxEl.style.background = "#7f1d1d"; proxEl.style.borderColor = "#ef4444";
    } else {
      const prox = calcularProximoReset();
      if(!prox){ proxEl.innerHTML = "📅 Sin fecha (configura un día)"; proxEl.style.color = "#94a3b8"; proxEl.style.background = "#0f172a"; proxEl.style.borderColor = "#334155"; }
      else {
        const meses = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
        const ahora = new Date(); const dias = Math.ceil((prox - ahora) / (1000*60*60*24));
        const inminente = dias <= 1, color = inminente ? "#fbbf24" : "#4ade80";
        const sig = new Date(prox.getTime()); sig.setMonth(sig.getMonth() + 1);
        const ultimoDiaSig = new Date(sig.getFullYear(), sig.getMonth() + 1, 0).getDate();
        if(sig.getDate() > ultimoDiaSig) sig.setDate(ultimoDiaSig);
        const fechaProx = prox.getDate() + " de " + meses[prox.getMonth()] + " de " + prox.getFullYear();
        const fechaSig = sig.getDate() + " de " + meses[sig.getMonth()] + " de " + sig.getFullYear();
        let texto = "📅 Próximo reset: <b style='color:" + color + ";font-size:14px'>" + fechaProx + "</b>";
        if(dias >= 0) texto += " <span style='color:#94a3b8;font-size:11px'>· en " + dias + " día" + (dias !== 1 ? "s" : "") + "</span>";
        else texto += " <span style='color:#f87171;font-size:11px'>· atrasado</span>";
        if(resetSkip > 0) texto += " <span style='color:#a78bfa;font-size:11px'>· ⏭️ saltado x" + resetSkip + "</span>";
        texto += "<br><span style='color:#a78bfa;font-size:11px;font-weight:700'>⏭️ Si saltas ahora → <b style='color:#c4b5fd'>" + fechaSig + "</b></span>";
        proxEl.innerHTML = texto; proxEl.style.color = "#e2e8f0"; proxEl.style.background = "#0f172a"; proxEl.style.borderColor = inminente ? "#fbbf24" : "#334155";
      }
    }
  }

  const el = document.getElementById("resetUltimaVez");
  if(el){ if(ultimoResetPropinas){ const d = new Date(ultimoResetPropinas); el.textContent = "Última vez: " + d.toLocaleDateString("es-ES") + " " + d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}); } else { el.textContent = "Última vez: —"; } }

  const btnDbg = document.getElementById("btnDebugToggle");
  if(btnDbg){
    if(safeStorage.get("uberCambioDebug") === "1"){ btnDbg.textContent = "ON"; btnDbg.style.background = "#7c3aed"; btnDbg.style.color = "#fff"; }
    else { btnDbg.textContent = "OFF"; btnDbg.style.background = "#334155"; btnDbg.style.color = "#94a3b8"; }
  }

  const btnSaltar = document.querySelector('button[onclick="saltarProximoReset()"]');
  let anchorParaNuevosBoxes = btnSaltar ? btnSaltar.parentNode : box;

  if(btnSaltar){
    let boxCoche = document.getElementById("resetCocheBox");
    if(!boxCoche){
      boxCoche = document.createElement("div"); boxCoche.id = "resetCocheBox";
      boxCoche.style.cssText = "margin-top:16px; margin-bottom:16px; padding:14px; background:#1e293b; border-radius:12px; border:1px solid #334155";
      btnSaltar.parentNode.insertBefore(boxCoche, btnSaltar.nextSibling);
    }
    if(!(document.activeElement && ["inputHoraJornadaReset","inputAvisoFinJornada","inputInicioTurno","inputMiFlota","inputHoraFichar"].includes(document.activeElement.id))){
      const cocheSel = (typeof cocheActual !== "undefined" && cocheActual) ? cocheActual : "Ninguno";
      const horaSel = (typeof horaFinJornada !== "undefined") ? horaFinJornada : "18:00";
      
      // 👇 NUEVO DISEÑO CON LOS DOS CAMPOS DE HORA 👇
      boxCoche.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <div style="font-size:13px;color:#38bdf8;font-weight:900;letter-spacing:1px">🚗 TURNO Y FIN DE JORNADA</div>
          <div style="font-size:11px;color:#64748b;font-weight:700">Coche actual: <b style="color:#fff">${cocheSel}</b></div>
        </div>
        <div style="font-size:12px;color:#94a3b8;margin-bottom:12px;line-height:1.4">Si te cambian el turno, cambia aquí la hora de empezar (se usa en la tarjeta y al leer los comunicados de la empresa).</div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
           <div>
              <div style="font-size:11px;color:#4ade80;font-weight:800;margin-bottom:4px">EMPIEZO A LAS</div>
              <input type="time" id="inputInicioTurno" value="${(typeof cargarMiTurnoEmpresa === 'function' ? cargarMiTurnoEmpresa() : '09:00')}" style="width:100%;font-size:20px;font-weight:900;padding:10px;border-radius:10px;border:2px solid #16a34a;background:#0f172a;color:#4ade80;text-align:center;outline:none;box-sizing:border-box">
           </div>
           <div>
              <div style="font-size:11px;color:#94a3b8;font-weight:800;margin-bottom:4px">FLOTA</div>
              <input type="text" id="inputMiFlota" value="${(typeof cargarMiFlotaEmpresa === 'function' ? escapeHtmlEmpresa(cargarMiFlotaEmpresa()) : 'Cupra')}" placeholder="Cupra" style="width:100%;font-size:18px;font-weight:900;padding:10px;border-radius:10px;border:2px solid #475569;background:#0f172a;color:#fff;text-align:center;outline:none;box-sizing:border-box">
           </div>
        </div>

        <div style="margin-bottom:12px">
          <div style="font-size:11px;color:#7dd3fc;font-weight:800;margin-bottom:4px">MI ID DE EMPLEADO (vacío = no mostrar)</div>
          <input type="text" inputmode="numeric" id="inputIdEmpleado" value="${(typeof cargarIdEmpleado === 'function' ? cargarIdEmpleado() : '')}" placeholder="42487" style="width:100%;font-size:18px;font-weight:900;padding:10px;border-radius:10px;border:2px solid #38bdf8;background:#0f172a;color:#fff;text-align:center;outline:none;box-sizing:border-box">
        </div>

        <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px;margin-bottom:12px">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#fff;font-weight:800;cursor:pointer">
            <input type="checkbox" id="chkAvisoFichar" ${minutosAvisoFichar() > 0 ? 'checked' : ''} onchange="actualizarTextoAvisoFichar()" style="width:18px;height:18px">
            🕘 Avisarme para fichar
          </label>
          <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
            <div style="flex:1;font-size:13px;color:#94a3b8;white-space:nowrap">Puedo fichar desde</div>
            <input type="time" id="inputHoraFichar" value="${horaFicharTexto()}" oninput="actualizarTextoAvisoFichar()" style="width:130px;font-size:18px;font-weight:900;padding:6px 8px;border-radius:10px;border:2px solid #475569;background:#1e293b;color:#fff;text-align:center;outline:none">
          </div>
          <div id="textoAvisoFichar" style="font-size:12px;color:#4ade80;margin-top:6px;font-weight:700">${textoAvisoFichar()}</div>
        </div>

        <div style="font-size:11px;color:#64748b;margin-bottom:6px;line-height:1.4">Liberar coche: a esta hora el coche se libera solo y se apaga la jornada. Plegar tras: horas de jornada para el aviso y "Faltan para plegar".</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;">
           <div>
              <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:4px">LIBERAR COCHE</div>
              <input type="time" id="inputHoraJornadaReset" value="${horaSel}" style="width:100%;font-size:20px;font-weight:900;padding:10px;border-radius:10px;border:2px solid #0891b2;background:#0f172a;color:#22d3ee;text-align:center;outline:none;font-family:monospace;box-sizing:border-box">
           </div>
           <div>
              <div style="font-size:11px;color:#f59e0b;font-weight:800;margin-bottom:4px">PLEGAR TRAS (h:mm)</div>
              <input type="time" id="inputAvisoFinJornada" value="${safeStorage.get("uberCambioAvisoFinJornada") || '06:30'}" style="width:100%;font-size:20px;font-weight:900;padding:10px;border-radius:10px;border:2px solid #d97706;background:#0f172a;color:#fbbf24;text-align:center;outline:none;font-family:monospace;box-sizing:border-box">
           </div>
        </div>
        <button type="button" onclick="guardarHoraJornadaDesdeReset()" style="width:100%;background:#0891b2;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:900;font-size:14px;cursor:pointer">Guardar Horas</button>`;
    }
  }

  if(btnSaltar){
    let avisosBox = document.getElementById("avisosBox");
    if(!avisosBox){
      avisosBox = document.createElement("div"); avisosBox.id = "avisosBox";
      avisosBox.style.cssText = "margin-top:16px; margin-bottom:16px; padding:14px; background:#1e293b; border-radius:12px; border:1px solid #334155";
      const boxCoche = document.getElementById("resetCocheBox");
      if(boxCoche) boxCoche.parentNode.insertBefore(avisosBox, boxCoche.nextSibling);
      else btnSaltar.parentNode.insertBefore(avisosBox, btnSaltar.nextSibling);
    }
    if(!(document.activeElement && document.activeElement.id === "inputHoraRecordatorio")){
      const opcionesDias = diasSemanaNombres.map((d, i) => `<option value="${i}" ${i === diaRecordatorio ? 'selected' : ''}>${d}</option>`).join("");
      avisosBox.innerHTML = `
        <div style="font-size:13px;color:#38bdf8;font-weight:900;letter-spacing:1px;margin-bottom:10px">🔔 RECORDATORIOS DE CAJA</div>
        <div style="font-size:12px;color:#94a3b8;margin-bottom:12px;line-height:1.4">¿Qué día y a qué hora quieres que te avise para ingresar el dinero de las propinas?</div>
        <div style="display:flex;gap:10px;align-items:center;"><select id="inputDiaRecordatorio" style="flex:1;font-size:16px;font-weight:800;padding:12px;border-radius:10px;border:2px solid #0891b2;background:#0f172a;color:#22d3ee;outline:none;">${opcionesDias}</select><input type="time" id="inputHoraRecordatorio" value="${horaRecordatorio}" style="width:110px;font-size:18px;font-weight:900;padding:12px;border-radius:10px;border:2px solid #0891b2;background:#0f172a;color:#22d3ee;text-align:center;outline:none;"></div>
        <button type="button" onclick="guardarConfigRecordatorio()" style="width:100%; margin-top:12px; background:#0891b2; color:#fff; border:none; border-radius:10px; padding:12px; font-weight:900; font-size:14px; cursor:pointer;">Guardar Día y Hora</button>`;
    }
  }

  renderHistorialPanel();
}

function guardarDiaReset(){
  const el = document.getElementById("resetDia"); if(!el) return;
  const n = parseInt(el.value); const nuevoDia = (isNaN(n) || n < 0) ? 0 : Math.min(31, n);
  if(nuevoDia === 0){
    if(!confirm("🔕 DESACTIVAR RESET AUTOMÁTICO\n\nLas propinas NO se resetearán solas.\n\nPodrás resetearlas a mano cuando quieras.\n\n¿Desactivar?")){ el.value = diaReset; return; }
    diaReset = 0; saveDiaReset(); el.value = 0; renderResetPanel(); mostrarToast("🔕 Reset automático desactivado"); return;
  }
  const now = new Date(); const cand = new Date(now.getFullYear(), now.getMonth(), nuevoDia, 0, 0, 0);
  const yaPasoEsteMes = (cand <= now);
  if(yaPasoEsteMes && nuevoDia !== diaReset){
    if(!confirm("⚠️ El día " + nuevoDia + " ya ha pasado este mes.\n\nSi guardas, NO se reseteará ahora.\nEl próximo reset será el día " + nuevoDia + " del mes que viene.\n\n¿Continuar?")){ el.value = diaReset; return; }
    ultimoResetPropinas = now.toISOString(); saveUltimoResetPropinas();
  }
  diaReset = nuevoDia; saveDiaReset(); el.value = diaReset; renderResetPanel(); mostrarToast("✅ Día de reset: " + diaReset);
}

function guardarHoraJornadaDesdeReset(){
  const inp = document.getElementById("inputHoraJornadaReset");
  const inpAviso = document.getElementById("inputAvisoFinJornada");
  
  if(inp && /^\d{2}:\d{2}$/.test(inp.value)) {
    horaFinJornada = inp.value; 
    saveHoraFinJornada(); 
  }
  
  if(inpAviso && /^\d{2}:\d{2}$/.test(inpAviso.value)) {
    safeStorage.set("uberCambioAvisoFinJornada", inpAviso.value);
  }

  const inpTurno = document.getElementById("inputInicioTurno");
  if(inpTurno && /^\d{2}:\d{2}$/.test(inpTurno.value)) safeStorage.set("uberCambioMiTurnoInicio", inpTurno.value);
  const inpFlota = document.getElementById("inputMiFlota");
  if(inpFlota) safeStorage.set("uberCambioMiFlota", inpFlota.value.trim());
  const inpId = document.getElementById("inputIdEmpleado");
  if(inpId) safeStorage.set("uberCambioIdEmpleado", inpId.value.trim().replace(/[^0-9A-Za-z-]/g, ""));
  if (typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
  // Aviso para fichar: se guarda como minutos antes de empezar el turno
  const chkFichar = document.getElementById("chkAvisoFichar");
  const inpHoraFichar = document.getElementById("inputHoraFichar");
  if (chkFichar && !chkFichar.checked) safeStorage.set("uberCambioAvisoFicharMin", "0");
  else if (inpHoraFichar && /^\d{2}:\d{2}$/.test(inpHoraFichar.value)) {
    const min = minutosEntre(inpHoraFichar.value, cargarMiTurnoEmpresa());
    if (min > 0) safeStorage.set("uberCambioAvisoFicharMin", String(min));
  }
  if (typeof programarAvisosNativosJornada === 'function') programarAvisosNativosJornada();
  if (typeof programarAvisosFichar === 'function') programarAvisosFichar();
  
  mostrarToast("⏰ Horas de jornada guardadas");
}

function guardarConfigRecordatorio(){
  const diaInp = document.getElementById("inputDiaRecordatorio"); const horaInp = document.getElementById("inputHoraRecordatorio");
  if(!diaInp || !horaInp) return;
  diaRecordatorio = parseInt(diaInp.value); horaRecordatorio = horaInp.value;
  safeStorage.set("uberCambioDiaRecordatorio", String(diaRecordatorio)); safeStorage.set("uberCambioHoraRecordatorio", horaRecordatorio);
  mostrarToast("✅ Recordatorios: " + diasSemanaNombres[diaRecordatorio] + " a las " + horaRecordatorio);
  programarAvisosResetPropinas(); programarAvisosDeposito();
}

function saltarProximoReset(){
  if(diaReset === 0){ mostrarToast("ℹ️ El reset ya está desactivado"); return; }
  const prox = calcularProximoReset();
  if(!prox){ mostrarToast("ℹ️ No hay reset programado"); return; }
  const meses = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const siguiente = new Date(prox.getTime()); siguiente.setMonth(siguiente.getMonth() + 1);
  if(!confirm("⏭️ SALTAR PRÓXIMO RESET\n\nSe saltará el de " + prox.getDate() + " de " + meses[prox.getMonth()] + ".\nEl siguiente será " + siguiente.getDate() + " de " + meses[siguiente.getMonth()] + ".\n\nLas propinas NO se resetearán hasta entonces.\n\n¿Saltar?")) return;
  resetSkip++; saveResetSkip(); renderResetPanel(); mostrarToast("⏭️ Reset saltado. Nuevo: " + siguiente.getDate() + " de " + meses[siguiente.getMonth()]);
}

/* ---- Aviso para fichar en la configuración: se muestra como hora, no como minutos ---- */
function minutosEntre(desdeHHMM, hastaHHMM) {
  const [h1, m1] = desdeHHMM.split(":").map(Number), [h2, m2] = hastaHHMM.split(":").map(Number);
  return (h2 * 60 + m2) - (h1 * 60 + m1);
}
function horaFicharTexto(turno, minAntes) {
  turno = turno || cargarMiTurnoEmpresa();
  minAntes = (minAntes === undefined) ? (minutosAvisoFichar() || 20) : minAntes;
  const [h, m] = turno.split(":").map(Number);
  const t = h * 60 + m - minAntes;
  return String(Math.floor(((t % 1440) + 1440) % 1440 / 60)).padStart(2, "0") + ":" + String(((t % 60) + 60) % 60).padStart(2, "0");
}
function textoAvisoFichar() {
  if (minutosAvisoFichar() <= 0) return "Sin aviso";
  const [h, m] = horaFicharTexto().split(":").map(Number);
  const aviso = new Date(2000, 0, 1, h, m, 0); aviso.setSeconds(aviso.getSeconds() - AVISO_FICHAR_ANTES_SEG);
  return "🔔 Te aviso a las " + [aviso.getHours(), aviso.getMinutes(), aviso.getSeconds()].map(x => String(x).padStart(2, "0")).join(":") + " (los días que trabajas)";
}
function actualizarTextoAvisoFichar() {
  const el = document.getElementById("textoAvisoFichar"); if (!el) return;
  const chk = document.getElementById("chkAvisoFichar"), inp = document.getElementById("inputHoraFichar");
  if (chk && !chk.checked) { el.textContent = "Sin aviso"; el.style.color = "#64748b"; return; }
  const turno = (document.getElementById("inputInicioTurno") || {}).value || cargarMiTurnoEmpresa();
  if (!inp || !/^\d{2}:\d{2}$/.test(inp.value) || minutosEntre(inp.value, turno) <= 0) { el.textContent = "⚠️ Tiene que ser antes de tu hora de empezar (" + turno + ")"; el.style.color = "#f87171"; return; }
  const [h, m] = inp.value.split(":").map(Number);
  const aviso = new Date(2000, 0, 1, h, m, 0); aviso.setSeconds(aviso.getSeconds() - AVISO_FICHAR_ANTES_SEG);
  el.textContent = "🔔 Te aviso a las " + [aviso.getHours(), aviso.getMinutes(), aviso.getSeconds()].map(x => String(x).padStart(2, "0")).join(":") + " (los días que trabajas)";
  el.style.color = "#4ade80";
}
