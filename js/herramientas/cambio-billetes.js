/* herramientas/cambio-billetes.js — Cambio de billetes: qué pedir y qué dar al cambiar billetes.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== CAMBIO DE BILLETES ==================== */
function abrirCambioPantalla(){
  const d=document.getElementById("drawer"),o=document.getElementById("overlay");
  if(d)d.classList.remove("active"); if(o)o.classList.remove("active");
  const p=document.getElementById("cambioPantalla"); if(p)p.style.display="block";
  cambioState={aEntregar:{},aRecibir:{},modo:null,orden:[],ordenRecibir:[],sinDatos:false};
  if(typeof loadStock === "function") loadStock();
  renderCambioInicio();
}
function cerrarCambioPantalla(){ const p=document.getElementById("cambioPantalla"); if(p)p.style.display="none"; }

function renderRecomendacionCambio(){
  const rec = calcularIntercambiosRecomendados();
  let sobran = rec.sobran || [];
  let monedasSobran = rec.monedasSobran || [];

  sobran = sobran.map(x => {
    const i = denominations.findIndex(d => d.c === x.d.c);
    const sa = i >= 0 ? (stock[i] || 0) : 0;
    return { d: x.d, index: i, cantidad: Math.min(x.cantidad, sa) };
  }).filter(x => x.index >= 0 && x.cantidad > 0);

  monedasSobran = monedasSobran.map(x => {
    const i = denominations.findIndex(d => d.c === x.d.c);
    const sa = i >= 0 ? (stock[i] || 0) : 0;
    return { d: x.d, index: i, cantidad: Math.min(x.cantidad, sa) };
  }).filter(x => x.index >= 0 && x.cantidad > 0);

  const totalSobra = sobran.reduce((s, x) => s + x.cantidad * x.d.c, 0);
  const totalMonedasSobra = monedasSobran.reduce((s, x) => s + x.cantidad * x.d.c, 0);

  if(!sobran.length && !monedasSobran.length) return "";

  let html = "";

  if(sobran.length){
    let restante = totalSobra;
    const pedir = {};
    const sacarHucha = {};
    
    // 🧠 LÓGICA DE CAMBIO: Entregamos los billetes grandes, pedimos los pequeños
    const maxEntregado = Math.max(...sobran.map(x => x.d.c), 0);
    const cands = denominations.slice().filter(d => d.c < maxEntregado).sort((a, b) => b.c - a.c);

    cands.forEach(d => {
      if (restante < d.c) return;
      const i = denominations.findIndex(x => x.c === d.c);
      const sa = i >= 0 ? (stock[i] || 0) : 0;
      const ha = i >= 0 ? (hucha[i] || 0) : 0;
      const tope = topesRecibir[d.c] || 0;
      
      const espacioBanco = Math.max(0, tope - sa);
      const espacioTotal = espacioBanco + ha;
      
      if(espacioTotal <= 0) return;
      
      const n = Math.floor(restante / d.c);
      let limite = Math.min(n, espacioTotal);
      
      if (limite > 0) {
        // PRIMERO: Usamos la hucha (si hay)
        const deHucha = Math.min(limite, ha);
        const deBanco = limite - deHucha;
        
        if (deHucha > 0) sacarHucha[d.c] = (sacarHucha[d.c] || 0) + deHucha;
        if (deBanco > 0) pedir[d.c] = (pedir[d.c] || 0) + deBanco;
        
        restante -= limite * d.c;
      }
    });

    const entregar = {};
    sobran.forEach(x => { entregar[x.d.c] = (entregar[x.d.c] || 0) + x.cantidad; });

    // Netear
    Object.keys(pedir).forEach(cStr => {
      const c = parseInt(cStr);
      if (entregar[c]) {
        const restar = Math.min(entregar[c], pedir[c]);
        entregar[c] -= restar; pedir[c] -= restar;
        if (entregar[c] <= 0) delete entregar[c];
        if (pedir[c] <= 0) delete pedir[c];
      }
    });

    let tE = 0;
    Object.keys(entregar).forEach(c => tE += parseInt(c) * entregar[c]);

    __recomendacionCambio = { entregar, pedir, sacarHucha };

    const entregarKeys = Object.keys(entregar).map(k => parseInt(k)).filter(c => entregar[c] > 0).sort((a, b) => b - a);
    const pedirKeys = Object.keys(pedir).map(k => parseInt(k)).filter(c => pedir[c] > 0).sort((a, b) => b - a);
    const huchaKeys = Object.keys(sacarHucha).map(k => parseInt(k)).filter(c => sacarHucha[c] > 0).sort((a, b) => b - a);

    html += `<div class="card" style="margin:0 0 12px 0;background:#1e293b;border:2px solid #3b82f6">`;
    html += `<div style="font-size:12px;color:#93c5fd;font-weight:900;letter-spacing:1px;margin-bottom:8px">💵 DESGLOSE DE BILLETES</div>`;
    html += `<div style="font-size:11px;color:#94a3b8;margin-bottom:10px;line-height:1.4">Tienes <b style="color:#93c5fd">${moneyText(totalSobra)}</b> en billetes que acumulas. Cámbialos por piezas más útiles.</div>`;

    if(entregarKeys.length){
      html += `<div style="font-size:11px;color:#f87171;font-weight:800;margin-bottom:4px">📤 ENTREGAS</div>`;
      entregarKeys.forEach(c => {
        const d = denominations.find(x => x.c === c);
        if(d) html += `<div style="display:flex;justify-content:space-between;font-size:13px;color:#fff;padding:2px 0"><span>${entregar[c]} × ${d.n}</span><span style="color:#f87171;font-weight:700">${moneyText(entregar[c] * c)}</span></div>`;
      });
    }
    if(huchaKeys.length){
      html += `<div style="font-size:11px;color:#c4b5fd;font-weight:800;margin:8px 0 4px">🐷 SACAS DE LA HUCHA</div>`;
      huchaKeys.forEach(c => {
        const d = denominations.find(x => x.c === c);
        if(d) html += `<div style="display:flex;justify-content:space-between;font-size:13px;color:#fff;padding:2px 0"><span>${sacarHucha[c]} × ${d.n}</span><span style="color:#c4b5fd;font-weight:700">${moneyText(sacarHucha[c] * c)}</span></div>`;
      });
    }
    if(pedirKeys.length){
      html += `<div style="font-size:11px;color:#4ade80;font-weight:800;margin:8px 0 4px">📥 PIDES AL BANCO</div>`;
      pedirKeys.forEach(c => {
        const d = denominations.find(x => x.c === c);
        if(d) html += `<div style="display:flex;justify-content:space-between;font-size:13px;color:#fff;padding:2px 0"><span>${pedir[c]} × ${d.n}</span><span style="color:#4ade80;font-weight:700">${moneyText(pedir[c] * c)}</span></div>`;
      });
    }
    
    // 👇 AQUÍ ESTÁ LA MAGIA: Si sobra algo que no se puede cambiar, te manda a depositar
    if (restante > 0) {
      html += `<div style="margin-top:12px;padding:10px;background:#78350f;border:1px solid #b45309;border-radius:8px;font-size:12px;color:#fbbf24;line-height:1.4">
         ⚠️ Te sobran <b>${moneyText(restante)}</b> en billetes, pero <b>ya tienes suficiente cambio</b> de piezas pequeñas. No hace falta que los cambies.
      </div>
      <button type="button" onclick="cerrarCambioPantalla(); abrirCierrePantalla();" style="width:100%;margin-top:10px;background:#b45309;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:800;font-size:13px;cursor:pointer">🏦 IR A DEPOSITAR AL BANCO</button>`;
    } else if (tE > 0) {
      html += `<button type="button" onclick="aplicarRecomendacionCambio(${tE})" style="width:100%;margin-top:10px;background:#1e40af;color:#fff;border:1px solid #3b82f6;border-radius:10px;padding:10px;font-weight:800;font-size:13px;cursor:pointer">✅ USAR ESTA RECOMENDACIÓN</button>`;
    }
    html += `</div>`;
  }

  if(monedasSobran.length){
    html += `<div class="card" style="margin:0 0 12px 0;background:#2e1065;border:2px solid #7c3aed">`;
    html += `<div style="font-size:12px;color:#c4b5fd;font-weight:900;letter-spacing:1px;margin-bottom:8px">🐷 MONEDAS · MOVER A HUCHA</div>`;
    html += `<div style="font-size:11px;color:#e9d5ff;margin-bottom:10px;line-height:1.4">Las monedas <b>no se pueden llevar al banco</b>. Llévalas a casa y apúntalas en la Hucha. Total: <b style="color:#c4b5fd">${moneyText(totalMonedasSobra)}</b></div>`;
    monedasSobran.forEach(x => {
      html += `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #3b0764"><span style="font-size:13px;color:#fff;font-weight:700">${x.cantidad} × ${x.d.n}</span><button type="button" onclick="abrirModalMoverHucha(${x.index}, ${x.cantidad})" style="background:#7c3aed;color:#fff;border:none;border-radius:8px;padding:6px 12px;font-weight:800;font-size:12px;cursor:pointer">🐷 Mover</button></div>`;
    });
    html += `<button type="button" onclick="moverTodasMonedasAHucha()" style="width:100%;margin-top:10px;background:#7c3aed;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:800;font-size:13px;cursor:pointer">🐷 Mover TODAS a la Hucha</button></div>`;
  }

  return html;
}

