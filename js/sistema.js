/* ==================== VARIABLES GLOBALES PENDIENTES ==================== */
let diasSemanaNombres = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

/* ==================== NAVEGACIÓN Y DRAWER ==================== */
function drawerTab(nombre){
  const tabs = {
    caja:         { btn:"tabCaja",         cont:"drawerTabCaja",         c1:"#1e3a8a", c2:"#1e40af", cb:"#3b82f6" },
    herramientas: { btn:"tabHerramientas", cont:"drawerTabHerramientas", c1:"#4c1d95", c2:"#6d28d9", cb:"#8b5cf6" },
    sistema:      { btn:"tabSistema",      cont:"drawerTabSistema",      c1:"#7f1d1d", c2:"#991b1b", cb:"#ef4444" },
    borrar:       { btn:"tabBorrar",       cont:"drawerTabBorrar",       c1:"#450a0a", c2:"#7f1d1d", cb:"#b91c1c" }
  };
  Object.keys(tabs).forEach(k => {
    const t = tabs[k], b = document.getElementById(t.btn), c = document.getElementById(t.cont);
    if(!b || !c) return;
    if(k === nombre){ b.classList.remove("drawer-tab-idle"); b.classList.add("drawer-tab-active"); b.style.setProperty("--c1", t.c1); b.style.setProperty("--c2", t.c2); b.style.setProperty("--cb", t.cb); c.style.display = "block"; }
    else { b.classList.remove("drawer-tab-active"); b.classList.add("drawer-tab-idle"); c.style.display = "none"; }
  });
  // Título de la pantalla según la parte del antiguo menú que se enseña
  const TITULOS = { caja: ["Caja e inventario", "Billetes y monedas que llevas"], herramientas: ["Herramientas", ""], sistema: ["Ajustes y sistema", "Turno, reset, recordatorios y memoria"], borrar: ["Borrar datos", "Cada opción pide confirmación"] };
  const tit = document.getElementById("drawerTitulo");
  if(tit && TITULOS[nombre]) tit.innerHTML = TITULOS[nombre][0] + '<small id="drawerSub">' + TITULOS[nombre][1] + '</small>';
  if(nombre === "caja"){ try { renderStockList(); } catch(e){} try { actualizarBotonModoEdicion(); } catch(e){} }
  if(nombre === "sistema"){ try { renderResetPanel(); } catch(e){} }
  safeStorage.set("uberCambioDrawerTab", nombre);
}

let __drawerCierre = null;
function toggleMenu(){
  const d = document.getElementById("drawer"), o = document.getElementById("overlay"); if(!d || !o) return;
  // Si se estaba cerrando y vuelves a deslizar, se queda abierto
  if(d.classList.contains("cerrando")){ clearTimeout(__drawerCierre); d.classList.remove("cerrando"); return; }
  const abriendo = !d.classList.contains("active");
  if(abriendo){
    d.classList.add("active"); o.classList.add("active");
    const guardada = safeStorage.get("uberCambioDrawerTab") || "caja"; drawerTab(guardada);
    d.scrollTop = 0;
  } else {
    // Sale hacia la derecha y luego se cierra (igual que entra)
    d.classList.add("cerrando");
    __drawerCierre = setTimeout(() => { d.classList.remove("cerrando", "active"); o.classList.remove("active"); }, 190);
  }
}

/* ==================== PANTALLA SIEMPRE ACTIVA ==================== */
async function activarPantallaSiempreActiva(){
  try { const Cap = window.Capacitor; if(!Cap || !Cap.Plugins || !Cap.Plugins.KeepAwake){ console.warn('KeepAwake no disponible'); return; } await Cap.Plugins.KeepAwake.keepAwake(); console.log('🔆 Pantalla siempre activa'); } catch(e){ console.warn('Error keepAwake:', e); }
}
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible'){ activarPantallaSiempreActiva(); try { checkResetCoche(); } catch(e){} } });
window.addEventListener('focus', () => { activarPantallaSiempreActiva(); });

