/* sistema/backup.js — Modo debug, copia de seguridad (exportar/importar) y recibir imagen compartida. */

/* ==================== DEBUG (ERUDA) ==================== */
function cargarEruda(){ return new Promise((resolve, reject) => { if(window.eruda){ resolve(); return; } const s = document.createElement("script"); s.src = "https://cdn.jsdelivr.net/npm/eruda"; s.onload = () => { if(window.eruda){ window.eruda.init(); resolve(); } else { reject(new Error("eruda no se inicializó")); } }; s.onerror = () => reject(new Error("No se pudo cargar Eruda")); document.head.appendChild(s); }); }
function activarModoDebug(){ safeStorage.set("uberCambioDebug", "1"); cargarEruda().then(() => mostrarToast("🐞 Modo debug activado")).catch(e => alert("❌ Error: " + e.message)); }
function desactivarModoDebug(){ safeStorage.set("uberCambioDebug", "0"); if(window.eruda && window.eruda.destroy){ try { window.eruda.destroy(); } catch(e){} } mostrarToast("🐞 Modo debug desactivado"); }
function toggleModoDebug(){ const activo = safeStorage.get("uberCambioDebug") === "1"; if(!activo){ if(!confirm("⚠️ Activar modo DEBUG\n\nSe cargará Eruda con consola y herramientas de desarrollo.\n\nÚsalo solo para diagnóstico.")) return; activarModoDebug(); } else { desactivarModoDebug(); } renderResetPanel(); }

/* ==================== BACKUP (COPIA DE SEGURIDAD) ==================== */
function setupBackupUI(){
  const p=document.getElementById("panelInventario"); if(!p)return;
  if(document.getElementById("backupBox"))return;
  const box=document.createElement("div"); box.id="backupBox"; box.style.cssText="margin-top:16px;border-top:1px solid #334155;padding-top:14px";
  const tt=document.createElement("div"); tt.textContent="COPIA DE SEGURIDAD"; tt.style.cssText="font-size:12px;font-weight:800;color:#94a3b8;letter-spacing:0.5px;margin-bottom:8px";
  const be=document.createElement("button"); be.type="button"; be.textContent="💾 Guardar copia"; be.style.cssText="width:100%;background:#334155;color:#fff;padding:12px;border-radius:10px;margin-bottom:8px;font-weight:700;font-size:15px;border:none;cursor:pointer"; be.onclick=exportInventory;
  const bi=document.createElement("button"); bi.type="button"; bi.textContent="📂 Cargar copia"; bi.style.cssText=be.style.cssText; bi.onclick=()=>fi.click();
  const fi=document.createElement("input"); fi.type="file"; fi.accept="application/json,.json"; fi.style.display="none"; fi.onchange=e=>{const f=e.target.files[0];if(f)importInventory(f);fi.value=""};
  box.appendChild(tt); box.appendChild(be); box.appendChild(bi); box.appendChild(fi); p.appendChild(box);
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
    const m = document.createElement("div");
    m.id = "modalExportOpciones"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.8);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
    m.innerHTML = `<div style="background:#1e293b;color:#f8fafc;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155"><div style="font-size:16px;font-weight:900;color:#38bdf8;text-align:center;margin-bottom:6px">💾 Guardar copia</div><div style="font-size:12px;color:#94a3b8;text-align:center;margin-bottom:18px;line-height:1.4">¿Qué quieres hacer con el archivo?</div><button type="button" id="expLocal" style="width:100%;display:flex;align-items:center;gap:14px;padding:16px;margin-bottom:10px;background:linear-gradient(135deg,#1e3a8a,#1e40af);border:2px solid #3b82f6;border-radius:12px;color:#fff;cursor:pointer;font-size:15px;font-weight:800;text-align:left"><span style="font-size:28px">📱</span><div style="flex:1"><div>Guardar en el móvil</div><div style="font-size:11px;color:#bfdbfe;font-weight:600;margin-top:3px">Documents/CambioVTC/copias/</div></div></button><button type="button" id="expCompartir" style="width:100%;display:flex;align-items:center;gap:14px;padding:16px;margin-bottom:14px;background:linear-gradient(135deg,#4c1d95,#6d28d9);border:2px solid #8b5cf6;border-radius:12px;color:#fff;cursor:pointer;font-size:15px;font-weight:800;text-align:left"><span style="font-size:28px">📤</span><div style="flex:1"><div>Compartir / Exportar</div><div style="font-size:11px;color:#ddd6fe;font-weight:600;margin-top:3px">Drive, WhatsApp, Gmail, etc.</div></div></button><button type="button" id="expCancelar" style="width:100%;padding:12px;background:#0f172a;color:#94a3b8;border:1px solid #475569;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer">✖ Cancelar</button></div>`;
    document.body.appendChild(m);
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
  const filas = Object.entries(u.grupos).sort((a, b) => b[1] - a[1]).map(([n, b]) =>
    `<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #334155;font-size:13px"><span style="color:#e2e8f0">${n}</span><span style="color:#fff;font-weight:800">${mb(b)}</span></div>`).join("");
  const prev = document.getElementById("modalMemoriaApp"); if (prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalMemoriaApp";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:380px;width:100%;border:1px solid #334155">
    <div style="font-size:16px;font-weight:900;color:#38bdf8;text-align:center">💾 Memoria de la app</div>
    <div style="font-size:24px;font-weight:900;color:#fff;text-align:center;margin:10px 0 2px">${mb(u.total)}</div>
    <div style="font-size:11px;color:#94a3b8;text-align:center;margin-bottom:12px">El límite suele estar entre 5 y 10 MB. Si se llena, la app borra sola los recorridos GPS más antiguos.</div>
    ${filas}
    <div style="font-size:12px;color:#94a3b8;margin:12px 0 6px">Recorridos guardados: <b style="color:#fff">${u.diasRutas.length} días</b>${u.diasRutas.length ? ` (desde el ${u.diasRutas[0].split("-").reverse().join("/")})` : ""}</div>
    <button type="button" onclick="limpiarRecorridosDesdeMemoria(7)" style="width:100%;background:#0891b2;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:13px;cursor:pointer;margin-top:4px">🧹 Borrar recorridos de más de 7 días</button>
    <button type="button" onclick="document.getElementById('modalMemoriaApp').remove()" style="width:100%;background:#334155;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:13px;cursor:pointer;margin-top:8px">Cerrar</button>
  </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", e => { if (e.target === m) m.remove(); });
}

function limpiarRecorridosDesdeMemoria(dias){
  if (!confirm("¿Borrar los recorridos GPS de hace más de " + dias + " días?\n(Los km y viajes de cada jornada ya guardados no se pierden.)")) return;
  limpiarRutasAntiguas(dias);
  abrirMemoriaApp();
  if (typeof mostrarToast === "function") mostrarToast("🧹 Recorridos antiguos borrados");
}
