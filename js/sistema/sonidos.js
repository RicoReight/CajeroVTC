/* sistema/sonidos.js — Pantalla de sonidos y reproducción de audios. */

/* ==================== SONIDOS ==================== */
let audioActual = null;
function abrirSonidosPantalla(){ const d=document.getElementById("drawer"),o=document.getElementById("overlay"); if(d)d.classList.remove("active"); if(o)o.classList.remove("active"); const p=document.getElementById("sonidosPantalla"); if(p)p.style.display="block"; renderSonidosPanel(); }
function cerrarSonidosPantalla(){ const p=document.getElementById("sonidosPantalla"); if(p)p.style.display="none"; detenerAudioActual(); }
function abrirGeotabDrive(){ try { detenerAudioActual(); } catch(e){} try { window.location.href = "geotabdrive://"; setTimeout(() => { if(document.visibilityState === "visible"){ alert("⚠️ No se pudo abrir Geotab Drive.\n\n¿Está instalada?"); } }, 1500); } catch(e){ alert("No se pudo abrir Geotab Drive."); } }
function detenerAudioActual(){ if(audioActual){ try { audioActual.pause(); audioActual.currentTime = 0; audioActual.src = ""; audioActual.load(); } catch(e){} audioActual = null; } try { if(window.AndroidAudio && window.AndroidAudio.abandonAudioFocus) window.AndroidAudio.abandonAudioFocus(); } catch(e){} }
function reanudarMusica(){ if(window.AndroidAudio && window.AndroidAudio.reanudarMusica){ try { window.AndroidAudio.reanudarMusica(); mostrarToast('▶️ Música reanudada'); } catch(e){ mostrarToast('⚠️ No se pudo reanudar'); } } else { mostrarToast('⚠️ No disponible en esta versión'); } }

// Añade esto arriba del todo en sistema.js o junto a las variables globales
window.manifestAudios = null;

async function cargarManifestAudios() {
  if (window.manifestAudios) return window.manifestAudios;
  try {
    const r = await fetch("audios/manifest.json");
    if (!r.ok) throw new Error("HTTP " + r.status);
    window.manifestAudios = await r.json();
    console.log("✅ Audios precargados");
    return window.manifestAudios;
  } catch(e) { 
    console.warn("No se pudo cargar audios/manifest.json:", e); 
    return null;
  }
}

