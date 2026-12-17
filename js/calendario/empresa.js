/* calendario/empresa.js — Días no trabajados por la empresa: motivo, foto del comunicado, OCR y compartir. */

/* ==================== DÍAS NO TRABAJADOS POR LA EMPRESA ==================== */
function escapeHtmlEmpresa(t){
  return String(t).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}

// La foto (captura del mensaje de la empresa) se guarda aparte para no inflar la lista de días
function claveFotoEmpresa(fechaStr){ return "uberCambioFotoEmpresa_" + fechaStr; }
function cargarFotoEmpresa(fechaStr){ return safeStorage.get(claveFotoEmpresa(fechaStr)) || null; }

// Reduce la imagen (máx. 1200 px, JPEG) para que quepa bien en el almacenamiento
function comprimirImagenEmpresa(file){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1200;
      const escala = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No se pudo abrir la imagen")); };
    img.src = url;
  });
}

// Compartir la foto (WhatsApp, guardar en galería, Drive…) igual que los vídeos de los coches
async function compartirFotoEmpresa(fechaStr, dataUrl, motivo){
  if(!dataUrl){ if(typeof mostrarToast === "function") mostrarToast("⚠️ No hay foto para compartir"); return; }
  const nombre = "comunicado_" + fechaStr + ".jpg";
  const texto = "🏢 No trabajado por la empresa · " + formatearFechaBonita(fechaStr) + (motivo ? "\n" + motivo : "");
  const Cap = window.Capacitor;
  try {
    if(Cap && Cap.Plugins && Cap.Plugins.Share && Cap.Plugins.Filesystem){
      const Fs = Cap.Plugins.Filesystem;
      await Fs.writeFile({ path: nombre, data: dataUrl.split(",")[1], directory: "CACHE" });
      const info = await Fs.getUri({ path: nombre, directory: "CACHE" });
      try {
        await Cap.Plugins.Share.share({ title: "Comunicado " + fechaStr, text: texto, url: info.uri, dialogTitle: "Compartir o guardar foto" });
      } catch(err){ if(!/cancel/i.test(err && err.message || "")) console.warn("Share error:", err); }
      try { await Fs.deleteFile({ path: nombre, directory: "CACHE" }); } catch(e){}
      return;
    }
    // Navegador: compartir nativo si se puede, si no descargar
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], nombre, { type: "image/jpeg" });
    if(navigator.canShare && navigator.canShare({ files: [file] })){
      try { await navigator.share({ files: [file], title: "Comunicado " + fechaStr, text: texto }); } catch(e){}
      return;
    }
    const a = document.createElement("a"); a.href = dataUrl; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  } catch(err){
    console.error("Error al compartir foto:", err);
    alert("❌ No se pudo compartir la foto: " + (err && err.message || err));
  }
}

function verFotoEmpresaGrande(dataUrl){
  const v = document.createElement("div");
  v.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.95);z-index:100000;display:flex;align-items:center;justify-content:center;padding:10px";
  v.innerHTML = `<img src="${dataUrl}" style="max-width:100%;max-height:100%;border-radius:8px">`;
  v.onclick = () => v.remove();
  document.body.appendChild(v);
}

// Resume un comunicado de la empresa para TU turno y flota
function resumirComunicadoEmpresa(texto, fechaStr, miTurno, miFlota){
  const norm = (texto || "").replace(/\s+/g, " ").trim();
  if(!norm) return "";
  const pad = (h, m) => String(parseInt(h,10)).padStart(2,"0") + ":" + m;
  const turno = (miTurno || "").trim();
  const flota = (miFlota || "").trim().toLowerCase();
  const frases = norm.split(/(?<=[.!?])\s+/).map(f => f.trim()).filter(Boolean);
  const horasDe = (f) => { const r = []; f.replace(/\b(\d{1,2})\s*[:.,]\s*(\d{2})\s*h?\b/gi, (_, h, m) => { r.push(pad(h, m)); }); return r; };
  const hTurno = turno ? parseInt(turno, 10) : null;
  const franja = hTurno === null ? null : (hTurno < 14 ? "mañana" : "tarde");
  const mencionaFlota = (f) => flota && f.toLowerCase().includes(flota);
  const textoMencionaFlota = flota && norm.toLowerCase().includes(flota);

  // Frases que hablan de ti: tu hora de turno, o tu flota si el comunicado distingue flotas
  let mias = frases.filter(f => turno && horasDe(f).includes(pad(turno.split(":")[0], turno.split(":")[1] || "00")));
  if(!mias.length && textoMencionaFlota) mias = frases.filter(mencionaFlota);
  if(!mias.length && franja) mias = frases.filter(f => new RegExp("turno(s)? (de (la )?)?" + franja, "i").test(f) && !horasDe(f).length);
  if(!mias.length){
    const primera = frases.find(f => !/^(buen[oa]s|hola)\b/i.test(f)) || frases[0];
    return "📩 Comunicado: " + (primera.length > 110 ? primera.slice(0, 107) + "…" : primera);
  }
  const f = mias[0];
  const negativo = /\bno\s+(deber[aá]n|deb[eé]is|tendr[aá]n|ten[eé]is|hay|trabaj|acud|vend|se presentar|tienen|saldr|sal[ea]n|circul|abr[ei])/i.test(f)
                || /\b(libran|librar[aá]n|sin servicio|anulad|cancelad|suspend)/i.test(f);
  const fm = f.match(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/);
  const dia = fm ? (fm[1].padStart(2,"0") + "/" + fm[2].padStart(2,"0")) : (fechaStr ? fechaStr.slice(8,10) + "/" + fechaStr.slice(5,7) : "");
  const quien = (turno ? "turno de las " + pad(turno.split(":")[0], turno.split(":")[1] || "00") : "mi turno") + (mencionaFlota(f) ? " (" + miFlota + ")" : "");
  return "📩 Comunicado: " + quien + (negativo ? " no trabaja" : " trabaja con normalidad") + (dia ? " el " + dia : "");
}

