/* ==================== CONFIGURACIÓN DEL MARGEN (FACTOR DE LLENADO) ==================== */
let FACTOR_LLENADO = loadFactorLlenado();

function loadFactorLlenado(){
  const s = safeStorage.get("uberCambioFactorLlenado");
  if(s) { 
    const n = parseInt(s); 
    if(!isNaN(n) && n >= 10 && n <= 100) return n / 100; 
  }
  return 0.7; // Por defecto 70% si no hay nada guardado
}

function guardarFactorLlenado(porcentaje){
  safeStorage.set("uberCambioFactorLlenado", String(porcentaje));
  FACTOR_LLENADO = porcentaje / 100;
}

function actualizarFactorLlenadoDesdeUI(){
  const inp = document.getElementById("factorLlenadoInput");
  if(!inp) return;
  let n = parseInt(inp.value) || 70;
  n = Math.max(10, Math.min(100, n));
  guardarFactorLlenado(n);
  mostrarToast("✅ Margen configurado al " + n + "%");
  if(typeof renderTopesList === "function") renderTopesList(); 
}

function actualizarTextoMargen(){
  const inp = document.getElementById("factorLlenadoInput");
  const txtP = document.getElementById("txtMargenPorcentaje");
  const txtE = document.getElementById("txtMargenEjemplo");
  if(!inp || !txtP || !txtE) return;
  
  let n = parseInt(inp.value) || 70;
  n = Math.max(10, Math.min(100, n));
  
  txtP.textContent = n;
  
  const topeEjemplo = 20;
  const bajada = Math.max(1, Math.floor(topeEjemplo * (n / 100)));
  
  txtE.innerHTML = `Si pones <b>${n}%</b> y tu tope es <b>${topeEjemplo}</b>, te pedirá bajar a <b>${bajada}</b>.`;
}

/* ==================== INVENTARIO (LISTA DE CAJA) ==================== */
function renderStockList(){
  const box=document.getElementById("stockList");
  if(!box) return;
  box.innerHTML="";
  stockInputs=[];

  const tipEl=document.getElementById("totalTipDisplay");
  if(tipEl) tipEl.innerHTML="<span>"+ico("hand-coins")+" Propinas</span><b>"+moneyText(totalTips)+"</b>";

  // Una fila por pieza: dibujo, nombre, cuánto suma y la cantidad (con + / − en modo edición)
  denominations.forEach((d,i)=>{
    if(i===0 || i===5){ const sec=document.createElement("div"); sec.className="section"; sec.style.marginTop=i?"12px":"8px"; sec.textContent=i?"MONEDAS":"BILLETES"; box.appendChild(sec); }
    const row=document.createElement("div");
    row.className="stp";
    row.innerHTML=uiPieza(d)+'<div class="nm">'+d.n+'<small>'+moneyText(stock[i]*d.c)+'</small></div>';
    const ctrl=document.createElement("div");
    ctrl.className="ctr";
    if(modoEdicion){
      const bm=document.createElement("button");
      bm.type="button"; bm.textContent="−";
      bm.onclick=()=>updateStockVal(i,stock[i]-1);
      const inp=document.createElement("input");
      inp.type="number"; inp.min="0"; inp.className="ctr-in";
      inp.value=stock[i];
      inp.onchange=(e)=>updateStockVal(i,parseInt(e.target.value)||0);
      const bp=document.createElement("button");
      bp.type="button"; bp.textContent="+";
      bp.onclick=()=>updateStockVal(i,stock[i]+1);
      ctrl.appendChild(bm); ctrl.appendChild(inp); ctrl.appendChild(bp);
      stockInputs[i]=inp;
    } else {
      const span=document.createElement("span");
      span.className="cant";
      span.textContent=stock[i];
      ctrl.appendChild(span);
    }
    row.appendChild(ctrl);
    box.appendChild(row);
  });

  renderAvisoHucha();
  renderRecomendaciones();
  actualizarBotonModoEdicion();
}

function updateStockVal(i,v){
  stock[i]=Math.max(0,v);
  if(stockInputs[i]) stockInputs[i].value=stock[i];
  saveStock();
}

function toggleModoEdicion(){
  if(!modoEdicion){
    if(!confirm("⚠️ Activar modo edición\n\nLos cambios con + / − NO se registran en el aprendizaje.\n\nÚsalos solo para corregir errores o meter monedas encontradas.\n\nPara movimientos reales (propinas sin viaje, gastos) usa el botón 📝 MOVIMIENTO MANUAL.")) return;
    modoEdicion = true;
  } else {
    modoEdicion = false;
  }
  safeStorage.set("uberCambioModoEdicion", modoEdicion ? "1" : "0");
  renderStockList();
}

