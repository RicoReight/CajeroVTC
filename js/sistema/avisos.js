/* sistema/avisos.js — Avisos de la campana y notificaciones programadas (festivos, reset, depósitos). */

/* ==================== AVISOS (CAMPANA) ==================== */
function obtenerAvisos(){
  const avisos = []; const ahora = new Date();
  const porCaducar = festivos.filter(f => { if(!f.trabajado || f.solicitado || f.sacrificado) return false; const d = diasHastaCaducar(f); return d >= 0 && d <= 15; });
  if(porCaducar.length) avisos.push({ tipo: "urgente", icono: "⚠️", titulo: porCaducar.length + " festivo" + (porCaducar.length !== 1 ? "s" : "") + " por caducar", subtitulo: "Menos de 15 días para solicitarlo", accion: "dias" });

  const hoyStrAvisos = fechaLocalStr();
  const sinSolicitar = festivos.filter(f => { if(!f.trabajado || f.solicitado || f.sacrificado) return false; if(f.fecha >= hoyStrAvisos) return false; const enVac = diasPersonales.find(x => x.fecha === f.fecha && x.tipo === "vacacion"); if(enVac) return false; const d = diasHastaCaducar(f); return d > 15 && d !== Infinity; });
  if(sinSolicitar.length) avisos.push({ tipo: "info", icono: "📅", titulo: sinSolicitar.length + " festivo" + (sinSolicitar.length !== 1 ? "s" : "") + " sin solicitar", subtitulo: "Aún estás a tiempo", accion: "dias" });

  const pendAprobar = festivos.filter(f => f.solicitado && !f.aprobado && !f.sacrificado);
  if(pendAprobar.length) avisos.push({ tipo: "info", icono: "⏳", titulo: pendAprobar.length + " pendiente" + (pendAprobar.length !== 1 ? "s" : "") + " de aprobar", subtitulo: "La empresa no ha confirmado todavía", accion: "dias" });

  const sinDisfrute = festivos.filter(f => f.solicitado && f.aprobado && !f.sacrificado && !f.fechaDisfrute);
  if(sinDisfrute.length) avisos.push({ tipo: "info", icono: "🎉", titulo: sinDisfrute.length + " sin fecha de disfrute", subtitulo: "Aprobado pero sin día elegido", accion: "dias" });

  try {
    if(diaReset !== 0){ const prox = calcularProximoReset(); if(prox){ const dias = Math.ceil((prox - ahora) / (1000*60*60*24)); if(dias >= 0 && dias <= 3){ avisos.push({ tipo: dias <= 1 ? "urgente" : "info", icono: "🔄", titulo: "Reset de propinas en " + dias + " día" + (dias !== 1 ? "s" : ""), subtitulo: formatearFechaBonita(fechaLocalStr(prox)), accion: "sistema" }); } } }
  } catch(e){}

  try {
    // Viajes sin depositar + lo que quedó pendiente (o se entregó de más) en el último depósito
    const pendiente = calcularPendienteDeposito();
    if(pendiente > 0){
      let enUltimaSemana = false, fechaLimite = null;
      try { if(diaReset !== 0){ const prox = calcularProximoReset(); if(prox){ fechaLimite = calcularLimiteDepositoReal(prox); fechaLimite.setHours(0,0,0,0); const ahoraDia = new Date(); ahoraDia.setHours(0,0,0,0); const diasHastaLimite = Math.ceil((fechaLimite - ahoraDia) / (1000*60*60*24)); if(diasHastaLimite >= 0 && diasHastaLimite <= 7) enUltimaSemana = true; } } } catch(e){}
      const diaHoy = new Date().getDay(); const diasDesdeRecordatorio = (diaHoy - diaRecordatorio + 7) % 7;
      const esDiaRecordatorio = (diaHoy === diaRecordatorio); const yaPasoRecordatorioEstaSemana = (diasDesdeRecordatorio >= 0 && diasDesdeRecordatorio <= 3);
      if(enUltimaSemana && fechaLimite) avisos.push({ tipo: "urgente", icono: "⚠️", titulo: "Última semana para depositar", subtitulo: "Límite: " + formatearFechaBonita(fechaLocalStr(fechaLimite)) + " · " + moneyText(pendiente), accion: "cierre" });
      else if(esDiaRecordatorio || yaPasoRecordatorioEstaSemana) avisos.push({ tipo: "info", icono: "💶", titulo: moneyText(pendiente) + " pendientes de depositar", subtitulo: "Propinas de viajes sin ingresar", accion: "cierre" });
    }
  } catch(e){}
  return avisos;
}

