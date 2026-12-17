/* sistema/historial-ops.js — Historial de operaciones (viajes cobrados): pantalla, añadir a mano, borrar. */

/* ==================== HISTORIAL OPERACIONES ==================== */
function renderHistorialPanel(){
  const box=document.getElementById("historialPanel"); if(!box)return;
  const cierres=loadCierres(), resets=loadHistoricoResets(); let html="";
  if(cierres.length){
    html+="<div style='font-size:12px;font-weight:800;color:#94a3b8;letter-spacing:0.5px;margin-bottom:6px'>📜 ÚLTIMOS DEPÓSITOS</div>";
    const total = cierres.length;
    cierres.slice(-10).reverse().forEach((c,revIdx)=>{
      const idx = total - 1 - revIdx; const d=new Date(c.fecha);
      const f=d.toLocaleDateString("es-ES")+" "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
      const ic=c.manual?"📝 ":""; const tieneDetalle = Array.isArray(c.usados) && c.usados.length>0;
      const flecha = tieneDetalle ? "<span style='color:#38bdf8;font-weight:900;font-size:18px'>›</span>" : "";
      html+="<div onclick='verDetalleDeposito("+idx+")' style='display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #334155;font-size:13px;cursor:pointer'><span style='color:#94a3b8'>"+ic+f+"</span><span style='display:flex;align-items:center;gap:8px'><span style='font-weight:800;color:#4ade80'>"+moneyText(c.total)+"</span>"+flecha+"</span></div>";
    });
  }
  if(resets.length){
    html+="<div style='font-size:12px;font-weight:800;color:#94a3b8;letter-spacing:0.5px;margin:14px 0 6px'>🔄 ÚLTIMOS RESETS DE PROPINAS</div>";
    resets.slice(-10).reverse().forEach(r=>{
      const d=new Date(r.fecha); const f=d.toLocaleDateString("es-ES")+" "+d.toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"});
      html+="<div style='display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #334155;font-size:13px'><span style='color:#94a3b8'>"+f+"</span><span style='font-weight:800;color:#fbbf24'>"+moneyText(r.propinas)+"</span></div>";
    });
  }
  box.innerHTML=html;
}

