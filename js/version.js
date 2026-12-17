// Número de versión = cantidad de cambios (commits) en GitHub desde el primero.
// Se sube en cada cambio.
const APP_VERSION = 431;
document.addEventListener("DOMContentLoaded", () => {
  const el = document.getElementById("appVersion");
  if (el) el.textContent = "v" + APP_VERSION;
});