function aplicarRecomendacionCambio(total){
  const { entregar, pedir, sacarHucha } = __recomendacionCambio;
  cambioState.aEntregar = {};
  cambioState.aRecibir = {};
  cambioState.orden = [];
  cambioState.ordenRecibir = [];
  cambioState.sacarHucha = sacarHucha || {};
  
  Object.keys(entregar).forEach(k => { const c = parseInt(k); cambioState.aEntregar[c] = entregar[k]; for(let i = 0; i < entregar[k]; i++) cambioState.orden.push(c); });
  Object.keys(pedir).forEach(k => { const c = parseInt(k); cambioState.aRecibir[c] = pedir[k]; for(let i = 0; i < pedir[k]; i++) cambioState.ordenRecibir.push(c); });
  
  renderCambioResultado(total);
}

function moverTodasMonedasAHucha(){
  const { monedasSobran } = calcularIntercambiosRecomendados(); if(!monedasSobran.length) return;
  if(!confirm(`¿Mover ${monedasSobran.length} denominación(es) de monedas sobrantes a la Hucha?`)) return;
  let movidas = 0; monedasSobran.forEach(x => { movidas += moverAHucha(x.index, x.cantidad); });
  mostrarToast("🐷 Movidas " + movidas + " piezas a la Hucha"); if(typeof renderCambioInicio === "function") renderCambioInicio();
}

