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
  const st=movimientoState; let html="";

  html+="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>TIPO DE MOVIMIENTO</div><div style='display:flex;gap:8px'>";
  html+="<button type='button' onclick='setTipoMovimiento(\"entrada\")' style='flex:1;padding:16px;border-radius:10px;border:2px solid "+(st.tipo==="entrada"?"#22c55e":"#475569")+";background:"+(st.tipo==="entrada"?"linear-gradient(135deg,#14532d,#15803d)":"#1e293b")+";color:"+(st.tipo==="entrada"?"#4ade80":"#94a3b8")+";font-weight:900;cursor:pointer;font-size:16px;letter-spacing:0.5px;box-shadow:"+(st.tipo==="entrada"?"0 0 0 3px rgba(34,197,94,0.25)":"none")+"'>📥 ENTRADA</button>";
  html+="<button type='button' onclick='setTipoMovimiento(\"salida\")' style='flex:1;padding:16px;border-radius:10px;border:2px solid "+(st.tipo==="salida"?"#ef4444":"#475569")+";background:"+(st.tipo==="salida"?"linear-gradient(135deg,#7f1d1d,#991b1b)":"#1e293b")+";color:"+(st.tipo==="salida"?"#fca5a5":"#94a3b8")+";font-weight:900;cursor:pointer;font-size:16px;letter-spacing:0.5px;box-shadow:"+(st.tipo==="salida"?"0 0 0 3px rgba(239,68,68,0.25)":"none")+"'>📤 SALIDA</button>";
  html+="</div></div>";

  html+="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>MOTIVO</div>";
  if(st.tipo==="entrada"){
    html+="<div style='display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px'>";
    const pAct = st.motivo==="propina"; html+="<button type='button' onclick='setMotivoMovimiento(\"propina\")' style='padding:14px 6px;border-radius:10px;border:2px solid "+(pAct?"#22c55e":"#475569")+";background:"+(pAct?"linear-gradient(135deg,#14532d,#15803d)":"#1e293b")+";color:"+(pAct?"#4ade80":"#94a3b8")+";font-weight:900;cursor:pointer;font-size:14px;box-shadow:"+(pAct?"0 0 0 3px rgba(34,197,94,0.25)":"none")+"'>💶 Propina</button>";
    const eAct = st.motivo==="encontrado"; html+="<button type='button' onclick='setMotivoMovimiento(\"encontrado\")' style='padding:14px 6px;border-radius:10px;border:2px solid "+(eAct?"#8b5cf6":"#475569")+";background:"+(eAct?"linear-gradient(135deg,#4c1d95,#6d28d9)":"#1e293b")+";color:"+(eAct?"#c4b5fd":"#94a3b8")+";font-weight:900;cursor:pointer;font-size:14px;box-shadow:"+(eAct?"0 0 0 3px rgba(139,92,246,0.25)":"none")+"'>🔍 Encontrado</button>";
    const oAct = st.motivo==="otroIngreso"; html+="<button type='button' onclick='setMotivoMovimiento(\"otroIngreso\")' style='padding:14px 6px;border-radius:10px;border:2px solid "+(oAct?"#0ea5e9":"#475569")+";background:"+(oAct?"linear-gradient(135deg,#075985,#0369a1)":"#1e293b")+";color:"+(oAct?"#7dd3fc":"#94a3b8")+";font-weight:900;cursor:pointer;font-size:14px;box-shadow:"+(oAct?"0 0 0 3px rgba(14,165,233,0.25)":"none")+"'>📥 Otro</button>";
    html+="</div>";
  } else {
    html+="<div style='display:grid;grid-template-columns:1fr 1fr;gap:8px'>";
    const gAct = st.motivo==="gasto"; html+="<button type='button' onclick='setMotivoMovimiento(\"gasto\")' style='padding:14px 6px;border-radius:10px;border:2px solid "+(gAct?"#ef4444":"#475569")+";background:"+(gAct?"linear-gradient(135deg,#7f1d1d,#991b1b)":"#1e293b")+";color:"+(gAct?"#fca5a5":"#94a3b8")+";font-weight:900;cursor:pointer;font-size:14px;box-shadow:"+(gAct?"0 0 0 3px rgba(239,68,68,0.25)":"none")+"'>🚗 Gasto</button>";
    const lAct = st.motivo==="limpieza"; html+="<button type='button' onclick='setMotivoMovimiento(\"limpieza\")' style='padding:14px 6px;border-radius:10px;border:2px solid "+(lAct?"#0ea5e9":"#475569")+";background:"+(lAct?"linear-gradient(135deg,#075985,#0369a1)":"#1e293b")+";color:"+(lAct?"#7dd3fc":"#94a3b8")+";font-weight:900;cursor:pointer;font-size:14px;box-shadow:"+(lAct?"0 0 0 3px rgba(14,165,233,0.25)":"none")+"'>🧽 Limpieza</button>";
    html+="</div>";
  }
  html+="</div>";

  let expl="", colorExp="#94a3b8", bgExp="#1e293b", titulo="";
  if(st.motivo==="propina"){ titulo="💶 Propina"; expl="Sube stock y suma a propinas."; colorExp="#a7f3d0"; bgExp="#064e3b"; }
  else if(st.motivo==="encontrado"){ titulo="🔍 Encontrado"; expl="Sube stock. NO suma a propinas."; colorExp="#ddd6fe"; bgExp="#4c1d95"; }
  else if(st.motivo==="otroIngreso"){ titulo="📥 Otro ingreso"; expl="Sube stock. NO suma a propinas."; colorExp="#bae6fd"; bgExp="#075985"; }
  else if(st.motivo==="gasto"){ titulo="🚗 Gasto"; expl="Resta stock. NO afecta a propinas."; colorExp="#fecaca"; bgExp="#7f1d1d"; }
  else if(st.motivo==="limpieza"){ titulo="🧽 Limpieza"; expl="Gasto de limpieza del coche. Resta stock."; colorExp="#bae6fd"; bgExp="#075985"; }
  html+="<div style='font-size:14px;color:"+colorExp+";padding:12px 14px;background:"+bgExp+";border-radius:8px;margin-bottom:14px;line-height:1.4;font-weight:800;letter-spacing:0.3px'>"+titulo+"<div style='font-size:12px;font-weight:600;color:"+colorExp+";opacity:0.85;margin-top:4px;line-height:1.35'>"+expl+"</div></div>";

  html+="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:10px'>PIEZAS · TOCA PARA AÑADIR</div><div style='display:grid;grid-template-columns:repeat(3,1fr);gap:8px'>";
  denominations.forEach(d=>{
    const idx = denominations.findIndex(x => x.c === d.c), n = st.piezas[d.c]||0, stockAct = stock[idx] || 0;
    const tope = topesRecibir[d.c] || 0, reserva = reservaMinima[d.c] || 0;
    const gc = (d.type==="bill"?"bill-graphic ":"coin-graphic ")+d.class;
    let bloquearMas = false, limiteInfo = "";
    if(st.tipo === "entrada"){ if(tope > 0){ const maxAdd = Math.max(0, tope - stockAct); limiteInfo = "máx " + maxAdd; if(n >= maxAdd) bloquearMas = true; } }
    else { const maxRemove = Math.max(0, stockAct - reserva); limiteInfo = "máx " + maxRemove; if(n >= maxRemove) bloquearMas = true; }
    let bgCard = "#283548", borderCard = "#475569";
    if(n > 0){ if(bloquearMas){ bgCard = "#7f1d1d"; borderCard = "#ef4444"; } else { bgCard = "#4c1d95"; borderCard = "#8b5cf6"; } }
    const cardStyle = "position:relative;padding:14px 6px 10px 6px;border-radius:12px;border:2px solid "+borderCard+";background:"+bgCard+";cursor:"+(bloquearMas?"not-allowed":"pointer")+";opacity:"+(bloquearMas?"0.7":"1")+";text-align:center;min-height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px";
    const onclick = bloquearMas ? "" : "onclick='ajustarMovimiento("+d.c+",1)'";
    html+="<div "+onclick+" style='"+cardStyle+"'>";
    if(n > 0){
      html+="<div style='width:100%;display:flex;justify-content:space-between;align-items:center;margin-bottom:2px;padding:0 2px'>";
      html+="<div style='min-width:26px;height:26px;padding:0 8px;border-radius:13px;background:#a78bfa;color:#0f172a;font-size:14px;font-weight:900;display:flex;align-items:center;justify-content:center;border:2px solid #0f172a'>"+n+"</div>";
      html+="<button type='button' onclick='event.stopPropagation();ajustarMovimiento("+d.c+",-1)' style='width:30px;height:30px;padding:0;border-radius:50%;background:#ef4444;color:#fff;border:2px solid #0f172a;font-size:16px;font-weight:900;cursor:pointer;display:flex;align-items:center;justify-content:center'>−</button>";
      html+="</div>";
    } else { html+="<div style='height:4px'></div>"; }
    html+="<div class='"+gc+"' style='font-size:13px;flex-shrink:0'>"+d.short+"</div><div style='font-size:14px;font-weight:900;color:#fff;letter-spacing:0.3px'>"+d.n+"</div><div style='font-size:10px;color:#94a3b8;font-weight:700;line-height:1.2'>tienes "+stockAct+(limiteInfo?" · "+limiteInfo:"")+"</div></div>";
  });
  html+="</div></div>";

  let total=0; denominations.forEach(d=>{ total += (st.piezas[d.c]||0) * d.c; });
  html+="<div class='card' style='margin:0 0 12px 0;text-align:center;background:#1e293b;border:1px solid #475569'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:6px'>TOTAL DEL MOVIMIENTO</div><div style='font-size:32px;font-weight:900;color:#a78bfa'>"+moneyText(total)+"</div></div>";
  html+="<button type='button' onclick='confirmarMovimiento()' style='width:100%;background:#7c3aed;color:#fff;border:none;border-radius:10px;padding:16px;font-weight:800;font-size:16px;cursor:pointer;margin-bottom:8px'>✅ GUARDAR MOVIMIENTO</button>";
  html+="<button type='button' onclick='cerrarMovimientoPantalla()' style='width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:14px;font-weight:700;font-size:15px;cursor:pointer'>✖ Cancelar</button>";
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
