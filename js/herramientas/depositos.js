/* herramientas/depositos.js — Depósitos de caja: calcular y confirmar depósito, historial, depósito manual y chuleta.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== DEPÓSITOS Y CIERRES ==================== */
function abrirCierrePantalla(){
  const d=document.getElementById("drawer"),o=document.getElementById("overlay");
  if(d)d.classList.remove("active"); if(o)o.classList.remove("active");
  const p=document.getElementById("cierrePantalla");
  if(p)p.style.display="block";
  const inp=document.getElementById("cierreInput"); if(inp)inp.value="";
  const cont=document.getElementById("cierreResultado"); if(cont){cont.style.display="none";cont.innerHTML=""}
  const btn=document.getElementById("btnConfirmarCierre"); if(btn)btn.style.display="none";
  const mb=document.getElementById("depositoManualBox"); if(mb)mb.style.display="none";
  renderChuletaDeposito();
  renderCierreHistorico();
}
function cerrarCierrePantalla(){ const p=document.getElementById("cierrePantalla"); if(p)p.style.display="none"; }

function findBilletes(target,bs,br){
  const mu=Math.floor(target/500);
  if(mu<=0)return{total:0,usados:[0,0,0,0,0],tocoReserva:false};
  const den=[{u:20,idx:0},{u:10,idx:1},{u:4,idx:2},{u:2,idx:3},{u:1,idx:4}];
  const disp=bs.map((n,i)=>Math.max(0,n-(br[i]||0)));
  const r1=mejorEnRango(mu,disp,den); if(r1&&r1.totalUnits===mu)return{total:mu*500,usados:r1.usados,tocoReserva:false};
  const r2=mejorEnRango(mu,bs,den); if(r2&&r2.totalUnits===mu)return{total:mu*500,usados:r2.usados,tocoReserva:true};
  if(r1)return{total:r1.totalUnits*500,usados:r1.usados,tocoReserva:false};
  if(r2)return{total:r2.totalUnits*500,usados:r2.usados,tocoReserva:true};
  return{total:0,usados:[0,0,0,0,0],tocoReserva:false};
}

function mejorEnRango(mu,cant,den){
  const n=den.length, INF=999999;
  const totDisp=den.reduce((s,d)=>s+(cant[d.idx]|0)*d.u,0);
  const cap=Math.min(mu,totDisp); if(cap<=0)return null;
  const tbl=[]; for(let i=0;i<=n;i++)tbl.push(new Array(cap+1).fill(INF)); tbl[n][0]=0;
  for(let i=n-1;i>=0;i--){
    const d=den[i], mN=cant[d.idx]|0;
    for(let v=0;v<=cap;v++){
      let best=INF, tope=Math.min(mN,Math.floor(v/d.u));
      for(let c=0;c<=tope;c++){ const sub=tbl[i+1][v-c*d.u]; if(sub+c<best)best=sub+c }
      tbl[i][v]=best;
    }
  }
  let bv=-1; for(let v=cap;v>=0;v--){ if(tbl[0][v]<INF){bv=v;break} }
  if(bv<0)return null;
  const us=[0,0,0,0,0]; let v=bv;
  for(let i=0;i<n;i++){
    const d=den[i], mN=cant[d.idx]|0;
    for(let c=mN;c>=0;c--){
      const val=c*d.u; if(val>v)continue;
      if(tbl[i+1][v-val]+c===tbl[i][v]){ us[d.idx]=c; v-=val; break; }
    }
  }
  return{totalUnits:bv,usados:us};
}