function ejecutarAccionAviso(accion){
  const m = document.getElementById("modalAvisos"); if(m) m.remove();
  try { if(accion === "dias") abrirDiasPantalla(); else if(accion === "cierre") abrirCierrePantalla(); else if(accion === "sistema"){ toggleMenu(); drawerTab("sistema"); } } catch(e){ console.warn("Acción aviso:", e); }
}

function abrirModalAvisos(){
  const prev = document.getElementById("modalAvisos"); if(prev) prev.remove();
  const avisos = obtenerAvisos(); if(!avisos.length){ mostrarToast("✅ Sin avisos pendientes"); return; }
  const m = document.createElement("div");
  m.id = "modalAvisos"; m.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px";
  let html = `<div style="background:#1e293b;border-radius:16px;padding:20px;max-width:400px;width:100%;border:1px solid #334155"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px"><div style="font-size:16px;font-weight:900;color:#fbbf24">🔔 Avisos</div><button type="button" onclick="document.getElementById('modalAvisos').remove()" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-weight:800;cursor:pointer;font-size:13px">✕</button></div>`;
  avisos.forEach(a => {
    const bg = a.tipo === "urgente" ? "#7f1d1d" : "#0f172a", border = a.tipo === "urgente" ? "#ef4444" : "#334155", color = a.tipo === "urgente" ? "#fca5a5" : "#e2e8f0";
    html += `<div onclick="ejecutarAccionAviso('${a.accion}')" style="background:${bg};border:1px solid ${border};border-radius:10px;padding:12px;margin-bottom:8px;display:flex;align-items:center;gap:10px;cursor:pointer"><span style="font-size:22px;flex-shrink:0">${a.icono}</span><div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:800;color:${color}">${a.titulo}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">${a.subtitulo}</div></div><span style="font-size:18px;color:#64748b">›</span></div>`;
  });
  html += `<button type="button" onclick="document.getElementById('modalAvisos').remove()" style="width:100%;margin-top:12px;background:#334155;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer">Cerrar</button></div>`;
  m.innerHTML = html; document.body.appendChild(m); m.addEventListener("click", (e) => { if(e.target === m) m.remove(); });
}

/* ==================== NOTIFICACIONES PROGRAMADAS ==================== */
async function asegurarAlarmasExactas(){
  try {
    const LN = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications;
    if(!LN || !LN.checkExactNotificationSetting) return true;
    const r = await LN.checkExactNotificationSetting();
    if(r.exact_alarm === 'granted') return true;
    if(safeStorage.get("uberCambioPidioAlarmas") === "1") return false;
    safeStorage.set("uberCambioPidioAlarmas", "1");
    if(confirm("⏰ Para que los recordatorios suenen a su hora, activa el permiso «Alarmas y recordatorios» para esta app.\n\n¿Abrir ajustes ahora?")){ await LN.requestExactNotificationSetting(); }
    return false;
  } catch(e){ return false; }
}

async function crearCanalRecordatorios(){
  const Cap = window.Capacitor;
  if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
  const LN = Cap.Plugins.LocalNotifications;
  try { 
    await LN.createChannel({ 
      id: 'recordatorios-alta', 
      name: 'Avisos y Recordatorios', 
      description: 'Avisos de jornada, depósitos, resets', 
      importance: 5, 
      visibility: 1, 
      sound: 'default', 
      vibration: true, 
      lights: true,
      actions: [
        { id: 'libre', title: '🟢 Modo Libre' },
        { id: 'fuera', title: '⚫ Fuera APP' }
      ]
    }); 
  } catch(e){ console.warn("Error creando canal", e); }
}

function calcularProximoAviso(){
  const ahora = new Date(); const [hh, mm] = horaRecordatorio.split(":").map(Number);
  let proximo = new Date();
  proximo.setDate(proximo.getDate() + (diaRecordatorio + 7 - proximo.getDay()) % 7);
  proximo.setHours(hh, mm, 0, 0);
  if(proximo <= ahora) { proximo.setDate(proximo.getDate() + 7); }
  return proximo;
}