/* ==================== INIT (ARRANQUE) ==================== */
async function init(){
  const splashText = document.querySelector('.splash-sub');
  const splashBar = document.getElementById('splashBar');
  
  const updateSplash = (txt, pct) => { 
    if(splashText) splashText.textContent = sinEmoji(txt); 
    if(splashBar && pct !== undefined) splashBar.style.width = pct + "%";
    if(pct !== undefined) { try { splashCoche.progreso(pct); } catch(e){} }
  };

  try {
    updateSplash("Cargando audios...", 20);
    await cargarManifestAudios();

    updateSplash("Preparando mapas...", 50);
    if (typeof cargarLeaflet === 'function') await cargarLeaflet();

    updateSplash("Descargando zonas...", 80);
    if (typeof cargarPoligonos === 'function') await cargarPoligonos();

  } catch(e) {
    console.warn("Error en precarga inicial:", e);
  }

  // 3. Inicializaciones normales (las que ya tenías)
  try { solicitarPermisoNotificaciones(); } catch(e){}
  setTimeout(() => { activarPantallaSiempreActiva(); }, 600);
  setTimeout(() => { crearCanalNotificacionesZona(); }, 500);
  setTimeout(() => { programarAvisosFestivos(); }, 2000);
  setTimeout(() => { programarAvisosResetPropinas(); }, 2200);
  setTimeout(() => { programarAvisosDeposito(); }, 2400);
  setTimeout(() => { programarAvisosFichar(); }, 2600);
  setTimeout(() => { asegurarAlarmasExactas(); }, 1000);
  setTimeout(() => { try{ if(archivarAniosAntiguos()) renderDiasTrabajo(); }catch(e){} }, 2600);
  
  if(safeStorage.get("uberCambioDebug") === "1"){ cargarEruda().catch(e => console.warn("Eruda no cargó:", e)); }
  
  try{ drawerTab(safeStorage.get("uberCambioDrawerTab") || "caja"); }catch(e){}
  try{ renderButtons(); }catch(e){}
  try{ renderStockList(); }catch(e){}
  try{ updateCashSummary(); }catch(e){}
  try{ setupBackupUI(); }catch(e){}
  try{ renderCierreHistorico(); }catch(e){}
  try{ checkAutoResetPropinas(); }catch(e){}
  try{ checkResetCoche(); }catch(e){}
  setInterval(checkResetCoche, 60000);
  
  // Auto-reconexión GPS
  if(safeStorage.get("uberCambioGeoActivo") === "1"){
    setTimeout(() => { try { if(!geoWatcherId){ iniciarGeolocalizacion(); } } catch(e){} }, 3000);
  }

  // Botón del coche en menú principal
  let intentosCoche = 0;
  const intervaloCoche = setInterval(() => {
    try {
      const exito = actualizarBotonCochePrincipal();
      intentosCoche++;
      if (exito || intentosCoche > 10) clearInterval(intervaloCoche);
    } catch(e){ clearInterval(intervaloCoche); }
  }, 500);

  // El resto de tus setTimeouts (depManualFecha, precalentarOCR, etc.)
  setTimeout(() => {
    const fD = document.getElementById("depManualFecha"), fT = document.getElementById("depManualFechaTxt");
    if(fD && fT){ fD.addEventListener("change", () => { fT.value = fD.value || ""; }); fT.addEventListener("input", () => { const v = fT.value.trim(); if(/^\d{4}-\d{2}-\d{2}$/.test(v)) fD.value = v; }); }
    const hD = document.getElementById("depManualHora"), hT = document.getElementById("depManualHoraTxt");
    if(hD && hT){ hD.addEventListener("change", () => { hT.value = hD.value || ""; }); hT.addEventListener("input", () => { const v = hT.value.trim(); if(/^\d{2}:\d{2}$/.test(v)) hD.value = v; }); }
  }, 100);

  setTimeout(() => { try { precalentarOCR(); } catch(e){} }, 800);

  // 👇 OCULTAR SPLASH
  // Si la app se ha actualizado desde la última vez que se abrió, lo decimos en la pantalla de carga
  let msListo = 500;
  try {
    const vistaAntes = parseInt(safeStorage.get("uberCambioUltimaVersionVista")) || 0;
    if (typeof APP_VERSION !== 'undefined') {
      if (vistaAntes && APP_VERSION > vistaAntes) { updateSplash("✅ Actualizado a v" + APP_VERSION, 100); msListo = 1500; }
      else updateSplash("¡Listo!");
      safeStorage.set("uberCambioUltimaVersionVista", String(APP_VERSION));
    } else updateSplash("¡Listo!");
  } catch(e) { updateSplash("¡Listo!"); }
  // Barra al 100 %: el coche recoge al pasajero y se va. La pantalla se quita cuando
  // se ha leído el mensaje y el coche ha salido (lo que tarde más).
  if (splashBar) splashBar.style.width = "100%";
  try { splashCoche.progreso(100); } catch(e){}
  let pendientes = 2;
  const ocultarSplash = () => {
    if (--pendientes > 0) return;
    const s = document.getElementById("splash");
    if(s){ 
      s.classList.add("oculto"); 
      document.body.classList.remove("splash-active"); 
      setTimeout(()=>{ if(s.parentNode) s.parentNode.removeChild(s); },500); 
    }
  };
  setTimeout(ocultarSplash, msListo);
  try { splashCoche.salir(ocultarSplash); } catch(e){ ocultarSplash(); }
}