function actualizarBotonModoEdicion(){
  const btn=document.getElementById("toggleEdicionBtn");
  if(!btn) return;
  btn.textContent=modoEdicion?"ON":"OFF";
  btn.classList.toggle("on", !!modoEdicion);
}

/* ==================== AVISO HUCHA (MONEDAS SOBRANTES) ==================== */
function renderAvisoHucha(){
  const box = document.getElementById("avisoHuchaBox");
  if(box) box.remove();
  if(statsOps.operations < 10) return;

  const sobrantes = [];
  denominations.forEach((d, i) => {
    if(d.type !== "coin") return; 
    const t = topesRecibir[d.c] || 0;
    if(t <= 0) return; 
    const sa = stock[i] || 0;
    
    // 👇 Si superas el máximo, calculamos cuánto sobra
    if(sa > t){
      const objetivo = Math.max(1, Math.floor(t * FACTOR_LLENADO));
      sobrantes.push({ d, index: i, cantidad: sa - objetivo, stock: sa, tope: t });
    }
  });
  if(!sobrantes.length) return;

  const total = sobrantes.reduce((s,x) => s + x.cantidad * x.d.c, 0);
  const cont = document.getElementById("stockList");
  if(!cont) return;

  const div = document.createElement("div");
  div.id = "avisoHuchaBox";
  div.className = "card rec-c";
  div.style.cssText = "--c:#b07cff;margin:12px 0 0";
  let html = `<div class="lbl" style="color:#c4b5fd">${ico("piggy-bank")} MONEDAS SOBRANTES</div><div class="nota" style="margin:6px 0 6px">Has superado el límite. Te sobran <b style="color:var(--tx)">${moneyText(total)}</b>. Pásalas a la hucha para dejar hueco.</div>`;
  sobrantes.slice(0, 3).forEach(x => {
    html += `<div class="ln"><span>Tienes ${x.stock} × ${x.d.n} (tope ${x.tope})</span><button type="button" class="btn-mini gris" onclick="abrirModalMoverHucha(${x.index}, ${x.cantidad})">Quitar ${x.cantidad}</button></div>`;
  });
  html += `<button type="button" class="btn sec ancho" style="margin-top:8px" onclick="moverTodasMonedasAHuchaDesdeCaja()">${ico("piggy-bank")} Mover todas las sobrantes</button>`;
  div.innerHTML = html;
  cont.appendChild(div);
}

function moverTodasMonedasAHuchaDesdeCaja(){
  const { monedasSobran } = calcularIntercambiosRecomendados();
  if(!monedasSobran.length) return;
  if(!confirm("¿Mover todas las monedas sobrantes a la Hucha?")) return;
  let movidas = 0;
  monedasSobran.forEach(x => { movidas += moverAHucha(x.index, x.cantidad); });
  mostrarToast("🐷 Movidas " + movidas + " piezas a la Hucha");
}

/* ==================== RECOMENDACIONES (APRENDIZAJE) ==================== */
function renderRecomendaciones(){
  const box=document.getElementById("recomendacionesBox");
  if(!box) return;
  if(statsOps.operations<10){ box.innerHTML=""; return; }
  
  const ops=statsOps.operations;
  const falt=[],sob=[];
  
  denominations.forEach((d,i)=>{
    const aR=statsOps.received[i]/ops;
    const aS=statsOps.spent[i]/ops;
    if(aS>0 && statsOps.spent[i]>statsOps.received[i]+2){
      const r=stock[i]/aS;
      if(r<30) falt.push({d,falta:Math.max(1,Math.ceil(aS*30)-stock[i])});
    }
    if(aR>aS*2 && statsOps.received[i]>8 && stock[i]>8){
      sob.push({d,exceso:statsOps.received[i]-statsOps.spent[i]});
    }
  });
  
  if(!falt.length && !sob.length){ box.innerHTML=""; return; }
  
  let html=`<div class="card" style="margin-top:12px"><div class="lbl">${ico("sparkles")} SUGERENCIAS · ÚLTIMAS ${ops} OPERACIONES</div>`;
  if(falt.length){
    html+=`<div class="sub-t wr">${ico("triangle-alert")} SE TE AGOTAN</div>`;
    falt.forEach(x=>{ html+=`<div class="ln"><span>${x.d.n}</span><b class="wr">pedir +${x.falta}</b></div>`; });
  }
  if(sob.length){
    html+=`<div class="sub-t ok">${ico("trending-up")} ACUMULAS DE MÁS</div>`;
    sob.forEach(x=>{ html+=`<div class="ln"><span>${x.d.n}</span><b class="ok">+${x.exceso} de más</b></div>`; });
  }
  html+="</div>";
  box.innerHTML=html;
}

