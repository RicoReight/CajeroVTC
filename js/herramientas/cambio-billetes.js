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

    const filas = (keys, obj) => keys.map(c => { const d = denominations.find(x => x.c === c); return d ? `<div class="ln"><span>${obj[c]} × ${d.n}</span><b>${moneyText(obj[c] * c)}</b></div>` : ""; }).join("");
    html += `<div class="card rec-c" style="--c:var(--info)">
      <div class="lbl" style="color:var(--info)">${ico("sparkles")} DESGLOSE DE BILLETES</div>
      <div class="nota" style="margin:6px 0 8px">Tienes <b style="color:var(--tx)">${moneyText(totalSobra)}</b> en billetes que acumulas. Cámbialos por piezas más útiles.</div>
      ${entregarKeys.length ? `<div class="sub-t mal">${ico("upload")} ENTREGAS</div>${filas(entregarKeys, entregar)}` : ""}
      ${huchaKeys.length ? `<div class="sub-t" style="color:#c4b5fd">${ico("piggy-bank")} SACAS DE LA HUCHA</div>${filas(huchaKeys, sacarHucha)}` : ""}
      ${pedirKeys.length ? `<div class="sub-t ok">${ico("download")} PIDES AL BANCO</div>${filas(pedirKeys, pedir)}` : ""}`;
    if (restante > 0) {
      html += `<div class="alert w" style="margin:10px 0 8px">${ico("triangle-alert")}<div>Te sobran <b>${moneyText(restante)}</b> en billetes, pero <b>ya tienes suficiente cambio</b> de piezas pequeñas. No hace falta cambiarlos.</div></div>
      <button type="button" class="btn sec ancho" onclick="cerrarCambioPantalla(); abrirCierrePantalla();">${ico("landmark")} Ir a depositar</button>`;
    } else if (tE > 0) {
      html += `<button type="button" class="btn p ancho" style="margin-top:10px" onclick="aplicarRecomendacionCambio(${tE})">${ico("check")} Usar esta recomendación</button>`;
    }
    html += `</div>`;
  }

  if(monedasSobran.length){
    html += `<div class="card rec-c" style="--c:#b07cff">
      <div class="lbl" style="color:#c4b5fd">${ico("piggy-bank")} MONEDAS · MOVER A LA HUCHA</div>
      <div class="nota" style="margin:6px 0 8px">Las monedas <b>no se pueden llevar al banco</b>. Llévalas a casa y apúntalas en la hucha. Total: <b style="color:#c4b5fd">${moneyText(totalMonedasSobra)}</b></div>
      ${monedasSobran.map(x => `<div class="ln"><span>${x.cantidad} × ${x.d.n}</span><button type="button" class="btn-mini gris" onclick="abrirModalMoverHucha(${x.index}, ${x.cantidad})">${ico("piggy-bank")} Mover</button></div>`).join("")}
      <button type="button" class="btn sec ancho" style="margin-top:8px" onclick="moverTodasMonedasAHucha()">${ico("piggy-bank")} Mover todas a la hucha</button>
    </div>`;
  }

  return html;
}

// (Había dos versiones de esta función y ganaba la antigua, que ignoraba las monedas de la
// hucha y daba "los totales no cuadran". Queda una sola: con hucha y con la comprobación.)
function aplicarRecomendacionCambio(total){
  const { entregar, pedir, sacarHucha } = __recomendacionCambio;
  cambioState.aEntregar = {};
  cambioState.aRecibir = {};
  cambioState.orden = [];
  cambioState.ordenRecibir = [];
  cambioState.sacarHucha = sacarHucha || {};
  
  Object.keys(entregar).forEach(k => { const c = parseInt(k); cambioState.aEntregar[c] = entregar[k]; for(let i = 0; i < entregar[k]; i++) cambioState.orden.push(c); });
  Object.keys(pedir).forEach(k => { const c = parseInt(k); cambioState.aRecibir[c] = pedir[k]; for(let i = 0; i < pedir[k]; i++) cambioState.ordenRecibir.push(c); });

  // Comprobación: lo que entregas (de la caja + de la hucha) tiene que ser lo que pides
  let tE = 0, tR = 0;
  Object.keys(cambioState.aEntregar).forEach(c => tE += parseInt(c) * cambioState.aEntregar[c]);
  Object.keys(cambioState.sacarHucha).forEach(c => tE += parseInt(c) * cambioState.sacarHucha[c]);
  Object.keys(cambioState.aRecibir).forEach(c => tR += parseInt(c) * cambioState.aRecibir[c]);
  if(tE !== tR){ alert("⚠️ Los totales no cuadran (" + moneyText(tE) + " vs " + moneyText(tR) + ").\nAjusta a mano."); return; }

  renderCambioResultado(total);
}

