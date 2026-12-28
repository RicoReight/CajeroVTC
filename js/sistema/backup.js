/* sistema/backup.js — Modo debug, copia de seguridad (exportar/importar) y recibir imagen compartida. */

/* ==================== DEBUG (ERUDA) ==================== */
function cargarEruda(){ return new Promise((resolve, reject) => { if(window.eruda){ resolve(); return; } const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/eruda"; s.onload = () => { if(window.eruda){ window.eruda.init(); resolve(); } else { reject(new Error("eruda no se inicializó")); } }; s.onerror = () => reject(new Error("No se pudo cargar Eruda")); document.head.appendChild(s); }); }
function activarModoDebug(){ safeStorage.set("uberCambioDebug", "1"); cargarEruda().then(() => mostrarToast("🐞 Modo debug activado")).catch(e => alert("❌ Error: " + e.message)); }
function desactivarModoDebug(){ safeStorage.set("uberCambioDebug", "0"); if(window.eruda && window.eruda.destroy){ try { window.eruda.destroy(); } catch(e){} } mostrarToast("🐞 Modo debug desactivado"); }
function toggleModoDebug(){ const activo = safeStorage.get("uberCambioDebug") === "1"; if(!activo){ if(!confirm("⚠️ Activar modo DEBUG\n\nSe cargará Eruda con consola y herramientas de desarrollo.\n\nÚsalo solo para diagnóstico.")) return; activarModoDebug(); } else { desactivarModoDebug(); } renderResetPanel(); }

/* ==================== BACKUP (COPIA DE SEGURIDAD) ==================== */
function setupBackupUI(){
  // La copia de seguridad va en Ajustes y sistema (debajo de memoria y modo debug)
  const p=document.getElementById("sistemaHerramientas") || document.getElementById("panelInventario"); if(!p)return;
  if(document.getElementById("backupBox"))return;
  const box=document.createElement("div"); box.id="backupBox"; box.className="card";
  box.innerHTML=`<div class="ajuste-t">COPIA DE SEGURIDAD</div><div class="nota">Guarda todos tus datos en un archivo o recupéralos de una copia.</div>
    <div class="campos2"><button type="button" class="btn sec" id="btnGuardarCopia">${ico("download")} Guardar copia</button><button type="button" class="btn sec" id="btnCargarCopia">${ico("upload")} Cargar copia</button></div>`;
  const fi=document.createElement("input"); fi.type="file"; fi.accept="application/json,.json"; fi.style.display="none"; fi.onchange=e=>{const f=e.target.files[0];if(f)importInventory(f);fi.value=""};
  box.appendChild(fi);
  p.parentNode.insertBefore(box, p.nextSibling);
  box.querySelector("#btnGuardarCopia").onclick=exportInventory;
  box.querySelector("#btnCargarCopia").onclick=()=>fi.click();
}

async function exportInventory(){
  const data = { app: "uberCambioVTC", version: 12, exportedAt: new Date().toISOString(), stock, hucha, totalTips, pines: pinesLista, reservaMinima, topesRecibir, diaReset, resetSkip, ultimoResetPropinas, stats: statsOps, cierres: loadCierres(), historicoResets: loadHistoricoResets(), cambios: loadCambios(), festivos: festivos, diasPersonales: diasPersonales, vacacionesAsignadas: diasVacacionesAsignados, diasNoTrabajados: diasNoTrabajados, historialOps: loadHistorialOps(), saldoArrastre: loadSaldoArrastre(), vacDescontadasAnterior: safeStorage.get("uberCambioVacDescontadasAnterior") || "{}", logEstados: safeStorage.get("uberCambioLogEstados") || "[]", opsArchivadas: safeStorage.get("uberCambioOpsArchivadas") || "{}" };
  const js = JSON.stringify(data, null, 2);
  const st = new Date().toISOString().slice(0,19).replace(/[:T]/g,"-");
  const fn = "cambio-vtc-" + st + ".json";
  const eleccion = await preguntarModoExport(); if(!eleccion) return;
  const Cap = window.Capacitor;
  if(!Cap || !Cap.Plugins || !Cap.Plugins.Filesystem){ alert("❌ Filesystem no disponible"); return; }
  const Fs = Cap.Plugins.Filesystem;
  let uriGuardado = null;
  try {
    try { const perm = await Fs.checkPermissions(); if(perm.publicStorage !== 'granted'){ await Fs.requestPermissions(); } } catch(e){}
    const result = await Fs.writeFile({ path: 'Documents/CambioVTC/copias/' + fn, data: js, directory: 'DOCUMENTS', encoding: 'utf8', recursive: true });
    uriGuardado = result.uri;
  } catch(e){ alert("❌ No se pudo guardar:\n" + (e.message || "")); return; }
  if(eleccion === "compartir"){
    if(Cap.Plugins.Share){ try { await Cap.Plugins.Share.share({ title: 'Copia de seguridad', text: 'Copia de seguridad Cambio VTC', url: uriGuardado, dialogTitle: 'Compartir copia' }); return; } catch(e){} }
    else { alert("⚠️ Plugin Share no disponible.\n\nLa copia se ha guardado en:\nDocuments/Documents/CambioVTC/copias/" + fn); }
  } else { mostrarToast("✅ Guardado en Documents/CambioVTC/copias/"); }
}

function preguntarModoExport(){
  return new Promise((resolve) => {
    const prev = document.getElementById("modalExportOpciones"); if(prev) prev.remove();
    const m = uiVentana("modalExportOpciones", `<h3>${ico("download")} Guardar copia</h3><div class="sub">¿Qué quieres hacer con el archivo?</div>
      <div class="card menu">
        <button type="button" class="it" id="expLocal"><span class="ic">${ico("smartphone")}</span><div>Guardar en el móvil<small>Documents/CambioVTC/copias/</small></div></button>
        <button type="button" class="it" id="expCompartir"><span class="ic">${ico("share-2")}</span><div>Compartir / exportar<small>Drive, WhatsApp, Gmail, etc.</small></div></button>
      </div>
      <button type="button" class="btn ancho" id="expCancelar">Cancelar</button>`, { cerrarFuera: false });
    document.getElementById("expLocal").onclick = () => { m.remove(); resolve("local"); };
    document.getElementById("expCompartir").onclick = () => { m.remove(); resolve("compartir"); };
    document.getElementById("expCancelar").onclick = () => { m.remove(); resolve(null); };
    m.addEventListener("click", (e) => { if(e.target === m){ m.remove(); resolve(null); } });
  });
}

function importInventory(file){
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      const data=JSON.parse(rd.result);
      if(!data||!Array.isArray(data.stock)||data.stock.length!==denominations.length){ alert("El archivo no es una copia válida."); return; }
      if(!confirm("¿Reemplazar el inventario, hucha, propinas, reserva, topes, estadísticas e historial actuales?")) return;
      stock=data.stock.map(x=>Math.max(0,parseInt(x)||0));
      if(Array.isArray(data.hucha) && data.hucha.length === denominations.length){ hucha = data.hucha.map(x => Math.max(0, parseInt(x) || 0)); saveHucha(); }
      if(typeof data.totalTips==="number") totalTips=Math.max(0,data.totalTips);
      if(data.reservaMinima&&typeof data.reservaMinima==="object"){ reservaMinima=Object.assign({},RESERVA_DEFAULT); denominations.forEach(d=>{if(typeof data.reservaMinima[d.c]==="number")reservaMinima[d.c]=Math.max(0,parseInt(data.reservaMinima[d.c])||0)}); safeStorage.set("uberCambioReserva",JSON.stringify(reservaMinima)); }
      if(data.topesRecibir&&typeof data.topesRecibir==="object"){ topesRecibir=Object.assign({},TOPES_DEFAULT); denominations.forEach(d=>{if(typeof data.topesRecibir[d.c]==="number")topesRecibir[d.c]=Math.max(0,parseInt(data.topesRecibir[d.c])||0)}); saveTopes(); }
      if(typeof data.diaReset === "number"){ const n = parseInt(data.diaReset); diaReset = (isNaN(n) || n < 0) ? 20 : Math.min(31, n); saveDiaReset(); }
      if(typeof data.resetSkip === "number"){ resetSkip = Math.max(0, parseInt(data.resetSkip) || 0); saveResetSkip(); }
      if(typeof data.ultimoResetPropinas==="string"){ ultimoResetPropinas=data.ultimoResetPropinas; saveUltimoResetPropinas(); }
      if(data.stats&&typeof data.stats==="object"){ statsOps={ operations:parseInt(data.stats.operations)||0, received:Array.isArray(data.stats.received)?data.stats.received.map(x=>parseInt(x)||0):new Array(denominations.length).fill(0), spent:Array.isArray(data.stats.spent)?data.stats.spent.map(x=>parseInt(x)||0):new Array(denominations.length).fill(0), deposited:Array.isArray(data.stats.deposited)?data.stats.deposited.map(x=>parseInt(x)||0):new Array(denominations.length).fill(0), repuesto:Array.isArray(data.stats.repuesto)?data.stats.repuesto.map(x=>parseInt(x)||0):new Array(denominations.length).fill(0), cambioNeto:Array.isArray(data.stats.cambioNeto)?data.stats.cambioNeto.map(x=>parseInt(x)||0):new Array(denominations.length).fill(0), manualIn:Array.isArray(data.stats.manualIn)?data.stats.manualIn.map(x=>parseInt(x)||0):new Array(denominations.length).fill(0), manualOut:Array.isArray(data.stats.manualOut)?data.stats.manualOut.map(x=>parseInt(x)||0):new Array(denominations.length).fill(0) }; saveStats(); }
      if(Array.isArray(data.cierres)) saveCierres(data.cierres);
      if(Array.isArray(data.historicoResets)) saveHistoricoResets(data.historicoResets);
      if(Array.isArray(data.cambios)) saveCambios(data.cambios);
      if(Array.isArray(data.diasNoTrabajados)){ const validos = data.diasNoTrabajados.map(Number).filter(n => n >= 0 && n <= 6); if(validos.length > 0){ diasNoTrabajados = validos; saveDiasNoTrabajados(); } }
      if(Array.isArray(data.diasPersonales)){ diasPersonales = data.diasPersonales; saveDiasPersonales(); }
      if(data.vacacionesAsignadas && typeof data.vacacionesAsignadas === "object" && !Array.isArray(data.vacacionesAsignadas)){ diasVacacionesAsignados = data.vacacionesAsignadas; saveVacacionesAsignados(); }
      if(Array.isArray(data.festivos)){ festivos = data.festivos.map(f => ({ fechaDisfrute: null, ...f })); saveFestivos(); }
      if(Array.isArray(data.pines)){ pinesLista = data.pines.filter(x => x && x.mat && x.pin).map(x => ({ mat: x.mat, pin: x.pin, combustible: x.combustible !== false, pinturaBarca: !!x.pinturaBarca, sinPeaje: !!x.sinPeaje })); savePines(); }
      if(Array.isArray(data.historialOps)){ saveHistorialOps(data.historialOps); } if(typeof data.saldoArrastre === "number"){ saveSaldoArrastre(data.saldoArrastre); } if(typeof data.vacDescontadasAnterior === "string"){ safeStorage.set("uberCambioVacDescontadasAnterior", data.vacDescontadasAnterior); } if(typeof data.opsArchivadas === "string"){ safeStorage.set("uberCambioOpsArchivadas", data.opsArchivadas); }
      saveStock(); saveTips(); renderStockList(); renderReservaList(); renderTopesList(); updateCashSummary(); renderCierreHistorico(); renderResetPanel();
      try{ renderDiasTrabajo(); }catch(e){}
      alert("✅ Copia restaurada.");
    }catch(e){ alert("No se pudo leer el archivo."); }
  };
  rd.readAsText(file);
}

/* ==================== RECIBIR IMAGEN COMPARTIDA ==================== */
let __procesandoCompartida = false;
window.recibirImagenCompartida = async function(){
  if(__procesandoCompartida) return; __procesandoCompartida = true;
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.Filesystem){ console.warn('Plugin Filesystem no disponible'); return; }
    const Fs = Cap.Plugins.Filesystem;
    const dirs = ['DATA', 'DOCUMENTS', 'CACHE', 'EXTERNAL'];
    let res = null, dirUsado = null;
    for(const dir of dirs){ try { res = await Fs.readFile({ path: 'shared_image.png', directory: dir }); dirUsado = dir; break; } catch(e){} }
    if(!res){ console.warn('shared_image.png no encontrado'); return; }
    const byteString = atob(res.data);
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for(let i=0;i<byteString.length;i++) ia[i]=byteString.charCodeAt(i);
    const blob = new Blob([ab], { type: 'image/png' });
    procesarImagenPrecio(blob);
    setTimeout(()=>{ Fs.deleteFile({ path: 'shared_image.png', directory: dirUsado }).catch(()=>{}); }, 3000);
  } catch(e){ console.warn('Error leyendo imagen compartida:', e); } finally { setTimeout(() => { __procesandoCompartida = false; }, 3000); }
};


