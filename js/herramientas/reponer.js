/* herramientas/reponer.js — Reponer caja: qué piezas añadir para tener cambio suficiente.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== REPONER CAJA ==================== */
function abrirReponerPantalla(){const d=document.getElementById("drawer"),o=document.getElementById("overlay");if(d)d.classList.remove("active");if(o)o.classList.remove("active");const p=document.getElementById("reponerPantalla");if(p)p.style.display="block";reponerState.manualInicializado=false;reponerState.manualAdd={};reponerState.importeManual=0;renderReponerInicio()}
function cerrarReponerPantalla(){const p=document.getElementById("reponerPantalla");if(p)p.style.display="none"}
function abrirReponerDesdeDeposito(){cerrarCierrePantalla();abrirReponerPantalla()}

function renderReponerInicio(){
  const cont=document.getElementById("reponerContenido"); if(!cont)return;
  const modoAuto=reponerState.modo!=="manual";
  let html=`<div class="seg"><button type="button" class="${modoAuto?"on":""}" onclick="cambiarModoReponer('auto')">${ico("sparkles")} Automático</button><button type="button" class="${!modoAuto?"on":""}" onclick="cambiarModoReponer('manual')">${ico("pencil")} Manual</button></div>`;
  if(modoAuto){
    const rec=configuracionRecomendada();
    html+=`<div class="alert i">${ico("sparkles")}<div>${statsOps.operations>=5
      ? `Según tus <b>${statsOps.operations} operaciones</b>: cubrir <b>${rec.viajes} viajes</b> con colchón de <b>${rec.colchon}</b> piezas.`
      : `Aún sin datos suficientes. Caja de arranque: <b>${rec.viajes} viajes</b> con colchón de <b>${rec.colchon}</b>. Con 5 operaciones se ajusta solo.`}
      Nunca pasa del <b>${Math.round(FACTOR_LLENADO*100)}% del tope</b>, para dejar hueco al cambio que entra.</div></div>
      <div id="reponerDinamico"></div>
      <button type="button" class="btn p ancho" id="reponerBtnConfirmar" style="min-height:58px" onclick="confirmarReponer()">${ico("check")} Añadir a la caja</button>`;
    cont.innerHTML=html; actualizarReponerPropuesta();
  } else {
    html+=`<div class="lbl sep">¿CUÁNTO QUIERES SACAR DEL BANCO?</div>
      <div class="inp grande"><input type="number" id="reponerImporteManual" min="0" step="0.01" inputmode="decimal" value="${reponerState.importeManual>0?(reponerState.importeManual/100).toFixed(2):""}" oninput="onCambioImporteManual()" placeholder="0,00"><span>€</span></div>
      <div class="nota">Escribe el importe y la app reparte piezas variadas. Ajusta con + / −.</div>
      <div class="card" style="padding:2px 16px" id="reponerManualLista"></div>
      <div class="mete vacia" style="cursor:default"><div class="lbl">SACA DEL BANCO</div><div class="mv" id="reponerManualTotal" style="color:var(--info)">0,00 €</div><div class="ms" id="reponerManualEstado"></div></div>
      <div class="cta" style="margin-top:0">
        <button type="button" class="btn" style="flex:0 0 56px" onclick="resetManualReponer()" aria-label="Limpiar todo">${ico("trash-2")}</button>
        <button type="button" class="btn p" id="reponerBtnConfirmar" onclick="confirmarReponer()">${ico("check")} Añadir a la caja</button>
      </div>`;
    cont.innerHTML=html; if(Object.keys(reponerState.manualAdd).length===0)denominations.forEach(d=>{reponerState.manualAdd[d.c]=0}); actualizarReponerManual();
  }
}

function cambiarModoReponer(modo){reponerState.modo=modo;if(modo==="manual"){if(Object.keys(reponerState.manualAdd).length===0)denominations.forEach(d=>{reponerState.manualAdd[d.c]=0});if(reponerState.importeManual>0)setTimeout(()=>onCambioImporteManual(),0)}renderReponerInicio()}