function cargarMiTurnoEmpresa(){ return safeStorage.get("uberCambioMiTurnoInicio") || "09:00"; }
function cargarMiFlotaEmpresa(){ const v = safeStorage.get("uberCambioMiFlota"); return v === null ? "Cupra" : v; }

function abrirDiaEmpresa(fechaStr){
  const existente = diasPersonales.find(d => d.fecha === fechaStr && d.tipo === "empresa");
  let fotoActual = existente ? cargarFotoEmpresa(fechaStr) : null;
  const prev = document.getElementById("modalDiaEmpresa"); if(prev) prev.remove();
  const m = document.createElement("div");
  m.id = "modalDiaEmpresa";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto";
  m.innerHTML = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:400px;width:100%;border:1px solid #9a3412">
    <div style="font-size:16px;font-weight:900;color:#fb923c;text-align:center;margin-bottom:4px">🏢 No trabajado por la empresa</div>
    <div style="font-size:13px;color:#cbd5e1;text-align:center;margin-bottom:14px">${formatearFechaBonita(fechaStr)}</div>
    <div style="font-size:11px;color:#94a3b8;font-weight:800;margin-bottom:6px">MOTIVO (opcional)</div>
    <textarea id="diaEmpresaMotivo" rows="3" placeholder="Ej. Sin coche disponible, taller, me mandaron a casa…" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:10px;padding:10px;font-size:14px;resize:vertical">${existente ? escapeHtmlEmpresa(existente.nota || "") : ""}</textarea>

    <div style="font-size:11px;color:#94a3b8;font-weight:800;margin:12px 0 6px">📷 FOTO DEL MENSAJE (prueba)</div>
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px;font-size:11px;color:#94a3b8">
      <span>Tu turno empieza a las</span>
      <input id="diaEmpresaMiTurno" type="time" value="${cargarMiTurnoEmpresa()}" style="background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;font-size:12px">
      <span>· flota</span>
      <input id="diaEmpresaMiFlota" type="text" value="${escapeHtmlEmpresa(cargarMiFlotaEmpresa())}" placeholder="Cupra" style="width:70px;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:6px;padding:4px;font-size:12px">
    </div>
    <div id="diaEmpresaFotoBox"></div>
    <input type="file" id="diaEmpresaFotoInput" accept="image/*" style="display:none">
    <div id="diaEmpresaOcrEstado" style="font-size:11px;color:#94a3b8;margin-top:6px;min-height:14px"></div>

    <div style="display:flex;gap:8px;margin-top:12px">
      <button type="button" id="diaEmpresaCancelar" style="flex:1;background:#334155;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;cursor:pointer">Cancelar</button>
      <button type="button" id="diaEmpresaGuardar" style="flex:1;background:#ea580c;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:900;cursor:pointer">${existente ? "Guardar" : "Marcar"}</button>
    </div>
    ${existente ? `<button type="button" id="diaEmpresaQuitar" style="width:100%;margin-top:8px;background:#7f1d1d;color:#fff;border:none;border-radius:10px;padding:10px;font-weight:800;cursor:pointer">🗑️ Quitar la marca (lo trabajé)</button>` : ""}
  </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", (e) => { if(e.target === m) m.remove(); });

  const inputFoto = document.getElementById("diaEmpresaFotoInput");
  const estado = document.getElementById("diaEmpresaOcrEstado");
  const btnEstilo = "flex:1;border:none;border-radius:8px;padding:9px;font-weight:800;font-size:12px;cursor:pointer";

  function pintarFoto(){
    const box = document.getElementById("diaEmpresaFotoBox");
    if(!fotoActual){
      box.innerHTML = `<button type="button" id="diaEmpresaAddFoto" style="width:100%;background:#0f172a;color:#fdba74;border:1px dashed #9a3412;border-radius:10px;padding:12px;font-weight:800;cursor:pointer">📷 Añadir foto o captura</button>`;
      document.getElementById("diaEmpresaAddFoto").onclick = () => inputFoto.click();
      return;
    }
    box.innerHTML = `<img id="diaEmpresaFotoMini" src="${fotoActual}" style="width:100%;max-height:180px;object-fit:contain;background:#0f172a;border-radius:8px;cursor:pointer">
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" id="diaEmpresaLeer" style="${btnEstilo};background:#0e7490;color:#fff">📝 Escribir el motivo desde la foto</button>
      </div>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" id="diaEmpresaCompartir" style="${btnEstilo};background:#0891b2;color:#fff">📤 Compartir / guardar foto</button>
      </div>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button type="button" id="diaEmpresaCambiarFoto" style="${btnEstilo};background:#334155;color:#fff">🔄 Cambiar</button>
        <button type="button" id="diaEmpresaQuitarFoto" style="${btnEstilo};background:#334155;color:#fca5a5">✕ Quitar foto</button>
      </div>`;
    document.getElementById("diaEmpresaFotoMini").onclick = () => verFotoEmpresaGrande(fotoActual);
    document.getElementById("diaEmpresaCambiarFoto").onclick = () => inputFoto.click();
    document.getElementById("diaEmpresaQuitarFoto").onclick = () => { fotoActual = null; estado.textContent = ""; pintarFoto(); };
    document.getElementById("diaEmpresaLeer").onclick = leerTextoFoto;
    document.getElementById("diaEmpresaCompartir").onclick = () => compartirFotoEmpresa(fechaStr, fotoActual, (document.getElementById("diaEmpresaMotivo").value || "").trim());
  }

  async function leerTextoFoto(){
    estado.style.color = "#94a3b8";
    estado.textContent = "🔎 Leyendo la foto… (la primera vez tarda un poco)";
    try {
      const Tesseract = await cargarTesseract();
      const r = await Tesseract.recognize(fotoActual, "spa+eng", {
        logger: (mm) => { if(mm.status === "recognizing text") estado.textContent = "🔎 Leyendo… " + Math.round(mm.progress * 100) + "%"; }
      });
      const texto = ((r && r.data && r.data.text) || "").split("\n").map(l => l.trim()).filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
      if(!texto){ estado.style.color = "#f87171"; estado.textContent = "❌ No he encontrado texto en la foto"; return; }
      const miTurno = document.getElementById("diaEmpresaMiTurno").value || "";
      const miFlota = (document.getElementById("diaEmpresaMiFlota").value || "").trim();
      safeStorage.set("uberCambioMiTurnoInicio", miTurno);
      safeStorage.set("uberCambioMiFlota", miFlota);
      const resumen = resumirComunicadoEmpresa(texto, fechaStr, miTurno, miFlota);
      document.getElementById("diaEmpresaMotivo").value = resumen;
      estado.style.color = "#4ade80"; estado.textContent = "✅ Resumen escrito en el motivo. Revísalo por si algo se ha leído mal.";
    } catch(e){
      estado.style.color = "#f87171"; estado.textContent = "❌ No se pudo leer la foto (¿sin conexión?)";
    }
  }

  inputFoto.onchange = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if(!file) return;
    try { fotoActual = await comprimirImagenEmpresa(file); estado.textContent = ""; pintarFoto(); }
    catch(err){ estado.style.color = "#f87171"; estado.textContent = "❌ No se pudo abrir la imagen"; }
  };
  pintarFoto();

  document.getElementById("diaEmpresaCancelar").onclick = () => m.remove();
  document.getElementById("diaEmpresaGuardar").onclick = () => {
    const motivo = (document.getElementById("diaEmpresaMotivo").value || "").trim();
    if(fotoActual){
      try { safeStorage.set(claveFotoEmpresa(fechaStr), fotoActual); }
      catch(e){ alert("⚠️ No hay espacio para guardar la foto. Prueba con una captura más pequeña."); return; }
      if(safeStorage.get(claveFotoEmpresa(fechaStr)) !== fotoActual){ alert("⚠️ No hay espacio para guardar la foto. Prueba con una captura más pequeña."); return; }
    } else {
      safeStorage.remove(claveFotoEmpresa(fechaStr));
    }
    diasPersonales = diasPersonales.filter(d => d.fecha !== fechaStr);
    const nuevo = { fecha: fechaStr, nota: motivo || "Motivos de la empresa", tipo: "empresa" };
    if(fotoActual) nuevo.foto = true;
    diasPersonales.push(nuevo);
    diasPersonales.sort((a,b) => a.fecha.localeCompare(b.fecha));
    saveDiasPersonales(); m.remove(); renderDiasTrabajo();
    if(typeof mostrarToast === "function") mostrarToast("🏢 Día marcado como no trabajado por la empresa");
  };
  const q = document.getElementById("diaEmpresaQuitar");
  if(q) q.onclick = () => {
    diasPersonales = diasPersonales.filter(d => d.fecha !== fechaStr);
    safeStorage.remove(claveFotoEmpresa(fechaStr));
    saveDiasPersonales(); m.remove(); renderDiasTrabajo();
    if(typeof mostrarToast === "function") mostrarToast("✅ Marca quitada");
  };
}
