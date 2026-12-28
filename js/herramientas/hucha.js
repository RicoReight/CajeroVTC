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
  let total = 0; denominations.forEach((d,i) => { total += d.c * (hucha[i] || 0); });
  const fila = (d, i) => `<div class="stp">${uiPieza(d)}<div class="nm">${d.n}<small>${moneyText((hucha[i] || 0) * d.c)}</small></div>
    <div class="ctr"><button type="button" onclick="huchaStep(${i}, -1)">−</button><input type="number" min="0" value="${hucha[i] || 0}" onchange="actualizarHucha(${i}, this.value)" class="ctr-in"><button type="button" onclick="huchaStep(${i}, 1)">+</button>
    <button type="button" class="ctr-g" onclick="abrirHuchaGrid(${i})" title="Multiplicar filas x columnas" aria-label="Sumar por cuadrícula">${ico("layers")}</button></div></div>`;
  cont.innerHTML = `
    <div class="mete vacia" style="cursor:default"><div class="lbl">TOTAL AHORRADO EN CASA</div><div class="mv" style="color:var(--info)">${moneyText(total)}</div><div class="ms">Usa ${ico("layers")} para sumar filas por columnas (ej: 5x8)</div></div>
    <div class="card" style="padding:4px 16px">
      <div class="section" style="margin-top:8px">BILLETES</div>${denominations.slice(0,5).map((d,i) => fila(d, i)).join("")}
      <div class="section" style="margin-top:12px">MONEDAS</div>${denominations.slice(5).map((d,k) => fila(d, k + 5)).join("")}
    </div>`;
}

function huchaStep(idx, delta){ hucha[idx] = Math.max(0, (hucha[idx] || 0) + delta); saveHucha(); renderHucha(); }
function actualizarHucha(idx, val){ const n = parseInt(val) || 0; hucha[idx] = Math.max(0, n); saveHucha(); renderHucha(); }

function abrirHuchaGrid(idx){
  const d = denominations[idx], prev = document.getElementById("modalHuchaGrid");
  if(prev) prev.remove();
  uiVentana("modalHuchaGrid", `<h3>${ico("layers")} Sumar por cuadrícula</h3><div class="sub">${d.n} · escribe filas y columnas separadas por una X</div>
    <input type="text" id="huchaGridInput" placeholder="Ej: 5x8" style="font-size:28px;font-weight:900;text-align:center">
    <div class="cta"><button type="button" class="btn" onclick="uiCerrar('modalHuchaGrid')">Cancelar</button><button type="button" class="btn p" onclick="guardarHuchaGrid(${idx})">${ico("plus")} Sumar</button></div>`);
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
  const m = uiVentana("modalMoverHucha", "");
  const caja = m.querySelector(".ventana-c");
  const render = (n) => {
    const total = n * d.c;
    caja.innerHTML = `<div class="grab"></div><h3>${ico("piggy-bank")} Mover a la hucha</h3><div class="sub">${d.n} · tienes ${max} en el coche</div>
      <div class="ctr grande-c"><button type="button" data-act="-">−</button><span class="ok">${n}</span><button type="button" data-act="+">+</button></div>
      <div class="centro-c" style="font-size:16px;font-weight:800;color:var(--info);margin:6px 0 4px">${moneyText(total)}</div>
      <div class="cta"><button type="button" class="btn" data-act="cancel">Cancelar</button><button type="button" class="btn p" data-act="ok">${ico("piggy-bank")} Mover</button></div>`;
    m.querySelectorAll("[data-act]").forEach(b => {
      b.onclick = (e) => {
        e.stopPropagation(); const a = b.dataset.act;
        if(a === "-") render(Math.max(1, n - 1)); else if(a === "+") render(Math.min(max, n + 1)); else if(a === "cancel") m.remove();
        else if(a === "ok"){ const movido = moverAHucha(idx, n); if(movido > 0){ m.remove(); mostrarToast("🐷 Movidas " + movido + " × " + d.n + " a la Hucha"); } }
      };
    });
  };
  render(inicial);
}