function actualizarReponerPropuesta(){
  const zona = document.getElementById("reponerDinamico");
  const btn = document.getElementById("reponerBtnConfirmar");
  if(!zona) return;
  
  // 👇 FORZAMOS que los cálculos usen el stock actualizado
  const rec = configuracionRecomendada();
  const { faltantes, total, totalDeHucha, totalDeBanco } = calcularFaltantes(rec.viajes, rec.colchon);
  const { sobran, totalSobra } = calcularIntercambiosRecomendados();

  let html = "";

  if(!faltantes.length){
    html += `<div class="card centro-c"><div class="ok" style="display:flex;justify-content:center">${ico("circle-check","grande-i")}</div><div class="ok" style="font-size:17px;font-weight:800;margin:6px 0">Caja suficiente</div><div class="nota" style="margin:0">Con tu gasto actual tienes cambio suficiente. No necesitas ir al banco.</div></div>`;
    if(btn) btn.style.display = "none";
  } else {
    if(btn) btn.style.display = "flex";
    const conHucha = faltantes.filter(x => x.deHucha > 0).sort((a,b) => b.d.c - a.d.c);
    if(conHucha.length){
      html += `<div class="card rec-c" style="--c:#b07cff"><div class="fila-titulo" style="margin:0"><span class="lbl" style="color:#c4b5fd">${ico("piggy-bank")} TIENES EN CASA</span><b style="font-size:22px">${moneyText(totalDeHucha)}</b></div>
        <div class="nota" style="margin:4px 0 10px">Te cubre parte de lo que falta</div>
        ${conHucha.map(x => `<div class="stp">${uiPieza(x.d)}<div class="nm">${x.deHucha} × ${x.d.n}<small>${moneyText(x.deHucha * x.d.c)}</small></div></div>`).join("")}
        <button type="button" class="btn sec ancho" style="margin-top:8px" onclick="sacarTodaLaHuchaReponer()">${ico("piggy-bank")} Sacar de la hucha</button></div>`;
    }
    // El banco solo da billetes: las monedas que falten (y no estén apuntadas en la hucha) salen de casa
    const rowF = x => {
      const d = x.d, c = d.c, marc = reponerState.marcados[c] !== false;
      return `<label class="stp rep-f${marc ? "" : " off"}"><input type="checkbox" data-c="${c}" ${marc?'checked':''} onchange="toggleMarcadoReponer(this)">${uiPieza(d)}<div class="nm reponerFila">${x.deBanco} × ${d.n}<small>${moneyText(x.deBanco * c)}</small></div></label>`;
    };
    const rowsBanco = faltantes.filter(x => x.deBanco > 0);
    const b = rowsBanco.filter(x => x.d.type === "bill").sort((a,b) => b.d.c - a.d.c);
    const m = rowsBanco.filter(x => x.d.type === "coin").sort((a,b) => b.d.c - a.d.c);
    const tot = l => l.reduce((s, x) => s + (reponerState.marcados[x.d.c] !== false ? x.deBanco * x.d.c : 0), 0);
    if(b.length){
      html += `<div class="mete vacia" style="cursor:default"><div class="lbl">PEDIR AL BANCO</div><div class="mv" id="reponerTotal" style="color:var(--info)">${moneyText(tot(b))}</div><div class="ms">Toca cada pieza para marcarla o desmarcarla</div></div>
        <div class="card" style="padding:4px 16px">${b.map(rowF).join("")}</div>`;
    }
    if(m.length){
      // Si no tienes esas monedas, coges un billete de la hucha y lo cambias por monedas
      const plan = planBilleteHuchaReponer(faltantes);
      const usar = plan && reponerState.cambiarBillete !== false;
      const lista = o => Object.keys(o).map(k => parseInt(k)).filter(c => o[c] > 0).sort((a,b) => b-a).map(c => o[c] + " × " + denominations.find(d => d.c === c).n).join(", ");
      html += `<div class="card rec-c" style="--c:#b07cff"><div class="fila-titulo" style="margin:0"><span class="lbl" style="color:#c4b5fd">${ico(usar ? "arrow-left-right" : "piggy-bank")} ${usar ? "MONEDAS · CAMBIA UN BILLETE" : "MONEDAS · SÁCALAS DE CASA"}</span><b id="reponerTotalCasa" style="font-size:22px">${moneyText(usar ? plan.valor : tot(m))}</b></div>
        <div class="nota" style="margin:4px 0 6px">${usar
          ? `El banco no da monedas y no las tienes en la hucha. Coge ${[lista(plan.billetes) ? `<b style="color:var(--tx)">${lista(plan.billetes)}</b> de la hucha` : "", lista(plan.billetesCaja) ? `<b style="color:var(--tx)">${lista(plan.billetesCaja)}</b> de los que te sobran en la caja` : ""].filter(Boolean).join(" y ")} y ${Object.values(plan.billetes).concat(Object.values(plan.billetesCaja)).reduce((a,b)=>a+b,0) > 1 ? "cámbialos" : "cámbialo"} por estas monedas.`
          : `El banco no da monedas. No las tienes apuntadas en la hucha: cógelas de casa si las tienes.`}</div>
        ${m.map(rowF).join("")}
        ${usar && plan.restoValor > 0 ? `<div class="nota" style="margin:8px 0 0">Del cambio te sobran <b style="color:var(--tx)">${moneyText(plan.restoValor)}</b>: pídelos en ${lista(plan.resto)}. También van a la caja.</div>` : ""}
        ${plan ? `<label class="fila-ajuste" style="margin-top:10px"><div><b style="font-size:14px">Cambiar un billete</b><small>Si no, las coges de casa</small></div><input type="checkbox" class="sw" ${usar ? "checked" : ""} onchange="reponerState.cambiarBillete=this.checked;actualizarReponerPropuesta()"></label>` : ""}
      </div>`;
    }
  }

  if(sobran.length > 0){
    html += `<div class="card rec-c" style="--c:#b07cff"><div class="lbl" style="color:#c4b5fd">${ico("arrow-left-right")} APROVECHA EL VIAJE AL BANCO</div><div class="nota" style="margin:6px 0 10px">Tienes <b style="color:var(--tx)">${moneyText(totalSobra)}</b> en billetes que acumulas.</div><button type="button" class="btn sec ancho" onclick="cerrarReponerPantalla();abrirCambioPantalla()">${ico("arrow-left-right")} Ir a cambiar billete</button></div>`;
  }

  zona.innerHTML = html;
}

