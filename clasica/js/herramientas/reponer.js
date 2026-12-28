/* herramientas/reponer.js — Reponer caja: qué piezas añadir para tener cambio suficiente.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== REPONER CAJA ==================== */
function abrirReponerPantalla(){const d=document.getElementById("drawer"),o=document.getElementById("overlay");if(d)d.classList.remove("active");if(o)o.classList.remove("active");const p=document.getElementById("reponerPantalla");if(p)p.style.display="block";reponerState.manualInicializado=false;reponerState.manualAdd={};reponerState.importeManual=0;renderReponerInicio()}
function cerrarReponerPantalla(){const p=document.getElementById("reponerPantalla");if(p)p.style.display="none"}
function abrirReponerDesdeDeposito(){cerrarCierrePantalla();abrirReponerPantalla()}

function renderReponerInicio(){
  const cont=document.getElementById("reponerContenido"); if(!cont)return;
  let html=""; const modoAuto=reponerState.modo!=="manual";
  html+="<div style='display:flex;gap:6px;margin-bottom:12px'><button type='button' onclick='cambiarModoReponer(\"auto\")' style='flex:1;padding:10px;border-radius:10px;border:1px solid "+(modoAuto?"#3b82f6":"#475569")+";background:"+(modoAuto?"#1e40af":"#1e293b")+";color:"+(modoAuto?"#fff":"#94a3b8")+";font-weight:700;cursor:pointer;font-size:13px'>🤖 Automático</button><button type='button' onclick='cambiarModoReponer(\"manual\")' style='flex:1;padding:10px;border-radius:10px;border:1px solid "+(!modoAuto?"#3b82f6":"#475569")+";background:"+(!modoAuto?"#1e40af":"#1e293b")+";color:"+(!modoAuto?"#fff":"#94a3b8")+";font-weight:700;cursor:pointer;font-size:13px'>✍️ Manual</button></div>";
  
  if(modoAuto){
    const rec=configuracionRecomendada();
    html+="<div class='card' style='margin:0 0 12px 0;background:#1e3a8a;border:1px solid #3b82f6'><div style='font-size:12px;color:#bfdbfe;font-weight:800;letter-spacing:0.5px;margin-bottom:6px'>🧠 RECOMENDACIÓN DEL SISTEMA</div>";
    if(statsOps.operations>=5) html+="<div style='font-size:13px;color:#93c5fd;line-height:1.5'>Basado en tus <b>"+statsOps.operations+" operaciones</b>, cubre <b>"+rec.viajes+" viajes</b> con colchón de <b>"+rec.colchon+"</b> piezas.<br><br>El objetivo nunca supera el <b>"+Math.round(FACTOR_LLENADO*100)+"% del tope</b>, para dejar hueco al cambio que entra.</div>";
    else html+="<div style='font-size:13px;color:#93c5fd;line-height:1.5'>🧠 Aún sin datos suficientes. Caja de arranque: cubrir <b>"+rec.viajes+" viajes</b> con colchón de <b>"+rec.colchon+"</b>.<br><br>El objetivo nunca supera el <b>"+Math.round(FACTOR_LLENADO*100)+"% del tope</b>, para dejar hueco al cambio que entra.<br><br>A partir de 5 operaciones se ajusta solo.</div>";
    html+="</div><div id='reponerDinamico'></div><button type='button' onclick='confirmarReponer()' id='reponerBtnConfirmar' style='width:100%;background:#059669;color:#fff;border:none;border-radius:10px;padding:14px;font-weight:700;font-size:16px;cursor:pointer;margin-bottom:8px;margin-top:8px'>✅ AÑADIR A LA CAJA</button><button type='button' onclick='cerrarReponerPantalla()' style='width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>✖ Cancelar</button>";
    cont.innerHTML=html; actualizarReponerPropuesta();
  } else {
    html+="<div class='card' style='margin:0 0 12px 0'><label style='font-size:13px;color:#94a3b8;font-weight:800;display:block;text-align:center'>💰 ¿CUÁNTO QUIERES SACAR DEL BANCO?</label><input type='number' id='reponerImporteManual' min='0' step='0.01' inputmode='decimal' value='"+(reponerState.importeManual>0?(reponerState.importeManual/100).toFixed(2):"")+"' oninput='onCambioImporteManual()' placeholder='Ej. 130.00' style='width:100%;font-size:32px;font-weight:900;padding:14px;border-radius:12px;border:1px solid #3b82f6;background:#0f172a;color:#38bdf8;text-align:center;margin-top:8px;outline:none'><div style='font-size:11px;color:#64748b;margin-top:8px;line-height:1.4;text-align:center'>Escribe el importe y la app reparte las piezas variadas. Ajusta con + / −.</div></div><div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:10px'>✍️ AJUSTA LAS PIEZAS</div><div id='reponerManualLista'></div></div><div class='card' style='margin:0 0 12px 0;text-align:center;background:"+(reponerState.importeManual>0?"#1e3a8a":"#0f172a")+";border:1px solid "+(reponerState.importeManual>0?"#3b82f6":"#334155")+"'><div style='font-size:12px;color:#bfdbfe;font-weight:800;letter-spacing:0.5px;margin-bottom:6px'>🏦 SACA DEL BANCO</div><div id='reponerManualTotal' style='font-size:38px;font-weight:900;color:#fff'>0,00 €</div><div id='reponerManualEstado' style='font-size:12px;color:#bfdbfe;margin-top:6px'></div></div><button type='button' onclick='confirmarReponer()' id='reponerBtnConfirmar' style='width:100%;background:#059669;color:#fff;border:none;border-radius:10px;padding:14px;font-weight:700;font-size:16px;cursor:pointer;margin-bottom:8px'>✅ AÑADIR A LA CAJA</button><button type='button' onclick='resetManualReponer()' style='width:100%;background:#78350f;color:#fbbf24;border:1px solid #b45309;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer;margin-bottom:8px'>🗑️ Limpiar todo</button><button type='button' onclick='cerrarReponerPantalla()' style='width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:700;font-size:13px;cursor:pointer'>✖ Cancelar</button>";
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
    html += `<div class='card' style='margin:0 0 12px 0;text-align:center'><div style='font-size:48px;margin-bottom:12px'>✅</div><div style='font-size:16px;color:#4ade80;font-weight:800;margin-bottom:8px'>Caja suficiente</div><div style='font-size:13px;color:#94a3b8;line-height:1.6'>Con tu gasto actual tienes cambio suficiente. No necesitas ir al banco.</div></div>`;
    if(btn) btn.style.display = "none";
  } else {
    if(btn) btn.style.display = "block";
    
    const conHucha = faltantes.filter(x => x.deHucha > 0).sort((a,b) => b.d.c - a.d.c);
    if(conHucha.length){
      html += `<div class='card' style='margin:0 0 12px 0;text-align:center;background:#2e1065;border:1px solid #7c3aed'><div style='font-size:12px;color:#c4b5fd;font-weight:800;letter-spacing:0.5px;margin-bottom:6px'>🐷 TIENES EN CASA</div><div style='font-size:26px;font-weight:900;color:#fff'>${moneyText(totalDeHucha)}</div><div style='font-size:12px;color:#c4b5fd;margin-top:4px'>Te cubre parte de lo que falta</div><button type="button" onclick="sacarTodaLaHuchaReponer()" style="width:100%;margin-top:10px;background:#7c3aed;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:14px;cursor:pointer">🐷 SACAR DE LA HUCHA A LA CAJA</button></div>`;
    }
    
    html += `<div class='card' style='margin:0 0 12px 0;text-align:center;background:#1e3a8a;border:1px solid #3b82f6'><div style='font-size:12px;color:#bfdbfe;font-weight:800;letter-spacing:0.5px;margin-bottom:6px'>🏦 PEDIR AL BANCO</div><div id='reponerTotal' style='font-size:38px;font-weight:900;color:#fff'>${moneyText(totalDeBanco)}</div><div style='font-size:12px;color:#bfdbfe;margin-top:6px'>Pulsa cada pieza para marcarla/desmarcarla</div></div>`;
    
    html += `<div class='card' style='margin:0 0 12px 0'><div style='font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:10px'>📋 DESGLOSE</div>`;
    
    if(conHucha.length){
      html += `<div style='font-size:11px;color:#c4b5fd;font-weight:900;letter-spacing:0.5px;margin:0 0 6px;padding:6px 10px;background:#2e1065;border-radius:8px;display:flex;justify-content:space-between'><span>🐷 DE LA HUCHA</span><span>${moneyText(totalDeHucha)}</span></div>`;
      conHucha.forEach(x => {
        const d = x.d, gc = (d.type === "bill" ? "bill-graphic " : "coin-graphic ") + d.class;
        html += `<div style='display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #334155'><div class='${gc}' style='flex-shrink:0'>${d.short}</div><div style='flex:1;min-width:0'><div style='font-size:15px;font-weight:800;color:#fff'>${x.deHucha} × ${d.n}</div><div style='font-size:12px;color:#94a3b8'>${moneyText(x.deHucha * d.c)}</div></div><div style='font-size:11px;font-weight:800;color:#c4b5fd;background:#4c1d95;padding:4px 8px;border-radius:6px;white-space:nowrap'>🐷 Hucha</div></div>`;
      });
    }
    
    const rowsBanco = faltantes.filter(x => x.deBanco > 0);
    if(rowsBanco.length){
      html += `<div style='font-size:11px;color:#93c5fd;font-weight:900;letter-spacing:0.5px;margin:14px 0 6px;padding:6px 10px;background:#1e3a8a;border-radius:8px;display:flex;justify-content:space-between'><span>🏦 DEL BANCO</span><span>${moneyText(totalDeBanco)}</span></div>`;
      const b = rowsBanco.filter(x => x.d.type === "bill").sort((a,b) => b.d.c - a.d.c);
      const m = rowsBanco.filter(x => x.d.type === "coin").sort((a,b) => b.d.c - a.d.c);
      const rowF = x => { 
        const d = x.d, c = d.c; 
        const marc = reponerState.marcados[c] !== false; 
        const imp = x.deBanco * c; 
        const gc = (d.type === "bill" ? "bill-graphic " : "coin-graphic ") + d.class; 
        return `<label style='display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid #334155;cursor:pointer'><input type='checkbox' data-c='${c}' ${marc?'checked':''} onchange='toggleMarcadoReponer(this)' style='width:22px;height:22px;cursor:pointer;flex-shrink:0'><div class='${gc}' style='flex-shrink:0'>${d.short}</div><div style='flex:1;min-width:0'><div class='reponerFila' style='font-size:15px;font-weight:800;color:${marc?'#fff':'#475569'}'>${x.deBanco} × ${d.n}</div><div style='font-size:12px;color:#94a3b8'>${moneyText(imp)}</div></div></label>`; 
      };
      if(b.length){ html += `<div style='font-size:11px;color:#4ade80;font-weight:800;letter-spacing:0.5px;margin:6px 0 4px'>💵 BILLETES</div>`; b.forEach(x => html += rowF(x)); }
      if(m.length){ html += `<div style='font-size:11px;color:#facc15;font-weight:800;letter-spacing:0.5px;margin:12px 0 4px'>🪙 MONEDAS</div>`; m.forEach(x => html += rowF(x)); }
    }
    html += `</div>`;
  }

  if(sobran.length > 0){
    html += `<div class='card' style='margin:0 0 12px 0;background:#1e293b;border:1px solid #7c3aed'><div style='font-size:12px;color:#c4b5fd;font-weight:800;letter-spacing:0.5px;margin-bottom:8px'>🔄 APROVECHA EL VIAJE AL BANCO</div><div style='font-size:12px;color:#94a3b8;margin-bottom:10px;line-height:1.4'>Tienes <b style='color:#c4b5fd'>${moneyText(totalSobra)}</b> en billetes que acumulas.</div><button type='button' onclick='cerrarReponerPantalla();abrirCambioPantalla()' style='width:100%;background:#7c3aed;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:14px;cursor:pointer'>🔀 IR A CAMBIAR BILLETE</button></div>`;
  }
  
  zona.innerHTML = html;
}