function aplicarRecomendacionCambio(total){
  const { entregar, pedir } = __recomendacionCambio;
  cambioState.aEntregar = {}; cambioState.aRecibir = {}; cambioState.orden = []; cambioState.ordenRecibir = [];
  Object.keys(entregar).forEach(k => { const c = parseInt(k); cambioState.aEntregar[c] = entregar[k]; for(let i = 0; i < entregar[k]; i++) cambioState.orden.push(c); });
  Object.keys(pedir).forEach(k => { const c = parseInt(k); cambioState.aRecibir[c] = pedir[k]; for(let i = 0; i < pedir[k]; i++) cambioState.ordenRecibir.push(c); });
  let tE = 0, tR = 0; Object.keys(cambioState.aEntregar).forEach(c => tE += parseInt(c) * cambioState.aEntregar[c]); Object.keys(cambioState.aRecibir).forEach(c => tR += parseInt(c) * cambioState.aRecibir[c]);
  if(tE !== tR){ alert("⚠️ Los totales no cuadran (" + moneyText(tE) + " vs " + moneyText(tR) + ").\nAjusta a mano."); return; }
  renderCambioResultado(total);
}

function renderCambioInicio(){
  const cont=document.getElementById("cambioContenido"); if(!cont)return;
  let html = renderRecomendacionCambio();
  html += "<div class='card' style='margin:0 0 12px 0'>";
  html+="<div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>¿QUÉ VAS A CAMBIAR?</div>";
  html+="<div style='font-size:12px;color:#64748b;margin-bottom:10px'>Pulsa las piezas que entregarás. Debajo verás cuántas tienes.</div>";
  html+="<div style='font-size:11px;color:#4ade80;font-weight:800;letter-spacing:0.5px;margin-bottom:6px'>💵 BILLETES</div>";
  html+="<div id='cambioBotonesBilletes' style='display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:14px'></div>";
  html+="<div style='font-size:11px;color:#facc15;font-weight:800;letter-spacing:0.5px;margin-bottom:6px'>🪙 MONEDAS</div>";
  html+="<div id='cambioBotonesMonedas' style='display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px'></div>";
  html+="<div style='display:flex;justify-content:space-between;align-items:center;padding:10px;background:#1e293b;border-radius:8px;margin-bottom:12px'><span style='font-size:13px;color:#94a3b8;font-weight:700'>Total a cambiar:</span><span id='cambioTotal' style='font-size:18px;font-weight:900;color:#38bdf8'>0,00 €</span></div>";
  html+="<button type='button' onclick='calcularCambio()' style='width:100%;background:#1e40af;color:#fff;border:1px solid #3b82f6;border-radius:10px;padding:12px;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:8px'>🔀 Continuar</button>";
  html+="<div style='display:flex;gap:8px;margin-bottom:8px'><button type='button' onclick='deshacerCambioEntregar()' style='flex:1;background:#78350f;color:#fbbf24;border:1px solid #b45309;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>↩ Deshacer</button><button type='button' onclick='resetCambioEntregar()' style='flex:1;background:#7f1d1d;color:#fff;border:1px solid #b91c1c;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>🗑️ Limpiar</button></div>";
  html+="<button type='button' onclick='cerrarCambioPantalla()' style='width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>✖ Cancelar</button></div>";
  html+="<div id='cambioHistorial'></div>";
  cont.innerHTML=html;
  renderCambioBotones('cambioBotonesBilletes', [10000,5000,2000,1000,500]);
  renderCambioBotones('cambioBotonesMonedas', [200,100,50,20,10,5,2,1]);
  actualizarCambioInicio(); renderCambioHistorial();
}

