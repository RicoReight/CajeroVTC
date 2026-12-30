// js/sync.js
const esPC = window.location.hostname.match(/^\d+\.\d+\.\d+\.\d+$/) !== null;

if (esPC) {
  console.log("💻 Modo PC detectado. Sincronización activa.");
  document.body.classList.add('modo-desktop');

  // Inyectar CSS para que no se solape
  const style = document.createElement('style');
  style.innerHTML = `
    body.modo-desktop:has(#diasPantalla[style*="display: block"]) .app { display: none !important; }
    body.modo-desktop #diasPantalla { background: var(--bg) !important; }
  `;
  document.head.appendChild(style);

  const apiSyncUrl = `http://${window.location.hostname}:8080/sync`;
  const apiGetDataUrl = `http://${window.location.hostname}:8080/get-all-data`;

  // Función para abrir el calendario al entrar
  function abrirCalendarioPC() {
    const app = document.querySelector('.app');
    if (app) app.style.display = 'none';
    if (typeof abrirDiasPantalla === 'function') abrirDiasPantalla();
  }

  // Claves de cada aparato (pestaña abierta, versión vista, debug, avisos ya mostrados, GPS…):
  // no se mandan al móvil ni se cogen de él. Si se sincronizan, PC y móvil se las pisan
  // y el PC se recarga sin parar ("Sincronizando con el móvil…" todo el rato).
  const SOLO_ESTE_APARATO = /^uberCambio(DrawerTab|UltimaVersionVista|Debug|Diseno|ModoEdicion|HistorialRutasAbierto|PidioAlarmas|Geo\w*|Notificado\w*|UltimoAviso\w*|Aviso\w*Mostrado\w*)$/;
  // Datos que se ven en el PC: si cambian en el móvil, se recarga para enseñarlos.
  // El resto (estado en vivo, tiempos, GPS, recorridos…) se guarda sin recargar.
  const RECARGAR_SI_CAMBIA = /^uberCambio(Festivos|DiasPersonales|VacacionesAsignadas|DiasNoTrabajados|VacDescontadasAnterior|MiTurnoInicio|MiFlota|Stock|Hucha|Tips|Pines|Topes|Reserva|Cierres|Cambios|HistorialJornadas|HistorialOps|HistoricoResets|IdEmpleado|EventosManuales|ZonasExcluidas)$/;

  /** Copia lo que trae el móvil. Devuelve true si cambió algo que obliga a recargar. */
  function aplicarDatosMovil(datos){
    let recargar = false;
    for (const key in datos) {
      if (SOLO_ESTE_APARATO.test(key)) continue;
      if (localStorage.getItem(key) !== datos[key]) {
        localStorage.setItem(key, datos[key]);
        if (RECARGAR_SI_CAMBIA.test(key)) recargar = true;
      }
    }
    return recargar;
  }

  // Freno: si se recarga más de 3 veces en 30 s, deja de recargar solo y avisa con un botón
  function puedeRecargar(){
    let r = [];
    try { r = JSON.parse(sessionStorage.getItem("pcRecargas") || "[]"); } catch(e){}
    const ahora = Date.now();
    r = r.filter(t => ahora - t < 30000);
    if (r.length >= 3) return false;
    r.push(ahora); sessionStorage.setItem("pcRecargas", JSON.stringify(r));
    return true;
  }
  function avisoCambiosMovil(){
    if (document.getElementById("pcAvisoCambios")) return;
    const b = document.createElement("button");
    b.id = "pcAvisoCambios"; b.type = "button";
    b.style.cssText = "position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:999998;padding:10px 18px;border-radius:999px;border:1px solid #2ee59d;background:#0f1a15;color:#2ee59d;font:700 14px sans-serif;cursor:pointer";
    b.textContent = "Hay cambios del móvil · Actualizar";
    b.onclick = () => { sessionStorage.removeItem("pcRecargas"); location.reload(); };
    document.body.appendChild(b);
  }
  // No recargar mientras escribes o tienes una ventana abierta: se espera al siguiente aviso
  const ocupadoEnPC = () => !!document.querySelector(".ventana") || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  let pendienteRecargar = false;
  function recargarSiToca(){
    if (!pendienteRecargar || ocupadoEnPC()) return;
    if (puedeRecargar()) location.reload(); else avisoCambiosMovil();
  }

  // 1. Descargar datos al entrar
  const loader = document.createElement('div');
  loader.style.cssText = "position:fixed;inset:0;background:#0b0f14;z-index:999999;display:flex;justify-content:center;align-items:center;color:#4ade80;font-family:sans-serif;font-size:20px;";
  loader.innerHTML = "Sincronizando con el móvil…";
  document.body.appendChild(loader);

  fetch(apiGetDataUrl)
    .then(res => res.json())
    .then(datos => {
      if (aplicarDatosMovil(datos) && puedeRecargar()) {
        location.reload();
      } else {
        loader.remove();
        abrirCalendarioPC();
      }
    })
    .catch(e => {
      console.error("Error al conectar:", e);
      loader.innerHTML = "<span style='color:#ff5c5c;'>Sin conexión con el móvil. ¿Modo Web activo?</span>";
    });

  // 2. Enviar cambios al móvil (menos lo que es solo de este aparato)
  const guardarOriginal = safeStorage.set;
  safeStorage.set = function(k, v) {
    guardarOriginal.call(safeStorage, k, v);
    if (SOLO_ESTE_APARATO.test(k)) return;
    console.log("📤 Enviando al móvil:", k);
    fetch(apiSyncUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: k, value: v })
    }).catch(e => console.warn("❌ Error al enviar:", e));
  };

  // 3. Recibir cambios en vivo (cada 3s)
  setInterval(() => {
    fetch(apiGetDataUrl)
      .then(res => res.json())
      .then(datos => {
        if (aplicarDatosMovil(datos)) {
          console.log("🔄 Cambios detectados desde el móvil.");
          pendienteRecargar = true;
        }
        recargarSiToca();
      }).catch(e => {}); 
  }, 3000);
}
