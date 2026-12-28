/* herramientas/diagnostico.js — Diagnóstico de la caja y del aprendizaje.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== DIAGNÓSTICO ==================== */
function abrirDiagnostico(){const d=document.getElementById("drawer"),o=document.getElementById("overlay");if(d)d.classList.remove("active");if(o)o.classList.remove("active");const p=document.getElementById("diagnosticoPantalla");if(p)p.style.display="block";renderDiagnostico()}
function cerrarDiagnostico(){const p=document.getElementById("diagnosticoPantalla");if(p)p.style.display="none"}

function renderDiagnostico(){
  const cont=document.getElementById("diagnosticoContenido"); if(!cont)return;
  const ops=statsOps.operations;
  let html="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>ESTADO DEL APRENDIZAJE</div>";
  if(ops<10){ const fal=10-ops; html+="<div style='background:#1e3a8a;border:1px solid #3b82f6;border-radius:10px;padding:14px;text-align:center'><div style='font-size:14px;color:#93c5fd;font-weight:700;line-height:1.5'>🧠 Aún aprendiendo<br><br><span style='font-size:13px;color:#bfdbfe'>Llevo registradas <b>"+ops+"</b> operaciones.<br>Necesito al menos 10 para sugerencias fiables.<br><br>Faltan <b>"+fal+"</b> operaciones más.</span></div></div>"; }
  else { html+="<div style='background:#064e3b;border:1px solid #059669;border-radius:10px;padding:12px;text-align:center'><div style='font-size:13px;color:#4ade80;font-weight:700;line-height:1.5'>✅ Aprendizaje activo<br><span style='font-size:12px;color:#a7f3d0'>Basado en <b>"+ops+"</b> operaciones registradas</span></div></div>"; }
  html+="</div>";

  if(ops>0){
    html+="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:10px'>📊 DATOS POR DENOMINACIÓN</div>";
    html+="<div style='display:grid;grid-template-columns:1.1fr 0.55fr 0.55fr 0.55fr 0.55fr 0.55fr 0.55fr 0.75fr;gap:3px;font-size:9px;color:#64748b;font-weight:700;padding-bottom:6px;border-bottom:1px solid #334155;text-align:right'><span style='text-align:left'>DENOM.</span><span>STOCK</span><span>RECV</span><span>GAST</span><span>DEP.</span><span>REP.</span><span>CAMB.</span><span>ESTIM.</span></div>";
    denominations.forEach((d,i)=>{
      const sn=stock[i], rn=statsOps.received[i]||0, gn=statsOps.spent[i]||0, dp=statsOps.deposited[i]||0, rp=statsOps.repuesto[i]||0, cb=statsOps.cambioNeto[i]||0;
      const rit=gn/ops; let est="—",co="#64748b";
      if(rit>0){ const res=Math.floor(sn/rit); est="~"+res; if(res<5)co="#ef4444"; else if(res<15)co="#fbbf24"; else co="#4ade80"; }
      const cbColor = cb>0?"#4ade80":(cb<0?"#f87171":"#64748b"), cbTxt = cb>0?("+"+cb):String(cb);
      html+="<div style='display:grid;grid-template-columns:1.1fr 0.55fr 0.55fr 0.55fr 0.55fr 0.55fr 0.55fr 0.75fr;gap:3px;font-size:11px;color:#fff;padding:6px 0;border-bottom:1px solid #1e293b;text-align:right'><span style='text-align:left;font-weight:700'>"+d.n+"</span><span>"+sn+"</span><span style='color:#4ade80'>"+rn+"</span><span style='color:#fbbf24'>"+gn+"</span><span style='color:#f87171'>"+dp+"</span><span style='color:#38bdf8'>"+rp+"</span><span style='color:"+cbColor+"'>"+cbTxt+"</span><span style='color:"+co+";font-weight:800'>"+est+"</span></div>";
    });
    html+="</div>";
  }

  let totalIn=0, totalOut=0;
  denominations.forEach((d,i)=>{ totalIn += (statsOps.manualIn[i]||0) * d.c; totalOut += (statsOps.manualOut[i]||0) * d.c; });
  if(totalIn>0 || totalOut>0){
    html+="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>📝 MOVIMIENTOS MANUALES</div>";
    html+="<div style='display:flex;justify-content:space-between;padding:6px 0;font-size:13px'><span style='color:#94a3b8'>📥 Entradas (propinas/correcciones)</span><span style='color:#4ade80;font-weight:800'>+"+moneyText(totalIn)+"</span></div>";
    html+="<div style='display:flex;justify-content:space-between;padding:6px 0;font-size:13px'><span style='color:#94a3b8'>📤 Salidas (gastos)</span><span style='color:#f87171;font-weight:800'>−"+moneyText(totalOut)+"</span></div></div>";
  }

  html+="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>💡 CÓMO LEO ESTOS DATOS</div><div style='font-size:12px;color:#94a3b8;line-height:1.7'><b style='color:#4ade80'>RECV</b> → piezas recibidas del cliente.<br><b style='color:#fbbf24'>GAST</b> → piezas devueltas como cambio.<br><b style='color:#f87171'>DEP.</b> → piezas depositadas a la empresa.<br><b style='color:#38bdf8'>REP.</b> → piezas repuestas del banco.<br><b style='color:#4ade80'>CAMB.</b> → neto por cambio de billete (+recibes / −entregas).<br><b style='color:#38bdf8'>ESTIM.</b> → operaciones que aguantas.<br><br><span style='color:#64748b'>Las sugerencias se calculan con todos estos datos.</span></div></div>";
  cont.innerHTML=html;
}