/* ==================== ARRANQUE ==================== */
init();
  // Limpiar vídeos antiguos
  setTimeout(() => { try { limpiarChecklistsYVideosAntiguos(); } catch(e){} }, 3000);

/* ==================== BARRAS DEL SISTEMA (ANDROID) ==================== */
setTimeout(async () => {
  try {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AndroidSystemBars) {
      const ASB = window.Capacitor.Plugins.AndroidSystemBars;
      const info = await ASB.initialize();

      await ASB.setSystemBarsStyle({
        style: 'DARK',
        color: '#0f172a'
      });

      if (typeof ASB.setNavigationBarColor === 'function') {
        await ASB.setNavigationBarColor({ color: '#00000000' });
      } else if (typeof ASB.setNavigationBar === 'function') {
        await ASB.setNavigationBar({ color: '#00000000' });
      } else if (typeof ASB.setSystemBarsColor === 'function') {
        await ASB.setSystemBarsColor({ statusBarColor: '#0f172a', navigationBarColor: '#00000000' });
      }

      if (info.isAndroid35Plus) {
        await ASB.setOverlay({ overlay: true });
      }
    }
  } catch(e) {
    console.warn('Error configurando barras:', e);
  }
}, 500);

/* ==================== FIX: CÁLCULO DEL PRÓXIMO RESET ==================== */
function calcularProximoReset(){
  if(diaReset === 0) return null;
  const now = new Date();
  const skips = Math.max(0, parseInt(resetSkip) || 0);

  let candidato = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
  const diasEsteMes = new Date(candidato.getFullYear(), candidato.getMonth() + 1, 0).getDate();
  candidato.setDate(Math.min(diaReset, diasEsteMes));

  let mesesExtra = 0;
  if(candidato <= now) mesesExtra = 1;
  mesesExtra += skips;

  candidato.setDate(1);
  candidato.setMonth(candidato.getMonth() + mesesExtra);
  const diasMesFinal = new Date(candidato.getFullYear(), candidato.getMonth() + 1, 0).getDate();
  candidato.setDate(Math.min(diaReset, diasMesFinal));

  return candidato;
}

/** Primer reset que toca después de "base" (el último reset hecho), saltando los que se
    hayan saltado a mano. calcularProximoReset() cuenta desde ahora y por eso nunca
    llegaba: sirve para mostrar el siguiente, no para saber si ya ha pasado. */
