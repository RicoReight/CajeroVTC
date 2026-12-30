/* ==================== RESUMEN DE CAJA (BARRA SUPERIOR) ==================== */
function scheduleCashSummary(){
  if(summaryTimer) clearTimeout(summaryTimer);
  summaryTimer = setTimeout(()=>{ summaryTimer=null; updateCashSummary() }, 120);
}

function updateCashSummary(){
  let t=0;
  denominations.forEach((d,i)=>{ t+=d.c*stock[i] });
  const el=document.getElementById("totalCashDisplay");
  if(el) el.textContent=moneyText(t);
  
  const checks=[["status20",2000],["status30",3000],["status50",5000],["status80",8000],["status100",10000]];
  const disp=stockDisponible();
  const cache={};
  checks.forEach(([id,tg])=>{
    if(!(tg in cache)) cache[tg]=estadoPara(tg,disp);
    setStatusBadge(id,cache[tg]);
  });
}

function estadoPara(target,disp){
  if(canMakeAmount(target,disp)) return "yes";
  if(canMakeAmount(target,stock)) return "warn";
  return "no";
}

function estadoParaStock(target,arr){
  const disp=arr.map((n,i)=>Math.max(0,n-(reservaMinima[denominations[i].c]||0)));
  if(canMakeAmount(target,disp)) return "yes";
  if(canMakeAmount(target,arr)) return "warn";
  return "no";
}

function stockDisponible(){
  return stock.map((n,i)=>Math.max(0,n-(reservaMinima[denominations[i].c]||0)));
}

function canMakeAmount(target,avail){
  if(target<=0) return true;
  const r=new Uint8Array(target+1);
  r[0]=1;
  for(let i=0;i<denominations.length;i++){
    const v=denominations[i].c,m=avail[i];
    if(m<=0||v>target)continue;
    const u=new Int32Array(target+1).fill(-1);
    for(let t=0;t<=target;t++) if(r[t]) u[t]=0;
    for(let t=0;t+v<=target;t++){
      if(u[t]<0) continue;
      if(u[t]<m&&u[t+v]<0){ r[t+v]=1; u[t+v]=u[t]+1; }
    }
  }
  return r[target]===1;
}

// Cada bloque de la caja se pinta de color: verde = puedes dar cambio, amarillo = tocando la reserva (MÍN), rojo = no
function setStatusBadge(id,estado){
  const el=document.getElementById(id);
  if(!el) return;
  el.className="capb "+(estado==="yes"?"yes":estado==="warn"?"warn":"no");
  el.title=estado==="yes"?"Puedes dar cambio":estado==="warn"?"Tocando la reserva mínima":"No puedes dar cambio";
}

/* ==================== BOTONES DE DINERO RECIBIDO ==================== */
function renderButtons(){
  const box=document.getElementById("moneyButtons");
  if(!box) return;
  box.innerHTML="";
  // Billetes en una fila y monedas en dos filas
  const grupo=(titulo,lista,cls)=>{
    const t=document.createElement("div"); t.className="section"; t.textContent=titulo; box.appendChild(t);
    const g=document.createElement("div"); g.className="grid "+cls; box.appendChild(g);
    lista.forEach(d=>{
      const b=document.createElement("button"); b.type="button"; b.className="money"+(d.type==="coin"?" coin":""); b.dataset.c=d.c;
      b.textContent=d.type==="bill"?String(d.c/100):(d.c>=100?(d.c/100)+" €":d.n.replace(" €",""));
      b.addEventListener("click",()=>addMoney(d.c)); g.appendChild(b);
    });
  };
  grupo("BILLETES",denominations.slice(0,5),"g5");
  grupo("MONEDAS",denominations.slice(5),"g4");
}

function addMoney(c){ received.push(c); updateReceived(); calculate(); }
function undoMoney(){ received.pop(); updateReceived(); calculate(); }
function updateReceived(){
  const t=received.reduce((a,b)=>a+b,0);
  const el=document.getElementById("paidDisplay");
  if(el) el.textContent=moneyText(t);
  // Recibido / Devolver solo se ven cuando has tocado dinero; cada pieza tocada lleva su ×N
  const rec=document.getElementById("cobrarRec"); if(rec) rec.classList.toggle("oculto", t===0);
  const cuenta={}; received.forEach(c=>{ cuenta[c]=(cuenta[c]||0)+1; });
  document.querySelectorAll("#moneyButtons .money").forEach(b=>{
    const n=cuenta[b.dataset.c]||0; b.classList.toggle("on", n>0);
    let s=b.querySelector(".n"); if(n>0){ if(!s){ s=document.createElement("span"); s.className="n"; b.appendChild(s); } s.textContent=n; } else if(s) s.remove();
  });
  const tb=document.getElementById("btnTipAll"); if(tb) tb.classList.toggle("oculto", t===0);
}

