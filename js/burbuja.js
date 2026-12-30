// js/burbuja.js — Globito flotante al minimizar (como Uber).
// Lo dibuja el APK (AndroidBurbuja). Aquí solo se le manda el color del estado y si hay jornada,
// y se gestiona el ajuste en Sistema. Si el APK es antiguo (sin AndroidBurbuja), no hace nada.
(function () {
  const COLORES = { libre: "#2ee59d", ocupado: "#ff5c5c", incidencia: "#ffb340", descanso: "#b07cff", fuera: "#6b7787" };
  let ultimo = "";

  function hayBurbuja() { return typeof window.AndroidBurbuja !== "undefined"; }

  function enviarEstado() {
    if (!hayBurbuja()) return;
    try {
      // "Siempre": sale al minimizar aunque no haya jornada (para probarlo)
      const siempre = safeStorage.get("uberCambioBurbujaSiempre") === "1";
      const jornada = siempre || ((typeof jornadaEnMarcha === "function") && jornadaEnMarcha());
      const color = COLORES[(typeof estadoApp !== "undefined") ? estadoApp : ""] || "#6b7787";
      const clave = color + "|" + jornada;
      if (clave === ultimo) return;
      ultimo = clave;
      window.AndroidBurbuja.setEstado(color, !!jornada);
    } catch (e) {}
  }

  window.pintarAjusteBurbuja = function () {
    const btn = document.getElementById("btnBurbujaToggle"), sub = document.getElementById("burbujaSub");
    if (!btn || !sub) return;
    // Solo se ve dentro de la app con el APK nuevo (en el PC o con el APK antiguo no aparece)
    const fila = btn.closest(".it"); if (fila) fila.style.display = hayBurbuja() ? "" : "none";
    if (!hayBurbuja()) { pintarFilaJornada(false); return; }
    btn.disabled = false;
    let permiso = false, activa = true;
    try { permiso = window.AndroidBurbuja.tienePermiso(); activa = window.AndroidBurbuja.activada(); } catch (e) {}
    if (!permiso) { btn.textContent = "Dar permiso"; btn.classList.remove("on"); sub.textContent = "Falta el permiso de mostrar sobre otras apps"; pintarFilaJornada(false); return; }
    btn.textContent = activa ? "ON" : "OFF"; btn.classList.toggle("on", activa);
    sub.textContent = "Al minimizar la app sale encima de las demás";
    pintarFilaJornada(activa);
  };

  // Segundo interruptor: solo con la jornada en marcha (ON) o siempre al minimizar (OFF)
  function pintarFilaJornada(visible) {
    const fila = document.getElementById("filaBurbujaJornada"), b = document.getElementById("btnBurbujaJornada");
    if (!fila || !b) return;
    fila.style.display = visible ? "" : "none";
    const soloJornada = safeStorage.get("uberCambioBurbujaSiempre") !== "1";
    b.textContent = soloJornada ? "ON" : "OFF"; b.classList.toggle("on", soloJornada);
  }

  window.toggleBurbujaSiempre = function () {
    const siempre = safeStorage.get("uberCambioBurbujaSiempre") === "1";
    safeStorage.set("uberCambioBurbujaSiempre", siempre ? "0" : "1");
    ultimo = ""; enviarEstado(); pintarAjusteBurbuja();
  };

  window.toggleBurbuja = function () {
    if (!hayBurbuja()) return;
    try {
      if (!window.AndroidBurbuja.tienePermiso()) { window.AndroidBurbuja.pedirPermiso(); return; }
      window.AndroidBurbuja.setActivada(!window.AndroidBurbuja.activada());
      ultimo = ""; enviarEstado();
    } catch (e) {}
    pintarAjusteBurbuja();
  };

  document.addEventListener("DOMContentLoaded", () => { pintarAjusteBurbuja(); enviarEstado(); });
  // Al volver de los ajustes de Android (permiso) se repinta; al irse, se manda el estado al momento
  document.addEventListener("visibilitychange", () => { if (document.hidden) { ultimo = ""; enviarEstado(); } else pintarAjusteBurbuja(); });
  setInterval(enviarEstado, 2000);
})();
