/* ==================== ESTADO DE LA JORNADA Y MÉTRICAS ==================== */

// Estados: 'fuera', 'libre', 'ocupado', 'incidencia', 'descanso'
let estadoApp = safeStorage.get("uberCambioEstadoApp") || "fuera"; 
let tiempoInicioEstado = parseInt(safeStorage.get("uberCambioTiempoInicioEstado")) || Date.now();

// Variables de tiempo diario
let notificadoFinJornada = safeStorage.get("uberCambioNotificadoFinJornada") === "1";
let fechaJornadaActual = fechaLocalStr();
let segundosLibreHoy = parseInt(safeStorage.get("uberCambioTiempoLibre_" + fechaJornadaActual)) || 0;
let segundosOcupadoHoy = parseInt(safeStorage.get("uberCambioTiempoOcupado_" + fechaJornadaActual)) || 0;
let segundosIncidenciaHoy = parseInt(safeStorage.get("uberCambioTiempoIncidencia_" + fechaJornadaActual)) || 0;
let segundosDescansoHoy = parseInt(safeStorage.get("uberCambioTiempoDescanso_" + fechaJornadaActual)) || 0;
let segundosFueraHoy = parseInt(safeStorage.get("uberCambioTiempoFuera_" + fechaJornadaActual)) || 0;

// Variables para los avisos de 6h y 30m
let tiempoInicioTramoContinuo = parseInt(safeStorage.get("uberCambioTramoContinuoStart")) || Date.now();

// Descanso obligatorio: 30 min tras 6 h de trabajo efectivo (Libre + Ocupado).
const DESCANSO_MINIMO_SEG = 30 * 60;
const DESCANSO_TOLERANCIA_SEG = 30;   // salir unos segundos antes de los 30 min también vale
// Descanso acumulado desde el último descanso completo (se puede partir en varios tramos)
function descansoBaseHoy() {
  return parseInt(safeStorage.get("uberCambioDescansoTrasUltimoCompleto_" + fechaLocalStr())) || 0;
}
function descansoAcumuladoSeg(segsTramoActual) {
  return Math.max(0, segundosDescansoHoy + (segsTramoActual || 0) - descansoBaseHoy());
}
// Tiempo efectivo que llevabas al acabar el último descanso válido de hoy (0 si no has descansado).
function efectivoAlUltimoDescanso() {
  return parseInt(safeStorage.get("uberCambioEfectivoTrasDescanso_" + fechaLocalStr())) || 0;
}
let notificado6h = safeStorage.get("uberCambioNotificado6h") === "1";
let notificadoDescanso30m = safeStorage.get("uberCambioNotificadoDescanso30m") === "1";

// Los contadores guardados (uberCambioTiempoX_fecha) solo llevan el tiempo de los
// estados ya terminados. El tramo en curso se calcula siempre desde tiempoInicioEstado,
// así que al reabrir la app no hay que sumar nada (antes se sumaba dos veces y el
// reloj volvía a 00:00). Solo si el tramo viene de otro día lo cortamos a medianoche.
if (estadoApp !== 'offline') {
  const medianocheHoy = new Date(); medianocheHoy.setHours(0,0,0,0);
  if (tiempoInicioEstado < medianocheHoy.getTime()) {
    tiempoInicioEstado = medianocheHoy.getTime();
    safeStorage.set("uberCambioTiempoInicioEstado", tiempoInicioEstado.toString());
  }
}


/* ==================== NOTIFICACIONES NATIVAS CON BOTONES ==================== */
async function lanzarNotificacionJornada(title, body, actions = []) {
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
    const LN = Cap.Plugins.LocalNotifications;
    
    const notif = {
      id: new Date().getTime() % 100000,
      title: title,
      body: body,
      channelId: 'recordatorios-alta',
      smallIcon: 'ic_stat_icon_config_sample',
      schedule: { at: new Date(Date.now() + 1000) }
    };

    if(actions && actions.length > 0) {
      notif.actions = actions;
    }

    await LN.schedule({ notifications: [notif] });
  } catch(e) { console.warn('Error notificacion jornada:', e); }
}

// Escuchar cuando el usuario pulsa un botón de la notificación
try {
  const Cap = window.Capacitor;
  if (Cap && Cap.Plugins && Cap.Plugins.LocalNotifications) {
    Cap.Plugins.LocalNotifications.addListener('localNotificationActionPerformed', (notification) => {
      if (notification.actionId === 'libre') {
        cambiarEstadoApp('libre');
        if(typeof mostrarToast === 'function') mostrarToast("🟢 Estado cambiado desde notificación: LIBRE");
      } else if (notification.actionId === 'fuera') {
        cambiarEstadoApp('fuera');
        if(typeof mostrarToast === 'function') mostrarToast("⚫ Estado cambiado desde notificación: FUERA APP");
      }
    });
  }
} catch(e) { console.warn("Listener de notificaciones no disponible", e); }

/* ==================== CONTROL DE ESTADOS ==================== */