function moverTodasMonedasAHucha(){
  const { monedasSobran } = calcularIntercambiosRecomendados(); if(!monedasSobran.length) return;
  if(!confirm(`¿Mover ${monedasSobran.length} denominación(es) de monedas sobrantes a la Hucha?`)) return;
  let movidas = 0; monedasSobran.forEach(x => { movidas += moverAHucha(x.index, x.cantidad); });
  mostrarToast("🐷 Movidas " + movidas + " piezas a la Hucha"); if(typeof renderCambioInicio === "function") renderCambioInicio();
}

function renderCambioInicio(){
  const cont=document.getElementById("cambioContenido"); if(!cont)return;
  let html = renderRecomendacionCambio();
  html += `<div class="lbl sep">¿QUÉ VAS A CAMBIAR?</div>
    <div class="nota">Toca las piezas que entregas. Debajo ves cuántas tienes.</div>
    <div class="section">BILLETES</div><div id="cambioBotonesBilletes" class="pz-grid g5"></div>
    <div class="section">MONEDAS</div><div id="cambioBotonesMonedas" class="pz-grid"></div>
    <div class="card fila-ajuste"><b>Total a cambiar</b><b id="cambioTotal" style="font-size:22px;color:var(--info)">0,00 €</b></div>
    <div class="cta" style="margin-top:0">
      <button type="button" class="btn" style="flex:0 0 56px" onclick="deshacerCambioEntregar()" aria-label="Deshacer">${ico("undo-2")}</button>
      <button type="button" class="btn" style="flex:0 0 56px" onclick="resetCambioEntregar()" aria-label="Limpiar">${ico("trash-2")}</button>
      <button type="button" class="btn p" onclick="calcularCambio()">${ico("arrow-left-right")} Continuar</button>
    </div>
    <div id="cambioHistorial"></div>`;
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
    wrap.className = "pz-w";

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
    bd.className = "badge"; bd.style.display = "none";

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
  b.className = "pz-b" + (sel > 0 ? " on" : "");
  b.innerHTML = uiPieza(d) + `<small>tienes ${sa}${sel > 0 ? " · quedan " + rest : ""}</small>`;
  b.disabled = rest <= 0;
}