/* Festivos por caducar: un aviso cada día de trabajo a la hora de empezar el turno
   (no al abrir la app: para eso está la campana). IDs 300000-300099. */
function calcularAvisosFestivosTurno(desde){
  const lista = [];
  const turno = (typeof cargarMiTurnoEmpresa === 'function' ? cargarMiTurnoEmpresa() : "09:00") || "09:00";
  const [th, tm] = turno.split(":").map(Number);
  for (let d = 0; d < 14; d++) {
    const dia = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + d, th || 0, tm || 0, 0);
    if (dia.getTime() <= desde.getTime()) continue;
    const fecha = fechaLocalStr(dia);
    if (typeof tipoDiaLibre === 'function' && tipoDiaLibre(fecha)) continue;
    const inicioDia = new Date(dia); inicioDia.setHours(0,0,0,0);
    const urg = festivos.filter(f => {
      if(!f.trabajado || f.solicitado || f.sacrificado) return false;
      const cad = fechaCaducidad(f); if(!cad) return false;
      const c = new Date(cad); c.setHours(0,0,0,0);
      const quedan = Math.ceil((c - inicioDia) / 86400000);
      return quedan >= 0 && quedan <= 15;
    });
    if (!urg.length) continue;
    const body = urg.length === 1
      ? `Te queda poco para solicitar el festivo del ${formatearFechaBonita(urg[0].fecha)} (${urg[0].nombre}).`
      : `Tienes ${urg.length} festivos a punto de caducar. Revísalos.`;
    lista.push({ id: 300000 + d, title: '💼 Días pendientes de solicitar', body, channelId: 'recordatorios-alta', schedule: { at: dia, allowWhileIdle: true } });
  }
  return lista;
}

async function programarAvisosFestivos(){
  const Cap = window.Capacitor; if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
  const LN = Cap.Plugins.LocalNotifications;
  try {
    const perm = await LN.checkPermissions(); if(perm.display !== 'granted') return;
    await crearCanalRecordatorios();
    const pending = await LN.getPending(); const aBorrar = pending.notifications.filter(n => n.id >= 300000 && n.id < 400000); if(aBorrar.length > 0) await LN.cancel({ notifications: aBorrar });
    const notificaciones = calcularAvisosFestivosTurno(new Date());
    if(notificaciones.length > 0){ await LN.schedule({ notifications: notificaciones }); }
  } catch(e){}
}

async function programarAvisosResetPropinas(){
  const Cap = window.Capacitor; if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
  const LN = Cap.Plugins.LocalNotifications;
  try {
    const perm = await LN.checkPermissions(); if(perm.display !== 'granted') return;
    await crearCanalRecordatorios();
    const pending = await LN.getPending(); const aBorrar = pending.notifications.filter(n => n.id >= 400000 && n.id < 500000); if(aBorrar.length > 0) await LN.cancel({ notifications: aBorrar });
    if(diaReset === 0) return;
    const proxReset = calcularProximoReset(); if(!proxReset) return;
    const ahora = new Date();
    const [hh, mm] = horaRecordatorio.split(":").map(Number);
    let fechaLimite = calcularLimiteDepositoReal(proxReset);
    let fechaPreparacion = new Date(fechaLimite.getTime()); let diasHastaViernes = (fechaLimite.getDay() + 7 - 5) % 7; if(diasHastaViernes === 0) diasHastaViernes = 7; fechaPreparacion.setDate(fechaPreparacion.getDate() - diasHastaViernes); fechaPreparacion.setHours(hh, mm, 0, 0);
    let fechaUltimaSemana = new Date(fechaLimite.getTime()); let diasHastaMartes = (fechaLimite.getDay() + 7 - 2) % 7; fechaUltimaSemana.setDate(fechaUltimaSemana.getDate() - diasHastaMartes); fechaUltimaSemana.setHours(hh, mm, 0, 0);
    const alertas = [{ fecha: fechaPreparacion, title: '📅 Último viernes de margen', body: `Aprovecha hoy que las máquinas están abiertas. El límite real para ingresar las propinas es el ${nombreDiaLimite} de la próxima semana.` }];
    if(!esMismoDia) alertas.push({ fecha: fechaUltimaSemana, title: '🔔 ¡Empieza tu semana de entrega!', body: `Tienes hasta el ${nombreDiaLimite} para meter las propinas en las máquinas.` });
    alertas.push({ fecha: fechaLimite, title: '⚠️ ¡ÚLTIMO DÍA DE ENTREGA!', body: 'Hoy es el último día para meter el dinero de las propinas en las máquinas.' });
    const notificaciones = [];
    alertas.forEach((a, index) => { if(a.fecha.getTime() <= ahora.getTime()) return; const idFinal = 400000 + (a.fecha.getMonth() * 100 + a.fecha.getDate()) * 10 + index; notificaciones.push({ id: idFinal, title: a.title, body: a.body, channelId: 'recordatorios-alta', schedule: { at: a.fecha, allowWhileIdle: true } }); });
    if(notificaciones.length > 0){ await LN.schedule({ notifications: notificaciones }); }
  } catch(e){}
}

