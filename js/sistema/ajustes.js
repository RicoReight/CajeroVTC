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
    const t=document.createElement("span"); t.className="sr-p"; t.innerHTML=uiPieza(d)+"<b>"+d.n+"</b>";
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
    const t=document.createElement("span"); t.className="sr-p"; t.innerHTML=uiPieza(d)+"<b>"+d.n+"</b>";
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
    box.classList.toggle("off", diaReset === 0);
    if(diaReset === 0){
      title.textContent = "RESET AUTOMÁTICO DESACTIVADO";
      sub.textContent = "Las propinas no se resetearán solas. Día";
      foot.textContent = "Pon un día (1-31) para activarlo";
    } else {
      title.textContent = "RESET AUTOMÁTICO DE PROPINAS";
      sub.textContent = "Se reseteará el día";
      foot.textContent = "de cada mes · 0 = desactivado";
    }
  }

  const proxEl = document.getElementById("resetProximo");
  if(proxEl){
    if(diaReset === 0){
      proxEl.innerHTML = "Sin reset programado";
    } else {
      const prox = calcularProximoReset();
      if(!prox){ proxEl.innerHTML = "Sin fecha (configura un día)"; }
      else {
        const meses = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
        const ahora = new Date(); const dias = Math.ceil((prox - ahora) / (1000*60*60*24));
        const inminente = dias <= 1;
        const sig = new Date(prox.getTime()); sig.setMonth(sig.getMonth() + 1);
        const ultimoDiaSig = new Date(sig.getFullYear(), sig.getMonth() + 1, 0).getDate();
        if(sig.getDate() > ultimoDiaSig) sig.setDate(ultimoDiaSig);
        const fechaProx = prox.getDate() + " de " + meses[prox.getMonth()] + " de " + prox.getFullYear();
        const fechaSig = sig.getDate() + " de " + meses[sig.getMonth()] + " de " + sig.getFullYear();
        let texto = "Próximo reset: <b class='" + (inminente ? "wr" : "ok") + "'>" + fechaProx + "</b>";
        if(dias >= 0) texto += " · en " + dias + " día" + (dias !== 1 ? "s" : "");
        else texto += " · <span class='mal'>atrasado</span>";
        if(resetSkip > 0) texto += " · saltado ×" + resetSkip;
        texto += "<br><small>Si saltas ahora → <b>" + fechaSig + "</b></small>";
        proxEl.innerHTML = texto;
      }
    }
  }

  const el = document.getElementById("resetUltimaVez");
  if(el){ if(ultimoResetPropinas){ const d = new Date(ultimoResetPropinas); el.textContent = "Última vez: " + d.toLocaleDateString("es-ES") + " " + d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}); } else { el.textContent = "Última vez: —"; } }

  const btnDbg = document.getElementById("btnDebugToggle");
  if(btnDbg){ const on = safeStorage.get("uberCambioDebug") === "1"; btnDbg.textContent = on ? "ON" : "OFF"; btnDbg.classList.toggle("on", on); }

  const btnSaltar = document.querySelector('button[onclick="saltarProximoReset()"]');

  // Turno y fichar (va antes del reset, como en Más → Turno y fichar)
  if(btnSaltar && box){
    let boxCoche = document.getElementById("resetCocheBox");
    if(!boxCoche){
      boxCoche = document.createElement("div"); boxCoche.id = "resetCocheBox"; boxCoche.className = "card";
      box.parentNode.insertBefore(boxCoche, box);
    }
    if(!(document.activeElement && ["inputHoraJornadaReset","inputAvisoFinJornada","inputInicioTurno","inputMiFlota","inputHoraFichar","inputIdEmpleado"].includes(document.activeElement.id))){
      const cocheSel = (typeof cocheActual !== "undefined" && cocheActual) ? cocheActual : "ninguno";
      const horaSel = (typeof horaFinJornada !== "undefined") ? horaFinJornada : "18:00";
      boxCoche.innerHTML = `
        <div class="fila-titulo" style="margin:0 0 4px"><span class="ajuste-t" style="margin:0">TURNO Y FICHAR</span><small style="color:var(--tx3);font-weight:700">Coche: <b style="color:var(--tx)">${cocheSel}</b></small></div>
        <label class="sr"><span>Empiezo a las<small>Se usa en la franja de estado y al leer los comunicados</small></span><input type="time" id="inputInicioTurno" value="${(typeof cargarMiTurnoEmpresa === 'function' ? cargarMiTurnoEmpresa() : '09:00')}" oninput="actualizarTextoAvisoFichar()"></label>
        <label class="sr"><span>Flota</span><input type="text" id="inputMiFlota" value="${(typeof cargarMiFlotaEmpresa === 'function' ? escapeHtmlEmpresa(cargarMiFlotaEmpresa()) : 'Cupra')}" placeholder="Cupra"></label>
        <label class="sr"><span>Mi ID de empleado<small>Vacío = no mostrar</small></span><input type="text" inputmode="numeric" id="inputIdEmpleado" value="${(typeof cargarIdEmpleado === 'function' ? cargarIdEmpleado() : '')}" placeholder="42487"></label>
        <label class="sr"><span><b>Avisarme para fichar</b></span><input type="checkbox" class="sw" id="chkAvisoFichar" ${minutosAvisoFichar() > 0 ? 'checked' : ''} onchange="actualizarTextoAvisoFichar()"></label>
        <label class="sr" id="filaHoraFichar"><span>Puedo fichar desde</span><input type="time" id="inputHoraFichar" value="${horaFicharTexto()}" oninput="actualizarTextoAvisoFichar()"></label>
        <div id="textoAvisoFichar" class="aviso-fichar">${textoAvisoFichar()}</div>
        <label class="sr"><span>Liberar coche a las<small>El coche se libera solo y se apaga la jornada</small></span><input type="time" id="inputHoraJornadaReset" value="${horaSel}"></label>
        <label class="sr"><span>Plegar tras (h:mm)<small>Horas de jornada para el aviso y "Plegar"</small></span><input type="time" id="inputAvisoFinJornada" value="${safeStorage.get("uberCambioAvisoFinJornada") || '06:30'}"></label>
        <button type="button" class="btn p ancho" style="margin-top:12px" onclick="guardarHoraJornadaDesdeReset()">${ico("check")} Guardar horas</button>`;
      actualizarTextoAvisoFichar();
    }
  }

  if(btnSaltar){
    let avisosBox = document.getElementById("avisosBox");
    if(!avisosBox){
      avisosBox = document.createElement("div"); avisosBox.id = "avisosBox"; avisosBox.className = "card";
      if(box && box.nextSibling) box.parentNode.insertBefore(avisosBox, box.nextSibling);
      else btnSaltar.parentNode.appendChild(avisosBox);
    }
    if(!(document.activeElement && document.activeElement.id === "inputHoraRecordatorio")){
      const opcionesDias = diasSemanaNombres.map((d, i) => `<option value="${i}" ${i === diaRecordatorio ? 'selected' : ''}>${d}</option>`).join("");
      avisosBox.innerHTML = `
        <div class="ajuste-t">RECORDATORIOS DE CAJA</div>
        <div class="nota">¿Qué día y a qué hora te aviso para ingresar el dinero de las propinas?</div>
        <div style="display:flex;gap:10px;align-items:center"><select id="inputDiaRecordatorio" style="flex:1;margin:0">${opcionesDias}</select><input type="time" id="inputHoraRecordatorio" value="${horaRecordatorio}" style="width:120px;margin:0;font-weight:800"></div>
        <button type="button" class="btn sec ancho" style="margin-top:12px" onclick="guardarConfigRecordatorio()">${ico("check")} Guardar día y hora</button>`;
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
  return "Te aviso a las " + [aviso.getHours(), aviso.getMinutes(), aviso.getSeconds()].map(x => String(x).padStart(2, "0")).join(":") + " (los días que trabajas)";
}
function actualizarTextoAvisoFichar() {
  const el = document.getElementById("textoAvisoFichar"); if (!el) return;
  const chk = document.getElementById("chkAvisoFichar"), inp = document.getElementById("inputHoraFichar");
  const fila = document.getElementById("filaHoraFichar"); if (fila) fila.classList.toggle("off", !!(chk && !chk.checked));
  if (chk && !chk.checked) { el.textContent = "Sin aviso"; el.className = "aviso-fichar apagado"; return; }
  const turno = (document.getElementById("inputInicioTurno") || {}).value || cargarMiTurnoEmpresa();
  if (!inp || !/^\d{2}:\d{2}$/.test(inp.value) || minutosEntre(inp.value, turno) <= 0) { el.textContent = "Tiene que ser antes de tu hora de empezar (" + turno + ")"; el.className = "aviso-fichar mal"; return; }
  const [h, m] = inp.value.split(":").map(Number);
  const aviso = new Date(2000, 0, 1, h, m, 0); aviso.setSeconds(aviso.getSeconds() - AVISO_FICHAR_ANTES_SEG);
  el.innerHTML = ico("bell") + "<span>Te aviso a las <b>" + [aviso.getHours(), aviso.getMinutes(), aviso.getSeconds()].map(x => String(x).padStart(2, "0")).join(":") + "</b> (los días que trabajas)</span>";
  el.className = "aviso-fichar";
}