function calcularCierre(){
  const cont=document.getElementById("cierreResultado"),btn=document.getElementById("btnConfirmarCierre");
  const raw=parseFloat(document.getElementById("cierreInput").value.replace(',','.'))||0;
  const target=Math.round(raw*100);
  if(!cont||!btn)return;
  if(target<=0){cont.style.display="none";cont.innerHTML="";btn.style.display="none";return}
  
  const bs=stock.slice(0,5);
  const br=denominations.slice(0,5).map(d=>reservaMinima[d.c]||0);
  const res=findBilletes(target,bs,br);

  if(!res||res.total===0){
    const mx=stock.slice(0,5).reduce((s,n,i)=>s+n*denominations[i].c,0);
    let msg = mx===0 ? "No tienes ningún billete en el inventario." : "No puedes formar "+moneyText(target)+".<br>En billetes tienes como máximo "+moneyText(mx)+".";
    cont.innerHTML=`<div class="alert r" style="margin:0">${ico("circle-alert")}<div>${msg}</div></div>`;
    cont.style.display="block"; btn.style.display="none"; return;
  }

  const sd=stock.slice();
  for(let i=0;i<res.usados.length;i++)sd[i]=Math.max(0,sd[i]-res.usados[i]);

  const afectados={};
  for(let i=0;i<res.usados.length;i++){
    const n=res.usados[i]||0; if(n<=0) continue;
    const d=denominations[i], res_i=reservaMinima[d.c]||0;
    if(res_i>0 && sd[i] < res_i) afectados[d.c]={queda:sd[i], reserva:res_i};
  }
  const tocaAlgo = Object.keys(afectados).length>0;

  let html="";
  if(tocaAlgo) html+=`<div class="alert r">${ico("triangle-alert")}<div><b>Este depósito toca tu reserva mínima.</b><br>Los billetes en rojo se quedarán sin cambio.</div></div>`;

  html+=`<div class="lbl">ENTREGAR EN BILLETES</div><div class="big ok" style="font-size:32px;margin:4px 0 10px">${moneyText(res.total)}</div><div class="piezas">`;
  res.usados.forEach((n,i)=>{
    if(n>0){
      const d=denominations[i], af=afectados[d.c];
      html+=`<div class="pz${af ? " toca" : ""}"><span class="badge"${af ? ' style="background:var(--bad);color:#fff"' : ""}>×${n}</span>${uiPieza(d)}${af ? `<small>Quedan ${af.queda}</small>` : ""}</div>`;
    }
  });
  html+="</div>";

  // Después del depósito: los mismos bloques de color que la caja (verde sí, amarillo reserva, rojo no)
  const checks=[["20 €",2000],["30 €",3000],["50 €",5000],["80 €",8000],["100 €",10000]];
  let tarjs="", hay=false;
  checks.forEach(([lb,tg])=>{
    const est=estadoParaStock(tg,sd);
    if(est!=="yes") hay=true;
    tarjs+=`<div class="capb ${est==="yes"?"yes":est==="warn"?"warn":"no"}">${lb}</div>`;
  });
  html+=`<div class="sep-l"></div><div class="lbl ${hay?"wr":"ok"}" style="margin-bottom:8px">DESPUÉS DEL DEPÓSITO</div><div class="cap" style="margin-bottom:10px">${tarjs}</div>`;
  if(hay){
    html+=`<div class="alert w">${ico("triangle-alert")}<div><b>Ojo:</b> te quedarás justo para dar cambio. Puedes depositar menos o reponer caja.</div></div>
      <button type="button" class="btn sec ancho" onclick="abrirReponerDesdeDeposito()">${ico("coins")} Reponer caja antes de depositar</button>`;
  } else {
    html+=`<div class="alert g" style="margin:0">${ico("circle-check")}<div>Seguirás teniendo <b>cambio suficiente</b>.</div></div>`;
  }

  const sobr=target-res.total, tot=stock.reduce((s,n,i)=>s+n*denominations[i].c,0), queda=tot-res.total;
  html+=`<div class="sep-l"></div>`;
  if(sobr>0) html+=`<div class="ln"><span>Sobrante no entregable<br><small>No se puede dar en billetes</small></span><b class="wr" style="font-size:18px">${moneyText(sobr)}</b></div>`;
  html+=`<div class="ln"><span>Te queda en caja<br><small>En monedas y billetes restantes</small></span><b class="ok" style="font-size:20px">${moneyText(queda)}</b></div>`;

  cont.innerHTML=html; cont.style.display="block"; btn.style.display="flex";
  btn.dataset.total=String(res.total); btn.dataset.usados=JSON.stringify(res.usados);

  if(tocaAlgo){ btn.innerHTML=ico("triangle-alert")+" Confirmar de todas formas"; btn.classList.add("aviso-b"); }
  else { btn.innerHTML=ico("landmark")+" Confirmar depósito"; btn.classList.remove("aviso-b"); }
}