function actualizarCambioInicio(){
  let tot=0;
  denominations.forEach(d=>{
    const n=cambioState.aEntregar[d.c]||0; tot+=d.c*n;
    const bd=document.getElementById("cambioBadge"+d.c);
    if(bd){ if(n>0){bd.textContent="×"+n;bd.style.display="block"} else bd.style.display="none"; }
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
  if(cambioState.sinDatos){ html+=`<div class="alert i">${ico("info")}<div><b>Aún no tengo datos suficientes.</b> Necesito al menos 10 operaciones para sugerirte; de momento elige a mano. Llevas <b>${statsOps.operations}</b>.</div></div>`; }
  html+=`<div class="lbl sep">ELIGE A MANO</div><div class="nota">Toca las piezas que quieres recibir. La suma tiene que ser ${moneyText(total)}.</div>`;
  if(soloMonedas){ html+=`<div class="alert w">${ico("info")}<div>Entregas monedas: puedes pedir cualquier pieza, incluso un billete más grande.</div></div>`; }
  html+=`<div id="cambioManBotones" class="pz-grid"></div>
    <div class="card" style="padding:2px 16px"><div class="ln"><span>Suma actual</span><b id="cambioManSuma" style="color:var(--info);font-size:18px">0,00 €</b></div><div class="ln"><span>Objetivo</span><b class="ok" style="font-size:18px">${moneyText(total)}</b></div></div>
    <div id="cambioManEstado" class="centro-c" style="font-weight:800;margin-bottom:10px"></div>
    <div class="cta" style="margin-top:0">
      <button type="button" class="btn" style="flex:0 0 56px" onclick="deshacerCambioRecibir(${total})" aria-label="Deshacer">${ico("undo-2")}</button>
      <button type="button" class="btn" style="flex:0 0 56px" onclick="resetCambioManual(${total})" aria-label="Limpiar">${ico("trash-2")}</button>
      <button type="button" class="btn p" id="cambioManBtn" onclick="confirmarCambio(${total})">${ico("check")} Confirmar cambio</button>
    </div>`;
  cont.innerHTML=html;
  const bot=document.getElementById("cambioManBotones");
  opc.forEach(d=>{
    const idx=denominations.findIndex(x=>x.c===d.c), sa=stock[idx]||0;
    const wrap=document.createElement("div"); wrap.className="pz-w";
    const b=document.createElement("button"); b.type="button"; b.className="pz-b";
    b.innerHTML=uiPieza(d)+`<small>tienes ${sa}</small>`;
    b.onclick=()=>{ cambioState.aRecibir[d.c]=(cambioState.aRecibir[d.c]||0)+1; if(!cambioState.ordenRecibir)cambioState.ordenRecibir=[]; cambioState.ordenRecibir.push(d.c); actualizarCambioManual(total); };
    const bd=document.createElement("div"); bd.id="cambioManBadge"+d.c; bd.className="badge"; bd.style.display="none";
    wrap.appendChild(b); wrap.appendChild(bd); bot.appendChild(wrap);
  });
  actualizarCambioManual(total);
}
function resetCambioManual(total){cambioState.aRecibir={};cambioState.ordenRecibir=[];renderCambioManual(total)}
function deshacerCambioRecibir(total){if(!cambioState.ordenRecibir)cambioState.ordenRecibir=[];const last=cambioState.ordenRecibir.pop();if(last==null)return;if(cambioState.aRecibir[last]>0){cambioState.aRecibir[last]--;if(cambioState.aRecibir[last]<=0)delete cambioState.aRecibir[last]}actualizarCambioManual(total)}
function actualizarCambioManual(total){let s=0;denominations.forEach(d=>{const n=cambioState.aRecibir[d.c]||0;s+=d.c*n;const bd=document.getElementById("cambioManBadge"+d.c);if(bd){if(n>0){bd.textContent="×"+n;bd.style.display="block"}else bd.style.display="none"}});const el=document.getElementById("cambioManSuma");if(el)el.textContent=moneyText(s);const est=document.getElementById("cambioManEstado");const btn=document.getElementById("cambioManBtn");if(est&&btn){if(s===total){est.innerHTML="<span class='ok'>Cuadra perfectamente</span>";btn.style.opacity="1";btn.style.pointerEvents="auto"}else if(s<total){est.innerHTML="<span class='wr'>Te faltan "+moneyText(total-s)+"</span>";btn.style.opacity="0.5";btn.style.pointerEvents="none"}else{est.innerHTML="<span class='mal'>Te pasas por "+moneyText(s-total)+"</span>";btn.style.opacity="0.5";btn.style.pointerEvents="none"}}}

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
    const msg = esJuntar ? `No hay ninguna pieza mayor que <b>${moneyText(total)}</b> que puedas pedir.<br>Puedes juntar más monedas para conseguir un billete o una pieza más grande.`
                         : `No hay piezas disponibles para dar cambio de <b>${moneyText(total)}</b>.<br>Revisa el inventario o repón caja.`;
    cont.innerHTML = `<div class="alert w">${ico("circle-alert")}<div>${msg}</div></div><button type="button" class="btn ancho" onclick="cerrarCambioPantalla()">Cerrar</button>`;
    return;
  }
  const piezas = (obj) => Object.keys(obj).map(k => parseInt(k)).filter(c => obj[c] > 0).sort((a,b) => b-a).map(c => { const d = denominations.find(x => x.c === c); return d ? `<div class="pz"><span class="badge">×${obj[c]}</span>${uiPieza(d)}</div>` : ""; }).join("");
  cont.innerHTML = `<div class="card">
      <div class="lbl">${ico("sparkles")} PROPUESTA SEGÚN TUS HÁBITOS</div>
      <div class="sub-t mal" style="margin-top:12px">${ico("upload")} ENTREGAS</div><div class="piezas">${piezas(cambioState.aEntregar)}</div>
      <div class="sep-l"></div>
      <div class="sub-t" style="color:var(--info)">${ico("download")} PIDE QUE TE DEN</div><div class="piezas">${piezas(cambioState.aRecibir)}</div>
      <div class="sep-l"></div>
      <div class="fila-titulo" style="margin:0"><b>Total</b><b class="ok" style="font-size:20px">${moneyText(total)}</b></div>
    </div>
    <button type="button" class="btn p ancho" style="min-height:58px" onclick="confirmarCambio(${total})">${ico("check")} Confirmar cambio</button>
    <button type="button" class="btn sec ancho" style="margin-top:8px" onclick="pasarAModoManual(${total})">${ico("pencil")} Ajustar a mano</button>`;
}
function pasarAModoManual(total){cambioState.modo="manual";cambioState.sinDatos=false;cambioState.aRecibir={};cambioState.ordenRecibir=[];renderCambioManual(total)}

function renderCambioHistorial(){
  const box=document.getElementById("cambioHistorial"); if(!box)return;
  const cm=loadCambios(); if(!cm.length){box.innerHTML="";return}
  let html=`<div class="grp">HISTORIAL DE CAMBIOS</div><div class="card" style="padding:2px 16px">`;
  cm.slice(-15).reverse().forEach(c=>{
    const d=new Date(c.fecha), f=d.toLocaleDateString("es-ES")+" · "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
    const ent=Object.keys(c.aEntregar).map(k=>{const ce=parseInt(k),n=c.aEntregar[k],p=denominations.find(x=>x.c===ce);return n+"×"+(p?p.short:(ce/100)+"€")}).join(" + ");
    const rec=Object.keys(c.aRecibir).map(k=>{const ce=parseInt(k),n=c.aRecibir[k],p=denominations.find(x=>x.c===ce);return n+"×"+(p?p.short:(ce/100)+"€")}).join(" + ");
    html+=`<div class="hist-f"><small>${f}</small><b>Cambio de ${moneyText(c.total)}</b><div class="mal">${ico("upload")} ${ent}</div><div style="color:var(--info)">${ico("download")} ${rec}</div></div>`;
  });
  box.innerHTML=html+`</div>`;
}