/** Monedas que faltan y no están en la hucha: qué billete(s) de la hucha coger para cambiarlos por ellas.
 *  Lo que sobre del billete se pide también en monedas (de mayor a menor), así la cuenta cuadra exacta. */
function planBilleteHuchaReponer(faltantes){
  const monedas = {}; let total = 0;
  faltantes.forEach(x => { if(x.d.type === "coin" && x.deBanco > 0 && reponerState.marcados[x.d.c] !== false){ monedas[x.d.c] = x.deBanco; total += x.deBanco * x.d.c; } });
  if(total <= 0) return null;
  // Billetes que puedes cambiar: primero los de la hucha (los que no salen ya para la caja), luego los que te sobran en la caja
  const deHucha = [], deCaja = [];
  denominations.forEach((d, i) => {
    if(d.type !== "bill") return;
    const usados = (faltantes.find(x => x.index === i) || {}).deHucha || 0;
    const n = Math.max(0, (hucha[i] || 0) - usados);
    for(let k = 0; k < n; k++) deHucha.push(d.c);
  });
  try { calcularIntercambiosRecomendados().sobran.forEach(x => { const n = Math.min(x.cantidad, stock[x.index] || 0); for(let k = 0; k < n; k++) deCaja.push(x.d.c); }); } catch(e){}
  deHucha.sort((a, b) => a - b); deCaja.sort((a, b) => a - b);
  const billetes = {}, billetesCaja = {}; let valor = 0;
  const coger = (lista, destino) => {
    const uno = lista.find(c => c >= total - valor);         // el más pequeño que ya llega
    if(uno){ destino[uno] = (destino[uno] || 0) + 1; valor += uno; lista.splice(lista.indexOf(uno), 1); return; }
    while(lista.length && valor < total){ const c = lista.pop(); destino[c] = (destino[c] || 0) + 1; valor += c; }
  };
  coger(deHucha, billetes);
  if(valor < total) coger(deCaja, billetesCaja);
  if(valor < total) return null;
  const resto = {}; let r = valor - total;
  denominations.filter(d => d.type === "coin").sort((a, b) => b.c - a.c).forEach(d => { const n = Math.floor(r / d.c); if(n > 0){ resto[d.c] = n; r -= n * d.c; } });
  return { monedas, billetes, billetesCaja, valor, resto, restoValor: valor - total };
}