function confirmarCierre(){
  const btn=document.getElementById("btnConfirmarCierre");
  if(!btn)return;
  const total=parseInt(btn.dataset.total)||0;
  const usados=JSON.parse(btn.dataset.usados||"[]");
  if(total<=0)return;
  const pendienteAntes = calcularPendienteDeposito();
  const restante = pendienteAntes - total;
  let msgRest = "";
  if(restante > 0) msgRest = "\n\nQuedarán "+moneyText(restante)+" pendientes para el próximo depósito.";
  else if(restante < 0) msgRest = "\n\nEntregas "+moneyText(-restante)+" de más: se descontarán del próximo depósito.";
  if(!confirm("¿Confirmar depósito? Se entregarán "+moneyText(total)+" en billetes.\n\nLas propinas NO se tocan."+msgRest))return;
  
  for(let i=0;i<usados.length;i++)stock[i]=Math.max(0,stock[i]-usados[i]);
  for(let i=0;i<usados.length;i++)statsOps.deposited[i]+=usados[i]||0;
  
  saveStats(); saveStock(); renderStockList(); updateCashSummary();
  
  const cierres=loadCierres();
  cierres.push({fecha:new Date().toISOString(),total,usados:usados.slice()});
  saveCierres(cierres); renderCierreHistorico();
  
  document.getElementById("cierreInput").value="";
  const cont=document.getElementById("cierreResultado"); if(cont){cont.style.display="none";cont.innerHTML=""}
  btn.style.display="none";
  
  // Los viajes pasan a estar depositados, pero lo que no se pudo dar en billetes
  // (o lo entregado de más) se arrastra al próximo depósito.
  saveSaldoArrastre(restante);
  if(typeof archivarOpsPorDia === "function") archivarOpsPorDia(loadHistorialOps());
  if(typeof saveHistorialOps === "function") saveHistorialOps([]); 
  renderChuletaDeposito(); 

  alert("✅ Depósito realizado.\nEntregados: "+moneyText(total)+(restante>0?"\nPendiente arrastrado: "+moneyText(restante):restante<0?"\nEntregado de más: "+moneyText(-restante):""));
  try{ programarAvisosDeposito(); }catch(e){}
  reponerState = { viajes:20, colchon:3, marcados:{}, modo:"auto", manualAdd:{}, importeManual:0 };
  const pc = document.getElementById("cambioPantalla");
  if(pc && pc.style.display === "block") renderCambioInicio();
}

function renderCierreHistorico(){
  const box=document.getElementById("cierreHistorico");
  if(!box)return;
  const cierres=loadCierres();
  if(!cierres.length){box.style.display="none";box.innerHTML="";return}
  let html=`<div class="lbl" style="margin:2px 0 4px">ÚLTIMOS DEPÓSITOS</div>`;
  const total = cierres.length;
  cierres.slice(-10).reverse().forEach((c,revIdx)=>{
    const idx = total - 1 - revIdx;
    const d=new Date(c.fecha);
    const f=d.toLocaleDateString("es-ES")+" · "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
    html+=`<div class="dep-f" onclick="verDetalleDeposito(${idx})">${c.manual?ico("square-pen"):""}<span>${f}</span><b>${moneyText(c.total)}</b>${ico("chevron-right","ar")}</div>`;
  });
  box.innerHTML=html; box.style.display="block";
}

/* ---- Depósito manual (registrar un depósito hecho fuera de la app) ----
   Recuperado de la versión anterior (backup/app.js): se perdió al separar el código.
   Solo añade el depósito al historial (y al aprendizaje si se indican los billetes);
   no toca la caja ni lo pendiente. */