function renderCambioBotones(containerId, valores){
  const bot = document.getElementById(containerId);
  if(!bot) return;
  bot.innerHTML = "";

  valores.forEach(c => {
    const idx = denominations.findIndex(x => x.c === c);
    if(idx < 0) return;

    const wrap = document.createElement("div");
    wrap.style.cssText = "position:relative";

    const b = document.createElement("button");
    b.type = "button";
    b.id = "cambioBtn" + c;
    b.onclick = () => {
      const i = denominations.findIndex(x => x.c === c);
      const sa = stock[i] || 0;
      const sel = cambioState.aEntregar[c] || 0;
      if(sel >= sa){
        mostrarToast("⚠️ No tienes más piezas de " + denominations[i].n);
        return;
      }
      cambioState.aEntregar[c] = sel + 1;
      cambioState.orden.push(c);
      actualizarCambioInicio();
    };

    const bd = document.createElement("div");
    bd.id = "cambioBadge" + c;
    bd.style.cssText = "position:absolute;top:-6px;right:-6px;background:#38bdf8;color:#0f172a;font-size:11px;font-weight:900;padding:2px 6px;border-radius:10px;display:none";

    wrap.appendChild(b);
    wrap.appendChild(bd);
    bot.appendChild(wrap);

    actualizarBotonCambio(c);
  });
}

function actualizarBotonCambio(c){
  const b = document.getElementById("cambioBtn" + c);
  if(!b) return;

  const i = denominations.findIndex(x => x.c === c);
  if(i < 0) return;

  const d = denominations[i];
  const sa = stock[i] || 0;
  const sel = cambioState.aEntregar[c] || 0;
  const rest = Math.max(0, sa - sel);

  b.innerHTML =
    "<div style='font-size:14px;font-weight:800'>" + (c / 100) + " €</div>" +
    "<div style='font-size:10px;color:#94a3b8;font-weight:600;margin-top:2px'>" +
      "tienes " + sa + (sel > 0 ? " · quedan " + rest : "") +
    "</div>";

  b.style.cssText =
    "width:100%;background:#283548;border:1px solid #475569;color:#fff;" +
    "padding:10px 4px;border-radius:10px;" +
    "cursor:" + (rest <= 0 ? "not-allowed" : "pointer") + ";" +
    "opacity:" + (rest <= 0 ? "0.45" : "1");

  b.disabled = rest <= 0;
}

function actualizarCambioInicio(){
  let tot=0;
  denominations.forEach(d=>{
    const n=cambioState.aEntregar[d.c]||0; tot+=d.c*n;
    const bd=document.getElementById("cambioBadge"+d.c);
    if(bd){ if(n>0){bd.textContent="x"+n;bd.style.display="block"} else bd.style.display="none"; }
  });
  const el=document.getElementById("cambioTotal"); if(el)el.textContent=moneyText(tot);
  
  denominations.forEach(d => actualizarBotonCambio(d.c));
}

function deshacerCambioEntregar(){if(!cambioState.orden)cambioState.orden=[];const last=cambioState.orden.pop();if(last==null)return;if(cambioState.aEntregar[last]>0){cambioState.aEntregar[last]--;if(cambioState.aEntregar[last]<=0)delete cambioState.aEntregar[last]}actualizarCambioInicio()}
function resetCambioEntregar(){cambioState.aEntregar={};cambioState.orden=[];actualizarCambioInicio()}