function sacarTodaLaHuchaReponer(){
  const rec = configuracionRecomendada(), { faltantes } = calcularFaltantes(rec.viajes, rec.colchon);
  const lista = faltantes.filter(x => x.deHucha > 0);
  if(!lista.length) return;
  // Antes de mover, enseña qué piezas salen de la hucha y cuánto suman
  const total = lista.reduce((s, x) => s + x.deHucha * x.d.c, 0);
  const detalle = lista.map(x => "· " + x.deHucha + " × " + x.d.n).join("\n");
  if(!confirm("¿Sacar de la hucha y meter en la caja?\n\n" + detalle + "\n\nTotal: " + moneyText(total))) return;
  let movidas = 0, euros = 0;
  lista.forEach(x => { const n = sacarDeHucha(x.index, x.deHucha); movidas += n; euros += n * x.d.c; });
  if(movidas > 0){ mostrarToast("Movidas " + movidas + " piezas (" + moneyText(euros) + ") de la hucha a la caja"); actualizarReponerPropuesta(); }
}

function toggleMarcadoReponer(cb){
  const c = parseInt(cb.dataset.c); reponerState.marcados[c] = cb.checked;
  const d = denominations.find(x => x.c === c);
  if(d && d.type === "coin"){ actualizarReponerPropuesta(); return; }
  const rec = configuracionRecomendada(), { faltantes } = calcularFaltantes(rec.viajes, rec.colchon);
  let nb = 0, nm = 0;
  faltantes.forEach(x => { if(x.deBanco > 0 && reponerState.marcados[x.d.c] !== false){ if(x.d.type === "bill") nb += x.deBanco * x.d.c; else nm += x.deBanco * x.d.c; } });
  const el = document.getElementById("reponerTotal"); if(el) el.textContent = moneyText(nb);
  const ec = document.getElementById("reponerTotalCasa"); if(ec) ec.textContent = moneyText(nm);
  const fila = cb.closest(".rep-f"); if(fila) fila.classList.toggle("off", !cb.checked);
}

function actualizarReponerManual(){
  const cont=document.getElementById("reponerManualLista"); if(!cont)return;
  const grupos = [{ titulo: "BILLETES", tipo: "bill" }, { titulo: "MONEDAS", tipo: "coin" }];
  let html = "";
  grupos.forEach(g => {
    const items = denominations.filter(d => d.type === g.tipo); if(!items.length) return;
    html += `<div class="section" style="margin-top:10px">${g.titulo}</div>`;
    items.forEach(d => {
      const i = denominations.findIndex(x => x.c === d.c), act = stock[i] || 0, add = reponerState.manualAdd[d.c] || 0;
      const qu = act + add, tope = topesRecibir[d.c] || 0, objetivo = Math.floor(tope * FACTOR_LLENADO);
      let cls = "", alerta = "";
      if(add > 0){ if(tope > 0 && qu > tope){ cls = "mal"; alerta = " · pasa del tope"; } else if(objetivo > 0 && qu > objetivo){ cls = "wr"; } else { cls = "ok"; } }
      html += `<div class="stp">${uiPieza(d)}<div class="nm">${d.n}<small>Tienes ${act}${add > 0 ? " · " + moneyText(add * d.c) : ""}${alerta}</small></div>
        <div class="ctr"><button type="button" onclick="ajustarManualReponer(${d.c},-1)">−</button><span class="${cls}">${add}</span><button type="button" onclick="ajustarManualReponer(${d.c},1)">+</button></div></div>`;
    });
  });
  cont.innerHTML = html;
  let tot = 0; denominations.forEach(d => { tot += (reponerState.manualAdd[d.c] || 0) * d.c; });
  const elT = document.getElementById("reponerManualTotal"); if(elT) elT.textContent = moneyText(tot);
  const elE = document.getElementById("reponerManualEstado");
  if(elE && reponerState.importeManual > 0){
    const dif = tot - reponerState.importeManual;
    if(dif === 0) elE.innerHTML = "<span class='ok'>Coincide con el importe</span>";
    else if(dif < 0) elE.innerHTML = "<span class='wr'>Faltan "+moneyText(-dif)+"</span>";
    else elE.innerHTML = "<span class='mal'>Te pasas "+moneyText(dif)+"</span>";
  } else if(elE) elE.innerHTML = "";
}