function abrirMenuEstado() {
  let drawer = document.getElementById("drawerEstado");
  let overlay = document.getElementById("overlayEstado");

  if (!drawer) {
    overlay = document.createElement("div");
    overlay.id = "overlayEstado";
    overlay.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:99998;display:none;opacity:0;transition:opacity 0.3s;";
    overlay.onclick = cerrarMenuEstado;
    document.body.appendChild(overlay);

    drawer = document.createElement("div");
    drawer.id = "drawerEstado";
    drawer.style.cssText = "position:fixed;top:0;left:0;bottom:0;width:85%;max-width:340px;background:#1e293b;z-index:99999;transform:translateX(-100%);transition:transform 0.3s ease-in-out;display:flex;flex-direction:column;box-shadow:2px 0 10px rgba(0,0,0,0.5);";
    document.body.appendChild(drawer);
  }

  let sLibre = segundosLibreHoy, sOcupado = segundosOcupadoHoy, sIncidencia = segundosIncidenciaHoy, sDescanso = segundosDescansoHoy, sFuera = segundosFueraHoy;
  const segsActuales = Math.floor((Date.now() - tiempoInicioEstado) / 1000);
  
  if (estadoApp === 'libre') sLibre += segsActuales;
  if (estadoApp === 'ocupado') sOcupado += segsActuales;
  if (estadoApp === 'incidencia') sIncidencia += segsActuales;
  if (estadoApp === 'descanso') sDescanso += segsActuales;
  if (estadoApp === 'fuera') sFuera += segsActuales;

  const formatT = (totalSegs) => {
    const h = Math.floor(totalSegs / 3600);
    const m = Math.floor((totalSegs % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const horasApp = sLibre + sOcupado;
  const jornadaTotal = horasApp + sIncidencia + sFuera;

  const gpsOn = (typeof geoActivo !== 'undefined' && geoActivo);
  const btnIniciarStyle = gpsOn 
    ? "background:#1e293b; color:#475569; border:1px solid #334155; cursor:not-allowed;"
    : "background:linear-gradient(135deg,#10b981,#059669); color:#fff; border:none; cursor:pointer; box-shadow:0 4px 10px rgba(16,185,129,0.3);";
  const btnDetenerStyle = gpsOn 
    ? "background:linear-gradient(135deg,#7f1d1d,#991b1b); color:#fca5a5; border:1px solid #ef4444; cursor:pointer;"
    : "background:#1e293b; color:#475569; border:1px solid #334155; cursor:not-allowed;";

  drawer.innerHTML = `
    <div style="padding:20px; border-bottom:1px solid #334155; display:flex; justify-content:space-between; align-items:center; background:#0f172a;">
      <div style="font-size:16px;font-weight:900;color:#fff;">ESTADO DE LA JORNADA</div>
      <button onclick="cerrarMenuEstado()" style="background:none;border:none;color:#94a3b8;font-size:24px;cursor:pointer;">✕</button>
    </div>
    
    <div style="padding:20px; overflow-y:auto; flex:1;">
      <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:12px; margin-bottom:20px;">
        <div style="font-size:11px; color:#94a3b8; font-weight:800; text-align:center; margin-bottom:8px;">RESUMEN DE HOY</div>
        
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#4ade80; font-weight:700;">🟢 Libre:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sLibre)}</span></div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#f87171; font-weight:700;">🔴 Ocupado:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sOcupado)}</span></div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#fbbf24; font-weight:700;">🟠 Incidencia:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sIncidencia)}</span></div>
        <div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span style="font-size:12px; color:#94a3b8; font-weight:700;">⚫ Fuera App:</span><span style="font-size:12px; color:#fff; font-weight:900;">${formatT(sFuera)}</span></div>

        <div style="display:flex; justify-content:space-between; border-top:1px solid #334155; padding-top:6px; margin-top:6px;">
          <span style="font-size:12px; color:#38bdf8; font-weight:800;">💼 Horas APP:</span>
          <span style="font-size:12px; color:#38bdf8; font-weight:900;">${formatT(horasApp)}</span>
        </div>
        <div style="display:flex; justify-content:space-between; margin-top:4px;">
          <span style="font-size:12px; color:#e2e8f0; font-weight:800;">⏱️ Total Jornada:</span>
          <span style="font-size:12px; color:#e2e8f0; font-weight:900;">${formatT(jornadaTotal)}</span>
        </div>
        
        <div style="display:flex; justify-content:space-between; margin-top:6px; padding-top:6px; border-top:1px dashed #334155;">
          <span style="font-size:12px; color:#c084fc; font-weight:800;">🟣 Descanso:</span>
          <span style="font-size:12px; color:#c084fc; font-weight:900;">${formatT(sDescanso)}</span>
        </div>
      </div>

      <div style="font-size:14px;font-weight:900;color:#fff;text-align:center;margin-bottom:12px;">CAMBIAR ESTADO</div>
      
      <button onclick="cambiarEstadoApp('libre')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#10b981;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(16,185,129,0.3);">🟢 LIBRE (APP ON)</button>
      <button onclick="cambiarEstadoApp('ocupado')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#ef4444;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(239,68,68,0.3);">🔴 OCUPADO (Cliente)</button>
      <button onclick="cambiarEstadoApp('incidencia')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#f59e0b;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(245,158,11,0.3);">🟠 INCIDENCIA (Repostar)</button>
      <button onclick="cambiarEstadoApp('descanso')" style="width:100%;padding:14px;margin-bottom:8px;border-radius:10px;border:none;background:#a855f7;color:#fff;font-weight:900;font-size:15px;cursor:pointer;box-shadow:0 4px 10px rgba(168,85,247,0.3);">🟣 DESCANSO (Pausa)</button>
      <button onclick="cambiarEstadoApp('fuera')" style="width:100%;padding:14px;margin-bottom:16px;border-radius:10px;border:none;background:#475569;color:#fff;font-weight:900;font-size:15px;cursor:pointer;">⚫ FUERA DE LA APP (Extras)</button>

      <div style="border-top: 1px solid #334155; padding-top: 16px; margin-top: 8px;">
        <div style="font-size:11px; color:#64748b; font-weight:800; text-align:center; margin-bottom:8px;">CONTROL DE RASTREO GPS</div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
          <button onclick="iniciarGeolocalizacion(); cerrarMenuEstado();" ${gpsOn ? 'disabled' : ''} style="width:100%; padding:12px; border-radius:10px; font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center; gap:6px; ${btnIniciarStyle}">▶ INICIAR</button>
          <button onclick="detenerGeolocalizacion(); cerrarMenuEstado();" ${!gpsOn ? 'disabled' : ''} style="width:100%; padding:12px; border-radius:10px; font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center; gap:6px; ${btnDetenerStyle}">⏹ DETENER</button>
        </div>
      </div>

      <div style="border-top: 1px solid #334155; padding-top: 16px; margin-top: 12px;">
        <button onclick="finalizarJornadaCompleta()" style="width:100%; padding:14px; border-radius:10px; border:none; background:linear-gradient(135deg,#dc2626,#991b1b); color:#fff; font-weight:900; font-size:15px; cursor:pointer; box-shadow:0 4px 10px rgba(220,38,38,0.4); display:flex; align-items:center; justify-content:center; gap:8px;">
          🏁 FINALIZAR JORNADA
        </button>
      </div>

    </div>
  `;

  overlay.style.display = "block";
  setTimeout(() => { overlay.style.opacity = "1"; drawer.style.transform = "translateX(0)"; }, 10);
}

function cerrarMenuEstado() {
  const drawer = document.getElementById("drawerEstado");
  const overlay = document.getElementById("overlayEstado");
  if (drawer && overlay) {
    drawer.style.transform = "translateX(-100%)";
    overlay.style.opacity = "0";
    setTimeout(() => { overlay.style.display = "none"; }, 300);
  }
}

function calcularDistanciaAproxMetros(lat1, lon1, lat2, lon2) {
  const R = 6371e3; 
  const phi1 = lat1 * Math.PI/180;
  const phi2 = lat2 * Math.PI/180;
  const deltaPhi = (lat2-lat1) * Math.PI/180;
  const deltaLambda = (lon2-lon1) * Math.PI/180;
  const a = Math.sin(deltaPhi/2) * Math.sin(deltaPhi/2) + Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda/2) * Math.sin(deltaLambda/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; 
}

function contarViajesDia(fechaStr) {
  return parseInt(safeStorage.get("uberCambioViajes_" + fechaStr)) || 0;
}

async function programarAvisoDescanso() {
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
    const LN = Cap.Plugins.LocalNotifications;
    
    // 1. Cancelamos cualquier aviso de descanso anterior
    const pending = await LN.getPending();
    const aBorrar = pending.notifications.filter(n => n.id === 800001);
    if(aBorrar.length > 0) await LN.cancel({ notifications: aBorrar });

    // 2. Programamos el nuevo aviso a los 30 minutos exactos (30 * 60 * 1000)
    // (si ya habías descansado un rato, solo lo que falta hasta 30 min)
    const yaDescansado = descansoAcumuladoSeg(0);
    const faltaSeg = Math.max(60, DESCANSO_MINIMO_SEG - yaDescansado);
    const fechaAviso = new Date(Date.now() + (faltaSeg * 1000)); 
    
    await LN.schedule({
      notifications: [{
        id: 800001,
        title: "☕ Descanso Completado",
        body: "Has descansado 30 minutos. ¡Recuerda volver a activar la APP!",
        channelId: 'recordatorios-alta',
        schedule: { at: fechaAviso, allowWhileIdle: true },
        actions: [
          { id: 'libre', title: '🟢 Volver a trabajar' },
          { id: 'fuera', title: '⚫ Fuera APP' }
        ]
      }]
    });
    console.log("⏰ Aviso de descanso programado para dentro de 30 min");
  } catch(e) { console.warn("Error programando aviso descanso", e); }
}

async function cancelarAvisoDescanso() {
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
    const LN = Cap.Plugins.LocalNotifications;
    const pending = await LN.getPending();
    const aBorrar = pending.notifications.filter(n => n.id === 800001);
    if(aBorrar.length > 0) await LN.cancel({ notifications: aBorrar });
    console.log("🛑 Aviso de descanso cancelado");
  } catch(e) {}
}

async function programarAvisosNativosJornada() {
  try {
    const Cap = window.Capacitor;
    if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
    const LN = Cap.Plugins.LocalNotifications;
    
    // 1. CANCELAR CUALQUIER AVISO ANTERIOR DE JORNADA
    const pending = await LN.getPending();
    // (menos el de "Descanso completado", que va por su cuenta)
    const aBorrar = pending.notifications.filter(n => n.id >= 800000 && n.id < 900000 && n.id !== 800001);
    if(aBorrar.length > 0) await LN.cancel({ notifications: aBorrar });

    // Solo se avisa en Libre u Ocupado. En Incidencia, Descanso o Fuera no sale nada
    // (y como esto se vuelve a programar en cada cambio de estado, el aviso siempre
    // corresponde al estado en el que estás cuando llega la hora).
    if(estadoApp !== 'libre' && estadoApp !== 'ocupado') return;

    const ahora = Date.now();
    const segsActuales = Math.floor((ahora - tiempoInicioEstado) / 1000);
    
    let sLibre = segundosLibreHoy;
    let sOcupado = segundosOcupadoHoy;
    let sIncidencia = segundosIncidenciaHoy;
    let sFuera = segundosFueraHoy;
    
    if (estadoApp === 'libre') sLibre += segsActuales;
    if (estadoApp === 'ocupado') sOcupado += segsActuales;
    if (estadoApp === 'incidencia') sIncidencia += segsActuales;
    if (estadoApp === 'fuera') sFuera += segsActuales;
    
    const tiempoEfectivoHoy = sLibre + sOcupado;
    const tiempoTotalJornada = tiempoEfectivoHoy + sIncidencia + sFuera;

    const notificacionesAProgramar = [];

    // --- A) AVISO DE 6 HORAS (15 min antes = 5h 45m) ---
    const objetivo6h = 20700; 
    const restante6h = objetivo6h - (tiempoEfectivoHoy - efectivoAlUltimoDescanso());
    
    if (restante6h > 0 && !notificado6h) {
      notificacionesAProgramar.push({
        id: 800002,
        title: "⚠️ Descanso Obligatorio",
        body: "Te quedan 15 minutos para llegar a las 6 horas. Recuerda activar el modo Descanso.",
        channelId: 'recordatorios-alta',
        schedule: { at: new Date(ahora + (restante6h * 1000)), allowWhileIdle: true },
        actions: [{ id: 'libre', title: '🟢 Modo Libre' }]
      });
    }

    // --- B) AVISO DE FIN DE JORNADA ---
    const horaAvisoStr = safeStorage.get("uberCambioAvisoFinJornada") || "06:30";
    const [hhAviso, mmAviso] = horaAvisoStr.split(":").map(Number);
    const segundosAvisoFin = (hhAviso * 3600) + (mmAviso * 60);
    
    // Aviso 15 min antes de la hora de plegar configurada
    const restanteFin = (segundosAvisoFin - 15 * 60) - tiempoTotalJornada;

    if (restanteFin > 0) {
      const enViaje = (estadoApp === 'ocupado');
      notificacionesAProgramar.push({
        id: 800003,
        title: enViaje ? "⏰ Último viaje" : "⏰ Te quedan 15 min para plegar",
        body: enViaje
          ? "Recuerda que después de este viaje se te acaba el turno."
          : "Te quedan 15 minutos para plegar. Ve pensando en cerrar el día.",
        channelId: 'recordatorios-alta',
        schedule: { at: new Date(ahora + (restanteFin * 1000)), allowWhileIdle: true }
      });
    }

    if (notificacionesAProgramar.length > 0) {
      await LN.schedule({ notifications: notificacionesAProgramar });
      console.log("⏰ Notificaciones programadas correctamente");
    }
  } catch(e) { console.warn("Error programando avisos nativos", e); }
}
function cambiarEstadoApp(nuevoEstado) {
  cerrarMenuEstado();
  const hoy = fechaLocalStr();
  
  if(estadoApp === nuevoEstado) {
    if (nuevoEstado === 'ocupado') {
      let viajesHoy = parseInt(safeStorage.get("uberCambioViajes_" + hoy)) || 0;
      safeStorage.set("uberCambioViajes_" + hoy, (viajesHoy + 1).toString());
      mostrarToast("🔄 Nuevo cliente en el mismo sitio");
      if (typeof ultimaPosicion !== 'undefined' && ultimaPosicion) {
        let marcadores = {};
        try { marcadores = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}"); } catch(e){}
        if(!marcadores[hoy]) marcadores[hoy] = [];
        marcadores[hoy].push({ lat: ultimaPosicion.lat, lon: ultimaPosicion.lon, tipo: 'A', time: Date.now() });
        safeStorage.set("uberCambioMarcadoresViajes", JSON.stringify(marcadores));
      }
      if(typeof renderResumenJornada === 'function') renderResumenJornada();
      if(typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
    }
    return; 
  }

  if(typeof ultimaPosicion !== 'undefined' && ultimaPosicion) {
    let marcadores = {};
    try { marcadores = JSON.parse(safeStorage.get("uberCambioMarcadoresViajes") || "{}"); } catch(e){}
    if(!marcadores[hoy]) marcadores[hoy] = [];
    if (nuevoEstado === 'ocupado' && estadoApp !== 'ocupado') {
      // Tiempo que has estado en Libre esperando este viaje (para el ratio de las zonas calientes)
      const esperaSeg = (estadoApp === 'libre') ? Math.floor((Date.now() - tiempoInicioEstado) / 1000) : null;
      const esperaValida = (esperaSeg !== null && esperaSeg >= 0 && esperaSeg <= 3 * 3600) ? esperaSeg : null;
      // Metros recorridos en Libre hasta coger el viaje (según el recorrido GPS de hoy)
      let metrosLibre = null;
      if (esperaValida !== null && typeof obtenerRecorrido === 'function') {
        try {
          const pts = obtenerRecorrido(hoy).filter(pt => pt.time >= tiempoInicioEstado);
          pts.push({ lat: ultimaPosicion.lat, lon: ultimaPosicion.lon });
          let m = 0;
          for (let k = 1; k < pts.length; k++) m += calcularDistanciaAproxMetros(pts[k-1].lat, pts[k-1].lon, pts[k].lat, pts[k].lon);
          metrosLibre = Math.round(m);
        } catch(e) { metrosLibre = null; }
      }
      let esMismoSitio = false;
      if (marcadores[hoy].length > 0) {
        const ultimo = marcadores[hoy][marcadores[hoy].length - 1];
        if (ultimo.tipo === 'B') {
          const dist = calcularDistanciaAproxMetros(ultimaPosicion.lat, ultimaPosicion.lon, ultimo.lat, ultimo.lon);
          if (dist < 50) esMismoSitio = true; 
        }
      }
      if (esMismoSitio) {
        marcadores[hoy][marcadores[hoy].length - 1].tipo = 'A';
        marcadores[hoy][marcadores[hoy].length - 1].time = Date.now(); 
        if (esperaValida !== null) marcadores[hoy][marcadores[hoy].length - 1].espera = esperaValida;
        if (metrosLibre !== null) marcadores[hoy][marcadores[hoy].length - 1].metrosLibre = metrosLibre;
        mostrarToast("📍 Mismo punto: Unificando recogida");
      } else {
        const nuevoA = { lat: ultimaPosicion.lat, lon: ultimaPosicion.lon, tipo: 'A', time: Date.now() };
        if (esperaValida !== null) nuevoA.espera = esperaValida;
        if (metrosLibre !== null) nuevoA.metrosLibre = metrosLibre;
        marcadores[hoy].push(nuevoA);
      }
      safeStorage.set("uberCambioMarcadoresViajes", JSON.stringify(marcadores));
    }
    if (estadoApp === 'ocupado' && nuevoEstado !== 'ocupado') {
      marcadores[hoy].push({ lat: ultimaPosicion.lat, lon: ultimaPosicion.lon, tipo: 'B', time: Date.now() });
      safeStorage.set("uberCambioMarcadoresViajes", JSON.stringify(marcadores));
    }
    if (estadoApp === 'descanso' && nuevoEstado !== 'descanso') {
      marcadores[hoy].push({ lat: ultimaPosicion.lat, lon: ultimaPosicion.lon, tipo: 'D', time: Date.now() });
      safeStorage.set("uberCambioMarcadoresViajes", JSON.stringify(marcadores));
    }
    if (estadoApp === 'incidencia' && nuevoEstado !== 'incidencia') {
      const duracion = Math.floor((Date.now() - tiempoInicioEstado) / 1000);
      if (duracion >= 600) { 
        marcadores[hoy].push({ lat: ultimaPosicion.lat, lon: ultimaPosicion.lon, tipo: 'I', time: Date.now() });
        safeStorage.set("uberCambioMarcadoresViajes", JSON.stringify(marcadores));
      }
    }
  }

  // 👇 SUMA DE VIAJES INDEPENDIENTE DEL GPS 👇
  if (nuevoEstado === 'ocupado' && estadoApp !== 'ocupado') {
    let viajesHoy = parseInt(safeStorage.get("uberCambioViajes_" + hoy)) || 0;
    safeStorage.set("uberCambioViajes_" + hoy, (viajesHoy + 1).toString());
  }

  const ahora = Date.now();
  const segundosTranscurridos = Math.floor((ahora - tiempoInicioEstado) / 1000);
  
  if (estadoApp === 'libre') segundosLibreHoy += segundosTranscurridos;
  if (estadoApp === 'ocupado') segundosOcupadoHoy += segundosTranscurridos;
  if (estadoApp === 'incidencia') segundosIncidenciaHoy += segundosTranscurridos;
  if (estadoApp === 'descanso') segundosDescansoHoy += segundosTranscurridos;
  if (estadoApp === 'fuera') segundosFueraHoy += segundosTranscurridos;

  // Al terminar un descanso de 30 min (o más) se empieza a contar de nuevo hacia las 6 h:
  // guardamos cuánto tiempo efectivo (Libre + Ocupado) llevabas en ese momento.
  // (segundosDescansoHoy ya incluye este tramo; los tramos cortos se van sumando)
  if (estadoApp === 'descanso' && nuevoEstado !== 'descanso' && descansoAcumuladoSeg(0) >= DESCANSO_MINIMO_SEG - DESCANSO_TOLERANCIA_SEG) {
    safeStorage.set("uberCambioEfectivoTrasDescanso_" + hoy, String(segundosLibreHoy + segundosOcupadoHoy));
    safeStorage.set("uberCambioDescansoTrasUltimoCompleto_" + hoy, String(segundosDescansoHoy));
    if (typeof mostrarToast === 'function') mostrarToast("✅ Descanso hecho: la cuenta de 6 h vuelve a empezar");
  }

  // Registro de los últimos cambios de estado (para revisar fallos de contadores)
  try {
    const log = JSON.parse(safeStorage.get("uberCambioLogEstados") || "[]");
    log.push({ t: ahora, de: estadoApp, a: nuevoEstado, tramo: segundosTranscurridos, desc: segundosDescansoHoy, efec: segundosLibreHoy + segundosOcupadoHoy, base: efectivoAlUltimoDescanso() });
    safeStorage.set("uberCambioLogEstados", JSON.stringify(log.slice(-150)));
  } catch(e) {}

  safeStorage.set("uberCambioTiempoLibre_" + hoy, segundosLibreHoy);
  safeStorage.set("uberCambioTiempoOcupado_" + hoy, segundosOcupadoHoy);
  safeStorage.set("uberCambioTiempoIncidencia_" + hoy, segundosIncidenciaHoy);
  safeStorage.set("uberCambioTiempoDescanso_" + hoy, segundosDescansoHoy);
  safeStorage.set("uberCambioTiempoFuera_" + hoy, segundosFueraHoy);

  if (nuevoEstado === 'descanso') {
    programarAvisoDescanso(); 
  } else if (estadoApp === 'descanso' && nuevoEstado !== 'descanso') {
    cancelarAvisoDescanso();  
  }
  if (nuevoEstado === 'descanso') {
    tiempoInicioTramoContinuo = Date.now();
    notificado6h = false;
  } else if (nuevoEstado === 'offline' || nuevoEstado === 'fuera') {
    tiempoInicioTramoContinuo = Date.now();
    notificado6h = false;
  } else if (nuevoEstado === 'libre' || nuevoEstado === 'ocupado') {
    if (estadoApp === 'descanso' || estadoApp === 'offline' || estadoApp === 'fuera') {
      tiempoInicioTramoContinuo = Date.now();
      notificado6h = false;
    }
  }
  
  safeStorage.set("uberCambioTramoContinuoStart", tiempoInicioTramoContinuo);
  safeStorage.set("uberCambioNotificado6h", notificado6h ? "1" : "0");
  safeStorage.set("uberCambioNotificadoDescanso30m", notificadoDescanso30m ? "1" : "0");

  estadoApp = nuevoEstado;
  tiempoInicioEstado = ahora;
  safeStorage.set("uberCambioEstadoApp", estadoApp);
  safeStorage.set("uberCambioTiempoInicioEstado", tiempoInicioEstado.toString());

  mostrarToast("Estado cambiado a: " + estadoApp.toUpperCase());
  
  if(typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
  if(typeof renderResumenJornada === 'function') renderResumenJornada();
  if(typeof actualizarMapaVisual === 'function') actualizarMapaVisual();
  if(typeof guardarJornadaEnHistorial === 'function') guardarJornadaEnHistorial();

  if (typeof cocheActual !== 'undefined' && cocheActual) {
    if (nuevoEstado === 'libre' || nuevoEstado === 'ocupado' || nuevoEstado === 'incidencia') {
      if (typeof geoActivo !== 'undefined' && !geoActivo && typeof iniciarGeolocalizacion === 'function') {
        setTimeout(() => { iniciarGeolocalizacion(); }, 500);
      }
    }
  }
  programarAvisosNativosJornada();
}


/* ==================== CÁLCULOS DE LA JORNADA ==================== */

function calcularDistanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371; 
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function calcularKmsTotales(fechaStr) {
  let puntos = (typeof obtenerRecorrido === 'function') ? obtenerRecorrido(fechaStr) : [];
  let kms = 0;
  for (let i = 1; i < puntos.length; i++) {
    kms += calcularDistanciaKm(puntos[i-1].lat, puntos[i-1].lon, puntos[i].lat, puntos[i].lon);
  }
  return kms.toFixed(2);
}

function renderResumenJornada() {
  const box = document.getElementById("resumenJornadaBox");
  if(!box) return;

  const hoy = fechaLocalStr();
  const kms = calcularKmsTotales(hoy);
  const viajes = contarViajesDia(hoy);
  
  let sLibre = segundosLibreHoy, sOcupado = segundosOcupadoHoy, sIncidencia = segundosIncidenciaHoy, sDescanso = segundosDescansoHoy, sFuera = segundosFueraHoy;
  const segsActuales = Math.floor((Date.now() - tiempoInicioEstado) / 1000);
  
  if (estadoApp === 'libre') sLibre += segsActuales;
  if (estadoApp === 'ocupado') sOcupado += segsActuales;
  if (estadoApp === 'incidencia') sIncidencia += segsActuales;
  if (estadoApp === 'descanso') sDescanso += segsActuales;
  if (estadoApp === 'fuera') sFuera += segsActuales;

  const formatTime = (totalSegs) => {
    const h = Math.floor(totalSegs / 3600);
    const m = Math.floor((totalSegs % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const totalApp = sLibre + sOcupado;

  box.innerHTML = `
    <div style="background:#1e3a8a; border:1px solid #3b82f6; border-radius:20px; padding:6px 14px; display:inline-flex; align-items:center; gap:12px; box-shadow:0 2px 8px rgba(59,130,246,0.3);">
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:14px;">🛣️</span>
        <span style="font-size:14px; font-weight:900; color:#fff; letter-spacing:0.5px;">${kms} km</span>
      </div>
      <div style="width:1px; height:16px; background:#3b82f6;"></div>
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:14px;">💼</span>
        <span style="font-size:14px; font-weight:900; color:#fff; letter-spacing:0.5px;">${formatTime(totalApp)}</span>
      </div>
      <div style="width:1px; height:16px; background:#3b82f6;"></div>
      <div style="display:flex; align-items:center; gap:6px;">
        <span style="font-size:14px;">📍</span>
        <span style="font-size:14px; font-weight:900; color:#fff; letter-spacing:0.5px;">${viajes}</span>
      </div>
    </div>
  `;
}

// Qué tipo de día libre es una fecha según el calendario (null si es día de trabajo)
function tipoDiaLibre(fechaStr) {
  try {
    const personal = (typeof diasPersonales !== 'undefined' ? diasPersonales : []).find(d => d.fecha === fechaStr);
    if (personal) return personal.tipo === "vacacion" ? "🏖️ Vacaciones" : (personal.tipo === "empresa" ? "🏢 Sin trabajo (empresa)" : "🗓️ Día personal");
    const lista = (typeof festivos !== 'undefined' ? festivos : []);
    if (lista.find(f => f.fechaDisfrute === fechaStr && f.solicitado)) return "🎉 Festivo";
    const fest = lista.find(f => f.fecha === fechaStr);
    if (fest && !fest.trabajado) return "🎉 Festivo";
    if (typeof esDiaNoTrabajado === 'function' && esDiaNoTrabajado(fechaStr) && !fest) return "😴 Día de descanso";
  } catch (e) {}
  return null;
}

function obtenerBotonEstadoHTML() {
  let color = "#475569", texto = "⚫ FUERA APP", colorFondo = "linear-gradient(135deg, #334155, #1e293b)";
  if (estadoApp === 'libre') { texto = "🟢 LIBRE"; colorFondo = "linear-gradient(135deg, #10b981, #059669)"; }
  if (estadoApp === 'ocupado') { texto = "🔴 OCUPADO"; colorFondo = "linear-gradient(135deg, #ef4444, #dc2626)"; }
  if (estadoApp === 'incidencia') { texto = "🟠 INCIDENCIA"; colorFondo = "linear-gradient(135deg, #f59e0b, #d97706)"; }
  if (estadoApp === 'descanso') { texto = "🟣 DESCANSO"; colorFondo = "linear-gradient(135deg, #a855f7, #7e22ce)"; }

  let crono = "00:00";
  const tieneCoche = (typeof cocheActual !== 'undefined' && cocheActual);
  
  // 👇 SOLO LEEMOS. NO MODIFICAMOS LA VARIABLE GLOBAL AQUÍ. 👇
  let tInicio = parseInt(safeStorage.get("uberCambioTiempoInicioEstado")) || Date.now();
  const ahora = Date.now();
  const segsActuales = Math.max(0, Math.floor((ahora - tInicio) / 1000));
  
  if (estadoApp !== 'offline' && tieneCoche) {
    const h = Math.floor(segsActuales / 3600).toString().padStart(2, '0');
    const m = Math.floor((segsActuales % 3600) / 60).toString().padStart(2, '0');
    crono = `${h}:${m}`; 
  }

  const hoy = fechaLocalStr();
  let txtDescanso = "Libre";
  let txtFin = "Libre";

  // Si estamos en descanso, calculamos la cuenta atrás
  {
    // Cálculo normal (también en Descanso: así "Faltan para plegar" sigue saliendo)
    let sLibre = segundosLibreHoy, sOcupado = segundosOcupadoHoy, sIncidencia = segundosIncidenciaHoy, sFuera = segundosFueraHoy;
    if (estadoApp === 'libre') sLibre += segsActuales;
    if (estadoApp === 'ocupado') sOcupado += segsActuales;
    if (estadoApp === 'incidencia') sIncidencia += segsActuales;
    if (estadoApp === 'fuera') sFuera += segsActuales;

    const tiempoEfectivoHoy = sLibre + sOcupado;
    const totalJornadaHoy = tiempoEfectivoHoy + sIncidencia + sFuera;

    if (tiempoEfectivoHoy === 0 && totalJornadaHoy === 0) {
      let esFestivoHoy = false;
      try {
        if (typeof festivos !== 'undefined' && Array.isArray(festivos)) {
          esFestivoHoy = festivos.some(f => f.fecha === hoy && f.trabajado);
        }
      } catch(e){}
      txtDescanso = esFestivoHoy ? "Festivo" : "Libre";
      txtFin = esFestivoHoy ? "Festivo" : "Libre";
    } else {
      const restante6h = (6 * 3600) - (tiempoEfectivoHoy - efectivoAlUltimoDescanso());
      if (restante6h > 0) txtDescanso = `${Math.floor(restante6h / 3600)}h ${Math.floor((restante6h % 3600) / 60)}m`;
      else txtDescanso = "Completado";

      const horaAvisoStr = safeStorage.get("uberCambioAvisoFinJornada") || "06:30";
      const [hhAviso, mmAviso] = horaAvisoStr.split(":").map(Number);
      const segundosAvisoFin = (hhAviso * 3600) + (mmAviso * 60);
      
      const restanteFin = segundosAvisoFin - totalJornadaHoy;
      if (restanteFin > 0) txtFin = `${Math.floor(restanteFin / 3600)}h ${Math.floor((restanteFin % 3600) / 60)}m`;
      else txtFin = "Finalizado";

      // Con la jornada terminada ya no tiene sentido contar para el descanso
      if (restanteFin <= 0) txtDescanso = "Finalizado";
    }
  }
  if (estadoApp === 'descanso') {
    // Cuenta atrás del descanso, sumando los tramos que ya hayas hecho
    const restanteDescanso = DESCANSO_MINIMO_SEG - descansoAcumuladoSeg(segsActuales);
    txtDescanso = restanteDescanso > DESCANSO_TOLERANCIA_SEG ? `Te quedan ${Math.ceil(restanteDescanso / 60)}min` : "Completado";
  }

  const viajesHoy = (typeof contarViajesDia === 'function') ? contarViajesDia(hoy) : 0;
  const kmsHoy = (typeof calcularKmsTotales === 'function') ? calcularKmsTotales(hoy) : "0.0";

  // En días libres (descanso semanal, festivo, vacaciones) sin coche asignado,
  // en vez de los contadores se muestra qué día es.
  const diaLibre = tipoDiaLibre(hoy);
  const trabajandoHoy = (typeof cocheActual !== 'undefined' && cocheActual);
  const filaContadores = (estadoApp === 'descanso')
    ? `      <div style="display: flex; justify-content: center; align-items: center; background: rgba(0,0,0,0.15); padding: 10px; border-radius: 8px;">
        <span style="font-size: 16px; color: #fff; font-weight: 900; letter-spacing: 0.5px;">${txtDescanso === "Completado" ? "✅ Descanso completado" : "☕ " + txtDescanso}</span>
      </div>`
    : (diaLibre && !trabajandoHoy)
    ? `      <div style="display: flex; justify-content: center; align-items: center; background: rgba(0,0,0,0.15); padding: 10px; border-radius: 8px;">
        <span style="font-size: 16px; color: #fff; font-weight: 900; letter-spacing: 0.5px;">${diaLibre}</span>
      </div>`
    : `      <div style="display: flex; justify-content: space-between; background: rgba(0,0,0,0.15); padding: 6px 10px; border-radius: 8px;">
        <div style="display:flex; flex-direction:column; align-items:flex-start;">
          <span style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: 700; text-transform: uppercase;">${estadoApp === 'descanso' ? 'Tiempo de descanso' : 'Faltan para descanso'}</span>
          <span style="font-size: 14px; color: #fff; font-weight: 900;">${txtDescanso}</span>
        </div>
        <div style="width: 1px; background: rgba(255,255,255,0.2); margin: 0 8px;"></div>
        <div style="display:flex; flex-direction:column; align-items:flex-end;">
          <span style="font-size: 10px; color: rgba(255,255,255,0.8); font-weight: 700; text-transform: uppercase;">Faltan para plegar</span>
          <span style="font-size: 14px; color: #fff; font-weight: 900;">${txtFin}</span>
        </div>
      </div>`;

  return `
    <div onclick="abrirMenuEstado()" style="width: 100%; background: ${colorFondo}; border: 1px solid rgba(255,255,255,0.2); border-radius: 12px; padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.3); transition: all 0.2s; min-width: 0;">
      <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
        <span style="font-size: 18px; font-weight: 900; color: #fff; letter-spacing: 0.5px; white-space: nowrap;">${texto}</span>
        <span style="font-size: 20px; font-weight: 900; color: #fff; font-variant-numeric: tabular-nums; background: rgba(0,0,0,0.25); padding: 4px 10px; border-radius: 10px;">${crono}</span>
      </div>
${filaContadores}
      <div style="font-size: 12px; color: #fff; font-weight: 700; display: flex; justify-content: space-between;">
        <span>🛣️ ${kmsHoy} km</span>
        <span>📍 ${viajesHoy} viajes</span>
      </div>
    </div>`;
}

setInterval(() => {
  if (typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
}, 10000);

function iniciarJornada() {
  if(estadoApp === 'offline') { cambiarEstadoApp('fuera'); }
  mostrarToast("⏱️ Jornada iniciada con el coche");

  notificado6h40m = false;
  safeStorage.set("uberCambioNotificado6h40m", "0");

  notificadoFinJornada = false;
  safeStorage.set("uberCambioNotificadoFinJornada", "0");
}

function detenerJornada() {
  if(estadoApp !== 'offline') {
    const ahora = Date.now();
    const segundosTranscurridos = Math.floor((ahora - tiempoInicioEstado) / 1000);
    if (estadoApp === 'libre') segundosLibreHoy += segundosTranscurridos;
    if (estadoApp === 'ocupado') segundosOcupadoHoy += segundosTranscurridos;
    if (estadoApp === 'incidencia') segundosIncidenciaHoy += segundosTranscurridos;
    if (estadoApp === 'descanso') segundosDescansoHoy += segundosTranscurridos;
    if (estadoApp === 'fuera') segundosFueraHoy += segundosTranscurridos;

    const hoy = fechaLocalStr();
    safeStorage.set("uberCambioTiempoLibre_" + hoy, segundosLibreHoy);
    safeStorage.set("uberCambioTiempoOcupado_" + hoy, segundosOcupadoHoy);
    safeStorage.set("uberCambioTiempoIncidencia_" + hoy, segundosIncidenciaHoy);
    safeStorage.set("uberCambioTiempoDescanso_" + hoy, segundosDescansoHoy);
    safeStorage.set("uberCambioTiempoFuera_" + hoy, segundosFueraHoy);

    estadoApp = 'offline';
    safeStorage.set("uberCambioEstadoApp", estadoApp);
    if(typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
    mostrarToast("🛑 Jornada finalizada");
    setTimeout(() => { mostrarResumenFinJornada(); }, 500);
    notificado6h40m = false;
    safeStorage.set("uberCambioNotificado6h40m", "0");

    notificadoFinJornada = false;
    safeStorage.set("uberCambioNotificadoFinJornada", "0");
  }
}

function guardarJornadaEnHistorial(fechaObjetivo = null) {
  try {
    const hoy = fechaLocalStr();
    const fechaCalculo = fechaObjetivo || hoy; 
    
    const ahora = Date.now();
    const segsActuales = Math.floor((ahora - tiempoInicioEstado) / 1000);
    const sumarTiempoVivo = (fechaCalculo === hoy);

    let sLibre = segundosLibreHoy, sOcupado = segundosOcupadoHoy, sIncidencia = segundosIncidenciaHoy, sDescanso = segundosDescansoHoy, sFuera = segundosFueraHoy;
    
    if (sumarTiempoVivo) {
      if (estadoApp === 'libre') sLibre += segsActuales;
      if (estadoApp === 'ocupado') sOcupado += segsActuales;
      if (estadoApp === 'incidencia') sIncidencia += segsActuales;
      if (estadoApp === 'descanso') sDescanso += segsActuales;
      if (estadoApp === 'fuera') sFuera += segsActuales;
    }

    // Incluye lo ya depositado ese día (las operaciones se borran al depositar)
    const tot = totalesOpsDia(fechaCalculo);
    let efectivoHoy = tot.efectivo, propinasHoy = tot.propinas;

    const kms = (typeof calcularKmsTotales === "function") ? calcularKmsTotales(fechaCalculo) : "0.00";
    const viajes = (typeof contarViajesDia === "function") ? contarViajesDia(fechaCalculo) : 0;
    
    const totalHorasApp = sLibre + sOcupado;
    const totalJornada = totalHorasApp + sIncidencia + sFuera;

    if (totalJornada === 0 && sDescanso === 0 && efectivoHoy === 0 && propinasHoy === 0 && kms == 0 && viajes === 0) return;

    const registroHoy = { fecha: fechaCalculo, kms: parseFloat(kms), viajes: viajes, efectivo: efectivoHoy, propinas: propinasHoy, totalUberOn: totalHorasApp, totalJornada, sLibre, sOcupado, sIncidencia, sDescanso, sFuera };

    let historial = [];
    try { const raw = safeStorage.get("uberCambioHistorialJornadas"); const parsed = raw ? JSON.parse(raw) : []; if (Array.isArray(parsed)) historial = parsed; } catch(e) {}
    
    const idx = historial.findIndex(h => h && h.fecha === fechaCalculo);
    if (idx >= 0) {
      const existing = historial[idx];
      registroHoy.sLibre = Math.max(existing.sLibre || 0, registroHoy.sLibre);
      registroHoy.sOcupado = Math.max(existing.sOcupado || 0, registroHoy.sOcupado);
      registroHoy.sIncidencia = Math.max(existing.sIncidencia || 0, registroHoy.sIncidencia);
      registroHoy.sDescanso = Math.max(existing.sDescanso || 0, registroHoy.sDescanso);
      registroHoy.sFuera = Math.max(existing.sFuera || 0, registroHoy.sFuera);
      registroHoy.totalUberOn = registroHoy.sLibre + registroHoy.sOcupado;
      registroHoy.totalJornada = registroHoy.totalUberOn + registroHoy.sIncidencia + registroHoy.sFuera;
      registroHoy.kms = Math.max(existing.kms || 0, registroHoy.kms);
      registroHoy.viajes = Math.max(existing.viajes || 0, registroHoy.viajes);
      
      registroHoy.efectivo = efectivoHoy;
      registroHoy.propinas = propinasHoy;
      
      historial[idx] = registroHoy;
    } else {
      historial.push(registroHoy);
    }
    
    if (historial.length > 31) historial = historial.slice(-31);
    safeStorage.set("uberCambioHistorialJornadas", JSON.stringify(historial));
  } catch(err) { console.error("Error al guardar jornada:", err); }
}

function mostrarResumenFinJornada() {
  guardarJornadaEnHistorial();
  const hoy = fechaLocalStr();
  let sLibre = parseInt(safeStorage.get("uberCambioTiempoLibre_" + hoy)) || segundosLibreHoy || 0;
  let sOcupado = parseInt(safeStorage.get("uberCambioTiempoOcupado_" + hoy)) || segundosOcupadoHoy || 0;
  let sIncidencia = parseInt(safeStorage.get("uberCambioTiempoIncidencia_" + hoy)) || segundosIncidenciaHoy || 0;
  let sDescanso = parseInt(safeStorage.get("uberCambioTiempoDescanso_" + hoy)) || segundosDescansoHoy || 0;
  let sFuera = parseInt(safeStorage.get("uberCambioTiempoFuera_" + hoy)) || segundosFueraHoy || 0;

  let efectivoHoy = 0, propinasHoy = 0;
  try { const tot = totalesOpsDia(hoy); efectivoHoy = tot.efectivo; propinasHoy = tot.propinas; } catch(e) {}

  const formatT = (segs) => `${Math.floor(segs / 3600)}h ${Math.floor((segs % 3600) / 60)}m`;
  const totalHorasApp = sLibre + sOcupado;
  const totalJornada = totalHorasApp + sIncidencia + sFuera;
  const kms = typeof calcularKmsTotales === "function" ? calcularKmsTotales(hoy) : "0.00";

  if (totalJornada < 60 && efectivoHoy === 0) { mostrarToast("No hay actividad suficiente."); return; }

  const m = document.createElement("div");
  m.id = "modalFinJornada";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:22px;max-width:360px;width:100%;border:2px solid #3b82f6; box-shadow: 0 10px 40px rgba(0,0,0,0.5); max-height: 90vh; overflow-y: auto;">
      <div style="text-align:center; margin-bottom:16px;">
        <div style="font-size:36px; margin-bottom:8px;">🏁</div>
        <div style="font-size:18px; font-weight:900; color:#fff;">FIN DE JORNADA</div>
      </div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;">
        <div style="background:#064e3b; border:1px solid #059669; border-radius:12px; padding:12px; text-align:center;">
          <div style="font-size:11px; color:#a7f3d0; font-weight:800; margin-bottom:4px;">💶 EFECTIVO</div>
          <div style="font-size:22px; color:#4ade80; font-weight:900;">${typeof moneyText === 'function' ? moneyText(efectivoHoy) : efectivoHoy}</div>
        </div>
        <div style="background:#78350f; border:1px solid #f59e0b; border-radius:12px; padding:12px; text-align:center;">
          <div style="font-size:11px; color:#fcd34d; font-weight:800; margin-bottom:4px;">💶 PROPINAS</div>
          <div style="font-size:22px; color:#fbbf24; font-weight:900;">${typeof moneyText === 'function' ? moneyText(propinasHoy) : propinasHoy}</div>
        </div>
      </div>
      <div style="background:#0f172a; border:1px solid #475569; border-radius:12px; padding:16px; text-align:center; margin-bottom:12px;">
        <div style="font-size:12px; color:#94a3b8; font-weight:800; margin-bottom:4px;">⏱️ JORNADA TOTAL</div>
        <div style="font-size:32px; color:#f8fafc; font-weight:900;">${formatT(totalJornada)}</div>
        <div style="font-size:11px; color:#38bdf8; font-weight:700; margin-top:4px;">🛣️ ${kms} km · 📍 ${viajes} viajes</div>
      </div>
      <div style="background:#064e3b; border:1px solid #059669; border-radius:12px; padding:12px; text-align:center; margin-bottom:12px;">
        <div style="font-size:12px; color:#a7f3d0; font-weight:800; margin-bottom:4px;">💼 HORAS APP (Efectivas)</div>
        <div style="font-size:20px; color:#4ade80; font-weight:900;">${formatT(totalHorasApp)}</div>
      </div>
      <div style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:12px; margin-bottom:16px;">
        <div style="font-size:11px; color:#94a3b8; font-weight:800; margin-bottom:8px; text-align:center;">DESGLOSE</div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#4ade80; font-weight:700;">🟢 Libre</span><span style="color:#fff; font-weight:800;">${formatT(sLibre)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#f87171; font-weight:700;">🔴 Ocupado</span><span style="color:#fff; font-weight:800;">${formatT(sOcupado)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#fbbf24; font-weight:700;">🟠 Incidencia</span><span style="color:#fff; font-weight:800;">${formatT(sIncidencia)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0; border-bottom:1px solid #334155;"><span style="color:#c084fc; font-weight:700;">🟣 Descanso</span><span style="color:#fff; font-weight:800;">${formatT(sDescanso)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:4px 0;"><span style="color:#94a3b8; font-weight:700;">⚫ Fuera App</span><span style="color:#fff; font-weight:800;">${formatT(sFuera)}</span></div>
      </div>
      <button onclick="document.getElementById('modalFinJornada').remove()" style="width:100%;padding:14px;border-radius:10px;border:none;background:#3b82f6;color:#fff;font-weight:900;font-size:15px;cursor:pointer;">ENTENDIDO</button>
    </div>`;
  document.body.appendChild(m);
}

function abrirJornadaPantalla() { const p = document.getElementById("jornadaPantalla"); if(p) p.style.display = "block"; renderJornadaHistorial(); }
function cerrarJornadaPantalla() { const p = document.getElementById("jornadaPantalla"); if(p) p.style.display = "none"; }

function obtenerCochesDelDia(fechaStr) {
  try {
    const h = (typeof loadHistorialCoches === 'function') ? loadHistorialCoches() : [];
    const delDia = h.filter(item => item && item.fecha === fechaStr);
    const mats = [];
    // Quitamos duplicados consecutivos para que no salga "1234MMM > 1234MMM"
    delDia.forEach(item => {
      if (mats.length === 0 || mats[mats.length - 1] !== item.mat) {
        mats.push(item.mat);
      }
    });
    return mats;
  } catch(e) { return []; }
}

function renderJornadaHistorial() {
  const cont = document.getElementById("jornadaContenido"); if(!cont) return;
  let historial = [];
  try { const raw = safeStorage.get("uberCambioHistorialJornadas"); const parsed = raw ? JSON.parse(raw) : []; if (Array.isArray(parsed)) historial = parsed; } catch(e) { historial = []; }

  historial = historial.filter(h => {
    if(!h) return false;
    const totalT = (h.sLibre||0) + (h.sOcupado||0) + (h.sIncidencia||0) + (h.sDescanso||0) + (h.sFuera||0);
    return totalT > 0 || (h.efectivo||0) > 0 || (h.propinas||0) > 0 || (h.kms||0) > 0 || (h.viajes||0) > 0;
  });

  let html = `<div style="text-align:center;margin-bottom:16px;"><div style="font-size:32px;margin-bottom:8px;">📅</div><div style="font-size:16px;font-weight:900;color:#fff;">HISTORIAL DE JORNADAS</div><div style="font-size:12px;color:#94a3b8;">Se guardan los últimos 31 días</div></div>`;

  if (historial.length === 0) {
    html += `<div style="text-align:center;color:#64748b;font-size:14px;padding:20px;background:#1e293b;border-radius:12px;">No hay jornadas guardadas todavía.</div>`;
  } else {
    historial.sort((a,b) => (b.fecha || "").localeCompare(a.fecha || ""));
    const formatT = (segs) => `${Math.floor((segs || 0) / 3600)}h ${Math.floor(((segs || 0) % 3600) / 60)}m`;
    
    historial.forEach(dia => {
      const p = (dia.fecha || "").split("-");
      const fechaBonita = p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : dia.fecha;
      
      const coches = obtenerCochesDelDia(dia.fecha);
      
      // 👇 COMPROBAMOS SI HAY CHECKLIST/VIDEO PARA ESTE DÍA 👇
      let cochesHtml = "";
      if (coches.length > 0) {
        coches.forEach(mat => {
          let tieneVideo = false;
          let tieneChecks = false;
          try {
            const checkData = safeStorage.get("uberCambioCheck_" + dia.fecha + "_" + mat);
            if(checkData) {
              const parsed = JSON.parse(checkData);
              if(parsed.video) tieneVideo = true;
              if(parsed.checks && (parsed.checks.sucio || parsed.checks.rayones || parsed.checks.golpes || parsed.checks.combustible)) tieneChecks = true;
            }
          } catch(e){}

          const iconoAviso = tieneVideo ? "📹" : (tieneChecks ? "⚠️" : "📋");
          const colorAviso = tieneVideo ? "#38bdf8" : (tieneChecks ? "#ef4444" : "#64748b");

          cochesHtml += `
            <button onclick="event.stopPropagation(); abrirChecklistCoche('${mat}', '${dia.fecha}')" style="background:#1e293b; border:1px solid ${colorAviso}; border-radius:6px; padding:4px 8px; color:#fff; font-size:11px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:4px; margin-right:4px; margin-top:4px;">
              🚗 ${mat} <span style="color:${colorAviso}; font-size:14px;">${iconoAviso}</span>
            </button>
          `;
        });
      }

      html += `
      <div onclick="abrirDetalleJornada('${dia.fecha}')" style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:14px; margin-bottom:12px; cursor:pointer; transition:all 0.2s;" onmouseover="this.style.borderColor='#38bdf8'" onmouseout="this.style.borderColor='#334155'">
        
        <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid #334155; padding-bottom:10px; margin-bottom:10px;">
          <div>
            <div style="font-size:16px;font-weight:900;color:#38bdf8;">📅 ${fechaBonita}</div>
            <div style="margin-top:4px;">${cochesHtml}</div>
          </div>
          <div style="font-size:12px;font-weight:800;color:#4ade80;background:#064e3b;padding:4px 8px;border-radius:6px;">🛣️ ${dia.kms || 0} km</div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px;">
          <div style="background:#0f172a; padding:10px; border-radius:8px;">
            <div style="font-size:10px; color:#94a3b8; font-weight:700; margin-bottom:4px;">💶 EFECTIVO</div>
            <div style="font-size:15px; color:#fff; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.efectivo || 0) : dia.efectivo}</div>
          </div>
          <div style="background:#0f172a; padding:10px; border-radius:8px;">
            <div style="font-size:10px; color:#94a3b8; font-weight:700; margin-bottom:4px;">💶 PROPINAS</div>
            <div style="font-size:15px; color:#fbbf24; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.propinas || 0) : dia.propinas}</div>
          </div>
        </div>
        
        <div style="display:flex; justify-content:space-between; margin-top:10px;">
          <div style="font-size:12px; color:#38bdf8; font-weight:800;">💼 Horas APP: <span style="color:#fff;">${formatT(dia.totalUberOn || 0)}</span></div>
          <div style="font-size:12px; color:#fbbf24; font-weight:800;">📍 Viajes: <span style="color:#fff;">${dia.viajes || 0}</span></div>
        </div>
        
        <div style="text-align:center; font-size:11px; color:#64748b; margin-top:12px; font-weight:700;">Pulsa para ver el desglose completo ›</div>
      </div>`;
    });
    html += `<button onclick="if(confirm('¿Borrar todo el historial de jornadas?')){ safeStorage.set('uberCambioHistorialJornadas', '[]'); renderJornadaHistorial(); }" style="width:100%;padding:12px;border-radius:10px;border:none;background:#7f1d1d;color:#fca5a5;font-weight:800;font-size:14px;cursor:pointer;margin-bottom:12px;">🗑️ Borrar historial completo</button>`;
  }
  html += `<button onclick="cerrarJornadaPantalla()" style="width:100%;padding:14px;border-radius:10px;border:none;background:#334155;color:#fff;font-weight:900;font-size:15px;cursor:pointer;">✖ Volver</button>`;
  cont.innerHTML = html;
}

// 👇 FUNCIÓN NUEVA PARA VER EL DETALLE 👇
// Corregir a mano el efectivo de un día (p. ej. si se perdió al depositar con una versión antigua)
function editarEfectivoDia(fechaStr) {
  const actual = totalesOpsDia(fechaStr).efectivo;
  const r = prompt("Efectivo cobrado el " + fechaStr.split("-").reverse().join("/") + " (€).\nDéjalo vacío para volver al cálculo automático.", (actual / 100).toFixed(2));
  if (r === null) return;
  const t = String(r).trim();
  if (t === "") safeStorage.remove("uberCambioEfectivoManual_" + fechaStr);
  else {
    const v = parseFloat(t.replace(",", "."));
    if (isNaN(v) || v < 0) { alert("Importe no válido."); return; }
    safeStorage.set("uberCambioEfectivoManual_" + fechaStr, String(Math.round(v * 100)));
  }
  // Actualizar el registro guardado de ese día
  try {
    const hist = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]");
    const d = hist.find(h => h.fecha === fechaStr);
    if (d) { d.efectivo = totalesOpsDia(fechaStr).efectivo; safeStorage.set("uberCambioHistorialJornadas", JSON.stringify(hist)); }
  } catch(e) {}
  const prev = document.getElementById("modalDetalleJornada"); if (prev) prev.remove();
  abrirDetalleJornada(fechaStr);
  if (typeof renderHistorialJornadas === 'function') { try { renderHistorialJornadas(); } catch(e){} }
}

function abrirDetalleJornada(fechaStr) {
  let historial = [];
  try { historial = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]"); } catch(e){}
  const dia = historial.find(h => h.fecha === fechaStr);
  if (!dia) return;

  const formatT = (segs) => `${Math.floor((segs || 0) / 3600)}h ${Math.floor(((segs || 0) % 3600) / 60)}m`;
  const p = fechaStr.split("-");
  const fechaBonita = `${p[2]}/${p[1]}/${p[0]}`;

  const coches = obtenerCochesDelDia(fechaStr);
  
  // 👇 GENERAMOS LOS BOTONES DEL COCHE Y CHECKLIST 👇
  let cochesHtml = "";
  if (coches.length > 0) {
    coches.forEach(mat => {
      // Comprobamos si ya tiene video o incidencias para poner el icono correspondiente
      let icono = "✏️";
      try {
        const checkData = safeStorage.get("uberCambioCheck_" + fechaStr + "_" + mat);
        if(checkData) {
          const parsed = JSON.parse(checkData);
          if(parsed.video) icono = "📹";
          else if(parsed.checks && (parsed.checks.sucio || parsed.checks.rayones || parsed.checks.golpes || parsed.checks.combustible)) icono = "⚠️";
        }
      } catch(e){}

      cochesHtml += `
        <div style="display:inline-flex; align-items:center; gap:8px; background:#0f172a; border:1px solid #334155; padding:6px 10px; border-radius:8px; margin: 4px;">
          <span style="font-size:13px; color:#e2e8f0; font-weight:700;">🚗 ${mat}</span>
          <button onclick="event.stopPropagation(); document.getElementById('modalDetalleJornada').remove(); abrirChecklistCoche('${mat}', '${fechaStr}')" style="background:#334155; color:#38bdf8; border:1px solid #475569; border-radius:6px; padding:4px 8px; font-size:11px; font-weight:800; cursor:pointer; display:flex; align-items:center; gap:4px;">
            ${icono} Revisar
          </button>
        </div>
      `;
    });
  } else {
    cochesHtml = `<div style="font-size:12px;color:#94a3b8;font-weight:700;padding:6px 10px;">Sin coche asignado</div>`;
  }

  const m = document.createElement("div");
  m.id = "modalDetalleJornada";
  m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px;";
  m.innerHTML = `
    <div style="background:#1e293b;border-radius:16px;padding:20px;max-width:340px;width:100%;border:1px solid #334155;max-height:90vh;overflow-y:auto;">
      <div style="text-align:center;margin-bottom:16px;">
        <div style="font-size:24px;margin-bottom:4px;">📅</div>
        <div style="font-size:16px;font-weight:900;color:#38bdf8;">${fechaBonita}</div>
        
        <!-- AQUÍ SE MUESTRAN LOS COCHES Y EL BOTÓN DE CHECKLIST -->
        <div style="margin-top:8px; display:flex; flex-wrap:wrap; justify-content:center;">
          ${cochesHtml}
        </div>
      </div>
      
      <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px; text-align:center; margin-bottom:16px;">
        <div style="font-size:12px; color:#94a3b8; font-weight:800; margin-bottom:4px;">⏱️ JORNADA TOTAL</div>
        <div style="font-size:28px; color:#fff; font-weight:900;">${formatT(dia.totalJornada)}</div>
      </div>

      <div style="background:#1e293b; border:1px solid #334155; border-radius:12px; padding:14px; margin-bottom:16px;">
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#4ade80; font-weight:700;">🟢 Libre</span><span style="color:#fff; font-weight:800;">${formatT(dia.sLibre)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#f87171; font-weight:700;">🔴 Ocupado</span><span style="color:#fff; font-weight:800;">${formatT(dia.sOcupado)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#fbbf24; font-weight:700;">🟠 Incidencia</span><span style="color:#fff; font-weight:800;">${formatT(dia.sIncidencia)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid #334155;"><span style="color:#c084fc; font-weight:700;">🟣 Descanso</span><span style="color:#fff; font-weight:800;">${formatT(dia.sDescanso)}</span></div>
        <div style="display:flex; justify-content:space-between; padding:6px 0;"><span style="color:#94a3b8; font-weight:700;">⚫ Fuera App</span><span style="color:#fff; font-weight:800;">${formatT(dia.sFuera)}</span></div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:16px;">
        <div style="background:#0f172a; padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; font-weight:700;">EFECTIVO</div>
          <div style="font-size:16px; color:#fff; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.efectivo || 0) : dia.efectivo} <span onclick="event.stopPropagation(); editarEfectivoDia('${fechaStr}')" style="cursor:pointer;font-size:13px">✏️</span></div>
        </div>
        <div style="background:#0f172a; padding:10px; border-radius:8px; text-align:center;">
          <div style="font-size:10px; color:#94a3b8; font-weight:700;">PROPINAS</div>
          <div style="font-size:16px; color:#fbbf24; font-weight:900;">${typeof moneyText === 'function' ? moneyText(dia.propinas || 0) : dia.propinas}</div>
        </div>
      </div>

      <button onclick="document.getElementById('modalDetalleJornada').remove()" style="width:100%;padding:12px;border-radius:10px;border:none;background:#334155;color:#fff;font-weight:900;font-size:14px;cursor:pointer;">Cerrar</button>
    </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", e => { if(e.target === m) m.remove(); });
}

async function finalizarJornadaCompleta() {
  if (!confirm("¿Finalizar la jornada actual?\n\nSe guardará la ruta del día y se liberará el coche.")) return;
  
  // 1. Detenemos el GPS para guardar la ruta
  if (typeof guardarRecorridoActualForzado === 'function') guardarRecorridoActualForzado();
  if (typeof detenerGeolocalizacion === 'function' && typeof geoActivo !== 'undefined' && geoActivo) {
    detenerGeolocalizacion();
  }
  
  // 2. Detenemos la jornada y guardamos el resumen
  if (typeof detenerJornada === 'function') {
    detenerJornada();
  }
  
  // 3. Liberamos el coche automáticamente
  if (typeof cocheActual !== 'undefined' && cocheActual) {
    cocheActual = ""; 
    timestampSeleccionCoche = 0; 
    if (typeof saveCocheActual === 'function') saveCocheActual();
    if (typeof renderPinesResultados === 'function') renderPinesResultados();
    if (typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
  }
  
  // 4. Cerramos el menú si está abierto
  cerrarMenuEstado();
  mostrarToast("🏁 Jornada finalizada y coche liberado");
}

setInterval(() => {
  const hoy = fechaLocalStr();
  if (hoy === fechaJornadaActual) return;
  const ayer = fechaJornadaActual;
  const medianoche = new Date(); medianoche.setHours(0,0,0,0);

  // El tramo en curso hasta medianoche se apunta al día anterior
  if (estadoApp !== 'offline' && tiempoInicioEstado < medianoche.getTime()) {
    const segsAyer = Math.floor((medianoche.getTime() - tiempoInicioEstado) / 1000);
    if (estadoApp === 'libre') segundosLibreHoy += segsAyer;
    if (estadoApp === 'ocupado') segundosOcupadoHoy += segsAyer;
    if (estadoApp === 'incidencia') segundosIncidenciaHoy += segsAyer;
    if (estadoApp === 'descanso') segundosDescansoHoy += segsAyer;
    if (estadoApp === 'fuera') segundosFueraHoy += segsAyer;
    safeStorage.set("uberCambioTiempoLibre_" + ayer, segundosLibreHoy);
    safeStorage.set("uberCambioTiempoOcupado_" + ayer, segundosOcupadoHoy);
    safeStorage.set("uberCambioTiempoIncidencia_" + ayer, segundosIncidenciaHoy);
    safeStorage.set("uberCambioTiempoDescanso_" + ayer, segundosDescansoHoy);
    safeStorage.set("uberCambioTiempoFuera_" + ayer, segundosFueraHoy);
    tiempoInicioEstado = medianoche.getTime();
    safeStorage.set("uberCambioTiempoInicioEstado", tiempoInicioEstado.toString());
    try { guardarJornadaEnHistorial(ayer); } catch(e){}
  }

  console.log("🌙 Cambio de día detectado. Reiniciando contadores...");
  fechaJornadaActual = hoy;
  segundosLibreHoy = parseInt(safeStorage.get("uberCambioTiempoLibre_" + hoy)) || 0;
  segundosOcupadoHoy = parseInt(safeStorage.get("uberCambioTiempoOcupado_" + hoy)) || 0;
  segundosIncidenciaHoy = parseInt(safeStorage.get("uberCambioTiempoIncidencia_" + hoy)) || 0;
  segundosDescansoHoy = parseInt(safeStorage.get("uberCambioTiempoDescanso_" + hoy)) || 0;
  segundosFueraHoy = parseInt(safeStorage.get("uberCambioTiempoFuera_" + hoy)) || 0;

  notificado6h40m = false; safeStorage.set("uberCambioNotificado6h40m", "0");
  notificado6h = false; safeStorage.set("uberCambioNotificado6h", "0");
  notificadoFinJornada = false; safeStorage.set("uberCambioNotificadoFinJornada", "0");
  if (typeof programarAvisosNativosJornada === 'function') programarAvisosNativosJornada();
}, 60000);

// Auto-guardado de seguridad cada 5 minutos
setInterval(() => { if (typeof guardarJornadaEnHistorial === 'function') guardarJornadaEnHistorial(); }, 5 * 60 * 1000);

// Guardar al cerrar o minimizar la app
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (typeof guardarJornadaEnHistorial === 'function') guardarJornadaEnHistorial(); }
});


// El aviso de fin de jornada lo programa el sistema en programarAvisosNativosJornada().

// El tramo en curso no se escribe en los contadores (se sumaría dos veces al reabrir):
// se puede recalcular siempre desde uberCambioTiempoInicioEstado, que ya está guardado.
// Aquí solo refrescamos el historial de la jornada.
setInterval(() => {
  if (estadoApp !== 'offline' && typeof cocheActual !== 'undefined' && cocheActual) {
    if (typeof guardarJornadaEnHistorial === 'function') guardarJornadaEnHistorial();
  }
}, 60000);
