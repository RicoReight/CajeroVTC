/* jornada/menu-estado.js — Menú deslizante 'Estado de la jornada' (resumen de hoy y botones de estado). */

function abrirMenuEstado() {
  let drawer = document.getElementById("drawerEstado");
  let overlay = document.getElementById("overlayEstado");

  if (!drawer) {
    overlay = document.createElement("div");
    overlay.id = "overlayEstado";
    overlay.style.display = "none";
    overlay.onclick = cerrarMenuEstado;
    document.body.appendChild(overlay);

    drawer = document.createElement("div");
    drawer.id = "drawerEstado";
    document.body.appendChild(drawer);
  }

  const T = tiemposHoy();
  let sLibre = T.libre, sOcupado = T.ocupado, sIncidencia = T.incidencia, sDescanso = T.descanso, sFuera = T.fuera;

  const formatT = (totalSegs) => {
    const h = Math.floor(totalSegs / 3600);
    const m = Math.floor((totalSegs % 3600) / 60);
    return `${h}h ${m}m`;
  };

  const horasApp = sLibre + sOcupado;
  const jornadaTotal = horasApp + sIncidencia + sFuera;

  const gpsOn = (typeof geoActivo !== 'undefined' && geoActivo);
  const coche = (typeof cocheActual !== 'undefined' && cocheActual) ? cocheActual : "";

  // Los 5 estados con el tiempo de hoy de cada uno; el activo va de su color
  const ESTADOS = [
    ["libre", "Libre", "App on", "var(--libre)", sLibre],
    ["ocupado", "Ocupado", "Con cliente", "var(--ocup)", sOcupado],
    ["descanso", "Descanso", "Pausa", "var(--desc)", sDescanso],
    ["incidencia", "Incidencia", "Repostar", "var(--inci)", sIncidencia],
    ["fuera", "Fuera de la app", "Extras", "var(--fuera)", sFuera]
  ];
  const botones = ESTADOS.map(([k, n, sub, col, sg]) => {
    const on = estadoApp === k;
    return `<button type="button" class="sdb${on ? " on" : ""}" style="${on ? "background:" + col + ";border-color:" + col : ""}" onclick="cambiarEstadoApp('${k}')"><i style="background:${col}"></i><div style="text-align:left">${n}<br><small>${sub}</small></div><span>${formatT(sg)}</span></button>`;
  }).join("");

  drawer.innerHTML = `
    <div class="sd-cab">
      <h3>Estado<small>Hoy${coche ? " · coche " + coche : " · sin coche"}</small></h3>
      <button type="button" class="icon" onclick="cerrarMenuEstado()" aria-label="Cerrar">${ico("x")}</button>
    </div>
    <div class="sd-res">
      <div><span>HORAS APP</span><b style="color:var(--info)">${formatT(horasApp)}</b></div>
      <div><span>JORNADA</span><b>${formatT(jornadaTotal)}</b></div>
      <div><span>DESCANSO</span><b style="color:var(--desc)">${formatT(sDescanso)}</b></div>
    </div>
    ${botones}
    <div class="sd-gps">
      ${ico("navigation")}<div>GPS<small>${gpsOn ? "Grabando la ruta" : "Parado"}</small></div>
      <button type="button" class="toggle${gpsOn ? " on" : ""}" aria-label="GPS" onclick="${gpsOn ? "detenerGeolocalizacion()" : "iniciarGeolocalizacion()"}; cerrarMenuEstado();"></button>
    </div>
    <button type="button" class="btn fin ancho sd-fin" onclick="finalizarJornadaCompleta()">${ico("flag")} Finalizar jornada</button>
  `;

  overlay.style.display = "block";
  setTimeout(() => { overlay.style.opacity = "1"; drawer.style.transform = "translateX(0)"; }, 10);
}

function cerrarMenuEstado() {
  const drawer = document.getElementById("drawerEstado");
  const overlay = document.getElementById("overlayEstado");
  if (drawer && overlay) {
    drawer.style.transform = "";
    overlay.style.opacity = "0";
    setTimeout(() => { overlay.style.display = "none"; }, 300);
  }
}


/* ==================== CORREGIR TIEMPOS DE HOY ====================
   Por si los contadores se pierden (p. ej. memoria llena): se ponen a mano los totales
   de hoy. El tramo en curso sigue contando encima. */