function toggleDepositoManual(){
  const box=document.getElementById("depositoManualBox");
  if(!box)return;
  if(box.style.display==="none"||!box.style.display){
    box.style.display="block";
    const hoy=new Date();
    const y=hoy.getFullYear(),m=String(hoy.getMonth()+1).padStart(2,'0'),d=String(hoy.getDate()).padStart(2,'0');
    const hh=String(hoy.getHours()).padStart(2,'0'),mi=String(hoy.getMinutes()).padStart(2,'0');
    const fD=document.getElementById("depManualFecha");
    const fT=document.getElementById("depManualFechaTxt");
    const hD=document.getElementById("depManualHora");
    const hT=document.getElementById("depManualHoraTxt");
    if(fD && !fD.value){ fD.value = y+"-"+m+"-"+d; }
    if(fT && !fT.value){ fT.value = fD && fD.value ? fD.value : (y+"-"+m+"-"+d); }
    if(hD && !hD.value){ hD.value = hh+":"+mi; }
    if(hT && !hT.value){ hT.value = hD && hD.value ? hD.value : (hh+":"+mi); }
    window.__depManualCounts = {};
    renderDepManualPiezas();
  } else {
    box.style.display="none";
  }
}

function renderDepManualPiezas(){
  const cont=document.getElementById("depManualPiezasLista");
  if(!cont)return;
  const bills = denominations.filter(d => d.type === "bill");
  if(!window.__depManualCounts) window.__depManualCounts = {};
  let html="";

  bills.forEach(d=>{
    const idx = denominations.findIndex(x => x.c === d.c);
    const n = window.__depManualCounts[d.c] || 0;
    const stockAct = stock[idx] || 0;
    const reserva = reservaMinima[d.c] || 0;
    const gc = "bill-graphic " + d.class;

    let infoLimite="", colorLimite="#94a3b8", bloquearMas=false;

    if(reserva > 0){
      const maxRemove = Math.max(0, stockAct - reserva);
      if(maxRemove === 0){
        infoLimite = "Tienes " + stockAct + " · reserva " + reserva + " ya alcanzada";
        colorLimite = "#fca5a5";
        bloquearMas = true;
      } else if(n >= maxRemove){
        infoLimite = "Tienes " + stockAct + " · máx " + maxRemove + " (reserva " + reserva + ")";
        colorLimite = "#fca5a5";
        bloquearMas = true;
      } else {
        infoLimite = "Tienes " + stockAct + " · puedes sacar " + maxRemove + " (reserva " + reserva + ")";
      }
    } else {
      infoLimite = "Tienes " + stockAct + " · sin reserva";
    }

    html+=`<div class="stp">${uiPieza(d,"")}<div class="nm">${d.n}<small style="color:${bloquearMas?"var(--bad)":"var(--tx3)"}">${infoLimite}</small></div>
      <div class="ctr"><button type="button" onclick="ajustarDepManual(${d.c},-1)">−</button><span class="${n>0?(bloquearMas?"mal":"ok"):""}">${n}</span><button type="button" ${bloquearMas?"disabled":`onclick="ajustarDepManual(${d.c},1)"`}>+</button></div></div>`;
  });
  cont.innerHTML=html;
  actualizarSumaDepManual();
}

function ajustarDepManual(c, delta){
  const idx = denominations.findIndex(x => x.c === c);
  const stockAct = stock[idx] || 0;
  const reserva = reservaMinima[c] || 0;
  if(!window.__depManualCounts) window.__depManualCounts = {};
  const n = window.__depManualCounts[c] || 0;

  if(delta > 0 && reserva > 0){
    const maxRemove = Math.max(0, stockAct - reserva);
    if(n >= maxRemove){
      mostrarToast("⚠️ Reserva mínima alcanzada (" + reserva + ")");
      return;
    }
  }

  window.__depManualCounts[c] = Math.max(0, n + delta);
  renderDepManualPiezas();
}