function calcularCambio(){
  let tot=0; Object.keys(cambioState.aEntregar).forEach(c=>{tot+=parseInt(c)*cambioState.aEntregar[c]});
  if(tot<=0){alert("Selecciona alguna pieza.");return}
  let err=false; Object.keys(cambioState.aEntregar).forEach(k=>{ const c=parseInt(k), i=denominations.findIndex(d=>d.c===c); if(i>=0 && stock[i] < cambioState.aEntregar[c]) err=true; });
  if(err){alert("No tienes tantas piezas de ese tipo.");return}

  const piezasEntregadas = Object.keys(cambioState.aEntregar).map(k=>parseInt(k)).filter(c=>cambioState.aEntregar[c]>0);
  const soloMonedas = piezasEntregadas.every(c => c <= 200);
  const minE = piezasEntregadas.length ? Math.min(...piezasEntregadas) : 99999;

  if(statsOps.operations<10){ cambioState.modo="manual"; cambioState.sinDatos=true; cambioState.aRecibir={}; cambioState.ordenRecibir=[]; renderCambioManual(tot, minE, soloMonedas); return; }
  cambioState.modo="auto"; cambioState.sinDatos=false;
  cambioState.aRecibir=calcularCambioAutomatico(tot, soloMonedas, minE);
  renderCambioResultado(tot);
}

