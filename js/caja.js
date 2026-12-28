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
  const ops=statsOps.operations;
  if(ops<10){ box.innerHTML=""; return; }

  // Mismo objetivo por pieza que Estadísticas, Cambio de billetes y Reponer:
  // lo que gastas de media en tus viajes de siempre + colchón, sin pasar del tope.
  const rec=configuracionRecomendada(), v=rec.viajes;
  const faltan=[], billetesMas=[], monedasMas=[];
  // ¿Hay un billete que cambiar por monedas? (de la hucha o de los que sobran en la caja)
  let hayBilleteHucha=denominations.some((d,i)=>d.type==="bill" && (hucha[i]||0)>0);
  try { if(!hayBilleteHucha) hayBilleteHucha=calcularIntercambiosRecomendados().sobran.length>0; } catch(e){}
  denominations.forEach((d,i)=>{
    const t=topesRecibir[d.c]||0; if(t<=0) return;
    const sa=stock[i]||0, gm=(statsOps.spent[i]||0)/ops;
    let obj;
    if(gm>0) obj=Math.min(Math.ceil(gm*v)+rec.colchon, Math.max(1,Math.floor(t*FACTOR_LLENADO)));
    else obj=(d.type==="coin")?1:0;
    const aguanta=gm>0?Math.floor(sa/gm):null;
    if(gm>0 && sa<obj){
      const n=obj-sa, enHucha=Math.min(n,hucha[i]||0);
      // Primero la hucha (billetes y monedas); lo que falte, billetes del banco y monedas de casa
      const fuera=d.type==="bill"?"del banco":(hayBilleteHucha?"cambiando un billete":"de casa");
      const de=enHucha>=n?"de la hucha":(enHucha>0?"de la hucha y "+fuera:fuera);
      faltan.push({d,n,aguanta,de});
    } else if(sa>obj){
      // Las monedas por encima del tope ya salen arriba en "Monedas sobrantes"
      if(d.type==="coin" && sa>t) return;
      (d.type==="bill"?billetesMas:monedasMas).push({d,i,n:sa-obj,aguanta});
    }
  });

  if(!faltan.length && !billetesMas.length && !monedasMas.length){
    box.innerHTML=`<div class="card" style="margin-top:12px"><div class="lbl">${ico("sparkles")} SUGERENCIAS</div><div class="alert g" style="margin:8px 0 0">${ico("circle-check")}<div>La caja está bien para unos ${v} viajes.</div></div>
      <button type="button" class="btn sec ancho" style="margin-top:8px" onclick="abrirDiagnostico()">${ico("chart-column")} Ver estadísticas</button></div>`;
    return;
  }

  const aguantaTxt=(x)=>x.aguanta===null?"":` · aguanta ~${x.aguanta} viaje${x.aguanta===1?"":"s"}`;
  let html=`<div class="card" style="margin-top:12px"><div class="lbl">${ico("sparkles")} SUGERENCIAS · PARA ${v} VIAJES</div>
    <div class="nota" style="margin:4px 0 0">Según lo que das de cambio en tus últimas ${ops} operaciones.</div>`;

  if(faltan.length){
    const total=faltan.reduce((t,x)=>t+x.n*x.d.c,0);
    html+=`<div class="sug-g"><div class="sub-t wr">${ico("triangle-alert")} SE TE AGOTAN · ${moneyText(total)}</div>`;
    faltan.forEach(x=>{ html+=`<div class="ln"><span>${x.d.n}<small>${x.de}${aguantaTxt(x)}</small></span><b class="wr">+${x.n}</b></div>`; });
    html+=`<div class="sug-acc"><button type="button" class="btn p" onclick="abrirReponerPantalla()">${ico("refresh-cw")} Reponer caja</button></div></div>`;
  }
  if(billetesMas.length){
    const total=billetesMas.reduce((t,x)=>t+x.n*x.d.c,0);
    html+=`<div class="sug-g"><div class="sub-t" style="color:var(--info)">${ico("banknote")} BILLETES DE MÁS · ${moneyText(total)}</div>`;
    billetesMas.forEach(x=>{ html+=`<div class="ln"><span>${x.d.n}<small>no los necesitas${aguantaTxt(x)}</small></span><b style="color:var(--info)">${x.n} de más</b></div>`; });
    const lista="{"+billetesMas.map(x=>x.d.c+":"+x.n).join(",")+"}";
    html+=`<div class="nota" style="margin:6px 0 0">Guárdalos en la hucha y, cuando te falten monedas, los cambias en el banco.</div>
      <div class="sug-acc"><button type="button" class="btn p" onclick="moverBilletesSobrantesAHucha(${lista})">${ico("piggy-bank")} A la hucha</button><button type="button" class="btn sec" onclick="abrirCambioPantalla()">${ico("arrow-left-right")} Cambiar</button><button type="button" class="btn sec" onclick="abrirCierrePantalla()">${ico("landmark")} Depositar</button></div></div>`;
  }
  if(monedasMas.length){
    const total=monedasMas.reduce((t,x)=>t+x.n*x.d.c,0);
    html+=`<div class="sug-g"><div class="sub-t" style="color:#c4b5fd">${ico("piggy-bank")} MONEDAS DE MÁS · ${moneyText(total)}</div>`;
    monedasMas.forEach(x=>{ html+=`<div class="ln"><span>${x.d.n}<small>no las usas tanto${aguantaTxt(x)}</small></span><button type="button" class="btn-mini gris" onclick="abrirModalMoverHucha(${x.i}, ${x.n})">A la hucha ${x.n}</button></div>`; });
    html+=`<div class="sug-acc"><button type="button" class="btn sec" onclick="moverTodasMonedasAHuchaDesdeCaja()">${ico("piggy-bank")} Mover todas a la hucha</button></div></div>`;
  }
  html+=`<button type="button" class="btn sec ancho" style="margin-top:12px" onclick="abrirDiagnostico()">${ico("chart-column")} Ver estadísticas</button></div>`;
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