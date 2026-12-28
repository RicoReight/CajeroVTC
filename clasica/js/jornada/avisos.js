/* jornada/avisos.js — Notificaciones de la jornada: aviso de 6 h, descanso completado y fin de jornada. */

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
    const T = tiemposHoy();

    const notificacionesAProgramar = [];

    // --- A) AVISO DE 6 HORAS (15 min antes = 5h 45m) ---
    const restante6h = restanteParaDescanso(T) - AVISO_DESCANSO_ANTES_SEG;
    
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
    // Aviso 15 min antes de la hora de plegar configurada
    const restanteFin = restanteParaPlegar(T) - AVISO_PLEGAR_ANTES_SEG;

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
