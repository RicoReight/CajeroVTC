/* herramientas/diagnostico.js — Diagnóstico de la caja y del aprendizaje.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== DIAGNÓSTICO ==================== */
function abrirDiagnostico(){const d=document.getElementById("drawer"),o=document.getElementById("overlay");if(d)d.classList.remove("active");if(o)o.classList.remove("active");const p=document.getElementById("diagnosticoPantalla");if(p)p.style.display="block";renderDiagnostico()}
function cerrarDiagnostico(){const p=document.getElementById("diagnosticoPantalla");if(p)p.style.display="none"}

function renderDiagnostico(){
  const cont=document.getElementById("diagnosticoContenido"); if(!cont)return;
  const ops=statsOps.operations;
  let html="";
  if(ops<10){ const fal=10-ops; html+=`<div class="alert i">${ico("sparkles")}<div><b>Aún aprendiendo.</b> Llevo <b>${ops}</b> operaciones; necesito al menos 10 para sugerencias fiables. Faltan <b>${fal}</b>.</div></div>`; }
  else { html+=`<div class="alert g">${ico("circle-check")}<div><b>Aprendizaje activo</b> · basado en <b>${ops}</b> operaciones registradas</div></div>`; }

  if(ops>0){
    html+=`<div class="card" style="padding:12px 10px"><div class="lbl" style="margin:0 4px 8px">DATOS POR PIEZA</div><div class="diag">
      <div class="dg-h"><span>PIEZA</span><span>STOCK</span><span>RECIB.</span><span>DADAS</span><span>DEP.</span><span>REP.</span><span>CAMB.</span><span>AGUANTA</span></div>`;
    denominations.forEach((d,i)=>{
      const sn=stock[i], rn=statsOps.received[i]||0, gn=statsOps.spent[i]||0, dp=statsOps.deposited[i]||0, rp=statsOps.repuesto[i]||0, cb=statsOps.cambioNeto[i]||0;
      const rit=gn/ops; let est="—",co="var(--tx3)";
      if(rit>0){ const res=Math.floor(sn/rit); est="~"+res; co = res<5 ? "var(--bad)" : (res<15 ? "var(--warn)" : "var(--money)"); }
      const cbColor = cb>0?"var(--money)":(cb<0?"var(--bad)":"var(--tx3)"), cbTxt = cb>0?("+"+cb):String(cb);
      html+=`<div class="dg-f"><span>${d.n}</span><span>${sn}</span><span class="ok">${rn}</span><span class="wr">${gn}</span><span class="mal">${dp}</span><span style="color:var(--info)">${rp}</span><span style="color:${cbColor}">${cbTxt}</span><b style="color:${co}">${est}</b></div>`;
    });
    html+=`</div></div>`;
  }

  let totalIn=0, totalOut=0;
  denominations.forEach((d,i)=>{ totalIn += (statsOps.manualIn[i]||0) * d.c; totalOut += (statsOps.manualOut[i]||0) * d.c; });
  if(totalIn>0 || totalOut>0){
    html+=`<div class="card" style="padding:4px 16px"><div class="ln"><span>${ico("download")} Entradas (propinas / correcciones)</span><b class="ok">+${moneyText(totalIn)}</b></div><div class="ln"><span>${ico("upload")} Salidas (gastos)</span><b class="mal">−${moneyText(totalOut)}</b></div></div>`;
  }

  html+=`<div class="card nota" style="line-height:1.7"><b class="ok">RECIB.</b> piezas recibidas del cliente · <b class="wr">DADAS</b> devueltas como cambio · <b class="mal">DEP.</b> depositadas a la empresa · <b style="color:var(--info)">REP.</b> repuestas del banco · <b>CAMB.</b> neto por cambio de billete (+ recibes / − entregas) · <b>AGUANTA</b> operaciones que aguantas con lo que tienes.<br>Las sugerencias se calculan con todos estos datos.</div>`;
  cont.innerHTML=html;
}