function abrirCorregirTiemposHoy(){
  const T = tiemposHoy();
  const v = sg => ({ h: Math.floor(sg / 3600), m: Math.floor((sg % 3600) / 60) });
  const filas = [["libre","Libre",T.libre],["ocupado","Ocupado",T.ocupado],["incidencia","Incidencia",T.incidencia],["fuera","Fuera App",T.fuera],["descanso","Descanso",T.descanso]];
  const inp = "width:62px;text-align:center;font-weight:900;margin:0";
  uiVentana("modalCorregirTiempos", `<h3>Corregir tiempos de hoy</h3><div class="sub">El total de hoy de cada estado, en horas y minutos.</div>
    ${filas.map(([k, n, sg]) => { const x = v(sg); return `<div class="ln"><span style="flex:1;color:var(--tx);font-weight:700">${n}</span><input id="corrH_${k}" type="number" inputmode="numeric" min="0" max="23" value="${x.h}" style="${inp}"><span>h</span><input id="corrM_${k}" type="number" inputmode="numeric" min="0" max="59" value="${x.m}" style="${inp}"><span>m</span></div>`; }).join("")}
    <div class="ln"><span style="flex:1;color:var(--tx);font-weight:700">Viajes</span><input id="corrViajes" type="number" inputmode="numeric" min="0" value="${typeof contarViajesDia === 'function' ? contarViajesDia(fechaLocalStr()) : 0}" style="${inp}"></div>
    <div class="cta"><button type="button" class="btn" onclick="document.getElementById('modalCorregirTiempos').remove()">Cancelar</button><button type="button" class="btn p" onclick="guardarCorregirTiemposHoy()">${ico("check")} Guardar</button></div>`);
}

function guardarCorregirTiemposHoy(){
  const hoy = fechaLocalStr();
  const leer = k => {
    const h = parseInt((document.getElementById("corrH_" + k) || {}).value) || 0;
    const mi = parseInt((document.getElementById("corrM_" + k) || {}).value) || 0;
    // El tramo en curso se suma solo: lo guardado es el total menos ese tramo
    const tramo = (estadoApp === k) ? segundosTramoActual() : 0;
    return Math.max(0, Math.max(0, h) * 3600 + Math.max(0, mi) * 60 - tramo);
  };
  segundosLibreHoy = leer("libre"); segundosOcupadoHoy = leer("ocupado"); segundosIncidenciaHoy = leer("incidencia");
  segundosFueraHoy = leer("fuera"); segundosDescansoHoy = leer("descanso");
  safeStorage.set("uberCambioTiempoLibre_" + hoy, segundosLibreHoy);
  safeStorage.set("uberCambioTiempoOcupado_" + hoy, segundosOcupadoHoy);
  safeStorage.set("uberCambioTiempoIncidencia_" + hoy, segundosIncidenciaHoy);
  safeStorage.set("uberCambioTiempoDescanso_" + hoy, segundosDescansoHoy);
  safeStorage.set("uberCambioTiempoFuera_" + hoy, segundosFueraHoy);
  const viajes = parseInt((document.getElementById("corrViajes") || {}).value);
  if (!isNaN(viajes) && viajes >= 0) safeStorage.set("uberCambioViajes_" + hoy, String(viajes));
  // El historial guarda el máximo: se reescribe la entrada de hoy con lo corregido
  try {
    const h = JSON.parse(safeStorage.get("uberCambioHistorialJornadas") || "[]");
    const i = Array.isArray(h) ? h.findIndex(x => x && x.fecha === hoy) : -1;
    if (i >= 0) { h.splice(i, 1); safeStorage.set("uberCambioHistorialJornadas", JSON.stringify(h)); }
  } catch(e){}
  if (typeof guardarJornadaEnHistorial === "function") guardarJornadaEnHistorial();
  const mo = document.getElementById("modalCorregirTiempos"); if (mo) mo.remove();
  if (typeof renderResumenJornada === "function") renderResumenJornada();
  if (typeof actualizarBotonCochePrincipal === "function") actualizarBotonCochePrincipal();
  abrirMenuEstado();
  if (typeof mostrarToast === "function") mostrarToast("✅ Tiempos de hoy corregidos");
}
