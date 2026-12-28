/* jornada/pestana.js — Pestaña "Jornada": estado de hoy en grande (círculo), los 5 estados,
   efectivo / propinas / km / viajes, ruta, finalizar y últimas jornadas.
   Solo pinta: usa las mismas funciones de la jornada (tiemposHoy, cambiarEstadoApp, …). */

let __jornadaHoyTimer = null;

function abrirJornadaHoy() {
  const p = document.getElementById("jornadaHoyPantalla"); if (!p) return;
  p.style.display = "block";
  renderJornadaHoy();
  if (__jornadaHoyTimer) clearInterval(__jornadaHoyTimer);
  __jornadaHoyTimer = setInterval(() => { if (p.style.display !== "none") renderJornadaHoy(); }, 5000);
}
function cerrarJornadaHoy() {
  const p = document.getElementById("jornadaHoyPantalla"); if (p) p.style.display = "none";
  if (__jornadaHoyTimer) { clearInterval(__jornadaHoyTimer); __jornadaHoyTimer = null; }
}

/** Cambia de estado desde la pestaña y la vuelve a pintar. */
function estadoDesdeJornada(k) { cambiarEstadoApp(k); renderJornadaHoy(); }

function renderJornadaHoy() {
  const cont = document.getElementById("jornadaHoyContenido"); if (!cont) return;
  const hoy = fechaLocalStr();
  const T = tiemposHoy();
  const coche = (typeof cocheActual !== "undefined" && cocheActual) ? cocheActual : "";
  const d = new Date();
  const sub = document.getElementById("jornadaHoySub");
  if (sub) sub.textContent = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "short" }).replace(/^./, (c) => c.toUpperCase()) + (coche ? " · coche " + coche : " · sin coche");

  const ESTADOS = {
    libre: ["Libre", "var(--libre)"], ocupado: ["Ocupado", "var(--ocup)"], descanso: ["Descanso", "var(--desc)"],
    incidencia: ["Incid.", "var(--inci)"], fuera: ["Fuera", "var(--fuera)"]
  };
  const actual = ESTADOS[estadoApp] ? estadoApp : null;
  const color = actual ? ESTADOS[actual][1] : "var(--s3)";

  // Círculo: parte de la jornada que llevas en el estado actual
  const tramo = (estadoApp !== "offline" && coche) ? T.tramo : 0;
  const hh = String(Math.floor(tramo / 3600)).padStart(2, "0"), mm = String(Math.floor((tramo % 3600) / 60)).padStart(2, "0");
  const base = Math.max(1, T.total + T.descanso);
  const pct = actual ? Math.min(100, Math.round(((T[actual] || 0) / base) * 100)) : 0;
  const etiqueta = actual ? ESTADOS[actual][0].replace(".", "").toUpperCase() : (coche ? "SIN ESTADO" : "SIN COCHE");

  const tot = totalesOpsDia(hoy);
  const kms = calcularKmsTotales(hoy);
  const viajes = contarViajesDia(hoy);

  const botones = Object.keys(ESTADOS).map((k) => {
    const on = estadoApp === k;
    return `<button type="button" class="${on ? "on" : ""}" style="${on ? `border-color:${ESTADOS[k][1]};background:color-mix(in srgb, ${ESTADOS[k][1]} 18%, var(--s1))` : ""}" onclick="estadoDesdeJornada('${k}')"><i style="background:${ESTADOS[k][1]}"></i>${ESTADOS[k][0]}</button>`;
  }).join("");

  // Últimas 2 jornadas guardadas (sin contar hoy)
  let historial = [];
  try { historial = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]") || []; } catch (e) {}
  const ultimas = historial.filter((h) => h && h.fecha && h.fecha !== hoy).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 2);

  cont.innerHTML = `
    <div class="card jhero">
      <div class="ring" style="background:conic-gradient(${color} 0 ${pct}%, var(--s3) ${pct}% 100%)">
        <div><span style="color:${actual ? color : "var(--tx2)"}">${etiqueta}</span><b>${hh}:${mm}</b><small>en este estado</small></div>
      </div>
      <div class="jhoras">
        <div><span>Horas app</span><b style="color:var(--info)">${formatoHM(T.efectivo)}</b></div>
        <div><span>Jornada</span><b>${formatoHM(T.total)}</b></div>
        <div><span>Descanso</span><b style="color:var(--desc)">${formatoHM(T.descanso)}</b></div>
      </div>
    </div>
    <div class="estados">${botones}</div>
    <div class="jstats">
      <div onclick="abrirHistorialOpsPantalla()" title="Efectivo de hoy">${ico("banknote")}<b style="color:var(--money)">${moneyText(tot.efectivo)}</b></div>
      <div onclick="abrirHistorialOpsPantalla()" title="Propinas de hoy">${ico("hand-coins")}<b style="color:var(--warn)">${moneyText(tot.propinas)}</b></div>
      <div onclick="irPestana('mapa')" title="Kilómetros de hoy">${ico("route")}<b>${String(kms).replace(".", ",")}</b></div>
      <div title="Viajes de hoy">${ico("map-pin")}<b>${viajes}</b></div>
    </div>
    <div class="jacc">
      <button type="button" class="btn" onclick="irPestana('mapa')">${ico("map")} Ruta de hoy</button>
      <button type="button" class="btn fin" onclick="finalizarJornadaCompleta().then(() => renderJornadaHoy())">${ico("flag")} Finalizar</button>
    </div>
    <div class="fila-titulo"><span class="grp">ÚLTIMAS JORNADAS</span><button type="button" class="vertodo" onclick="abrirJornadaPantalla()">Ver todas ${ico("chevron-right")}</button></div>
    ${ultimas.length ? ultimas.map(htmlFilaJornada).join("") : `<div class="card vacio">Aún no hay jornadas guardadas.</div>`}
  `;
}
