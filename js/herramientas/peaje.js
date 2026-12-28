/* herramientas/peaje.js — Modo peaje: pagar peajes con la caja y llevar el historial.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== MODO PEAJE ==================== */
function abrirPeajePantalla(){
  const d=document.getElementById("drawer"),o=document.getElementById("overlay");
  if(d)d.classList.remove("active"); if(o)o.classList.remove("active");
  const p=document.getElementById("peajePantalla"); if(p)p.style.display="block";
  peajeState = { fase: 1, importe: 0, pagado: null, cambioRecibido: {} };
  renderPeajePantalla();
}
function cerrarPeajePantalla(){ document.getElementById("peajePantalla").style.display="none"; }

function renderPeajePantalla(){
  const cont = document.getElementById("peajeContenido"); if(!cont) return;
  const st = peajeState;
  const peajesMes = loadPeajesHistorial().filter(p => p.fecha.startsWith(fechaLocalStr().slice(0,7)));
  const totalMes = peajesMes.reduce((s, p) => s + p.importe, 0);
  const sub = document.getElementById("peajeSub"); if (sub) sub.textContent = "Gastado este mes: " + moneyText(totalMes);
  const pieza = (d, n, extra) => `<div class="pz">${n > 0 ? `<span class="badge"${extra || ""}>×${n}</span>` : ""}${uiPieza(d)}</div>`;

  if(st.fase === 1){
    const ultimos = peajesMes.slice(-3).reverse();
    cont.innerHTML = `
      <div class="lbl sep">¿CUÁNTO VALE EL PEAJE?</div>
      <div class="inp grande"><input type="number" id="peajeInput" inputmode="decimal" step="0.01" placeholder="0,00"><span>€</span></div>
      <button type="button" class="btn p ancho" style="min-height:60px;font-size:17px" onclick="calcPeajeSugerencia()">${ico("search")} Calcular cómo pagar</button>
      <div class="card fila-ajuste" style="margin-top:14px"><div><b>Gastado este mes</b><small>${peajesMes.length} peaje${peajesMes.length !== 1 ? "s" : ""}</small></div><b style="font-size:20px;color:#ff8f8f">${moneyText(totalMes)}</b></div>
      ${ultimos.length ? `<div class="grp">ÚLTIMOS PEAJES</div><div class="card" style="padding:2px 16px">${ultimos.map(p => { const d = new Date(p.fecha); return `<div class="ln"><span>${d.toLocaleDateString("es-ES",{day:"2-digit",month:"2-digit"})} · ${d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"})}</span><b>${moneyText(p.importe)}</b></div>`; }).join("")}</div>` : ""}`;
    setTimeout(() => { const inp = document.getElementById("peajeInput"); if(inp) inp.focus(); }, 100);
    return;
  }

  if(st.fase === 2){
    let piezas = "", totEntregado = 0;
    Object.keys(st.pagado).forEach(cStr => {
      const c = parseInt(cStr), n = st.pagado[c], d = denominations.find(x => x.c === c);
      if(d && n > 0){ totEntregado += n * c; piezas += pieza(d, n); }
    });
    const dif = totEntregado - st.importe;
    cont.innerHTML = `
      <div class="card">
        <div class="lbl">ENTREGA ESTO · ${moneyText(st.importe)}</div>
        <div class="piezas" style="margin:12px 0 4px">${piezas}</div>
      </div>
      ${dif > 0 ? `<div class="alert w">${ico("arrow-left-right")}<div>Te tienen que devolver <b>${moneyText(dif)}</b></div></div>`
               : `<div class="alert g">${ico("circle-check")}<div>Pago exacto. No te dan cambio.</div></div>`}
      <div class="cta">
        <button type="button" class="btn" style="flex:0 0 60px" onclick="abrirPeajePantalla()" aria-label="Volver a empezar">${ico("undo-2")}</button>
        <button type="button" class="btn p" style="min-height:60px;font-size:17px" onclick="confirmarPagoPeaje()">${ico("check")} He pagado</button>
      </div>`;
    return;
  }

  if(st.fase === 3){
    let totCambio = 0; Object.keys(st.cambioRecibido).forEach(cStr => { totCambio += parseInt(cStr) * st.cambioRecibido[cStr]; });
    const esperado = st.totEntregado - st.importe, cuadra = (totCambio === esperado);
    cont.innerHTML = `
      <div class="lbl sep">¿QUÉ CAMBIO TE HAN DADO?</div>
      <div class="nota">Toca las piezas que te han devuelto.</div>
      <div class="pz-grid">${denominations.map(d => { const n = st.cambioRecibido[d.c] || 0; return `<button type="button" class="pz-b${n > 0 ? " on" : ""}" onclick="addCambioPeaje(${d.c})">${n > 0 ? `<span class="badge">×${n}</span>` : ""}${uiPieza(d)}</button>`; }).join("")}</div>
      <div class="card centro-c" style="font-weight:800;color:${cuadra ? "var(--money)" : "var(--warn)"}">Cambio marcado: ${moneyText(totCambio)} de ${moneyText(esperado)}</div>
      <div class="cta">
        <button type="button" class="btn" style="flex:0 0 60px" onclick="resetCambioPeaje()" aria-label="Limpiar cambio">${ico("trash-2")}</button>
        <button type="button" class="btn p" style="min-height:60px;font-size:17px" onclick="finalizarPeaje()">${ico("check")} Guardar y cerrar</button>
      </div>`;
    return;
  }
}