function abrirHistorialOpsPantalla(){
  const prev = document.getElementById("modalHistorialOps"); if(prev) prev.remove();
  const ops = loadHistorialOps(); const total = ops.length; const reverse = [...ops].reverse();
  let html = `<div style="background:#1e293b;border-radius:16px;padding:18px;max-width:480px;width:100%;border:1px solid #334155;max-height:88vh;overflow-y:auto"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px"><div style="font-size:16px;font-weight:900;color:#38bdf8">📋 Historial de operaciones</div><div style="display:flex;gap:8px;"><button type="button" onclick="abrirModalHistorialManual()" style="background:#10b981;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;font-size:13px;">+ Añadir</button><button type="button" onclick="cerrarHistorialOps()" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;font-size:13px">✕</button></div></div>`;
  
  if(!total){ 
    html += `<div style="text-align:center;color:#64748b;padding:30px 10px;font-size:14px">Sin operaciones registradas todavía.</div>`; 
  } else {
    let sumaPrecios = 0, sumaPropinas = 0;
    ops.forEach(o => { sumaPrecios += o.precio || 0; sumaPropinas += o.propina || 0; });
    html += `<div style="display:flex;gap:8px;margin-bottom:14px"><div style="flex:1;background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px;text-align:center"><div style="font-size:10px;color:#94a3b8;font-weight:700">OPERACIONES</div><div style="font-size:20px;font-weight:900;color:#38bdf8;margin-top:2px">${total}</div></div><div style="flex:1;background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px;text-align:center"><div style="font-size:10px;color:#94a3b8;font-weight:700">TOTAL VIAJES</div><div style="font-size:16px;font-weight:900;color:#fff;margin-top:2px">${moneyText(sumaPrecios)}</div></div><div style="flex:1;background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px;text-align:center"><div style="font-size:10px;color:#94a3b8;font-weight:700">PROPINAS</div><div style="font-size:16px;font-weight:900;color:#4ade80;margin-top:2px">${moneyText(sumaPropinas)}</div></div></div>`;
    
    reverse.forEach(o => {
      let d = new Date(o.fecha);
      if(isNaN(d.getTime())) d = new Date();
      const fecha = d.toLocaleDateString("es-ES", { day:"2-digit", month:"2-digit", year:"2-digit" }); 
      const hora = d.toLocaleTimeString("es-ES", { hour:"2-digit", minute:"2-digit" });
      const conPropina = (o.propina || 0) > 0;
      const etiquetaManual = o.esManual ? '<span style="color:#f59e0b;font-size:10px;border:1px solid #f59e0b;padding:1px 4px;border-radius:4px;margin-left:4px;">MANUAL</span>' : '';
      
      html += `<div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:10px 12px;margin-bottom:8px"><div style="font-size:11px;color:#94a3b8;font-weight:700;margin-bottom:6px">📅 ${fecha} · ${hora} ${etiquetaManual}</div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div style="font-size:13px;color:#e2e8f0">Precio <b style="color:#fff">${moneyText(o.precio || 0)}</b> · Dado <b style="color:#fff">${moneyText(o.dado || 0)}</b></div><div style="font-size:14px;font-weight:900;color:#38bdf8">→ Cambio ${moneyText(o.cambio || 0)}</div></div>${conPropina ? `<div style="font-size:12px;color:#4ade80;font-weight:700;margin-top:4px">💶 Propina: ${moneyText(o.propina)}</div>` : ""}</div>`;
    });
  }
  html += `<div style="display:flex;gap:8px;margin-top:14px"><button type="button" onclick="cerrarHistorialOps()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cerrar</button><button type="button" onclick="borrarHistorialOps()" style="flex:0 0 auto;background:#7f1d1d;color:#fca5a5;border:none;padding:12px 16px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">🗑️</button></div></div>`;
  const m = document.createElement("div");
  m.id = "modalHistorialOps"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px"; m.innerHTML = html;
  document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) cerrarHistorialOps(); });
}

// 👇 NUEVAS FUNCIONES PARA EL HISTORIAL MANUAL 👇
function abrirModalHistorialManual() {
  const m = document.createElement("div");
  m.id = "modalHistManual";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:340px;width:100%;border:1px solid #334155;">
      <div style="font-size:16px;font-weight:900;color:#10b981;text-align:center;margin-bottom:16px;">📝 Añadir Viaje Manual</div>
      
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px;">FECHA DEL VIAJE</div>
      <input type="date" id="manFecha" value="${fechaLocalStr()}" style="width:100%;font-size:16px;font-weight:800;padding:10px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:12px;outline:none;">
      
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px;">PRECIO (€)</div>
      <input type="number" id="manPrecio" placeholder="Ej. 14.50" style="width:100%;font-size:20px;font-weight:900;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#fff;margin-bottom:12px;outline:none;">
      
      <div style="font-size:11px;color:#64748b;font-weight:800;margin-bottom:6px;">PROPINA (€) - OPCIONAL</div>
      <input type="number" id="manPropina" placeholder="Ej. 1.00" style="width:100%;font-size:20px;font-weight:900;padding:12px;border-radius:10px;border:1px solid #475569;background:#0f172a;color:#4ade80;margin-bottom:16px;outline:none;">
      
      <div style="display:flex;gap:8px;">
        <button type="button" onclick="document.getElementById('modalHistManual').remove()" style="flex:1;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;">Cancelar</button>
        <button type="button" onclick="guardarHistorialManual()" style="flex:1;background:#10b981;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer;">✅ Guardar</button>
      </div>
    </div>`;
  document.body.appendChild(m);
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
