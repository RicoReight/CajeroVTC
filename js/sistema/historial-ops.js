/* sistema/historial-ops.js — Historial de operaciones (viajes cobrados): pantalla, añadir a mano, borrar. */

/* ==================== HISTORIAL OPERACIONES ==================== */
function renderHistorialPanel(){
  const box=document.getElementById("historialPanel"); if(!box)return;
  const cierres=loadCierres(), resets=loadHistoricoResets(); let html="";
  if(cierres.length){
    html+=`<div class="grp">ÚLTIMOS DEPÓSITOS</div><div class="card" style="padding:2px 16px">`;
    const total = cierres.length;
    cierres.slice(-10).reverse().forEach((c,revIdx)=>{
      const idx = total - 1 - revIdx; const d=new Date(c.fecha);
      const f=d.toLocaleDateString("es-ES")+" "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
      html+=`<div class="dep-f" onclick="verDetalleDeposito(${idx})">${c.manual?ico("square-pen"):""}<span>${f}</span><b>${moneyText(c.total)}</b>${ico("chevron-right","ar")}</div>`;
    });
    html+=`</div>`;
  }
  if(resets.length){
    html+=`<div class="grp">ÚLTIMOS RESETS DE PROPINAS</div><div class="card" style="padding:2px 16px">`;
    resets.slice(-10).reverse().forEach(r=>{
      const d=new Date(r.fecha); const f=d.toLocaleDateString("es-ES")+" "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
      html+=`<div class="ln"><span>${f}</span><b class="wr">${moneyText(r.propinas)}</b></div>`;
    });
    html+=`</div>`;
  }
  // Historial de cambios de billetes (también está en Cambiar billete)
  const cm = (typeof loadCambios === "function") ? loadCambios() : [];
  if(cm.length){
    html+=`<div class="grp">ÚLTIMOS CAMBIOS DE BILLETES</div><div class="card" style="padding:2px 16px">`;
    cm.slice(-10).reverse().forEach(c=>{ const d=new Date(c.fecha); html+=`<div class="ln"><span>${d.toLocaleDateString("es-ES")} ${d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"})}</span><b style="color:var(--info)">${moneyText(c.total)}</b></div>`; });
    html+=`</div>`;
  }
  if(!html) html=`<div class="card vacio">Aún no hay depósitos, resets ni cambios.</div>`;
  box.innerHTML=html;
}

function abrirHistorialOpsPantalla(){
  const ops = loadHistorialOps(); const total = ops.length; const reverse = [...ops].reverse();
  let html = `<div class="v-cab"><h3>${ico("receipt")} Operaciones</h3><div style="display:flex;gap:8px"><button type="button" class="btn-mini" onclick="abrirModalHistorialManual()">${ico("plus")} Añadir</button><button type="button" class="icon" onclick="cerrarHistorialOps()" aria-label="Cerrar">${ico("x")}</button></div></div>
    <div class="sub">Viajes cobrados pendientes de depositar</div>`;
  if(!total){
    html += `<div class="vacio">Sin operaciones registradas todavía.</div>`;
  } else {
    let sumaPrecios = 0, sumaPropinas = 0;
    ops.forEach(o => { sumaPrecios += o.precio || 0; sumaPropinas += o.propina || 0; });
    html += `<div class="tres" style="margin-bottom:12px">
      <div class="cstat" style="--c:var(--info)"><b>${total}</b><span>Operaciones</span></div>
      <div class="cstat" style="--c:var(--tx)"><b style="font-size:17px">${moneyText(sumaPrecios)}</b><span>Total viajes</span></div>
      <div class="cstat" style="--c:var(--money)"><b style="font-size:17px">${moneyText(sumaPropinas)}</b><span>Propinas</span></div></div>
      <div class="card" style="padding:2px 14px">`;
    reverse.forEach(o => {
      let d = new Date(o.fecha);
      if(isNaN(d.getTime())) d = new Date();
      const fecha = d.toLocaleDateString("es-ES", { day:"2-digit", month:"2-digit", year:"2-digit" });
      const hora = d.toLocaleTimeString("es-ES", { hour:"2-digit", minute:"2-digit" });
      html += `<div class="op-f"><div class="op-1"><small>${fecha} · ${hora}</small>${o.esManual ? '<span class="tag w">MANUAL</span>' : ''}<b>${moneyText(o.precio || 0)}</b></div>
        <div class="op-2">Dado ${moneyText(o.dado || 0)} · cambio ${moneyText(o.cambio || 0)}${(o.propina || 0) > 0 ? ` · <span class="ok">propina ${moneyText(o.propina)}</span>` : ""}</div></div>`;
    });
    html += `</div>`;
  }
  html += `<div class="cta"><button type="button" class="btn" onclick="cerrarHistorialOps()">Cerrar</button><button type="button" class="btn rojo" style="flex:0 0 60px" onclick="borrarHistorialOps()" aria-label="Borrar historial">${ico("trash-2")}</button></div>`;
  const m = uiVentana("modalHistorialOps", html, { cerrarFuera: false });
  m.addEventListener("click", (e) => { if(e.target === m) cerrarHistorialOps(); });
}