function sacarTodaLaHuchaReponer(){
  const rec = configuracionRecomendada(), { faltantes } = calcularFaltantes(rec.viajes, rec.colchon);
  let movidas = 0; faltantes.forEach(x => { if(x.deHucha > 0) movidas += sacarDeHucha(x.index, x.deHucha); });
  if(movidas > 0){ mostrarToast("🐷 Movidas " + movidas + " piezas de la Hucha a la Caja"); actualizarReponerPropuesta(); }
}

function toggleMarcadoReponer(cb){
  const c = parseInt(cb.dataset.c); reponerState.marcados[c] = cb.checked;
  const rec = configuracionRecomendada(), { faltantes } = calcularFaltantes(rec.viajes, rec.colchon);
  let nt = 0; faltantes.forEach(x => { if(x.deBanco > 0 && reponerState.marcados[x.d.c] !== false) nt += x.deBanco * x.d.c; });
  const el = document.getElementById("reponerTotal"); if(el) el.textContent = moneyText(nt);
  const div = cb.parentElement.querySelector(".reponerFila"); if(div) div.style.color = cb.checked ? "#fff" : "#475569";
}

function actualizarReponerManual(){
  const cont=document.getElementById("reponerManualLista"); if(!cont)return;
  const grupos = [{ titulo: "💵 BILLETES", tipo: "bill", color: "#4ade80" }, { titulo: "🪙 MONEDAS", tipo: "coin", color: "#facc15" }];
  let html = "";
  grupos.forEach(g => {
    const items = denominations.filter(d => d.type === g.tipo); if(!items.length) return;
    html += "<div style='font-size:12px;color:"+g.color+";font-weight:900;letter-spacing:0.5px;margin:16px 0 8px;padding-bottom:4px;border-bottom:1px solid #334155'>"+g.titulo+"</div>";
    items.forEach(d => {
      const i = denominations.findIndex(x => x.c === d.c), act = stock[i] || 0, add = reponerState.manualAdd[d.c] || 0;
      const qu = act + add, tope = topesRecibir[d.c] || 0, objetivo = Math.floor(tope * FACTOR_LLENADO);
      const gc = (d.type === "bill" ? "bill-graphic " : "coin-graphic ") + d.class, subtotal = add * d.c;
      let numColor = "#a78bfa", alerta = "";
      if(add > 0){ if(tope > 0 && qu > tope){ numColor = "#ef4444"; alerta = " ⚠"; } else if(objetivo > 0 && qu > objetivo){ numColor = "#fbbf24"; } else { numColor = "#4ade80"; } } else { numColor = "#475569"; }
      const subtotalColor = subtotal > 0 ? "#4ade80" : "#475569";
      html += "<div style='display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #1e293b'><div class='"+gc+"' style='flex-shrink:0;font-size:14px'>"+d.short+"</div><div style='flex:1;min-width:0;font-size:15px;color:#fff;font-weight:800'>"+d.n+alerta+"</div><div style='display:flex;align-items:center;gap:6px;flex-shrink:0'><button type='button' onclick='ajustarManualReponer("+d.c+",-1)' style='width:34px;height:34px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:20px;font-weight:800;cursor:pointer'>−</button><div style='width:44px;text-align:center;font-size:22px;font-weight:900;color:"+numColor+"'>"+add+"</div><button type='button' onclick='ajustarManualReponer("+d.c+",1)' style='width:34px;height:34px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:20px;font-weight:800;cursor:pointer'>+</button></div><div style='width:76px;text-align:right;font-size:14px;font-weight:900;color:"+subtotalColor+";flex-shrink:0'>"+moneyText(subtotal)+"</div></div>";
    });
  });
  cont.innerHTML = html;
  let tot = 0; denominations.forEach(d => { tot += (reponerState.manualAdd[d.c] || 0) * d.c; });
  const elT = document.getElementById("reponerManualTotal"); if(elT) elT.textContent = moneyText(tot);
  const elE = document.getElementById("reponerManualEstado");
  if(elE && reponerState.importeManual > 0){
    const dif = tot - reponerState.importeManual;
    if(dif === 0) elE.innerHTML = "<span style='color:#4ade80;font-weight:800;font-size:14px'>✅ Coincide</span>";
    else if(dif < 0) elE.innerHTML = "<span style='color:#fbbf24;font-weight:800;font-size:14px'>⚠️ Faltan "+moneyText(-dif)+"</span>";
    else elE.innerHTML = "<span style='color:#f87171;font-weight:800;font-size:14px'>⚠️ Te pasas "+moneyText(dif)+"</span>";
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
  if(reponerState.modo==="manual"){
    // ... (deja tu código manual original aquí) ...
    return;
  }

  const rec = configuracionRecomendada();
  const { faltantes } = calcularFaltantes(rec.viajes, rec.colchon);
  if(!faltantes.length) return;

  let totalBanco = 0;
  let totalHucha = 0;
  
  faltantes.forEach(x => {
    const i = x.index;
    if(x.deHucha > 0){
      const movidas = Math.min(x.deHucha, hucha[i]);
      hucha[i] -= movidas;
      stock[i] += movidas;
      totalHucha += movidas * x.d.c;
    }
    if(x.deBanco > 0){
      stock[i] += x.deBanco;
      totalBanco += x.deBanco * x.d.c;
    }
  });

  saveStock(); saveHucha(); renderStockList(); updateCashSummary();
  renderReponerInicio();
  alert(`✅ Caja repuesta.\nDe Hucha: ${moneyText(totalHucha)}\nDel Banco: ${moneyText(totalBanco)}`);
}