// Hoja de cobrar: lo que hay que devolver (o la propina) en grande
function pintarDevolver(lbl, valor, tipo){
  const l=document.getElementById("cobrarDevLbl"), v=document.getElementById("cobrarDev");
  if(l) l.textContent=lbl; if(v){ v.textContent=valor; v.className="big"+(tipo?" "+tipo:""); }
}
function cabeceraCambio(el, texto, tipo){ el.textContent=texto; el.className="change-header"+(tipo?" "+tipo:""); el.style.display=texto?"":"none"; }

/* ==================== PROPINAS RÁPIDAS Y PRECIO GRANDE ==================== */
function setAllTip(){
  const rp=parseFloat(document.getElementById("price").value.replace(',','.'))||0;
  const p=Math.round(rp*100);
  const paid=received.reduce((a,b)=>a+b,0);
  if(paid>p&&p>0){
    propinasDelCambio = {};
    tipManual = paid - p;
    document.getElementById("tip").value = (tipManual/100).toFixed(2);
    calculate();
  }
}

function mostrarPrecio(){
  const inp=document.getElementById("price");
  if(!inp) return;
  const raw=parseFloat(inp.value.replace(',','.'))||0;
  if(raw<=0){ alert("Escribe primero el precio del viaje."); return; }
  precioActual=Math.round(raw*100);
  const el=document.getElementById("precioGrande");
  if(el) el.textContent=moneyText(precioActual);
  const p=document.getElementById("precioPantalla");
  if(p) p.style.display="flex";
  iniciarAlternanciaPrecio();
}

function iniciarAlternanciaPrecio(){
  detenerAlternanciaPrecio();
  const t=document.getElementById("precioTitulo");
  if(!t) return;
  let en=false;
  t.textContent="A PAGAR";
  precioInterval=setInterval(()=>{ en=!en; t.textContent=en?"TO PAY":"A PAGAR" },3000);
}

function detenerAlternanciaPrecio(){
  if(precioInterval){ clearInterval(precioInterval); precioInterval=null; }
}

function cerrarPrecio(){
  detenerAlternanciaPrecio();
  const p=document.getElementById("precioPantalla");
  if(p) p.style.display="none";
}

/* ==================== MOTOR DE CÁLCULO Y TRANSACCIÓN ==================== */
function findSmartChange(target,avail){
  let best=null,minScore=Infinity;
  function bt(i,rest,used,score){
    if(rest===0){ if(score<minScore){ minScore=score; best=[...used] } return; }
    if(i>=denominations.length||rest<0||score>=minScore) return;
    const v=denominations[i].c;
    const mx=Math.min(avail[i],Math.floor(rest/v));
    for(let n=mx;n>=0;n--){
      used[i]=n;
      const pen=(denominations[i].type==="coin"&&v<=200)?n*2:n;
      bt(i+1,rest-n*v,used,score+pen);
      used[i]=0;
    }
  }
  bt(0,target,new Array(denominations.length).fill(0),0);
  return best;
}