async function programarAvisosDeposito(){
  const Cap = window.Capacitor; if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
  const LN = Cap.Plugins.LocalNotifications;
  try {
    const perm = await LN.checkPermissions(); if(perm.display !== 'granted') return;
    await crearCanalRecordatorios();
    const pending = await LN.getPending(); const aBorrar = pending.notifications.filter(n => n.id >= 500000 && n.id < 600000); if(aBorrar.length > 0) await LN.cancel({ notifications: aBorrar });
    
    // 👇 ARREGLO: Sumamos solo lo que hay en el historial actual
    const pendiente = calcularPendienteDeposito(); 
    if(pendiente <= 0) return;
    
    const ahora = new Date(); const proximoAviso = calcularProximoAviso();
    let fechaLimite = null;
    const proxReset = (diaReset !== 0) ? calcularProximoReset() : null;
    if(proxReset){ fechaLimite = calcularLimiteDepositoReal(proxReset); }
    let cuando = proximoAviso; let notif;
    const unaSemana = 7 * 24 * 3600 * 1000;
    
    if(fechaLimite && proximoAviso.getTime() > fechaLimite.getTime()){ 
        cuando = fechaLimite; 
        // Texto corto para que no se corte
        notif = { id: 500001, title: '⚠️ Último día de entrega', body: `Te quedan ${moneyText(pendiente)} por ingresar antes de nómina.` }; 
    }
    else if(fechaLimite && (fechaLimite.getTime() - proximoAviso.getTime()) < unaSemana){ 
        // Texto corto para que no se corte
        notif = { id: 500001, title: '⚠️ Última semana antes de nómina', body: `Aún tienes ${moneyText(pendiente)} pendientes de entregar.` }; 
    }
    else { 
        // Texto corto para que no se corte
        notif = { id: 500002, title: '💶 Recordatorio de depósito', body: `Tienes ${moneyText(pendiente)} acumulados. Recuerda ingresarlos.` }; 
    }
    
    if(cuando.getTime() <= ahora.getTime()) return;
    await LN.schedule({ notifications: [{ id: notif.id, title: notif.title, body: notif.body, channelId: 'recordatorios-alta', schedule: { at: cuando, allowWhileIdle: true } }] });
  } catch(e){}
}

/* ---- Aviso para fichar: X min antes de tu hora de empezar, solo los días que trabajas ----
   Se programan los próximos 14 días (ids 710000-710013). Se recalcula al abrir la app y al
   cambiar el turno, los días personales/vacaciones/empresa o los festivos. */
const ID_AVISO_FICHAR = 710000;
const AVISO_FICHAR_ANTES_SEG = 20;   // el aviso salta 20 s antes de poder fichar (08:39:40 para fichar a las 08:40)
function minutosAvisoFichar() { const v = parseInt(safeStorage.get("uberCambioAvisoFicharMin")); return isNaN(v) ? 20 : v; }

