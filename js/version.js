// Número de versión = cantidad de cambios (commits) en GitHub desde el primero.
// Se sube en cada cambio.
const APP_VERSION = 442;
document.addEventListener("DOMContentLoaded", () => {
  const el = document.getElementById("appVersion");
  if (el) el.textContent = "Gestor VTC · v" + APP_VERSION;
});
