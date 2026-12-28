/* herramientas/movimiento.js — Movimientos manuales de caja (entradas/salidas).
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== MOVIMIENTO MANUAL ==================== */
function abrirMovimientoPantalla(){
  const d=document.getElementById("drawer"),o=document.getElementById("overlay");
  if(d)d.classList.remove("active"); if(o)o.classList.remove("active");
  const p=document.getElementById("movimientoPantalla"); if(p)p.style.display="block";
  movimientoState={tipo:"entrada",motivo:"propina",piezas:{}};
  renderMovimientoPantalla();
}
function cerrarMovimientoPantalla(){ const p=document.getElementById("movimientoPantalla"); if(p)p.style.display="none"; }

function renderMovimientoPantalla(){
  const cont=document.getElementById("movimientoContenido"); if(!cont)return;
  const st=movimientoState;
  const op = (on, col, txt, fn, icono) => `<button type="button" class="opc${on ? " on" : ""}" style="--c:${col}" onclick="${fn}">${ico(icono)} ${txt}</button>`;
  let html=`<div class="campos2" style="margin-bottom:12px">
      ${op(st.tipo==="entrada", "#2ee59d", "Entrada", "setTipoMovimiento('entrada')", "download")}
      ${op(st.tipo==="salida", "#ff5c5c", "Salida", "setTipoMovimiento('salida')", "upload")}
    </div><div class="lbl" style="margin-bottom:8px">MOTIVO</div>`;
  if(st.tipo==="entrada"){
    html+=`<div class="tres" style="margin-bottom:12px">${op(st.motivo==="propina","#2ee59d","Propina","setMotivoMovimiento('propina')","hand-coins")}${op(st.motivo==="encontrado","#b07cff","Encontrado","setMotivoMovimiento('encontrado')","search")}${op(st.motivo==="otroIngreso","#4aa8ff","Otro","setMotivoMovimiento('otroIngreso')","plus")}</div>`;
  } else {
    html+=`<div class="campos2" style="margin-bottom:12px">${op(st.motivo==="gasto","#ff5c5c","Gasto","setMotivoMovimiento('gasto')","car")}${op(st.motivo==="limpieza","#4aa8ff","Limpieza","setMotivoMovimiento('limpieza')","spray-can")}</div>`;
  }
  const EXPL = { propina:"Sube el stock y suma a propinas.", encontrado:"Sube el stock. No suma a propinas.", otroIngreso:"Sube el stock. No suma a propinas.", gasto:"Resta del stock. No afecta a propinas.", limpieza:"Gasto de limpieza del coche. Resta del stock." };
  html+=`<div class="alert ${st.tipo==="entrada"?"g":"r"}">${ico("info")}<div>${EXPL[st.motivo] || ""}</div></div>`;

  html+=`<div class="lbl" style="margin-bottom:8px">PIEZAS · TOCA PARA AÑADIR</div><div class="pz-grid mov">`;
  denominations.forEach(d=>{
    const idx = denominations.findIndex(x => x.c === d.c), n = st.piezas[d.c]||0, stockAct = stock[idx] || 0;
    const tope = topesRecibir[d.c] || 0, reserva = reservaMinima[d.c] || 0;
    let bloquearMas = false, limiteInfo = "";
    if(st.tipo === "entrada"){ if(tope > 0){ const maxAdd = Math.max(0, tope - stockAct); limiteInfo = "máx " + maxAdd; if(n >= maxAdd) bloquearMas = true; } }
    else { const maxRemove = Math.max(0, stockAct - reserva); limiteInfo = "máx " + maxRemove; if(n >= maxRemove) bloquearMas = true; }
    html+=`<div class="pz-w"><button type="button" class="pz-b${n > 0 ? (bloquearMas ? " tope" : " on") : ""}" ${bloquearMas ? "disabled" : `onclick="ajustarMovimiento(${d.c},1)"`}>${uiPieza(d)}<small>tienes ${stockAct}${limiteInfo ? " · " + limiteInfo : ""}</small></button>
      ${n > 0 ? `<span class="badge">×${n}</span><button type="button" class="pz-menos" onclick="ajustarMovimiento(${d.c},-1)" aria-label="Quitar una">−</button>` : ""}</div>`;
  });
  html+=`</div>`;

  let total=0; denominations.forEach(d=>{ total += (st.piezas[d.c]||0) * d.c; });
  html+=`<div class="card fila-ajuste"><b>Total del movimiento</b><b style="font-size:24px;color:${st.tipo==="entrada"?"var(--money)":"var(--bad)"}">${moneyText(total)}</b></div>
    <button type="button" class="btn p ancho" style="min-height:58px" onclick="confirmarMovimiento()">${ico("check")} Guardar movimiento</button>`;
  cont.innerHTML=html;
}