function onCambioImporteManual(){const inp=document.getElementById("reponerImporteManual");if(!inp)return;const raw=parseFloat(inp.value.replace(',','.'))||0;const cents=Math.max(0,Math.round(raw*100));reponerState.importeManual=cents;if(cents>0){const rep=simularRepartoManual(cents);denominations.forEach((d,i)=>{reponerState.manualAdd[d.c]=rep[i]})}else denominations.forEach(d=>{reponerState.manualAdd[d.c]=0});actualizarReponerManual()}

function simularRepartoManual(target){
  const objetivo = denominations.map((d,i) => Math.floor((topesRecibir[d.c]||0) * FACTOR_LLENADO));
  const hueco = denominations.map((d,i) => Math.max(0, objetivo[i] - (stock[i]||0)));
  const añadidos = denominations.map(() => 0);
  let restante = target;
  const maxPieza = Math.max(denominations[denominations.length-1].c, Math.floor(target / 3));
  const huecoFil = denominations.map((d,i) => d.c <= maxPieza ? hueco[i] : 0);
  const costeFil = denominations.reduce((s,d,i) => s + huecoFil[i] * d.c, 0);
  if(costeFil > 0){ const f = Math.min(1, target / costeFil); denominations.forEach((d,i) => { const n = Math.floor(huecoFil[i] * f); añadidos[i] = n; restante -= n * d.c; }); }
  if(restante > 0){ let seguir = true, seguridad = 5000; while(restante > 0 && seguir && seguridad-- > 0){ seguir = false; for(let i = denominations.length - 1; i >= 0; i--){ if(restante <= 0) break; const d = denominations[i]; if(d.c > maxPieza || añadidos[i] >= hueco[i]) continue; if(d.c <= restante){ añadidos[i]++; restante -= d.c; seguir = true; } } } }
  if(restante > 0){ for(let i = 0; i < denominations.length; i++){ if(restante <= 0) break; const d = denominations[i], libre = Math.max(0, hueco[i] - añadidos[i]); if(libre <= 0) continue; const n = Math.min(libre, Math.floor(restante / d.c)); if(n > 0){ añadidos[i] += n; restante -= n * d.c; } } }
  if(restante > 0){ for(let i = 0; i < denominations.length; i++){ if(restante <= 0) break; const d = denominations[i], n = Math.floor(restante / d.c); if(n > 0){ añadidos[i] += n; restante -= n * d.c; } } }
  return añadidos;
}

function ajustarManualReponer(cents,delta){
  const d = denominations.find(x => x.c === cents); if(!d) return;
  const i = denominations.findIndex(x => x.c === cents), act = stock[i] || 0, tope = topesRecibir[cents] || 0, add = reponerState.manualAdd[cents] || 0;
  if(delta > 0 && tope > 0){ const maxAdd = Math.max(0, tope - act); if(add >= maxAdd){ mostrarToast("⚠️ Máximo alcanzado (tope " + tope + ")"); return; } }
  reponerState.manualAdd[cents] = Math.max(0, add + delta); actualizarReponerManual();
}
function resetManualReponer(){denominations.forEach(d=>{reponerState.manualAdd[d.c]=0});reponerState.importeManual=0;const inp=document.getElementById("reponerImporteManual");if(inp)inp.value="";actualizarReponerManual()}

