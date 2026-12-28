/* herramientas/hucha.js — Hucha: guardar y sacar monedas.
   (Antes estaba dentro de herramientas.js; las variables compartidas siguen allí.) */

/* ==================== HUCHA ==================== */
function abrirHuchaPantalla(){
  const d=document.getElementById("drawer"),o=document.getElementById("overlay");
  if(d)d.classList.remove("active"); if(o)o.classList.remove("active");
  const p=document.getElementById("huchaPantalla"); if(p)p.style.display="block"; renderHucha();
}
function cerrarHuchaPantalla(){ const p=document.getElementById("huchaPantalla"); if(p)p.style.display="none"; }

function renderHucha(){
  const cont = document.getElementById("huchaContenido"); if(!cont) return;
  let html = `<div class="card" style="margin:0 0 12px 0;background:#1e3a8a;border:1px solid #3b82f6"><div style="font-size:12px;color:#bfdbfe;font-weight:800;letter-spacing:0.5px;margin-bottom:6px">🏦 TU HUCHA EN CASA</div><div style="font-size:12px;color:#93c5fd;line-height:1.5">Apunta aquí las monedas que guardas en casa. Usa el botón <b>⊞</b> para sumar filas y columnas (ej: 5x8).</div></div>`;
  html += `<div class="card" style="margin:0 0 12px 0">`;
  html += `<div style="font-size:11px;color:#f87171;font-weight:800;letter-spacing:0.5px;margin-bottom:8px">💵 BILLETES</div>`;
  denominations.slice(0,5).forEach((d, i) => {
    const n = hucha[i] || 0, gc = "bill-graphic " + d.class;
    html += `<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #1e293b"><div class="${gc}" style="flex-shrink:0;font-size:12px">${d.short}</div><div style="flex:1;font-size:14px;color:#fff;font-weight:700">${d.n}</div><div style="display:flex;align-items:center;gap:6px;flex-shrink:0"><button type="button" onclick="huchaStep(${i}, -1)" style="width:34px;height:34px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:22px;font-weight:800;cursor:pointer">−</button><input type="number" min="0" value="${n}" onchange="actualizarHucha(${i}, this.value)" style="width:56px;font-size:16px;font-weight:900;padding:8px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#4ade80;text-align:center;outline:none"><button type="button" onclick="huchaStep(${i}, 1)" style="width:34px;height:34px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:22px;font-weight:800;cursor:pointer">+</button><button type="button" onclick="abrirHuchaGrid(${i})" style="width:34px;height:34px;padding:0;background:#7c3aed;color:#fff;border:none;border-radius:8px;font-size:18px;font-weight:800;cursor:pointer" title="Multiplicar filas x columnas">⊞</button></div></div>`;
  });
  html += `<div style="font-size:11px;color:#facc15;font-weight:800;letter-spacing:0.5px;margin:16px 0 8px">🪙 MONEDAS</div>`;
  denominations.slice(5).forEach((d, idx) => {
    const i = idx + 5, n = hucha[i] || 0, gc = "coin-graphic " + d.class;
    html += `<div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #1e293b"><div class="${gc}" style="flex-shrink:0;font-size:12px">${d.short}</div><div style="flex:1;font-size:14px;color:#fff;font-weight:700">${d.n}</div><div style="display:flex;align-items:center;gap:6px;flex-shrink:0"><button type="button" onclick="huchaStep(${i}, -1)" style="width:34px;height:34px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:22px;font-weight:800;cursor:pointer">−</button><input type="number" min="0" value="${n}" onchange="actualizarHucha(${i}, this.value)" style="width:56px;font-size:16px;font-weight:900;padding:8px;border-radius:8px;border:1px solid #475569;background:#0f172a;color:#4ade80;text-align:center;outline:none"><button type="button" onclick="huchaStep(${i}, 1)" style="width:34px;height:34px;padding:0;background:#334155;color:#fff;border:none;border-radius:8px;font-size:22px;font-weight:800;cursor:pointer">+</button><button type="button" onclick="abrirHuchaGrid(${i})" style="width:34px;height:34px;padding:0;background:#7c3aed;color:#fff;border:none;border-radius:8px;font-size:18px;font-weight:800;cursor:pointer" title="Multiplicar filas x columnas">⊞</button></div></div>`;
  });
  html += `</div>`;
  let total = 0; denominations.forEach((d,i) => { total += d.c * (hucha[i] || 0); });
  html += `<div class="card" style="margin:0 0 12px 0;text-align:center;background:#0f172a;border:1px solid #334155"><div style="font-size:12px;color:#94a3b8;font-weight:800;letter-spacing:0.5px;margin-bottom:6px">TOTAL AHORRADO EN CASA</div><div style="font-size:32px;font-weight:900;color:#38bdf8">${moneyText(total)}</div></div>`;
  html += `<button type="button" onclick="cerrarHuchaPantalla()" style="width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:14px;font-weight:700;font-size:15px;cursor:pointer">✖ Volver</button>`;
  cont.innerHTML = html;
}

function huchaStep(idx, delta){ hucha[idx] = Math.max(0, (hucha[idx] || 0) + delta); saveHucha(); renderHucha(); }
function actualizarHucha(idx, val){ const n = parseInt(val) || 0; hucha[idx] = Math.max(0, n); saveHucha(); renderHucha(); }

