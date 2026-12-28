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
    let msg = mx===0 ? "⚠️ No tienes ningún billete en el inventario." : "⚠️ No puedes formar "+moneyText(target)+".<br>En billetes tienes como máximo "+moneyText(mx)+".";
    cont.innerHTML="<div style='color:#ef4444;font-weight:700;font-size:14px;text-align:center;line-height:1.6'>"+msg+"</div>";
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
  if(tocaAlgo){
    html+="<div style='background:#7f1d1d;border:1px solid #ef4444;border-radius:8px;padding:8px 12px;margin-bottom:12px;text-align:center'>";
    html+="<div style='font-size:13px;color:#fecaca;font-weight:800'>⚠️ Este depósito toca tu reserva mínima</div>";
    html+="<div style='font-size:11px;color:#fca5a5;margin-top:3px'>Los billetes marcados en rojo se quedarán sin cambio</div></div>";
  }

  html+="<div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;text-align:center'>💵 ENTREGAR EN BILLETES</div>";
  html+="<div style='font-size:32px;font-weight:900;color:#4ade80;margin:6px 0 14px;text-align:center'>"+moneyText(res.total)+"</div>";
  html+="<div class='change-grid'>";
  
  res.usados.forEach((n,i)=>{
    if(n>0){
      const d=denominations[i], af=afectados[d.c];
      if(af){
        html+="<div class='cash-item' style='position:relative;background:#7f1d1d!important;border:2px solid #ef4444!important;border-radius:12px;padding:8px;display:flex;flex-direction:column;align-items:center;justify-content:center'>";
        html+="<div class='badge' style='background:#ef4444;color:#fff;font-weight:900'>x"+n+"</div>";
        html+="<div class='bill-graphic "+d.class+"'>"+d.short+"</div>";
        html+="<div style='margin-top:8px;font-size:14px;font-weight:900;color:#fecaca;text-align:center;line-height:1'>Quedan <span style='color:#fff;font-size:18px'>"+af.queda+"</span></div></div>";
      } else {
        html+="<div class='cash-item'><div class='badge'>x"+n+"</div><div class='bill-graphic "+d.class+"'>"+d.short+"</div></div>";
      }
    }
  });
  html+="</div>";

  const checks=[["≤ 20 €",2000],["≤ 30 €",3000],["≤ 50 €",5000],["≤ 80 €",8000],["≤ 100 €",10000]];
  let tarjs="", hay=false;
  checks.forEach(([lb,tg])=>{
    const est=estadoParaStock(tg,sd);
    let tx,bg,co,bo;
    if(est==="yes"){tx="SÍ";bg="rgba(22,163,74,0.15)";co="#4ade80";bo="#16a34a"}
    else if(est==="warn"){tx="MÍN";bg="rgba(234,179,8,0.15)";co="#facc15";bo="#eab308";hay=true}
    else{tx="NO";bg="rgba(220,38,38,0.15)";co="#f87171";bo="#dc2626";hay=true}
    tarjs+="<div style='flex:1;min-width:0;background:#283548;border:1px solid #475569;border-radius:10px;padding:8px 2px;display:flex;flex-direction:column;align-items:center;gap:6px'><div style='font-size:11px;font-weight:800;color:#f1f5f9;white-space:nowrap'>"+lb+"</div><div style='width:100%;padding:6px 0;border-radius:8px;background:"+bg+";border:1px solid "+bo+";color:"+co+";font-size:14px;font-weight:900;text-align:center;letter-spacing:0.5px'>"+tx+"</div></div>";
  });
  
  html+="<div style='margin-top:16px;padding-top:14px;border-top:1px solid #334155'>";
  html+=(hay?"<div style='font-size:12px;color:#fbbf24;font-weight:800;letter-spacing:0.5px;margin-bottom:10px'>⚠️ DESPUÉS DEL DEPÓSITO</div>":"<div style='font-size:12px;color:#4ade80;font-weight:800;letter-spacing:0.5px;margin-bottom:10px'>✅ DESPUÉS DEL DEPÓSITO</div>");
  html+="<div style='display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:12px'>"+tarjs+"</div>";
  
  if(hay){
    html+="<div style='padding:12px;background:#78350f;border:1px solid #b45309;border-radius:10px;font-size:13px;color:#fbbf24;line-height:1.5;text-align:center'>⚠️ <b>Ojo</b>: después de este depósito te quedarás justo para dar cambio.<br>Puedes depositar menos o reponer caja.</div><button type='button' onclick='abrirReponerDesdeDeposito()' style='width:100%;margin-top:10px;background:#16a34a;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:700;font-size:14px;cursor:pointer'>🏦 REPONER CAJA ANTES DE DEPOSITAR</button>";
  } else {
    html+="<div style='padding:12px;background:#064e3b;border:1px solid #059669;border-radius:10px;font-size:13px;color:#4ade80;line-height:1.5;text-align:center'>✅ Después de este depósito seguirás teniendo <b>cambio suficiente</b>.</div>";
  }
  html+="</div>";

  const sobr=target-res.total, tot=stock.reduce((s,n,i)=>s+n*denominations[i].c,0), queda=tot-res.total;
  html+="<div style='margin-top:16px;padding-top:16px;border-top:1px solid #334155;text-align:center'>";
  if(sobr>0) html+="<div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px'>SOBRANTE NO ENTREGABLE</div><div style='font-size:20px;font-weight:900;color:#eab308;margin-top:4px'>"+moneyText(sobr)+"</div><div style='font-size:11px;color:#64748b;margin-top:2px'>No se puede dar en billetes</div>";
  html+="<div style='margin-top:14px;padding:12px;background:#064e3b;border:1px solid #059669;border-radius:10px'><div style='font-size:12px;color:#4ade80;font-weight:800;letter-spacing:0.5px'>💼 TE QUEDA EN CAJA</div><div style='font-size:24px;font-weight:900;color:#4ade80;margin-top:4px'>"+moneyText(queda)+"</div><div style='font-size:11px;color:#94a3b8;margin-top:4px'>Después del depósito, en monedas y billetes restantes</div></div></div>";
  
  cont.innerHTML=html; cont.style.display="block"; btn.style.display="block";
  btn.dataset.total=String(res.total); btn.dataset.usados=JSON.stringify(res.usados);

  if(tocaAlgo){ btn.textContent="⚠️ CONFIRMAR DE TODAS FORMAS"; btn.style.background="#b45309"; }
  else { btn.textContent="✅ CONFIRMAR DEPÓSITO"; btn.style.background="#059669"; }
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
  let html="<div style='font-size:12px;font-weight:800;color:#94a3b8;letter-spacing:0.5px;margin-bottom:8px'>📜 ÚLTIMOS DEPÓSITOS</div>";
  const total = cierres.length;
  cierres.slice(-10).reverse().forEach((c,revIdx)=>{
    const idx = total - 1 - revIdx;
    const d=new Date(c.fecha);
    const f=d.toLocaleDateString("es-ES")+" · "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
    const ic=c.manual?"📝 ":"";
    const tieneDetalle = Array.isArray(c.usados) && c.usados.length>0;
    const flecha = tieneDetalle ? "<span style='color:#38bdf8;font-weight:900;font-size:18px'>›</span>" : "";
    html+="<div onclick='verDetalleDeposito("+idx+")' style='padding:10px 0;border-bottom:1px solid #334155;font-size:13px;cursor:pointer'>";
    html+="<div style='display:flex;justify-content:space-between;align-items:center;gap:8px'>";
    html+="<span style='color:#94a3b8'>"+ic+f+"</span>";
    html+="<span style='display:flex;align-items:center;gap:8px'><span style='font-weight:800;color:#4ade80'>"+moneyText(c.total)+"</span>"+flecha+"</span>";
    html+="</div></div>";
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
        infoLimite = "Tienes " + stockAct + " · <b style='color:#f87171'>reserva " + reserva + " ya alcanzada</b>";
        colorLimite = "#fca5a5";
        bloquearMas = true;
      } else if(n >= maxRemove){
        infoLimite = "Tienes " + stockAct + " · <b style='color:#f87171'>máx " + maxRemove + " (reserva " + reserva + ")</b>";
        colorLimite = "#fca5a5";
        bloquearMas = true;
      } else {
        infoLimite = "Tienes " + stockAct + " · puedes sacar <b style='color:#fca5a5'>" + maxRemove + "</b> (reserva " + reserva + ")";
      }
    } else {
      infoLimite = "Tienes " + stockAct + " · sin reserva";
    }

    html+="<div style='display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #1e293b'>";
    html+="<div class='"+gc+"' style='flex-shrink:0;font-size:12px'>"+d.short+"</div>";
    html+="<div style='flex:1;min-width:0'>";
    html+="<div style='font-size:14px;color:#fff;font-weight:800'>"+d.n+"</div>";
    html+="<div style='font-size:13px;color:"+colorLimite+";margin-top:3px;line-height:1.4;font-weight:600'>"+infoLimite+"</div>";
    html+="</div>";
    html+="<div style='display:flex;align-items:center;gap:6px;flex-shrink:0'>";
    html+="<button type='button' onclick='ajustarDepManual("+d.c+",-1)' style='width:36px;height:36px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:20px;font-weight:800;cursor:pointer'>−</button>";
    const numColor = n>0 ? (bloquearMas ? "#f87171" : "#4ade80") : "#475569";
    html+="<div style='width:40px;text-align:center;font-size:18px;font-weight:900;color:"+numColor+"'>"+n+"</div>";
    const masStyle = bloquearMas
      ? "width:36px;height:36px;padding:0;background:#1e293b;color:#475569;border:none;border-radius:8px;font-size:20px;font-weight:800;cursor:not-allowed;opacity:0.4"
      : "width:36px;height:36px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:20px;font-weight:800;cursor:pointer";
    const masOnclick = bloquearMas ? "" : "onclick='ajustarDepManual("+d.c+",1)'";
    html+="<button type='button' "+masOnclick+" style='"+masStyle+"'>+</button>";
    html+="</div></div>";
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
    el.innerHTML = "<span style='color:#64748b;font-size:14px;font-weight:700'>Sin piezas · se guardará solo el importe en el historial</span>";
  } else if(imp > 0 && suma === imp){
    el.innerHTML = "<span style='color:#4ade80;font-size:14px;font-weight:800'>✅ Suma de piezas: "+moneyText(suma)+" (coincide con el importe)</span>";
  } else if(imp > 0){
    el.innerHTML = "<span style='color:#fbbf24;font-size:14px;font-weight:800'>⚠️ Suma de piezas: "+moneyText(suma)+" · Importe: "+moneyText(imp)+" (no coincide, se ignorará el aprendizaje)</span>";
  } else {
    el.innerHTML = "<span style='color:#38bdf8;font-size:14px;font-weight:800'>Suma de piezas: "+moneyText(suma)+"</span>";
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
  const prev = document.getElementById("modalDetalleDeposito");
  if(prev) prev.remove();
  
  const m = document.createElement("div");
  m.id = "modalDetalleDeposito";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px";
  let html = "<div style='background:#1e293b;color:#f8fafc;border-radius:14px;padding:18px;max-width:400px;width:100%;border:1px solid #334155;max-height:85vh;overflow-y:auto'>";
  html += "<div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;text-align:center'>DETALLE DEL DEPÓSITO</div>";
  html += "<div style='font-size:14px;color:#fff;font-weight:800;text-align:center;margin-top:6px'>"+(c.manual?"📝 Manual · ":"")+fecha+"</div>";
  html += "<div style='font-size:12px;color:#94a3b8;text-align:center'>"+hora+"</div>";
  html += "<div style='font-size:32px;font-weight:900;color:#4ade80;text-align:center;margin:12px 0 16px'>"+moneyText(c.total)+"</div>";
  if(Array.isArray(c.usados) && c.usados.length > 0){
    const totalPiezas = c.usados.reduce((s,n)=>s+n,0);
    if(totalPiezas > 0){
      html += "<div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>💵 BILLETES ENTREGADOS</div>";
      const bills = denominations.slice(0,5);
      bills.forEach((dd,i)=>{
        const n = c.usados[i] || 0;
        if(n > 0){
          html += "<div style='display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #334155'>";
          html += "<div class='bill-graphic "+dd.class+"' style='flex-shrink:0;font-size:12px'>"+dd.short+"</div>";
          html += "<div style='flex:1;font-size:14px;color:#fff;font-weight:700'>"+dd.n+"</div>";
          html += "<div style='font-size:16px;font-weight:900;color:#4ade80'>×"+n+"</div></div>";
        }
      });
    } else { html += "<div style='font-size:13px;color:#64748b;text-align:center;padding:14px 0;font-style:italic;line-height:1.5'>Este depósito se registró sin detalle de piezas.</div>"; }
  } else { html += "<div style='font-size:13px;color:#64748b;text-align:center;padding:14px 0;font-style:italic;line-height:1.5'>Este depósito se registró sin detalle de piezas.</div>"; }
  html += "<button type='button' id='modalDetalleOk' style='width:100%;margin-top:18px;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:700;font-size:15px;cursor:pointer'>Cerrar</button></div>";
  m.innerHTML = html; document.body.appendChild(m);
  document.getElementById("modalDetalleOk").onclick = () => m.remove();
  m.addEventListener("click", e => { if(e.target === m) m.remove(); });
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

  let html = "";
  html += `<div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;margin:12px 0">`;
  html += `<div style="font-size:12px;color:#38bdf8;font-weight:900;letter-spacing:0.5px;margin-bottom:10px">📋 CHULETA DE DEPÓSITO</div>`;

  html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;font-size:13px"><span style="color:#94a3b8">🚗 Viajes pendientes (${numOps})</span><span style="color:#fff;font-weight:800">${moneyText(totalViajes)}</span></div>`;
  
  if(arrastre !== 0) {
    html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;font-size:13px"><span style="color:#94a3b8">↪️ ${arrastre>0?"Pendiente del último depósito":"Entregado de más"}</span><span style="display:flex;align-items:center;gap:6px"><span style="color:${arrastre>0?"#fff":"#4ade80"};font-weight:800">${arrastre>0?"":"− "}${moneyText(Math.abs(arrastre))}</span><span onclick="editarSaldoArrastre()" style="cursor:pointer">✏️</span></span></div>`;
  } else {
    html += `<div style="text-align:right;font-size:11px;padding:2px 0"><span onclick="editarSaldoArrastre()" style="color:#64748b;cursor:pointer">✏️ Ajustar saldo pendiente</span></div>`;
  }

  if(propinasAcumuladas > 0) {
    html += `<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;font-size:13px;border-top:1px dashed #475569;margin-top:4px"><span style="color:#fbbf24">💶 Propinas (se quedan)</span><span style="color:#fbbf24;font-weight:800">${moneyText(propinasAcumuladas)}</span></div>`;
  }

  html += `<div style="margin-top:12px;padding:12px;background:linear-gradient(135deg,#064e3b,#065f46);border:1px solid #10b981;border-radius:10px;text-align:center">`;
  html += `<div style="font-size:11px;color:#a7f3d0;font-weight:900;letter-spacing:1px">💡 METE APROXIMADAMENTE</div>`;
  html += `<div style="font-size:28px;font-weight:900;color:#4ade80;margin-top:4px;line-height:1">${moneyText(Math.max(0,totalDepositar))}</div>`;
  html += `<div style="font-size:11px;color:#a7f3d0;margin-top:6px">${arrastre!==0?"Viajes + saldo del último depósito":"Solo el precio de los viajes"}</div>`;
  html += `</div>`;

  if(totalDepositar > 0){
    html += `<button type="button" onclick="usarChuletaDeposito(${totalDepositar})" style="width:100%;margin-top:12px;background:#0891b2;color:#fff;border:none;border-radius:8px;padding:10px;font-weight:800;font-size:13px;cursor:pointer">⬇️ USAR ${moneyText(totalDepositar)} EN EL IMPORTE</button>`;
  } else {
    html += `<div style="text-align:center;font-size:12px;color:#64748b;margin-top:10px;font-style:italic">No hay viajes pendientes de depositar</div>`;
  }

  html += `</div>`;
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