function confirmarReponer(){
  // Manual: lo que has puesto con + / − (recuperado de la versión anterior: al separar el código se quedó vacío)
  if(reponerState.modo==="manual"){
    const añadir = []; let total = 0;
    denominations.forEach((d,i) => { const n = reponerState.manualAdd[d.c] || 0; if(n > 0){ añadir.push({ index: i, cantidad: n }); total += n * d.c; } });
    if(!añadir.length){ alert("No has añadido ninguna pieza."); return; }
    if(!confirm("¿Confirmar que has sacado " + moneyText(total) + " del banco y los has metido en la caja?")) return;
    añadir.forEach(x => { stock[x.index] += x.cantidad; statsOps.repuesto[x.index] += x.cantidad; });
    saveStats(); saveStock(); renderStockList(); updateCashSummary();
    alert("Añadido a la caja desde el banco: " + moneyText(total));
    resetManualReponer(); cerrarReponerPantalla();
    return;
  }

  const rec = configuracionRecomendada();
  const { faltantes } = calcularFaltantes(rec.viajes, rec.colchon);
  if(!faltantes.length) return;

  let totalBanco = 0;
  let totalHucha = 0;
  let totalCasa = 0;
  // El plan se calcula antes de tocar la hucha
  const plan = reponerState.cambiarBillete !== false ? planBilleteHuchaReponer(faltantes) : null;
  let totalCambiado = 0, txtBillete = "";
  
  faltantes.forEach(x => {
    const i = x.index;
    if(x.deHucha > 0){
      const movidas = Math.min(x.deHucha, hucha[i]);
      hucha[i] -= movidas;
      stock[i] += movidas;
      totalHucha += movidas * x.d.c;
    }
    // Del banco solo las piezas que dejaste marcadas
    if(x.deBanco > 0 && reponerState.marcados[x.d.c] !== false){
      stock[i] += x.deBanco;
      statsOps.repuesto[i] += x.deBanco;
      if(x.d.type === "bill") totalBanco += x.deBanco * x.d.c; else totalCasa += x.deBanco * x.d.c;
    }
  });

  if(plan){
    // Las monedas ya están en la caja (arriba); sale el billete de la hucha y entra lo que sobra del cambio
    Object.keys(plan.billetes).forEach(k => { const c = parseInt(k), i = denominations.findIndex(d => d.c === c); if(i >= 0) hucha[i] = Math.max(0, hucha[i] - plan.billetes[c]); });
    Object.keys(plan.resto).forEach(k => { const c = parseInt(k), i = denominations.findIndex(d => d.c === c); if(i >= 0){ stock[i] += plan.resto[c]; statsOps.repuesto[i] += plan.resto[c]; } });
    Object.keys(plan.billetesCaja).forEach(k => { const c = parseInt(k), i = denominations.findIndex(d => d.c === c); if(i >= 0){ stock[i] = Math.max(0, stock[i] - plan.billetesCaja[c]); statsOps.cambioNeto[i] -= plan.billetesCaja[c]; } });
    totalCambiado = plan.valor; totalCasa = 0;
    const txt = o => Object.keys(o).map(k => o[k] + " × " + denominations.find(d => d.c === parseInt(k)).n).join(", ");
    txtBillete = [txt(plan.billetes) ? txt(plan.billetes) + " de la hucha" : "", txt(plan.billetesCaja) ? txt(plan.billetesCaja) + " de la caja" : ""].filter(Boolean).join(" y ");
  }

  saveStats(); saveStock(); saveHucha(); renderStockList(); updateCashSummary();
  renderReponerInicio();
  alert(`Caja repuesta.\nDe la hucha: ${moneyText(totalHucha)}${totalCambiado ? `\nBillete cambiado por monedas: ${txtBillete} (${moneyText(totalCambiado)})` : ""}${totalCasa ? `\nMonedas de casa: ${moneyText(totalCasa)}` : ""}\nDel banco: ${moneyText(totalBanco)}`);
}