/* ==================== MEMORIA DE LA APP ====================
   Qué ocupa la memoria interna (localStorage, unos 5-10 MB) y limpiar recorridos antiguos. */
function calcularUsoMemoria(){
  const grupos = {
    "🗺️ Recorridos GPS": k => k.startsWith("uberCambioRecorrido"),
    "📷 Fotos de comunicados": k => k.startsWith("uberCambioFotoEmpresa_"),
    "📍 Recogidas (zonas calientes)": k => k === "uberCambioMarcadoresViajes",
    "📋 Revisiones de coche": k => k.startsWith("uberCambioCheck_"),
    "⏱️ Jornadas y tiempos": k => k.startsWith("uberCambioTiempo") || k.startsWith("uberCambioHistorialJornadas") || k === "uberCambioLogEstados",
  };
  const r = {}; let total = 0, diasRutas = new Set();
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i), v = localStorage.getItem(k) || "";
    const bytes = (k.length + v.length) * 2;
    total += bytes;
    const g = Object.keys(grupos).find(n => grupos[n](k)) || "📦 Resto";
    r[g] = (r[g] || 0) + bytes;
    if (k.startsWith("uberCambioRecorrido")) diasRutas.add(k.replace("uberCambioRecorridoMatched_", "").replace("uberCambioRecorrido_", ""));
  }
  return { total, grupos: r, diasRutas: [...diasRutas].sort() };
}