function actualizarSumaDepManual(){
  const counts = window.__depManualCounts || {};
  let suma = 0;
  Object.keys(counts).forEach(k => {
    suma += parseInt(k) * (counts[k] || 0);
  });
  const el = document.getElementById("depManualPiezasSuma");
  if(!el) return;
  const imp = Math.round((parseFloat(document.getElementById("depManualImporte")?.value.replace(',','.'))||0)*100);
  if(suma === 0){
    el.innerHTML = "<span>Sin piezas · se guardará solo el importe en el historial</span>";
  } else if(imp > 0 && suma === imp){
    el.innerHTML = "<span class='ok'>Suma de piezas: "+moneyText(suma)+" (coincide con el importe)</span>";
  } else if(imp > 0){
    el.innerHTML = "<span class='wr'>Suma de piezas: "+moneyText(suma)+" · Importe: "+moneyText(imp)+" (no coincide, se ignorará el aprendizaje)</span>";
  } else {
    el.innerHTML = "<span style='color:var(--info)'>Suma de piezas: "+moneyText(suma)+"</span>";
  }
}

function añadirDepositoManual(){
  let fs = (document.getElementById("depManualFechaTxt")?.value || "").trim();
  if(!fs) fs = document.getElementById("depManualFecha")?.value || "";
  let hs = (document.getElementById("depManualHoraTxt")?.value || "").trim();
  if(!hs) hs = document.getElementById("depManualHora")?.value || "";

  if(!/^\d{4}-\d{2}-\d{2}$/.test(fs)){ alert("Fecha inválida. Usa formato AAAA-MM-DD (ej: 2026-10-02)."); return; }
  if(!/^\d{2}:\d{2}$/.test(hs)){ alert("Hora inválida. Usa formato HH:MM (ej: 14:30)."); return; }

  const is=document.getElementById("depManualImporte").value;
  const imp=Math.round((parseFloat(is.replace(',','.'))||0)*100);
  if(imp<=0){alert("Escribe un importe válido.");return}

  const [y,m,d]=fs.split("-").map(x=>parseInt(x));
  const [hh,mi]=hs.split(":").map(x=>parseInt(x));
  const fc=new Date(y,m-1,d,hh,mi,0);

  const counts = window.__depManualCounts || {};
  const piezas = [];
  let sumaPiezas = 0;
  Object.keys(counts).forEach(k => {
    const c = parseInt(k);
    const n = counts[k] || 0;
    piezas.push({c, n});
    sumaPiezas += c * n;
  });
  const tienePiezas = sumaPiezas>0 && sumaPiezas===imp;

  const usados = [0,0,0,0,0];
  if(tienePiezas){
    piezas.forEach(p=>{
      const i = denominations.findIndex(x => x.c === p.c);
      if(i >= 0 && i < 5) usados[i] = p.n;
    });
  }

  const cierres=loadCierres();
  cierres.push({fecha:fc.toISOString(),total:imp,manual:true,usados:usados});
  saveCierres(cierres);
  renderCierreHistorico();

  if(tienePiezas){
    piezas.forEach(p=>{
      const idx=denominations.findIndex(d=>d.c===p.c);
      if(idx>=0 && p.n>0){
        statsOps.deposited[idx]+=p.n;
      }
    });
    saveStats();
  }

  document.getElementById("depManualImporte").value="";
  window.__depManualCounts = {};
  const box=document.getElementById("depositoManualBox");
  if(box)box.style.display="none";

  if(tienePiezas){
    alert("✅ Depósito manual añadido:\n"+moneyText(imp)+"\n\nY contado para el aprendizaje.");
  } else {
    alert("✅ Depósito manual añadido:\n"+moneyText(imp));
  }

  programarAvisosDeposito();
}

function verDetalleDeposito(idx){
  const cierres = loadCierres();
  const c = cierres[idx];
  if(!c){ mostrarToast("No se encontró el depósito."); return; }
  const d = new Date(c.fecha);
  const fecha = d.toLocaleDateString("es-ES",{day:"2-digit",month:"long",year:"numeric"});
  const hora = d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
  let piezas = "";
  if(Array.isArray(c.usados) && c.usados.reduce((s,n)=>s+n,0) > 0){
    denominations.slice(0,5).forEach((dd,i)=>{ const n = c.usados[i] || 0; if(n > 0) piezas += `<div class="pz"><span class="badge">×${n}</span>${uiPieza(dd)}</div>`; });
  }
  uiVentana("modalDetalleDeposito", `
    <div class="lbl">DETALLE DEL DEPÓSITO</div>
    <h3 style="margin-top:6px;display:flex;align-items:center;gap:6px">${c.manual ? ico("square-pen") + " Manual · " : ""}${fecha}</h3><div class="sub">${hora}</div>
    <div class="big ok" style="font-size:34px;margin-bottom:12px">${moneyText(c.total)}</div>
    ${piezas ? `<div class="lbl" style="margin-bottom:6px">BILLETES ENTREGADOS</div><div class="piezas" style="margin-bottom:14px">${piezas}</div>` : `<div class="nota">Este depósito se registró sin detalle de piezas.</div>`}
    <button type="button" id="modalDetalleOk" class="btn ancho">Cerrar</button>`);
  document.getElementById("modalDetalleOk").onclick = () => uiCerrar("modalDetalleDeposito");
}