function calculate(){
  const rp=parseFloat(document.getElementById("price").value.replace(',','.'))||0;
  const price=Math.round(rp*100);
  const paid=received.reduce((a,b)=>a+b,0);

  const inputTip = Math.round((parseFloat(document.getElementById("tip").value.replace(',','.'))||0)*100);
  tipManual = inputTip;

  const resultDiv=document.getElementById("changeResult");
  const changeTotal=document.getElementById("changeTotal");
  const changeGrid=document.getElementById("changeGrid");
  pendingTransaction=null;

  if(paid===0){ resultDiv.style.display="none"; pintarDevolver("DEVOLVER","—"); return; }

  // Sin precio y con dinero recibido: es una propina (no hay viaje que cobrar ni cambio que dar)
  if(price<=0){
    const inc=new Array(denominations.length).fill(0);
    received.forEach(c=>{ const i=denominations.findIndex(d=>d.c===c); if(i>=0) inc[i]++; });
    pendingTransaction={incoming:inc,used:new Array(denominations.length).fill(0),tip:paid,tocaReserva:false,soloPropina:true};
    pintarDevolver("PROPINA",moneyText(paid),"prop");
    cabeceraCambio(changeTotal,"Sin precio · todo es propina","wr");
    changeGrid.innerHTML="";
    resultDiv.style.display="block";
    return;
  }

  const totalCharge = price + tipManual;
  if(paid < totalCharge){
    cabeceraCambio(changeTotal,"");
    pintarDevolver("FALTAN",moneyText(totalCharge-paid),"mal");
    changeGrid.innerHTML="";
    resultDiv.style.display="none";
    return;
  }

  const incoming=new Array(denominations.length).fill(0);
  received.forEach(c=>{
    const i=denominations.findIndex(d=>d.c===c);
    if(i>=0)incoming[i]++;
  });
  const available=stock.map((n,i)=>n+incoming[i]);
  const targetChange=paid-totalCharge;

  const sumaPiezas = Object.keys(propinasDelCambio).reduce((s,k)=>s+parseInt(k)*propinasDelCambio[k],0);
  const propinaTotal = tipManual + sumaPiezas;

  if(targetChange===0){
    pendingTransaction={incoming,used:new Array(denominations.length).fill(0),tip:propinaTotal,tocaReserva:false};
    if(propinaTotal>0){ pintarDevolver("PROPINA",moneyText(propinaTotal),"prop"); cabeceraCambio(changeTotal,"Pago exacto · propina "+moneyText(propinaTotal),"wr"); }
    else { pintarDevolver("DEVOLVER","0,00 €","chg"); cabeceraCambio(changeTotal,"Pago exacto, sin cambio","ok"); }
    changeGrid.innerHTML="";
    resultDiv.style.display="block";
    return;
  }

  const disp=available.map((n,i)=>Math.max(0,n-(reservaMinima[denominations[i].c]||0)));
  let used=findSmartChange(targetChange,disp);
  let tocaReserva=false;
  if(!used){
    used=findSmartChange(targetChange,available);
    tocaReserva=!!used;
  }
  if(!used){
    pintarDevolver("DEVOLVER",moneyText(targetChange),"mal");
    cabeceraCambio(changeTotal,"Sin cambio óptimo para devolver "+moneyText(targetChange),"mal");
    changeGrid.innerHTML="";
    resultDiv.style.display="block";
    return;
  }

  const usedFinal = used.map((n,i)=>{
    const marc = propinasDelCambio[denominations[i].c] || 0;
    return Math.max(0, n - marc);
  });

  const devolverTotal = usedFinal.reduce((s,n,i)=>s+n*denominations[i].c,0);

  pendingTransaction={incoming,used:usedFinal,tip:propinaTotal,tocaReserva};

  // Arriba: cuánto devuelves (o la propina si te lo quedas todo)
  if(devolverTotal===0 && propinaTotal>0) pintarDevolver("PROPINA",moneyText(propinaTotal),"prop");
  else pintarDevolver("DEVOLVER",moneyText(devolverTotal),"chg");
  let h="";
  if(tocaReserva) h="Toca la reserva mínima";
  if(propinaTotal>0 && devolverTotal>0) h+=(h?" · ":"")+"Propina "+moneyText(propinaTotal);
  cabeceraCambio(changeTotal,h,tocaReserva?"wr":(h?"wr":""));
  changeGrid.innerHTML="";

  // Las piezas que das, con su ×N. Toca una para quedártela de propina.
  const titulo=document.createElement("div");
  titulo.className="cg-t";
  titulo.textContent="DALE";
  changeGrid.appendChild(titulo);

  let anyDevolver = false;
  used.forEach((nTotal,i)=>{
    if(nTotal<=0) return;
    const d=denominations[i];
    const c=d.c;
    const marcadas = propinasDelCambio[c]||0;
    const devolver = nTotal - marcadas;
    if(devolver <= 0) return;
    anyDevolver = true;

    const it=document.createElement("div");
    it.className="cash-item";
    it.title="Toca para quedártela como propina";
    it.onclick=()=>subirMarca(c, nTotal);

    const bd=document.createElement("div"); bd.className="badge"; bd.textContent="×"+devolver;
    const gr=document.createElement("div"); gr.className=(d.type==="bill"?"bill-graphic ":"coin-graphic ")+d.class; gr.textContent=d.short;

    it.appendChild(bd); it.appendChild(gr);
    changeGrid.appendChild(it);
  });

  if(!anyDevolver){
    titulo.textContent="NO DEVUELVES NADA · TODO ES PROPINA";
  }

  const propsKeys = Object.keys(propinasDelCambio).filter(k => propinasDelCambio[k] > 0);
  if(propsKeys.length > 0){
    let totalProps = 0;
    propsKeys.forEach(k => { totalProps += parseInt(k) * propinasDelCambio[k]; });

    const tituloProp=document.createElement("div");
    tituloProp.className="cg-t prop";
    tituloProp.textContent="TE QUEDAS · "+moneyText(totalProps)+" · toca para devolverla";
    changeGrid.appendChild(tituloProp);

    propsKeys.sort((a,b)=>parseInt(b)-parseInt(a)).forEach(k=>{
      const c=parseInt(k);
      const n=propinasDelCambio[c];
      const d=denominations.find(x=>x.c===c);
      if(!d) return;

      const it=document.createElement("div");
      it.className="cash-item prop";
      it.title="Toca para devolverlo al cambio";
      it.onclick=()=>bajarMarca(c);

      const bd=document.createElement("div"); bd.className="badge"; bd.textContent="×"+n;
      const gr=document.createElement("div"); gr.className=(d.type==="bill"?"bill-graphic ":"coin-graphic ")+d.class; gr.textContent=d.short;

      it.appendChild(bd); it.appendChild(gr);
      changeGrid.appendChild(it);
    });
  }

  resultDiv.style.display="block";
}