function abrirMemoriaApp(){
  const u = calcularUsoMemoria();
  const mb = b => (b / 1048576).toFixed(2).replace(".", ",") + " MB";
  const filas = Object.entries(u.grupos).sort((a, b) => b[1] - a[1]).map(([n, b]) => `<div class="ln"><span>${sinEmoji(n)}</span><b>${mb(b)}</b></div>`).join("");
  uiVentana("modalMemoriaApp", `<h3>${ico("hard-drive")} Memoria de la app</h3>
    <div class="big" style="font-size:30px;margin:6px 0 2px">${mb(u.total)}</div>
    <div class="sub">El límite suele estar entre 5 y 10 MB. Si se llena, la app borra sola los recorridos GPS más antiguos.</div>
    <div class="card" style="padding:2px 16px">${filas}</div>
    <div class="nota">Recorridos guardados: <b style="color:var(--tx)">${u.diasRutas.length} días</b>${u.diasRutas.length ? ` (desde el ${u.diasRutas[0].split("-").reverse().join("/")})` : ""}</div>
    <button type="button" class="btn sec ancho" onclick="limpiarRecorridosDesdeMemoria(7)">${ico("trash-2")} Borrar recorridos de más de 7 días</button>
    <button type="button" class="btn ancho" style="margin-top:8px" onclick="document.getElementById('modalMemoriaApp').remove()">Cerrar</button>`);
}

function limpiarRecorridosDesdeMemoria(dias){
  if (!confirm("¿Borrar los recorridos GPS de hace más de " + dias + " días?\n(Los km y viajes de cada jornada ya guardados no se pierden.)")) return;
  limpiarRutasAntiguas(dias);
  abrirMemoriaApp();
  if (typeof mostrarToast === "function") mostrarToast("🧹 Recorridos antiguos borrados");
}