// 👇 NUEVAS FUNCIONES PARA EL HISTORIAL MANUAL 👇
function abrirModalHistorialManual() {
  uiVentana("modalHistManual", `<h3>${ico("square-pen")} Añadir viaje a mano</h3><div class="sub">Se suma a los viajes pendientes de depositar</div>
    <label class="campo">Fecha del viaje<input type="date" id="manFecha" value="${fechaLocalStr()}"></label>
    <label class="campo">Precio (€)<input type="number" id="manPrecio" inputmode="decimal" placeholder="0,00" style="font-size:22px;font-weight:900"></label>
    <label class="campo">Propina (€) · opcional<input type="number" id="manPropina" inputmode="decimal" placeholder="0,00" style="font-size:22px;font-weight:900;color:var(--money)"></label>
    <div class="cta"><button type="button" class="btn" onclick="document.getElementById('modalHistManual').remove()">Cancelar</button><button type="button" class="btn p" onclick="guardarHistorialManual()">${ico("check")} Guardar</button></div>`);
}

function guardarHistorialManual() {
  const fechaSeleccionada = document.getElementById("manFecha").value;
  const precio = Math.round(parseFloat(document.getElementById("manPrecio").value) * 100) || 0;
  const propina = Math.round(parseFloat(document.getElementById("manPropina").value) * 100) || 0;
  
  if (!fechaSeleccionada) { alert("Selecciona una fecha."); return; }
  if (precio <= 0) { alert("Escribe un precio válido."); return; }
  
  try {
    const fechaCompleta = fechaSeleccionada + "T12:00:00"; 
    
    añadirHistorialOp({ 
      fecha: fechaCompleta, 
      precio, 
      dado: precio + propina, 
      propina, 
      cambio: 0,
      estadoJornada: "offline",
      esViajeUber: false,
      esManual: true
    });
    
    if (typeof guardarJornadaEnHistorial === 'function') {
       guardarJornadaEnHistorial(fechaSeleccionada); 
    }

    // 👇 AÑADE ESTA LÍNEA PARA ACTUALIZAR LAS NOTIFICACIONES 👇
    if (typeof programarAvisosDeposito === 'function') {
       programarAvisosDeposito();
    }

    document.getElementById('modalHistManual').remove();
    cerrarHistorialOps();
    abrirHistorialOpsPantalla();
    mostrarToast("✅ Viaje añadido manualmente");
  } catch(e) { alert("Error al guardar: " + e.message); }
}

function cerrarHistorialOps(){ const m = document.getElementById("modalHistorialOps"); if(m) m.remove(); }
function borrarHistorialOps(){ if(!confirm("¿Borrar TODO el historial de operaciones?\n\nNo afecta a propinas ni a la caja.")) return; archivarOpsPorDia(loadHistorialOps()); saveHistorialOps([]); cerrarHistorialOps(); abrirHistorialOpsPantalla(); mostrarToast("🗑️ Historial borrado"); }