function setTipoMovimiento(t){ movimientoState.tipo = t; movimientoState.motivo = (t === "entrada") ? "propina" : "gasto"; renderMovimientoPantalla(); }
function setMotivoMovimiento(m){ movimientoState.motivo=m; renderMovimientoPantalla(); }
function ajustarMovimiento(c,delta){
  const idx = denominations.findIndex(x => x.c === c), st = movimientoState, stockAct = stock[idx] || 0;
  const tope = topesRecibir[c] || 0, reserva = reservaMinima[c] || 0, n = st.piezas[c] || 0;
  if(delta > 0){
    if(st.tipo === "entrada"){ if(tope > 0){ const maxAdd = Math.max(0, tope - stockAct); if(n >= maxAdd){ mostrarToast("⚠️ Máximo alcanzado (tope " + tope + ")"); return; } } }
    else { const maxRemove = Math.max(0, stockAct - reserva); if(n >= maxRemove){ mostrarToast("⚠️ Máximo alcanzado (solo tienes " + stockAct + ")"); return; } }
  }
  st.piezas[c] = Math.max(0, n + delta); renderMovimientoPantalla();
}

function confirmarMovimiento(){
  const st=movimientoState; let total=0; const piezas=[];
  denominations.forEach(d=>{ const n=st.piezas[d.c]||0; if(n>0) piezas.push({n:n, idx:denominations.findIndex(x=>x.c===d.c)}); total += n*d.c; });
  if(!piezas.length){alert("No has añadido ninguna pieza.");return}
  const tipo=st.tipo, motivo=st.motivo;
  let msgConfirm="";
  if(motivo==="propina") msgConfirm="¿Registrar PROPINA de "+moneyText(total)+"?\n\nSe sumará a las propinas acumuladas.";
  else if(motivo==="encontrado") msgConfirm="¿Registrar dinero ENCONTRADO por "+moneyText(total)+"?\n\nNO se sumará a propinas.";
  else if(motivo==="otroIngreso") msgConfirm="¿Registrar OTRO INGRESO por "+moneyText(total)+"?\n\nNO se sumará a propinas.";
  else if(motivo==="gasto") msgConfirm="¿Registrar GASTO de "+moneyText(total)+"?";
  else if(motivo==="limpieza") msgConfirm="¿Registrar GASTO de LIMPIEZA por "+moneyText(total)+"?";
  if(!confirm(msgConfirm)) return;
  piezas.forEach(p=>{ if(tipo==="entrada") stock[p.idx]+=p.n; else stock[p.idx]=Math.max(0,stock[p.idx]-p.n); });
  piezas.forEach(p=>{ if(tipo==="entrada") statsOps.manualIn[p.idx]+=p.n; else statsOps.manualOut[p.idx]+=p.n; });
  saveStats();
  if(motivo==="propina"){ totalTips += total; saveTips(); }
  saveStock(); renderStockList(); updateCashSummary();
  let msgOk = "✅ Movimiento registrado.";
  if(motivo==="propina") msgOk = "✅ Propina registrada.";
  else if(motivo==="encontrado") msgOk = "✅ Dinero encontrado registrado.";
  else if(motivo==="otroIngreso") msgOk = "✅ Ingreso registrado.";
  else if(motivo==="gasto") msgOk = "✅ Gasto registrado.";
  else if(motivo==="limpieza") msgOk = "✅ Gasto de limpieza registrado.";
  alert(msgOk); cerrarMovimientoPantalla();
}