function proximoResetDesde(base){
  if(diaReset === 0 || !(base instanceof Date) || isNaN(base)) return null;
  const skips = Math.max(0, parseInt(resetSkip) || 0);
  const c = new Date(base.getFullYear(), base.getMonth(), 1, 0, 0, 0);
  c.setDate(Math.min(diaReset, new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate()));
  let meses = (c <= base) ? 1 : 0;
  meses += skips;
  c.setDate(1); c.setMonth(c.getMonth() + meses);
  c.setDate(Math.min(diaReset, new Date(c.getFullYear(), c.getMonth() + 1, 0).getDate()));
  return c;
}

// Detector de deslizamiento desde el borde izquierdo

/* ==================== GESTOS TÁCTILES (SWIPE) BLINDADO ==================== */
let touchStartX = 0;
let touchStartY = 0;
const umbralDeslizamiento = 60; 

document.addEventListener('touchstart', e => {
  touchStartX = e.changedTouches[0].screenX;
  touchStartY = e.changedTouches[0].screenY;
}, { passive: true });

document.addEventListener('touchend', e => {
  const touchEndX = e.changedTouches[0].screenX;
  const touchEndY = e.changedTouches[0].screenY;
  
  const deltaX = touchEndX - touchStartX;
  const deltaY = touchEndY - touchStartY;
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  // 1. Ignorar si el toque fue en el mapa, en un input, en un select o en un slider (range)
  const touchInMap = e.target.closest('#mapa-leaflet');
  const esInput = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT';
  const esSlider = e.target.type === 'range';

  if (touchInMap || esInput || esSlider) return;

  // 2. Ignorar si estamos dentro de una pantalla secundaria (que tienen su propio botón "Volver")
  const pantallasSecundarias = [
    'mapaPantalla', 'diasPantalla', 'pinesPantalla', 'huchaPantalla', 
    'peajePantalla', 'cierrePantalla', 'movimientoPantalla', 'diagnosticoPantalla', 
    'limitePantalla', 'cambioPantalla', 'reponerPantalla', 'sonidosPantalla', 
    'jornadaPantalla', 'precioPantalla'
  ];
  
  for (const id of pantallasSecundarias) {
    const pantalla = document.getElementById(id);
    if (pantalla && pantalla.style.display === 'block') {
      return; // Si estamos en una de estas pantallas, NO hacer el gesto
    }
  }

  // 3. Si hemos llegado aquí, estamos en el Menú Principal. Evaluamos el gesto.
  if (absX > absY) {
    const mitadPantalla = window.innerWidth / 2;

    // Deslizar de IZQUIERDA a DERECHA (Abre Estado)
    if (deltaX > umbralDeslizamiento && touchStartX < mitadPantalla) {
      if (typeof abrirMenuEstado === 'function') {
        abrirMenuEstado(); 
      }
    }

    // Deslizar de DERECHA a IZQUIERDA (Abre Menú de Caja)
    if (deltaX < -umbralDeslizamiento && touchStartX > mitadPantalla) {
      const drawer = document.getElementById("drawer");
      if (drawer && !drawer.classList.contains("active")) {
        toggleMenu(); 
      }
    }
  }
}, { passive: true });

// Activar modo escritorio si la pantalla es grande
if (window.innerWidth >= 768) {
  document.body.classList.add('modo-desktop');
}

function limpiarChecklistsYVideosAntiguos() {
  const diasConfig = parseInt(safeStorage.get("uberCambioDiasBorradoVideo") || "3");
  const hoy = new Date();
  const limite = new Date();
  limite.setDate(hoy.getDate() - diasConfig);
  
  let borrados = 0;
  
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("uberCambioCheck_")) {
      const partes = k.split("_");
      if (partes.length >= 3) {
        const fechaStr = partes[1];
        const fechaCheck = new Date(fechaStr + "T12:00:00");
        
        if (fechaCheck < limite) {
          safeStorage.remove(k);
          borrados++;
        }
      }
    }
  }
  
  if (borrados > 0) {
    console.log("🧹 Borrados " + borrados + " checklists/vídeos antiguos (> " + diasConfig + " días)");
  }
}