function confirmTransaction(){
  if(!pendingTransaction){
    alert("Introduce un precio y el dinero recibido.");
    return;
  }

  const rp = parseFloat(document.getElementById("price").value.replace(',','.')) || 0;
  const precio = Math.round(rp * 100);
  const dado = received.reduce((a,b) => a+b, 0);
  const propina = pendingTransaction.tip || 0;
  const cambio = dado - precio - propina;

  for(let i=0;i<stock.length;i++) stock[i]+=pendingTransaction.incoming[i]-pendingTransaction.used[i];
  if(pendingTransaction.tip>0){ totalTips+=pendingTransaction.tip; saveTips(); }
  
  // Una propina sin viaje no cuenta como operación (si no, bajaría la media de cambio que das por viaje)
  if(!pendingTransaction.soloPropina) statsOps.operations++;
  for(let i=0;i<denominations.length;i++){
    statsOps.received[i]+=pendingTransaction.incoming[i]||0;
    statsOps.spent[i]+=pendingTransaction.used[i]||0;
  }
  saveStats();
  saveStock();

  try {
    añadirHistorialOp({ 
      fecha: new Date().toISOString(), 
      precio, 
      dado, 
      propina, 
      cambio,
      estadoJornada: (typeof estadoApp !== 'undefined') ? estadoApp : "offline",
      esViajeUber: !pendingTransaction.soloPropina && (typeof estadoApp !== 'undefined' && estadoApp === 'ocupado'),
      esManual: false
    });

    if (typeof guardarJornadaEnHistorial === 'function') {
       guardarJornadaEnHistorial();
    }
  } catch(e) {
    console.error("Error al guardar:", e);
    alert("⚠️ Error al guardar en el historial: " + e.message);
  }

  if(typeof renderStockList === "function") renderStockList();
  if(typeof actualizarBotonCochePrincipal === "function") actualizarBotonCochePrincipal();
  
  received=[];
  pendingTransaction=null;
  propinasDelCambio = {};
  tipManual = 0;
  document.getElementById("price").value="";
  document.getElementById("tip").value="";
  document.getElementById("changeResult").style.display="none";
  updateReceived();
  mostrarToast(precio > 0 ? "¡Operación guardada!" : "Propina guardada: " + moneyText(propina));
  
  try { programarAvisosDeposito(); } catch(e){}
}