function renderCambioManual(total,minEnt,soloMonedas){
  const cont=document.getElementById("cambioContenido"); if(!cont)return;
  const minE=minEnt!=null?minEnt:Math.min(...Object.keys(cambioState.aEntregar).map(x=>parseInt(x)));
  const piezasEntregadas = Object.keys(cambioState.aEntregar).map(k=>parseInt(k)).filter(c=>cambioState.aEntregar[c]>0);
  if(typeof soloMonedas !== "boolean"){ soloMonedas = piezasEntregadas.length > 0 && piezasEntregadas.every(c => c <= 200); }
  const opc = soloMonedas ? denominations.slice() : denominations.filter(d => d.c < minE);

  let html="";
  if(cambioState.sinDatos){ html+="<div class='card' style='margin:0 0 12px 0;background:#1e3a8a;border:1px solid #3b82f6'><div style='font-size:13px;color:#bfdbfe;font-weight:800;margin-bottom:6px'>🧠 Aún no tengo datos suficientes</div><div style='font-size:12px;color:#93c5fd;line-height:1.5'>Necesito al menos <b>10 operaciones</b> para sugerirte. De momento elige a mano.<br><br>Llevas <b>"+statsOps.operations+"</b> operaciones.</div></div>"; }
  html+="<div class='card' style='margin:0 0 12px 0'>";
  html+="<div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>✍️ ELIGE A MANO</div>";
  html+="<div style='font-size:12px;color:#64748b;margin-bottom:10px'>Marca las piezas que quieres recibir. La suma debe ser "+moneyText(total)+".</div>";
  if(soloMonedas){ html+="<div style='font-size:11px;color:#fbbf24;font-weight:700;margin-bottom:10px;padding:6px 10px;background:#78350f;border-radius:8px'>💡 Entregas monedas: puedes pedir cualquier pieza, incluso un billete más grande.</div>"; }
  html+="<div id='cambioManBotones' style='display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px'></div></div>";
  html+="<div class='card' style='margin:0 0 12px 0'><div style='display:flex;justify-content:space-between;align-items:center;margin-bottom:6px'><span style='font-size:13px;color:#94a3b8'>Suma actual:</span><span id='cambioManSuma' style='font-size:18px;font-weight:900;color:#38bdf8'>0,00 €</span></div><div style='display:flex;justify-content:space-between;align-items:center'><span style='font-size:13px;color:#94a3b8'>Objetivo:</span><span style='font-size:18px;font-weight:900;color:#4ade80'>"+moneyText(total)+"</span></div><div id='cambioManEstado' style='text-align:center;font-size:13px;font-weight:700;margin-top:10px'></div></div>";
  html+="<button type='button' onclick='confirmarCambio("+total+")' id='cambioManBtn' style='width:100%;background:#059669;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:8px'>✅ Confirmar cambio</button>";
  html+="<div style='display:flex;gap:8px;margin-bottom:8px'><button type='button' onclick='deshacerCambioRecibir("+total+")' style='flex:1;background:#78350f;color:#fbbf24;border:1px solid #b45309;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>↩ Deshacer</button><button type='button' onclick='resetCambioManual("+total+")' style='flex:1;background:#7f1d1d;color:#fff;border:1px solid #b91c1c;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>🗑️ Limpiar</button></div>";
  html+="<button type='button' onclick='cerrarCambioPantalla()' style='width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>✖ Cancelar</button>";
  cont.innerHTML=html;
  const bot=document.getElementById("cambioManBotones");
  opc.forEach(d=>{
    const idx=denominations.findIndex(x=>x.c===d.c), sa=stock[idx]||0;
    const wrap=document.createElement("div"); wrap.style.cssText="position:relative";
    const b=document.createElement("button"); b.type="button";
    b.innerHTML="<div style='font-size:13px;font-weight:800'>"+d.n+"</div><div style='font-size:10px;color:#94a3b8;font-weight:600;margin-top:2px'>tienes "+sa+"</div>";
    b.style.cssText="width:100%;background:#283548;border:1px solid #475569;color:#fff;padding:8px 4px;border-radius:10px;cursor:pointer";
    b.onclick=()=>{ cambioState.aRecibir[d.c]=(cambioState.aRecibir[d.c]||0)+1; if(!cambioState.ordenRecibir)cambioState.ordenRecibir=[]; cambioState.ordenRecibir.push(d.c); actualizarCambioManual(total); };
    const bd=document.createElement("div"); bd.id="cambioManBadge"+d.c;
    bd.style.cssText="position:absolute;top:-6px;right:-6px;background:#38bdf8;color:#0f172a;font-size:11px;font-weight:900;padding:2px 6px;border-radius:10px;display:none";
    wrap.appendChild(b); wrap.appendChild(bd); bot.appendChild(wrap);
  });
  actualizarCambioManual(total);
}
function resetCambioManual(total){cambioState.aRecibir={};cambioState.ordenRecibir=[];renderCambioManual(total)}
function deshacerCambioRecibir(total){if(!cambioState.ordenRecibir)cambioState.ordenRecibir=[];const last=cambioState.ordenRecibir.pop();if(last==null)return;if(cambioState.aRecibir[last]>0){cambioState.aRecibir[last]--;if(cambioState.aRecibir[last]<=0)delete cambioState.aRecibir[last]}actualizarCambioManual(total)}
function actualizarCambioManual(total){let s=0;denominations.forEach(d=>{const n=cambioState.aRecibir[d.c]||0;s+=d.c*n;const bd=document.getElementById("cambioManBadge"+d.c);if(bd){if(n>0){bd.textContent="x"+n;bd.style.display="block"}else bd.style.display="none"}});const el=document.getElementById("cambioManSuma");if(el)el.textContent=moneyText(s);const est=document.getElementById("cambioManEstado");const btn=document.getElementById("cambioManBtn");if(est&&btn){if(s===total){est.innerHTML="<span style='color:#4ade80'>✅ Cuadra perfectamente</span>";btn.style.opacity="1";btn.style.pointerEvents="auto"}else if(s<total){est.innerHTML="<span style='color:#fbbf24'>⚠️ Te faltan "+moneyText(total-s)+"</span>";btn.style.opacity="0.5";btn.style.pointerEvents="none"}else{est.innerHTML="<span style='color:#ef4444'>⚠️ Te pasas por "+moneyText(s-total)+"</span>";btn.style.opacity="0.5";btn.style.pointerEvents="none"}}}