function abrirHuchaGrid(idx){
  const d = denominations[idx], prev = document.getElementById("modalHuchaGrid");
  if(prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalHuchaGrid";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:340px;width:100%;border:1px solid #334155;text-align:center"><div style="font-size:16px;font-weight:900;color:#a78bfa;margin-bottom:4px">⊞ Sumar por cuadrícula</div><div style="font-size:12px;color:#94a3b8;margin-bottom:16px">${d.n}</div><input type="text" id="huchaGridInput" placeholder="Ej: 5x8 o 5*8" style="width:100%;font-size:24px;font-weight:900;padding:12px;border-radius:10px;border:2px solid #7c3aed;background:#0f172a;color:#fff;text-align:center;outline:none;margin-bottom:16px;box-sizing:border-box"><div style="font-size:11px;color:#64748b;margin-bottom:16px">Escribe las filas y las columnas separadas por una X</div><div style="display:flex;gap:8px"><button type="button" onclick="document.getElementById('modalHuchaGrid')?.remove()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;cursor:pointer">Cancelar</button><button type="button" onclick="guardarHuchaGrid(${idx})" style="flex:1;background:#7c3aed;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;cursor:pointer">✅ Sumar</button></div></div>`;
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) m.remove(); });
  setTimeout(() => { const inp = document.getElementById("huchaGridInput"); if(inp) inp.focus(); }, 150);
}

function guardarHuchaGrid(idx){
  const inp = document.getElementById("huchaGridInput"); if(!inp) return;
  const txt = (inp.value || "").toLowerCase().replace(/\s+/g, ""); let totalASumar = 0;
  if(txt.includes("x")){ const p = txt.split("x"); totalASumar = (parseInt(p[0]) || 0) * (parseInt(p[1]) || 0); }
  else if(txt.includes("*")){ const p = txt.split("*"); totalASumar = (parseInt(p[0]) || 0) * (parseInt(p[1]) || 0); }
  else { totalASumar = parseInt(txt) || 0; }
  if(totalASumar <= 0){ mostrarToast("⚠️ Escribe algo como 5x8"); return; }
  hucha[idx] = (hucha[idx] || 0) + totalASumar; saveHucha();
  const modal = document.getElementById("modalHuchaGrid"); if(modal) modal.remove();
  renderHucha(); mostrarToast("✅ Sumadas " + totalASumar + " piezas");
}

function moverAHucha(idx, cantidad){
  const d = denominations[idx]; cantidad = Math.max(0, Math.min(parseInt(cantidad) || 0, stock[idx] || 0));
  if(cantidad <= 0 || !d) return 0;
  stock[idx] -= cantidad; hucha[idx] = (hucha[idx] || 0) + cantidad;
  saveStock(); saveHucha();
  try { renderStockList(); } catch(e){} try { updateCashSummary(); } catch(e){}
  try { if(document.getElementById("huchaContenido")) renderHucha(); } catch(e){}
  try { if(document.getElementById("cambioContenido")) renderCambioInicio(); } catch(e){}
  const pc = document.getElementById("cambioPantalla");
  if(pc && pc.style.display === "block") renderCambioInicio();
  return cantidad;
}
function sacarDeHucha(idx, cantidad){
  const d = denominations[idx]; cantidad = Math.max(0, Math.min(parseInt(cantidad) || 0, hucha[idx] || 0));
  if(cantidad <= 0 || !d) return 0;
  hucha[idx] -= cantidad; stock[idx] += cantidad;
  saveStock(); saveHucha();
  try { renderStockList(); } catch(e){} try { updateCashSummary(); } catch(e){}
  return cantidad;
}

function abrirModalMoverHucha(idx, sugerido){
  if(idx < 0 || idx >= denominations.length) return;
  const d = denominations[idx]; if(!d) return;
  const max = stock[idx] || 0; if(max <= 0){ mostrarToast("⚠️ No tienes piezas de " + d.n); return; }
  const inicial = Math.max(1, Math.min(parseInt(sugerido) || max, max));
  const prev = document.getElementById("modalMoverHucha"); if(prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalMoverHucha";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  const render = (n) => {
    const total = n * d.c;
    m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:360px;width:100%;border:1px solid #7c3aed"><div style="font-size:16px;font-weight:900;color:#c4b5fd;text-align:center;margin-bottom:4px">🐷 Mover a la Hucha</div><div style="font-size:13px;color:#94a3b8;text-align:center;margin-bottom:16px">${d.n} · tienes ${max} en el coche</div><div style="display:flex;align-items:center;gap:10px;justify-content:center;margin-bottom:14px"><button type="button" data-act="-" style="width:48px;height:48px;border-radius:12px;border:none;background:#334155;color:#fff;font-size:24px;font-weight:900;cursor:pointer">−</button><div style="min-width:80px;text-align:center;font-size:36px;font-weight:900;color:#4ade80;line-height:1">${n}</div><button type="button" data-act="+" style="width:48px;height:48px;border-radius:12px;border:none;background:#334155;color:#fff;font-size:24px;font-weight:900;cursor:pointer">+</button></div><div style="text-align:center;font-size:15px;font-weight:800;color:#38bdf8;margin-bottom:16px">${moneyText(total)}</div><div style="display:flex;gap:8px"><button type="button" data-act="cancel" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cancelar</button><button type="button" data-act="ok" style="flex:1;background:#7c3aed;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">✅ Mover</button></div></div>`;
    m.querySelectorAll("[data-act]").forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation(); const a = b.dataset.act;
        if(a === "-") render(Math.max(1, n - 1)); else if(a === "+") render(Math.min(max, n + 1)); else if(a === "cancel") m.remove();
        else if(a === "ok"){ const movido = moverAHucha(idx, n); if(movido > 0){ m.remove(); mostrarToast("🐷 Movidas " + movido + " × " + d.n + " a la Hucha"); } }
      };
    });
  };
  render(inicial); document.body.appendChild(m); m.addEventListener("click", e => { if(e.target === m) m.remove(); });
}