function subirMarca(c, maxTotal){
  const actual = propinasDelCambio[c]||0;
  if(actual >= maxTotal) return;
  propinasDelCambio[c] = actual + 1;
  calculate();
}

function bajarMarca(c){
  const actual = propinasDelCambio[c]||0;
  if(actual <= 0) return;
  propinasDelCambio[c] = actual - 1;
  if(propinasDelCambio[c] <= 0) delete propinasDelCambio[c];
  calculate();
}

function resetMarcas(){
  propinasDelCambio = {};
  calculate();
}

/* ==================== HISTORIAL DE OPERACIONES (Añadir) ==================== */
function añadirHistorialOp(datos){
  const h = loadHistorialOps();
  h.push(datos);
  if(h.length > 500) h.splice(0, h.length - 500);
  saveHistorialOps(h);
}

/* ==================== TOAST (Notificación emergente Premium) ==================== */
function mostrarToast(msg){
  let t = document.getElementById("toastPrecio");
  if(!t){
    t = document.createElement("div");
    t.id = "toastPrecio";
    document.body.appendChild(t);
  }
  // Si el mensaje es de error o aviso, se marca en rojo
  const mal = /❌|⚠️|Error|No se|no se/.test(String(msg));
  t.classList.toggle("mal", mal);
  t.innerHTML = ico(mal ? "circle-alert" : "circle-check") + "<span>" + sinEmoji(msg) + "</span>";
  requestAnimationFrame(() => t.classList.add("on"));
  if(t.timeoutId) clearTimeout(t.timeoutId);
  t.timeoutId = setTimeout(() => { t.classList.remove("on"); }, 2600);
}

/* ==================== OCR (LECTURA DE PRECIO POR IMAGEN) ==================== */
let tesseractLoaded = false;
let tesseractLoading = null;

async function cargarTesseract(){
  if(tesseractLoaded) return window.Tesseract;
  if(tesseractLoading) return tesseractLoading;
  tesseractLoading = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    s.onload = () => { tesseractLoaded = true; resolve(window.Tesseract); };
    s.onerror = () => reject(new Error("No se pudo cargar el OCR"));
    document.head.appendChild(s);
  });
  return tesseractLoading;
}

async function precalentarOCR(){
  try {
    const Tesseract = await cargarTesseract();
    const worker = await Tesseract.createWorker("spa+eng");
    await worker.terminate();
    console.log("✅ OCR precargado en segundo plano");
  } catch(e){ console.warn("⚠️ Precalentado OCR falló:", e && e.message); }
}

async function leerPrecioDeImagen(){
  try {
    if(navigator.clipboard && navigator.clipboard.read){
      const items = await navigator.clipboard.read();
      for(const item of items){
        const tipos = item.types.filter(t => t.startsWith("image/"));
        if(tipos.length){
          const blob = await item.getType(tipos[0]);
          return procesarImagenPrecio(blob);
        }
      }
    }
  } catch(e){ console.warn("Portapapeles no disponible:", e && e.name); }
  const inp = document.getElementById("precioImagenInput");
  if(inp) inp.click();
}

function onImagenPrecioSeleccionada(e){
  const file = e.target.files && e.target.files[0];
  e.target.value = "";
  if(!file) return;
  procesarImagenPrecio(file);
}

async function procesarImagenPrecio(blob){
  mostrarOCRModal("🔎 Leyendo la imagen…<br><span style='font-size:12px;color:#94a3b8'>La primera vez puede tardar unos segundos</span>", false);
  try {
    const Tesseract = await cargarTesseract();
    const resultado = await Tesseract.recognize(blob, "spa+eng", {
      logger: m => {
        if(m.status === "recognizing text") mostrarOCRModal("🔎 Leyendo… " + Math.round(m.progress * 100) + "%", false);
      }
    });
    const texto = (resultado && resultado.data && resultado.data.text) || "";
    const importe = extraerImporte(texto);
    if(importe == null){
      const preview = (texto || "").replace(/\s+/g, " ").trim().slice(0, 200);
      mostrarOCRModal(
        "❌ No he podido leer el precio." +
        "<div style='font-size:11px;color:#94a3b8;margin-top:10px;padding:8px;background:#0f172a;border-radius:6px;text-align:left;word-break:break-word;max-height:120px;overflow:auto'>" +
        "<b style='color:#38bdf8'>Texto detectado:</b><br>" + (preview || "(vacío)") + "</div>" +
        "<div style='font-size:12px;color:#94a3b8;margin-top:10px'>Prueba con otra captura o escríbelo a mano.</div>", true
      );
      return;
    }
    const inp = document.getElementById("price");
    if(inp){ inp.value = importe.toFixed(2); calculate(); }
    cerrarOCRModal();
    mostrarToast("✅ Precio leído: " + importe.toFixed(2) + " €");
  } catch(e){
    console.error(e);
    mostrarOCRModal("❌ Error al procesar la imagen:<br><span style='font-size:11px;color:#94a3b8'>" + (e && e.message ? e.message : "desconocido") + "</span>", true);
  }
}