function calcPeajeSugerencia(){
  const inp = document.getElementById("peajeInput");
  const val = parseFloat(inp.value.replace(',','.')) || 0;
  if(val <= 0){ mostrarToast("Escribe un importe"); return; }
  peajeState.importe = Math.round(val * 100);
  const disp = stock.map((n,i) => Math.max(0, n - (reservaMinima[denominations[i].c] || 0)));
  let used = findSmartChange(peajeState.importe, disp);
  if(!used){ used = findSmartChange(peajeState.importe, stock); }
  if(!used){
    const candidatas = denominations.filter(d => d.c >= peajeState.importe).sort((a,b) => a.c - b.c);
    for(const d of candidatas){ const i = denominations.findIndex(x => x.c === d.c); if(stock[i] > 0) { used = new Array(denominations.length).fill(0); used[i] = 1; break; } }
  }
  if(!used){ mostrarToast("⚠️ No tienes piezas suficientes para pagar este peaje."); return; }

  const pagado = {}; let totEntregado = 0;
  used.forEach((n,i) => { if(n > 0){ pagado[denominations[i].c] = n; totEntregado += n * denominations[i].c; } });
  peajeState.pagado = pagado; peajeState.totEntregado = totEntregado; peajeState.fase = 2;
  renderPeajePantalla();
}

function confirmarPagoPeaje(){
  Object.keys(peajeState.pagado).forEach(cStr => {
    const c = parseInt(cStr), n = peajeState.pagado[c], i = denominations.findIndex(d => d.c === c);
    if(i >= 0 && n > 0){ stock[i] = Math.max(0, stock[i] - n); }
  });
  saveStock(); renderStockList(); updateCashSummary();
  if(peajeState.totEntregado > peajeState.importe){ peajeState.cambioRecibido = {}; peajeState.fase = 3; renderPeajePantalla(); }
  else { finalizarPeaje(); }
}

function addCambioPeaje(cents){ const st = peajeState; st.cambioRecibido[cents] = (st.cambioRecibido[cents] || 0) + 1; renderPeajePantalla(); }
function resetCambioPeaje(){ peajeState.cambioRecibido = {}; renderPeajePantalla(); }

function finalizarPeaje(){
  const st = peajeState; let totCambio = 0;
  Object.keys(st.cambioRecibido).forEach(cStr => {
    const c = parseInt(cStr), n = st.cambioRecibido[cStr];
    if(n > 0){ const i = denominations.findIndex(d => d.c === c); if(i >= 0){ stock[i] += n; } totCambio += c * n; }
  });
  saveStock(); renderStockList(); updateCashSummary();
  guardarPeajeHistorial(st.importe, st.totEntregado, totCambio);
  mostrarToast("✅ Peaje guardado. Caja cuadrada.");
  cerrarPeajePantalla();
}

function guardarPeajeHistorial(importe, pagado, cambioDevuelto){
  const h = loadPeajesHistorial();
  h.push({ fecha: new Date().toISOString(), importe: importe, pagado: pagado, cambio: cambioDevuelto });
  if(h.length > 1000) h.shift();
  savePeajesHistorial(h);
}