async function renderSonidosPanel(){
  const cont = document.getElementById("sonidosContenido"); if(!cont) return;
  
  // Si no tenemos los audios, mostramos "Cargando..." solo la primera vez
  if (!window.manifestAudios) {
    cont.innerHTML = `<div style="text-align:center;color:#94a3b8;padding:24px">Cargando audios…</div>`;
    await cargarManifestAudios();
  }

  const manifest = window.manifestAudios;
  if(!manifest || typeof manifest !== "object" || Array.isArray(manifest)){ 
    cont.innerHTML = `<div class="card" style="background:#78350f;border:1px solid #b45309"><div style="font-size:14px;color:#fbbf24;font-weight:800;margin-bottom:6px">⚠️ No se pudieron cargar los audios</div><button type="button" onclick="window.manifestAudios=null; renderSonidosPanel()" style="width:100%;margin-top:12px;background:#334155;color:#fff;border:none;border-radius:8px;padding:10px;font-weight:700;cursor:pointer">🔄 Reintentar</button></div>`; 
    return; 
  }
  
  // ... A partir de aquí, deja el resto del código de renderSonidosPanel tal como lo tenías ...
  const idiomas = [{code:"ESP",titulo:"🇪🇸 Español"},{code:"ENG",titulo:"🇬🇧 English"},{code:"FRA",titulo:"🇫🇷 Français"},{code:"ITA",titulo:"🇮🇹 Italiano"},{code:"DEU",titulo:"🇩🇪 Deutsch"},{code:"POR",titulo:"🇵🇹 Português"},{code:"CAT",titulo:"🟡 Català"}];
  const detectarIdioma = n => { const u = n.toUpperCase(); for(const i of idiomas){ if(u.includes(i.code)) return i; } return { code: "OTROS", titulo: "🌐 Otros" }; };
  const grupos = {};
  Object.entries(manifest).forEach(([archivo, titulo]) => { const idi = detectarIdioma(archivo); if(!grupos[idi.code]) grupos[idi.code] = { titulo: idi.titulo, items: [] }; grupos[idi.code].items.push({ archivo, titulo }); });
  const ordenFinal = [...idiomas.map(i => i.code), "OTROS"];
  const gruposOrdenados = ordenFinal.filter(c => grupos[c]).map(c => ({ code: c, ...grupos[c] }));
  if(gruposOrdenados.length === 0){ cont.innerHTML = `<div class="card" style="text-align:center;color:#94a3b8;padding:30px">Sin audios configurados.</div>`; return; }
  
  let html = `<button type="button" onclick="abrirGeotabDrive()" style="width:100%;display:flex;align-items:center;justify-content:center;gap:10px;background:linear-gradient(135deg,#0c4a6e,#075985);border:2px solid #0ea5e9;border-radius:14px;padding:16px;color:#7dd3fc;font-size:16px;font-weight:900;letter-spacing:0.5px;cursor:pointer;margin-bottom:10px"><span style="font-size:22px">🚗</span><span>ABRIR GEOTAB DRIVE</span></button><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px"><button type="button" onclick="reanudarMusica()" style="display:flex;align-items:center;justify-content:center;gap:6px;background:linear-gradient(135deg,#1db954,#168f40);border:2px solid #1ed760;border-radius:12px;padding:14px 6px;color:#fff;font-size:14px;font-weight:900;cursor:pointer"><span style="font-size:20px">▶️</span><span>REANUDAR</span></button><button type="button" onclick="detenerAudioActual()" style="display:flex;align-items:center;justify-content:center;gap:6px;background:linear-gradient(135deg,#7f1d1d,#991b1b);border:2px solid #ef4444;border-radius:12px;padding:14px 6px;color:#fca5a5;font-size:14px;font-weight:900;cursor:pointer"><span style="font-size:20px">⏹</span><span>PARAR</span></button></div>`;
  gruposOrdenados.forEach(grupo => {
    html += `<div style="font-size:13px;color:#38bdf8;font-weight:900;letter-spacing:0.5px;margin:16px 0 10px;padding-bottom:6px;border-bottom:1px solid #334155">${grupo.titulo}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px">`;
    grupo.items.forEach(({ archivo, titulo }) => { const url = "audios/" + archivo; html += `<button type="button" onclick="reproducirAudio('${url.replace(/'/g, "\\'")}', this)" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:linear-gradient(135deg,#1e293b,#0f172a);border:2px solid #334155;border-radius:16px;padding:22px 10px;min-height:130px;color:#fff;font-size:15px;font-weight:800;cursor:pointer;text-align:center;transition:all 0.15s"><span style="font-size:42px;line-height:1">🎵</span><span style="word-break:break-word;line-height:1.25">${titulo}</span></button>`; });
    html += `</div>`;
  });
  cont.innerHTML = html;
}
function reproducirAudio(url, boton){
  detenerAudioActual();
  try { if(window.AndroidAudio && window.AndroidAudio.requestAudioFocus) window.AndroidAudio.requestAudioFocus(); } catch(e){}
  audioActual = new Audio(url); audioActual.volume = 1.0;
  audioActual.onended = () => { try { if(window.AndroidAudio && window.AndroidAudio.abandonAudioFocus) window.AndroidAudio.abandonAudioFocus(); } catch(e){} setTimeout(() => { if(window.AndroidAudio && window.AndroidAudio.reanudarMusica){ try { window.AndroidAudio.reanudarMusica(); } catch(e){} } }, 800); audioActual = null; };
  audioActual.play().catch(e => { alert("❌ No se pudo reproducir:\n" + url); try { if(window.AndroidAudio && window.AndroidAudio.abandonAudioFocus) window.AndroidAudio.abandonAudioFocus(); } catch(e2){} });
  if(boton){ boton.style.borderColor = "#38bdf8"; boton.style.background = "linear-gradient(135deg,#1e40af,#1e3a8a)"; setTimeout(() => { boton.style.borderColor = "#334155"; boton.style.background = "linear-gradient(135deg,#1e293b,#0f172a)"; }, 800); }
}
