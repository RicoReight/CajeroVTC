/* sistema/reset.js — Funciones de reseteo (cuenta, propinas, historiales, estadísticas, todo). */

/* ==================== FUNCIONES DE RESET ==================== */
function resetCuenta(){ if(!confirm("¿Poner el INVENTARIO (caja) a CERO?\nLas propinas NO se tocan."))return; stock=new Array(denominations.length).fill(0); saveStock(); renderStockList(); if(received.length)calculate(); }
function resetPropinas(){
  if(!confirm("¿Poner las PROPINAS a CERO?\nEl inventario NO se toca.")) return;
  totalTips=0; saveTips();
  safeStorage.remove("uberCambioPeajesHistorial");
  limpiarTodasLasRutas(3);
  renderStockList(); renderResetPanel(); mostrarToast("✅ Propinas y peajes reseteados");
}
function resetHistorialDepositos(){
  if(!confirm("¿Borrar el HISTORIAL de depósitos?\n\nEl aprendizaje (stats) NO se toca."))return;
  safeStorage.remove("uberCambioCierres"); renderHistorialPanel(); renderCierreHistorico();
  const hc=document.getElementById("cierreHistorico"); if(hc){hc.innerHTML="";hc.style.display="none"}
  alert("✅ Historial de depósitos borrado."); programarAvisosDeposito();
}
function resetHistorialResets(){ if(!confirm("¿Borrar el HISTORIAL de resets?\n\nLas propinas actuales NO se tocan."))return; safeStorage.remove("uberCambioHistoricoResets"); renderHistorialPanel(); renderResetPanel(); alert("✅ Historial de resets borrado."); }
function resetHistorialCambios(){ if(!confirm("¿Borrar el HISTORIAL de cambios?\n\nEl aprendizaje NO se toca."))return; safeStorage.remove("uberCambioCambios"); renderCambioHistorial(); alert("✅ Historial de cambios borrado."); }
// Recuperadas de backup/app.js (se perdieron al separar el código)
function resetStats(){
  statsOps={
    operations:0,
    received:new Array(denominations.length).fill(0),
    spent:new Array(denominations.length).fill(0),
    deposited:new Array(denominations.length).fill(0),
    repuesto:new Array(denominations.length).fill(0),
    cambioNeto:new Array(denominations.length).fill(0),
    manualIn:new Array(denominations.length).fill(0),
    manualOut:new Array(denominations.length).fill(0)
  };
  saveStats();
}

function abrirResetPantalla(){
  const p = document.getElementById("resetPantalla");
  if(p) p.style.display = "block";
  renderResetPanel();
}

function cerrarResetPantalla(){
  const p = document.getElementById("resetPantalla");
  if(p) p.style.display = "none";
}

function resetEstadisticas(){ if(!confirm("¿Borrar las estadísticas de aprendizaje?"))return; resetStats(); renderStockList(); alert("✅ Estadísticas reseteadas."); }
function resetTodo(){ if(!confirm("⚠️ ¿RESETEAR TODO?\n\nSe borrará el inventario, propinas, historial y estadísticas."))return; stock=new Array(denominations.length).fill(0); totalTips=0; safeStorage.remove("uberCambioCierres"); safeStorage.remove("uberCambioHistoricoResets"); safeStorage.remove("uberCambioCambios"); safeStorage.remove("uberCambioPeajesHistorial"); resetStats(); saveStock(); saveTips(); renderStockList(); renderResetPanel(); if(received.length)calculate(); }
