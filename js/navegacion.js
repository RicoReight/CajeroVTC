/* navegacion.js — Barra de abajo (Cobrar · Mapa · Jornada · Coche · Calendario · Más),
   menú Más, deslizar desde el borde para los estados y volver al diseño anterior.
   Solo abre y cierra las pantallas que ya existían, con sus mismas funciones. */

/* Pestañas: pantalla y funciones con las que se abren y se cierran */
const PESTANAS = {
  mapa:       { id: "mapaPantalla",       abrir: () => abrirMapaPantalla(),  cerrar: "cerrarMapaPantalla" },
  jornada:    { id: "jornadaHoyPantalla", abrir: () => abrirJornadaHoy(),     cerrar: "cerrarJornadaHoy" },
  coche:      { id: "pinesPantalla",      abrir: () => abrirPinesPantalla(), cerrar: "cerrarPinesPantalla" },
  calendario: { id: "diasPantalla",       abrir: () => abrirDiasPantalla(),  cerrar: "cerrarDiasPantalla" },
  mas:        { id: "masPantalla",        abrir: () => abrirMasPantalla(),   cerrar: "cerrarMasPantalla" }
};

function visible(el) { return !!el && el.style.display !== "none" && getComputedStyle(el).display !== "none"; }

/** Cierra todas las pantallas abiertas (cada una con su función de cerrar, como el botón Volver). */
function cerrarTodasLasPantallas() {
  const drawer = document.getElementById("drawer");
  if (drawer && drawer.classList.contains("active")) { try { toggleMenu(); } catch (e) { drawer.classList.remove("active"); } }
  document.querySelectorAll(".pantalla").forEach((p) => {
    if (p.id === "drawer" || !visible(p)) return;
    let fn = null;
    for (const k in PESTANAS) if (PESTANAS[k].id === p.id) fn = PESTANAS[k].cerrar;
    if (!fn) { const b = p.querySelector('.back [onclick^="cerrar"]'); if (b) fn = b.getAttribute("onclick").replace(/\(.*$/, ""); }
    try { if (fn && typeof window[fn] === "function") window[fn](); else p.style.display = "none"; } catch (e) { p.style.display = "none"; }
    p.style.display = "none";
  });
  try { cerrarMenuEstado(); } catch (e) {}
}

function irPestana(nombre) {
  // Si el mapa estaba en grande, se sale de pantalla completa al cambiar de pestaña
  try { const w = document.getElementById("mapaWrapper"); if (w && w.classList.contains("fullscreen-active")) toggleFullscreenMapa(); } catch (e) {}
  cerrarTodasLasPantallas();
  window.scrollTo(0, 0);
  const t = PESTANAS[nombre];
  if (t) { try { t.abrir(); } catch (e) { console.error("No se pudo abrir " + nombre, e); } }
  actualizarNav();
}

/* ---- Más ---- */
function abrirMasPantalla() {
  const p = document.getElementById("masPantalla"); if (!p) return;
  p.style.display = "block";
  const v = document.getElementById("masVersion");
  if (v && typeof APP_VERSION !== "undefined") v.textContent = "Gestor VTC · v" + APP_VERSION;
  try {
    const s = document.getElementById("masDepSub");
    if (s && typeof calcularPendienteDeposito === "function") { const c = calcularPendienteDeposito(); if (c > 0) s.textContent = "Mete aprox. " + moneyText(c); }
  } catch (e) {}
}
function cerrarMasPantalla() { const p = document.getElementById("masPantalla"); if (p) p.style.display = "none"; }

/** Abre algo desde Más. f = función a llamar, o 'caja' / 'sistema' / 'borrar' (las partes del antiguo menú). */
function abrirDesdeMas(f, irA) {
  if (typeof f === "function") { f(); actualizarNav(); return; }
  const d = document.getElementById("drawer");
  if (d && !d.classList.contains("active")) toggleMenu();
  drawerTab(f);
  if (irA) setTimeout(() => { const el = document.getElementById(irA); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); }, 60);
  actualizarNav();
}

/* ---- Diseño anterior (copia v459 en /clasica, con los mismos datos) ---- */
function abrirDisenoAnterior() {
  if (!confirm("¿Abrir el diseño anterior?\n\nTus datos son los mismos. Desde allí puedes volver a este en Sistema.")) return;
  try { localStorage.setItem("uberCambioDiseno", "clasico"); } catch (e) {}
  location.replace(new URL("clasica/index.html", location.href).href);
}

/* ---- Estado de la barra: qué pestaña está activa y si se ve ---- */
function actualizarNav() {
  let activa = "cobrar";
  for (const k in PESTANAS) if (visible(document.getElementById(PESTANAS[k].id))) activa = k;
  let sub = false;
  document.querySelectorAll(".pantalla.sub").forEach((p) => {
    if (p.id === "drawer" ? p.classList.contains("active") : visible(p)) sub = true;
  });
  document.body.classList.toggle("sin-nav", sub);
  document.body.classList.toggle("en-cobrar", activa === "cobrar" && !sub);
  document.querySelectorAll("#navInferior [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === activa));
}

(function vigilarPantallas() {
  const obs = new MutationObserver(() => actualizarNav());
  document.querySelectorAll(".pantalla").forEach((p) => obs.observe(p, { attributes: true, attributeFilter: ["style", "class"] }));
  actualizarNav();
})();

/* ---- Deslizar desde el borde izquierdo: panel de estados de la jornada ---- */
(function deslizarEstados() {
  const borde = document.getElementById("bordeEstado");
  if (!borde) return;
  let x0 = null, y0 = null;
  borde.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
  borde.addEventListener("touchmove", (e) => {
    if (x0 === null) return;
    const t = e.touches[0];
    if (t.clientX - x0 > 40 && Math.abs(t.clientY - y0) < 60) { x0 = null; try { abrirMenuEstado(); } catch (er) {} }
  }, { passive: true });
  borde.addEventListener("touchend", () => { x0 = null; });
})();

/* ---- Si la pantalla de carga se queda atascada, se ofrece el diseño anterior ---- */
setTimeout(() => {
  const s = document.getElementById("splash"), b = document.getElementById("splashAnterior");
  if (s && b && !s.classList.contains("oculto")) b.hidden = false;
}, 15000);

/* ---- Lo de Cobrar no se esconde detrás de la hoja de abajo ---- */
(function altoHoja() {
  const h = document.getElementById("cobrarHoja");
  if (!h || typeof ResizeObserver === "undefined") return;
  new ResizeObserver(() => document.documentElement.style.setProperty("--hoja-h", h.offsetHeight + "px")).observe(h);
})();