/* ==================== CHULETA DE DEPÓSITO (Simplificada) ==================== */
function renderChuletaDeposito(){
  let cont = document.getElementById("chuletaDeposito");
  if(!cont){
    cont = document.createElement("div");
    cont.id = "chuletaDeposito";
    const inp = document.getElementById("cierreInput");
    if(inp && inp.parentNode) inp.parentNode.insertBefore(cont, inp.nextSibling);
    else return;
  }

  const ops = loadHistorialOps();
  
  let totalViajes = 0, numOps = 0, propinasAcumuladas = 0;
  ops.forEach(o => {
    totalViajes += (o.precio || 0);
    propinasAcumuladas += (o.propina || 0);
    numOps++;
  });

  const arrastre = loadSaldoArrastre();
  const totalDepositar = totalViajes + arrastre;

  // Chuleta: lo que tienes que meter (toca para ponerlo en el importe) y de dónde sale
  let html = `<div class="mete${totalDepositar > 0 ? "" : " vacia"}" ${totalDepositar > 0 ? `onclick="usarChuletaDeposito(${totalDepositar})" role="button"` : ""}>
    <div class="lbl">METE APROXIMADAMENTE</div>
    <div class="mv">${moneyText(Math.max(0,totalDepositar))}</div>
    <div class="ms">${totalDepositar > 0 ? (arrastre!==0 ? "Viajes + saldo del último depósito" : "Solo el precio de los viajes") + " · toca para usarlo" : "No hay viajes pendientes de depositar"}</div>
  </div>
  <div class="card" style="padding:2px 16px">
    <div class="ln"><span>${ico("car")} Viajes pendientes (${numOps})</span><b>${moneyText(totalViajes)}</b></div>
    <div class="ln"><span>${ico("rotate-ccw")} ${arrastre>0 ? "Pendiente del último depósito" : arrastre<0 ? "Entregado de más" : "Saldo pendiente"}</span><b style="display:flex;align-items:center;gap:8px"><span class="${arrastre<0?"ok":""}">${arrastre<0?"− ":""}${moneyText(Math.abs(arrastre))}</span><button type="button" class="mini-edit" onclick="editarSaldoArrastre()" aria-label="Ajustar saldo pendiente">${ico("pencil")}</button></b></div>
    ${propinasAcumuladas > 0 ? `<div class="ln"><span class="wr">${ico("hand-coins")} Propinas (se quedan)</span><b class="wr">${moneyText(propinasAcumuladas)}</b></div>` : ""}
  </div>`;
  cont.innerHTML = html;
}

function usarChuletaDeposito(centavos){
  const inp = document.getElementById("cierreInput");
  if(inp){
    inp.value = (centavos / 100).toFixed(2);
    if(typeof calcularCierre === "function") calcularCierre();
  }
}

function editarSaldoArrastre(){
  const actual = loadSaldoArrastre();
  const r = prompt("Saldo pendiente de depósitos anteriores (€).\nPositivo = debes a la empresa · Negativo = entregaste de más.", (actual/100).toFixed(2));
  if(r === null) return;
  const v = parseFloat(String(r).replace(",", "."));
  if(isNaN(v)){ alert("Importe no válido."); return; }
  saveSaldoArrastre(Math.round(v*100));
  renderChuletaDeposito();
  try{ programarAvisosDeposito(); }catch(e){}
}
