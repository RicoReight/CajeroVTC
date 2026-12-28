/* ==================== ACTUALIZACIONES ====================
   La app carga el código desde GitHub. Para que una versión nueva no entre a mitad
   de jornada (p. ej. si Android cierra la app y la vuelves a abrir), el service
   worker (sw.js) sirve la copia guardada mientras estás en jornada.
   Este archivo:
   - Le dice al service worker si estás en jornada (coche asignado y jornada no apagada).
   - Comprueba si en GitHub hay una versión más nueva y lo muestra al final del menú de
     herramientas, con un botón para actualizar ya si quieres.
   ========================================================== */

let versionNuevaDisponible = null;
let __modoJornadaEnviado = null;

function enJornadaParaActualizar() {
  try {
    return typeof estadoApp !== 'undefined' && estadoApp !== 'offline'
        && typeof cocheActual !== 'undefined' && !!cocheActual;
  } catch (e) { return false; }
}

function enviarAlServiceWorker(msg) {
  if (!('serviceWorker' in navigator)) return Promise.resolve();
  return navigator.serviceWorker.ready.then(reg => {
    const sw = navigator.serviceWorker.controller || reg.active;
    if (sw) sw.postMessage(msg);
  }).catch(() => {});
}

/** Avisa al service worker si ha cambiado lo de estar en jornada (o siempre, con forzar). */
function avisarSWJornada(forzar) {
  const activa = enJornadaParaActualizar();
  if (!forzar && activa === __modoJornadaEnviado) return;
  __modoJornadaEnviado = activa;
  enviarAlServiceWorker({ tipo: 'jornada', activa });
  pintarVersion();
}

async function comprobarVersionNueva() {
  // Copia del diseño anterior: no busca versiones (la nueva es el diseño nuevo)
  return null;
  try {
    const r = await fetch('js/version.js?comprobar=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return null;
    const m = (await r.text()).match(/APP_VERSION\s*=\s*(\d+)/);
    if (!m) return null;
    const v = parseInt(m[1], 10);
    versionNuevaDisponible = v > APP_VERSION ? v : null;
    pintarVersion();
    return v;
  } catch (e) { return null; }
}

function pintarVersion() {
  const el = document.getElementById('appVersion');
  if (!el || typeof APP_VERSION === 'undefined') return;
  let html = 'Gestor VTC · v' + APP_VERSION;
  if (versionNuevaDisponible) {
    const enJornada = enJornadaParaActualizar();
    html += `<div style="margin-top:8px;font-size:12px;color:#fbbf24;font-weight:700">🆕 Versión v${versionNuevaDisponible} disponible${enJornada ? ' · entrará al acabar la jornada' : ' · reabre la app'}</div>
      <button type="button" onclick="actualizarAhora()" style="margin-top:6px;background:#0891b2;color:#fff;border:none;border-radius:8px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer">⬇️ Actualizar ahora</button>`;
  }
  el.innerHTML = html;
}

/** Carga ya la versión nueva (aunque estés en jornada). Los datos no se tocan. */
async function actualizarAhora() {
  __modoJornadaEnviado = false;
  await enviarAlServiceWorker({ tipo: 'jornada', activa: false });
  setTimeout(() => location.reload(), 400);
}

window.addEventListener('load', () => {
  pintarVersion();
  avisarSWJornada(true);
  setTimeout(comprobarVersionNueva, 4000);
  setInterval(() => avisarSWJornada(false), 30000);
  setInterval(comprobarVersionNueva, 30 * 60 * 1000);
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { avisarSWJornada(true); comprobarVersionNueva(); }
});