function confirmarCambio(total){
  let s = 0; denominations.forEach(d => { s += d.c * (cambioState.aRecibir[d.c] || 0); });
  if(s !== total){ alert("La suma no cuadra."); return; }
  if(!confirm("¿Confirmar el cambio?")) return;
  
  try {
    if (cambioState.sacarHucha) {
      Object.keys(cambioState.sacarHucha).forEach(k => {
        const c = parseInt(k), n = cambioState.sacarHucha[c];
        const i = denominations.findIndex(d => d.c === c);
        if(i >= 0 && n > 0) {
          const movidas = Math.min(n, hucha[i]);
          hucha[i] -= movidas;
          stock[i] += movidas;
          saveHucha();
        }
      });
    }

    Object.keys(cambioState.aEntregar).forEach(k => {
      const c = parseInt(k), n = cambioState.aEntregar[c], i = denominations.findIndex(d => d.c === c);
      if(i >= 0 && n > 0){ stock[i] = Math.max(0, stock[i] - n); statsOps.cambioNeto[i] -= n; }
    });
    denominations.forEach(d => {
      const n = cambioState.aRecibir[d.c] || 0;
      if(n > 0){ const i = denominations.findIndex(x => x.c === d.c); if(i >= 0){ stock[i] = Math.max(0, stock[i] + n); statsOps.cambioNeto[i] += n; } }
    });
    
    saveStats();
    const cm = loadCambios();
    cm.push({ fecha: new Date().toISOString(), aEntregar: Object.assign({}, cambioState.aEntregar), aRecibir: Object.assign({}, cambioState.aRecibir), total });
    saveCambios(cm); saveStock(); renderStockList(); updateCashSummary();
    
    if (cambioState.sacarHucha) { renderHucha(); }
    
    alert("✅ Cambio confirmado."); cerrarCambioPantalla();
  } catch(e){ console.error("Error confirmando cambio:", e); alert("❌ Error al confirmar. Revisa el inventario."); }
}

function calcularCambioAutomatico(total, juntar, minE){
  const entregando = {}; Object.keys(cambioState.aEntregar).forEach(k=>{ if(cambioState.aEntregar[k]>0) entregando[parseInt(k)] = true; });
  const stockTotal = stock.map((n, i) => n + (hucha[i] || 0));
  let cand;
  if(juntar){ cand = denominations.filter(d => !entregando[d.c]).sort((a,b)=>b.c-a.c); }
  else { cand = denominations.filter(d => d.c < minE).sort((a,b)=>b.c-a.c); }

  if(juntar){
    for(const d of cand){
      if(d.c === total){
        const i = denominations.findIndex(x=>x.c===d.c), sa = stockTotal[i] || 0, tope = topesRecibir[d.c] || 0;
        const espacio = tope > 0 ? Math.max(0, tope - sa) : sa;
        if(espacio >= 1) return { [d.c]: 1 };
      }
    }
  }

  let r = total; const prop = {};
  cand.forEach(d=>{
    if(r <= 0) return;
    const i = denominations.findIndex(x=>x.c===d.c), sa = stockTotal[i] || 0, tope = topesRecibir[d.c] || 0;
    const espacio = tope > 0 ? Math.max(0, tope - sa) : sa;
    let t;
    if(juntar){ t = espacio; }
    else {
      let tt = (tope > 0) ? tope : 5;
      if(sa>=30) tt=0; else if(sa>=20) tt=Math.min(tt,1); else if(sa>=10) tt=Math.min(tt,2); else if(sa<=3) tt=Math.min(tt+3,12); else if(sa<=6) tt=Math.min(tt+1,10);
      t = Math.min(tt, espacio);
    }
    if(t <= 0) return;
    const c = Math.min(Math.floor(r/d.c), t);
    if(c > 0){ prop[d.c] = (prop[d.c]||0) + c; r -= c*d.c; }
  });

  if(r > 0 && !juntar){
    const desc = cand.slice();
    for(const d of desc){
      if(r <= 0) break;
      const i = denominations.findIndex(x=>x.c===d.c), sa = stockTotal[i] || 0, tope = topesRecibir[d.c] || 0;
      const espacio = tope > 0 ? Math.max(0, tope - sa) : sa;
      if(espacio <= 0) continue;
      const c = Math.min(Math.floor(r/d.c), espacio);
      if(c > 0){ prop[d.c] = (prop[d.c]||0) + c; r -= c*d.c; }
    }
  }
  return prop;
}

