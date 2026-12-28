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

// Si los contadores guardados se quedaron atrás (p. ej. memoria llena), se recuperan
// del historial de jornadas, que se guarda cada 5 minutos.
(function recuperarContadoresDelHistorial(){
  try {
    const h = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]");
    const r = Array.isArray(h) ? h.find(x => x && x.fecha === fechaJornadaActual) : null;
    if (!r) return;
    // El historial incluye el tramo en curso de cuando se guardó: solo se usa si es mayor
    // que lo guardado + el tramo en curso actual (para no contar dos veces).
    const tramo = Math.max(0, Math.floor((Date.now() - tiempoInicioEstado) / 1000));
    const ajusta = (actual, hist, est) => {
      hist = parseInt(hist) || 0;
      const conTramo = actual + (estadoApp === est ? tramo : 0);
      return hist > conTramo ? hist - (estadoApp === est ? tramo : 0) : actual;
    };
    const antes = segundosLibreHoy + segundosOcupadoHoy + segundosIncidenciaHoy + segundosFueraHoy;
    segundosLibreHoy = Math.max(0, ajusta(segundosLibreHoy, r.sLibre, 'libre'));
    segundosOcupadoHoy = Math.max(0, ajusta(segundosOcupadoHoy, r.sOcupado, 'ocupado'));
    segundosIncidenciaHoy = Math.max(0, ajusta(segundosIncidenciaHoy, r.sIncidencia, 'incidencia'));
    segundosFueraHoy = Math.max(0, ajusta(segundosFueraHoy, r.sFuera, 'fuera'));
    if (segundosLibreHoy + segundosOcupadoHoy + segundosIncidenciaHoy + segundosFueraHoy > antes) {
      console.warn("♻️ Contadores recuperados del historial de jornadas");
      safeStorage.set("uberCambioTiempoLibre_" + fechaJornadaActual, segundosLibreHoy);
      safeStorage.set("uberCambioTiempoOcupado_" + fechaJornadaActual, segundosOcupadoHoy);
      safeStorage.set("uberCambioTiempoIncidencia_" + fechaJornadaActual, segundosIncidenciaHoy);
      safeStorage.set("uberCambioTiempoFuera_" + fechaJornadaActual, segundosFueraHoy);
    }
    const vGuard = parseInt(safeStorage.get("uberCambioViajes_" + fechaJornadaActual)) || 0;
    if ((parseInt(r.viajes) || 0) > vGuard) safeStorage.set("uberCambioViajes_" + fechaJornadaActual, String(r.viajes));
  } catch(e){ console.warn("No se pudo recuperar del historial:", e); }
})();

// Variables para los avisos de 6h y 30m
let tiempoInicioTramoContinuo = parseInt(safeStorage.get("uberCambioTramoContinuoStart")) || Date.now();

// (Las cuentas de tiempo y las constantes del descanso están en jornada-tiempo.js)
let notificado6h = safeStorage.get("uberCambioNotificado6h") === "1";
let notificadoDescanso30m = safeStorage.get("uberCambioNotificadoDescanso30m") === "1";

// Los contadores guardados (uberCambioTiempoX_fecha) solo llevan el tiempo de los
// estados ya terminados. El tramo en curso se calcula siempre desde tiempoInicioEstado,
// así que al reabrir la app no hay que sumar nada (antes se sumaba dos veces y el
// reloj volvía a 00:00). Solo si el tramo viene de otro día lo cortamos a medianoche.
// Sin coche no hay jornada: si se quedó un estado puesto sin coche (p. ej. al pulsar un
// botón de una notificación después de liberarlo), se apaga sin sumar ese tiempo.
if (estadoApp !== 'offline' && !cocheActual) {
  estadoApp = 'offline';
  safeStorage.set("uberCambioEstadoApp", estadoApp);
}

if (estadoApp !== 'offline') {
  const medianocheHoy = new Date(); medianocheHoy.setHours(0,0,0,0);
  if (tiempoInicioEstado < medianocheHoy.getTime()) {
    tiempoInicioEstado = medianocheHoy.getTime();
    safeStorage.set("uberCambioTiempoInicioEstado", tiempoInicioEstado.toString());
  }
}


/* ==================== NOTIFICACIONES NATIVAS CON BOTONES ==================== */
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

function cambiarEstadoApp(nuevoEstado) {
  cerrarMenuEstado();
  const hoy = fechaLocalStr();

  // Sin coche no hay jornada: no se puede cambiar de estado (el tiempo no contaría)
  if (nuevoEstado !== 'offline' && (typeof cocheActual === 'undefined' || !cocheActual)) {
    if (typeof mostrarToast === 'function') mostrarToast("🚗 Asigna un coche para empezar la jornada");
    return;
  }
  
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
  if (estadoApp === 'descanso' && nuevoEstado !== 'descanso' && descansoCompletoAlSalir()) {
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
  if (typeof avisarSWJornada === "function") avisarSWJornada();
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

// opciones.hasta: contar el tramo actual solo hasta esa hora (ms); opciones.silencioso: sin aviso ni resumen
function detenerJornada(opciones) {
  opciones = opciones || {};
  if(estadoApp !== 'offline') {
    const ahora = Math.min(Date.now(), opciones.hasta || Date.now());
    const segundosTranscurridos = Math.max(0, Math.floor((ahora - tiempoInicioEstado) / 1000));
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
  if (typeof avisarSWJornada === "function") avisarSWJornada();
    if(typeof actualizarBotonCochePrincipal === 'function') actualizarBotonCochePrincipal();
    if (!opciones.silencioso) {
      mostrarToast("🛑 Jornada finalizada");
      setTimeout(() => { mostrarResumenFinJornada(); }, 500);
    }
    notificado6h40m = false;
    safeStorage.set("uberCambioNotificado6h40m", "0");

    notificadoFinJornada = false;
    safeStorage.set("uberCambioNotificadoFinJornada", "0");
  }
}

setInterval(() => {
  const hoy = fechaLocalStr();
  if (hoy === fechaJornadaActual) return;
  const ayer = fechaJornadaActual;
  const medianoche = new Date(); medianoche.setHours(0,0,0,0);

  // El tramo en curso hasta medianoche se apunta al día anterior
  if (jornadaEnMarcha() && tiempoInicioEstado < medianoche.getTime()) {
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