function calcularAvisosFichar(desde) {
  const lista = [];
  const minAntes = minutosAvisoFichar();
  if (minAntes <= 0) return lista;
  const turno = (typeof cargarMiTurnoEmpresa === 'function' ? cargarMiTurnoEmpresa() : "09:00") || "09:00";
  const [th, tm] = turno.split(":").map(Number);
  for (let d = 0; d < 14; d++) {
    const dia = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + d);
    const fecha = fechaLocalStr(dia);
    if (typeof tipoDiaLibre === 'function' && tipoDiaLibre(fecha)) continue;   // descanso, festivo, vacaciones, empresa
    // Hora a partir de la que se puede fichar (p. ej. 08:40) y aviso 20 s antes (08:39:40)
    const horaFichar = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), th || 0, (tm || 0) - minAntes, 0);
    const cuando = new Date(horaFichar.getTime() - AVISO_FICHAR_ANTES_SEG * 1000);
    if (cuando.getTime() <= desde.getTime()) continue;
    if (d === 0 && typeof cocheActual !== 'undefined' && cocheActual) continue;  // hoy ya estás trabajando
    const hhmm = String(horaFichar.getHours()).padStart(2, "0") + ":" + String(horaFichar.getMinutes()).padStart(2, "0");
    lista.push({ id: ID_AVISO_FICHAR + d, title: "🕘 Hora de fichar", body: `Ficha a las ${hhmm}. Empiezas a las ${turno}.`, channelId: 'recordatorios-alta', schedule: { at: cuando, allowWhileIdle: true } });
  }
  return lista;
}

async function programarAvisosFichar(){
  const Cap = window.Capacitor; if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return;
  const LN = Cap.Plugins.LocalNotifications;
  try {
    const perm = await LN.checkPermissions(); if(perm.display !== 'granted') return;
    await crearCanalRecordatorios();
    const pending = await LN.getPending();
    const aBorrar = pending.notifications.filter(n => n.id >= ID_AVISO_FICHAR && n.id < ID_AVISO_FICHAR + 100);
    if(aBorrar.length > 0) await LN.cancel({ notifications: aBorrar });
    const lista = calcularAvisosFichar(new Date());
    if(lista.length) await LN.schedule({ notifications: lista });
  } catch(e){ console.warn("Error programando avisos de fichar", e); }
}

async function checkFestivosCaducidad(){
  const hoy = fechaLocalStr(); if(safeStorage.get("uberCambioUltimoAvisoFestivos") === hoy) return;
  const urgentes = festivos.filter(f => { if(!f.trabajado || f.solicitado || f.sacrificado) return false; const d = diasHastaCaducar(f); return d >= 0 && d <= 15; });
  if(urgentes.length === 0) return;
  safeStorage.set("uberCambioUltimoAvisoFestivos", hoy);
  try { const Cap = window.Capacitor; if(!Cap || !Cap.Plugins || !Cap.Plugins.LocalNotifications) return; const LN = Cap.Plugins.LocalNotifications; await LN.schedule({ notifications: [{ id: 2001, title: '💼 Días pendientes de solicitar', body: urgentes.length === 1 ? `Tienes 1 festivo a punto de caducar. Revísalo.` : `Tienes ${urgentes.length} festivos a punto de caducar. Revísalos.`, schedule: { at: new Date(), allowWhileIdle: true } }] }); } catch(e){}
}

function checkAutoResetPropinas(){
  if(diaReset === 0) return;
  if(!ultimoResetPropinas){ ultimoResetPropinas = new Date().toISOString(); saveUltimoResetPropinas(); return; }
  const prox = proximoResetDesde(new Date(ultimoResetPropinas)); if(!prox) return;
  const now = new Date();
  if(now >= prox){
    const h = loadHistoricoResets(); h.push({ fecha: now.toISOString(), propinas: totalTips }); saveHistoricoResets(h);
    totalTips = 0; saveTips(); archivarOpsPorDia(loadHistorialOps()); saveHistorialOps([]);
    // Lo pendiente (o entregado de más) se ajusta en la nómina: empezamos el periodo a cero
    if(typeof saveSaldoArrastre === "function") saveSaldoArrastre(0);
    safeStorage.remove("uberCambioPeajesHistorial");
    limpiarTodasLasRutas(3);
    ultimoResetPropinas = now.toISOString(); saveUltimoResetPropinas();
    resetSkip = 0; saveResetSkip();
    renderStockList(); renderResetPanel(); programarAvisosDeposito();
  }
}