function extraerImporte(texto){
  if(!texto) return null;
  window.__ultimoOCR = texto;
  console.log("📄 Texto OCR completo:", texto);
  let t = texto.replace(/[Oo]/g, "0").replace(/[lI]/g, "1").replace(/S/g, "5").replace(/B/g, "8");
  const candidatos = [];
  const reDec = /(\d{1,3}(?:[.,]\s?\d{3})*[.,]\s?\d{1,2})/g;
  let m;
  while((m = reDec.exec(t)) !== null){
    const clean = m[1].replace(/\s/g, "");
    const partes = clean.match(/^(.*)[.,](\d{1,2})$/);
    if(partes){
      const entero = partes[1].replace(/[.,]/g, "");
      let dec = partes[2];
      if(dec.length === 1) dec += "0";
      const n = parseFloat(entero + "." + dec);
      if(!isNaN(n) && n >= 0.5 && n <= 500) candidatos.push(n);
    }
  }
  const reEur = /(\d{3,5})\s*€/g;
  while((m = reEur.exec(t)) !== null){
    const digits = m[1];
    if(digits.length === 3){
      const n = parseFloat(digits[0] + "." + digits.slice(1));
      if(!isNaN(n) && n >= 0.5 && n <= 300) candidatos.push(n);
    }
    if(digits.length === 4){
      const n = parseFloat(digits[0] + "." + digits.slice(2));
      if(!isNaN(n) && n >= 0.5 && n <= 300) candidatos.push(n);
      const n2 = parseFloat(digits.slice(0, 2) + "." + digits.slice(-2));
      if(!isNaN(n2) && n2 >= 0.5 && n2 <= 300) candidatos.push(n2);
    }
    if(digits.length === 5){
      const n = parseFloat(digits.slice(0, 2) + "." + digits.slice(3));
      if(!isNaN(n) && n >= 0.5 && n <= 300) candidatos.push(n);
      const n2 = parseFloat(digits.slice(0, 3) + "." + digits.slice(-2));
      if(!isNaN(n2) && n2 >= 0.5 && n2 <= 300) candidatos.push(n2);
    }
  }
  if(candidatos.length === 0){
    const sinHoras = t.replace(/\d{1,2}:\d{2}/g, " ");
    (sinHoras.match(/\b\d{2,3}\b/g) || []).map(s => parseInt(s, 10)).filter(n => !isNaN(n) && n >= 2 && n <= 300).forEach(n => candidatos.push(n));
  }
  if(!candidatos.length) return null;
  const enRango = candidatos.filter(n => n >= 3 && n <= 100);
  if(enRango.length) return Math.min.apply(null, enRango);
  return Math.max.apply(null, candidatos);
}

function mostrarOCRModal(msg, esError){
  let m = document.getElementById("ocrModal");
  if(!m){
    m = document.createElement("div");
    m.id = "ocrModal";
    m.className = "ventana centro";
    m.style.display = "none";
    m.innerHTML = "<div class='ventana-c' style='text-align:center'><div id='ocrModalMsg' style='font-size:15px;line-height:1.5;margin-bottom:14px'></div><button type='button' id='ocrModalBtn' class='btn ancho' onclick='cerrarOCRModal()'>Cerrar</button></div>";
    document.body.appendChild(m);
  }
  document.getElementById("ocrModalMsg").innerHTML = sinEmoji(msg);
  const btn = document.getElementById("ocrModalBtn");
  btn.style.display = esError ? "block" : "none";
  m.style.display = "flex";
}

function cerrarOCRModal(){
  const m = document.getElementById("ocrModal");
  if(m) m.style.display = "none";
}