function renderCambioResultado(total){
  const cont=document.getElementById("cambioContenido"); if(!cont)return;
  const ord = Object.keys(cambioState.aRecibir).map(k=>parseInt(k)).filter(c=>cambioState.aRecibir[c]>0).sort((a,b)=>b-a);

  if(ord.length === 0){
    const esJuntar = (total <= 200) || Object.keys(cambioState.aEntregar).every(k=>parseInt(k)<=200);
    let msg = esJuntar ? "🤔 No hay ninguna pieza mayor que <b>"+moneyText(total)+"</b> que puedas pedir.<br><br><span style='color:#94a3b8;font-size:13px'>Puedes juntar más monedas para conseguir un billete o una pieza más grande.</span>" : "🤔 No hay piezas disponibles para dar cambio de <b>"+moneyText(total)+"</b>.<br><br><span style='color:#94a3b8;font-size:13px'>Revisa el inventario o repón caja.</span>";
    let html = "<div class='card' style='margin:0 0 12px 0;text-align:center'><div style='font-size:44px;margin-bottom:10px'>🤔</div><div style='font-size:14px;color:#fbbf24;line-height:1.6;font-weight:700'>"+msg+"</div></div><button type='button' onclick='cerrarCambioPantalla()' style='width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:700;font-size:14px;cursor:pointer'>✖ Cerrar</button>";
    cont.innerHTML = html; return;
  }

  let html="<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:12px'>🤖 PROPUESTA BASADA EN TUS HÁBITOS</div><div style='font-size:12px;color:#4ade80;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>ENTREGAS AL BANCO</div><div class='change-grid'>";
  Object.keys(cambioState.aEntregar).forEach(k=>{
    const c=parseInt(k), n=cambioState.aEntregar[c];
    if(n>0){ const d=denominations.find(x=>x.c===c); if(d){ const cl = d.type==="bill" ? "bill-graphic " : "coin-graphic "; html+="<div class='cash-item'><div class='badge'>x"+n+"</div><div class='"+cl+d.class+"'>"+d.short+"</div></div>"; } }
  });
  html+="</div><div style='font-size:12px;color:#38bdf8;font-weight:800;letter-spacing:0.5px;margin:16px 0 8px;padding-top:14px;border-top:1px solid #334155'>PIDE QUE TE DEVUELVAN</div><div class='change-grid'>";
  ord.forEach(c=>{ const n=cambioState.aRecibir[c], d=denominations.find(x=>x.c===c); if(d){ const cl=d.type==="bill"?"bill-graphic ":"coin-graphic "; html+="<div class='cash-item'><div class='badge'>x"+n+"</div><div class='"+cl+d.class+"'>"+d.short+"</div></div>"; } });
  html+="</div><div style='display:flex;justify-content:space-between;padding:14px 0 0;margin-top:14px;border-top:1px solid #334155;font-size:16px;color:#fff'><span style='font-weight:800'>Total:</span><span style='font-weight:900;color:#4ade80'>"+moneyText(total)+"</span></div></div>";
  html+="<button type='button' onclick='confirmarCambio("+total+")' style='width:100%;background:#059669;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:8px'>✅ Confirmar cambio</button>";
  html+="<button type='button' onclick='pasarAModoManual("+total+")' style='width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:700;font-size:14px;cursor:pointer;margin-bottom:8px'>✍️ Ajustar a mano</button>";
  html+="<button type='button' onclick='cerrarCambioPantalla()' style='width:100%;background:#1e293b;color:#94a3b8;border:1px solid #475569;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>✖ Cancelar</button>";
  cont.innerHTML=html;
}
function pasarAModoManual(total){cambioState.modo="manual";cambioState.sinDatos=false;cambioState.aRecibir={};cambioState.ordenRecibir=[];renderCambioManual(total)}

function renderCambioHistorial(){
  const box=document.getElementById("cambioHistorial"); if(!box)return;
  const cm=loadCambios(); if(!cm.length){box.innerHTML="";return}
  let html="<div class='card' style='margin:0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>📜 HISTORIAL DE CAMBIOS</div>";
  cm.slice(-15).reverse().forEach(c=>{
    const d=new Date(c.fecha), f=d.toLocaleDateString("es-ES")+" · "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
    const ent=Object.keys(c.aEntregar).map(k=>{const ce=parseInt(k),n=c.aEntregar[k],p=denominations.find(x=>x.c===ce);return n+"×"+(p?p.short:(ce/100)+"€")}).join(" + ");
    const rec=Object.keys(c.aRecibir).map(k=>{const ce=parseInt(k),n=c.aRecibir[k],p=denominations.find(x=>x.c===ce);return n+"×"+(p?p.short:(ce/100)+"€")}).join(" + ");
    html+="<div style='padding:10px 0;border-bottom:1px solid #334155'><div style='font-size:12px;color:#94a3b8;margin-bottom:4px'>📝 "+f+"</div><div style='font-size:13px;color:#fff'><b>Cambio de "+moneyText(c.total)+"</b></div><div style='font-size:12px;color:#4ade80;margin-top:2px'>→ "+ent+"</div><div style='font-size:12px;color:#38bdf8;margin-top:2px'>← "+rec+"</div></div>";
  });
  box.innerHTML=html;
}