/* ==================== CÁLCULO DE INTERCAMBIOS Y FALTANTES ==================== */
function calcularIntercambiosRecomendados(){
  const ops = statsOps.operations;
  if(ops < 10) return { sobran: [], totalSobra: 0, monedasSobran: [], totalMonedasSobra: 0 };

  const rec = configuracionRecomendada();
  const v = rec.viajes, c = rec.colchon;

  const sobran = [];
  let totalSobra = 0;
  const monedasSobran = [];
  let totalMonedasSobra = 0;

  denominations.forEach((d, i) => {
    const sa = stock[i] || 0;
    const t = topesRecibir[d.c] || 0;
    
    if(t <= 0) return;

    // 🧠 APRENDIZAJE: Calculamos el objetivo ideal (lo que realmente necesitas)
    const gm = statsOps.spent[i] / ops; 
    let objetivoDinamico = 0;
    
    if (gm > 0) {
       objetivoDinamico = Math.ceil(gm * v) + c;
       const limSup = Math.max(1, Math.floor(t * FACTOR_LLENADO));
       objetivoDinamico = Math.min(objetivoDinamico, limSup);
    } else {
       // Si nunca gastas una pieza, el objetivo es 0. Si es moneda, dejamos 1 de margen.
       objetivoDinamico = (d.type === "coin") ? 1 : 0;
    }

    // Si tengo MÁS de lo que necesito, me sobra
    if(sa > objetivoDinamico){
      const cantidad = sa - objetivoDinamico;
      if(cantidad > 0){
        if(d.type === "bill"){
          sobran.push({ d, index: i, cantidad, stock: sa, objetivo: objetivoDinamico });
          totalSobra += cantidad * d.c;
        } else {
          monedasSobran.push({ d, index: i, cantidad, stock: sa, objetivo: objetivoDinamico });
          totalMonedasSobra += cantidad * d.c;
        }
      }
    }
  });

  sobran.sort((a, b) => (b.cantidad * b.d.c) - (a.cantidad * a.d.c));
  monedasSobran.sort((a, b) => b.cantidad - a.cantidad);

  return { sobran, totalSobra, monedasSobran, totalMonedasSobra };
}

function calcularFaltantes(v, c){
  const ops = statsOps.operations;
  const fal = [], obj = {};
  
  denominations.forEach((d, i) => {
    const sa = stock[i] || 0;
    const ha = hucha[i] || 0;
    const t = (topesRecibir[d.c] || 0);
    
    if(t === 0) return;

    let o = 0; 

    if (ops >= 5) {
      // 🧠 APRENDIZAJE: Si gastas de esta pieza, calculamos cuánto necesitas.
      const gm = statsOps.spent[i] / ops; 
      if (gm > 0) o = Math.ceil(gm * v) + c;
    } else {
      // 📦 ARRANQUE: Usamos los valores por defecto.
      const ba = ARRANQUE[d.c] || 0;
      if (ba > 0) o = Math.ceil(ba * (v / 20)) + c;
    }

    const limSup = Math.max(1, Math.floor(t * FACTOR_LLENADO));
    
    if (o > 0) {
      o = Math.min(o, limSup); // El objetivo no puede superar tu Tope Máximo
    } else {
      o = 0; 
    }
    
    obj[d.c] = o;
    
    // Calculamos cuánto falta
    const falta = Math.max(0, o - sa);
    
    if(falta > 0){
      const deHucha = Math.min(falta, ha);
      const deBanco = falta - deHucha;
      fal.push({ d, index: i, falta, deHucha, deBanco });
    }
  });

  const total = fal.reduce((s,x) => s + x.falta * x.d.c, 0);
  const totalDeHucha = fal.reduce((s,x) => s + x.deHucha * x.d.c, 0);
  const totalDeBanco = fal.reduce((s,x) => s + x.deBanco * x.d.c, 0);
  
  return { faltantes: fal, total, totalDeHucha, totalDeBanco };
}

function configuracionRecomendada(){
  const ops=statsOps.operations;
  let v=20;
  if(ops>=5) v=Math.min(30,Math.max(15,Math.round(ops*0.8)));
  let c=ops>=30?4:3;
  return{viajes:v,colchon:c};
}