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
    cont.innerHTML = `<div class="vacio">Cargando audios…</div>`;
    await cargarManifestAudios();
  }

  const manifest = window.manifestAudios;
  if(!manifest || typeof manifest !== "object" || Array.isArray(manifest)){ 
    cont.innerHTML = `<div class="alert w">${ico("triangle-alert")}<div>No se pudieron cargar los audios</div></div><button type="button" class="btn ancho" onclick="window.manifestAudios=null; renderSonidosPanel()">${ico("refresh-cw")} Reintentar</button>`; 
    return; 
  }
  
  // ... A partir de aquí, deja el resto del código de renderSonidosPanel tal como lo tenías ...
  const idiomas = [{code:"ESP",titulo:"Español"},{code:"ENG",titulo:"English"},{code:"FRA",titulo:"Français"},{code:"ITA",titulo:"Italiano"},{code:"DEU",titulo:"Deutsch"},{code:"POR",titulo:"Português"},{code:"CAT",titulo:"Català"}];
  const detectarIdioma = n => { const u = n.toUpperCase(); for(const i of idiomas){ if(u.includes(i.code)) return i; } return { code: "OTROS", titulo: "Otros" }; };
  const grupos = {};
  Object.entries(manifest).forEach(([archivo, titulo]) => { const idi = detectarIdioma(archivo); if(!grupos[idi.code]) grupos[idi.code] = { titulo: idi.titulo, items: [] }; grupos[idi.code].items.push({ archivo, titulo }); });
  const ordenFinal = [...idiomas.map(i => i.code), "OTROS"];
  const gruposOrdenados = ordenFinal.filter(c => grupos[c]).map(c => ({ code: c, ...grupos[c] }));
  if(gruposOrdenados.length === 0){ cont.innerHTML = `<div class="card vacio">Sin audios configurados.</div>`; return; }
  
  let html = `<div id="sonEstado"></div><button type="button" class="btn ancho geotab" onclick="abrirGeotabDrive()">${ico("car")} Abrir Geotab Drive</button>
    <div class="campos2" style="margin:10px 0 6px">
      <button type="button" class="btn sec" onclick="reanudarMusica()">${ico("play")} Reanudar música</button>
      <button type="button" class="btn rojo" onclick="detenerAudioActual()">${ico("square")} Parar</button>
    </div>`;
  gruposOrdenados.forEach(grupo => {
    html += `<div class="grp">${grupo.titulo.toUpperCase()}</div><div class="audios">`;
    grupo.items.forEach(({ archivo, titulo }) => { const url = "audios/" + archivo; html += `<button type="button" class="audio-b" onclick="reproducirAudio('${url.replace(/'/g, "\\'")}', this)">${ico("volume-2")}<span>${titulo}</span></button>`; });
    html += `</div>`;
  });
  cont.innerHTML = html;
  pintarEstadoSonidos();
}
/** Acceso directo: si vas Ocupado, pasar a Libre sin salir de Sonidos. */
function pintarEstadoSonidos(){
  const el = document.getElementById("sonEstado"); if(!el) return;
  el.innerHTML = (typeof estadoApp !== "undefined" && estadoApp === "ocupado")
    ? `<button type="button" class="btn p ancho son-libre" style="margin-bottom:10px" onclick="cambiarEstadoApp('libre'); pintarEstadoSonidos()">${ico("circle-check")} Ocupado → Libre</button>`
    : "";
}
function reproducirAudio(url, boton){
  detenerAudioActual();
  try { if(window.AndroidAudio && window.AndroidAudio.requestAudioFocus) window.AndroidAudio.requestAudioFocus(); } catch(e){}
  audioActual = new Audio(url); audioActual.volume = 1.0;
  audioActual.onended = () => { try { if(window.AndroidAudio && window.AndroidAudio.abandonAudioFocus) window.AndroidAudio.abandonAudioFocus(); } catch(e){} setTimeout(() => { if(window.AndroidAudio && window.AndroidAudio.reanudarMusica){ try { window.AndroidAudio.reanudarMusica(); } catch(e){} } }, 800); audioActual = null; };
  audioActual.play().catch(e => { alert("❌ No se pudo reproducir:\n" + url); try { if(window.AndroidAudio && window.AndroidAudio.abandonAudioFocus) window.AndroidAudio.abandonAudioFocus(); } catch(e2){} });
  if(boton){ boton.classList.add("sonando"); setTimeout(() => boton.classList.remove("sonando"), 800); }
}
