/* calendario/pantalla.js — Pantalla del calendario (resumen del año, mes, cambiar mes/año) y modo PC. */

/* ==================== AGRUPAR FECHAS (Para el nuevo diseño) ==================== */
function obtenerRangosFechas(fechas) {
  if (!fechas || fechas.length === 0) return [];
  const sorted = [...fechas].sort();
  const rangos = [];
  let inicio = sorted[0];
  let anterior = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const actual = sorted[i];
    const d1 = new Date(anterior);
    const d2 = new Date(actual);
    // Diferencia en días (añadimos 1 hora de margen por cambios de zona horaria)
    const diff = (d2 - d1) / (1000 * 60 * 60 * 24);
    
    if (diff > 0.9 && diff < 1.1) { // Son días consecutivos
      anterior = actual;
    } else {
      rangos.push({ inicio, fin: anterior });
      inicio = actual;
      anterior = actual;
    }
  }
  rangos.push({ inicio, fin: anterior });

  return rangos.map(r => {
    const p1 = r.inicio.split("-");
    const p2 = r.fin.split("-");
    let texto = "";
    if (r.inicio === r.fin) texto = `El ${p1[2]}/${p1[1]}`;
    else texto = `Del ${p1[2]}/${p1[1]} al ${p2[2]}/${p2[1]}`;
    
    const date1 = new Date(r.inicio);
    const date2 = new Date(r.fin);
    const dias = Math.round((date2 - date1) / (1000 * 60 * 60 * 24)) + 1;
    return { texto, dias };
  });
}

function renderDiasTrabajo(){
  const cont = document.getElementById("diasContenido");
  if(!cont) return;

  const anioActual = new Date().getFullYear();
  const anioSiguiente = anioActual + 1;
  const hoyStr = fechaLocalStr();

  const aniosBase = [anioActual, anioSiguiente];
  const aniosConPendientes = [];
  const aniosConFestivos = [...new Set(festivos.map(f => parseInt(f.fecha.slice(0,4))))];
  
  aniosConFestivos.forEach(a => {
    if(a >= anioActual) return;
    const lista = festivos.filter(f => parseInt(f.fecha.slice(0,4)) === a);
    if(lista.some(estaPendiente)) aniosConPendientes.push(a);
  });

  const aniosConPersonales = [...new Set(diasPersonales.map(d => parseInt(d.fecha.slice(0,4))))].filter(a => a >= anioActual);
  // El año anterior sigue visible mientras sus vacaciones no hayan caducado (hasta fin de febrero)
  const aniosConVacPendientes = (vacAsignadas(anioActual - 1) > 0 && new Date() <= vacFinPlazo(anioActual - 1)) ? [anioActual - 1] : [];
  const anios = [...new Set([...aniosBase, ...aniosConPendientes, ...aniosConPersonales, ...aniosConVacPendientes])].sort();

  if(!anios.includes(diasAnioVista)) diasAnioVista = anioActual;

  const festivosAnio = festivos.filter(f => parseInt(f.fecha.slice(0,4)) === diasAnioVista);

  const solicitados = festivosAnio.filter(f => estadoFestivo(f) === "solicitado").length;
  const aprobados   = festivosAnio.filter(f => estadoFestivo(f) === "aprobado").length;
  const completados = festivosAnio.filter(f => estadoFestivo(f) === "completado").length;
  const acumuladosTrab  = festivosAnio.filter(f => estadoFestivo(f) === "acumulado" && !esDiaNoTrabajado(f.fecha)).length;
  const acumuladosLibre = festivosAnio.filter(f => estadoFestivo(f) === "acumulado" &&  esDiaNoTrabajado(f.fecha)).length;
  const porCaducar  = festivosAnio.filter(f => estadoFestivo(f) === "porCaducar").length;

  const personalesAnio = diasPersonales.filter(d =>
    parseInt(d.fecha.slice(0,4)) === diasAnioVista && (!d.tipo || d.tipo === "personal")
  );
  const personalesRestantes = Math.max(0, 2 - personalesAnio.length);
  const vacacionesAnio = diasPersonales.filter(d =>
    parseInt(d.fecha.slice(0,4)) === diasAnioVista && d.tipo === "vacacion"
  );

  let html = "";

  // 1. BOTÓN MODO WEB (Oculto en PC por CSS)
  const btnTexto = modoWebActivo ? "🔴 DETENER MODO WEB" : "🌐 ACTIVAR MODO WEB (PC)";
  const btnBg = modoWebActivo ? "#7f1d1d" : "#0891b2";
  const ipDisplay = modoWebActivo ? "block" : "none";
  let ipHtml = "";
  if (modoWebActivo && servidorWeb) {
    let ipStr = "IP_DEL_MOVIL";
    if (servidorWeb.urls && servidorWeb.urls.length > 0) ipStr = servidorWeb.urls[0].split(':')[1].replace('//', '');
    else if (servidorWeb.url) ipStr = servidorWeb.url.split(':')[1].replace('//', '');
    ipHtml = `<div style="font-size:13px; color:#fff; margin-bottom:8px;">Abre esta dirección en el navegador de tu PC:</div><div style="font-size:22px; font-weight:900; color:#4ade80; letter-spacing:1px;">http://${ipStr}:8080</div>`;
  }

  html += `
    <div class="dias-modo-web" style="text-align:center; margin-bottom: 14px;">
      <div style="font-size:12px; color:#38bdf8; font-weight:900; margin-bottom:10px;">💻 GESTIÓN DESDE EL PC O TABLET</div>
      <button type="button" id="btnModoWeb" onclick="toggleModoWeb()" style="width:100%; background:${btnBg}; color:#fff; border:none; border-radius:10px; padding:12px; font-weight:800; font-size:14px; cursor:pointer;">
        ${btnTexto}
      </button>
      <div id="ipWebDisplay" style="display:${ipDisplay}; margin-top:14px; padding:12px; background:#0f172a; border:1px dashed #4ade80; border-radius:10px; line-height:1.5;">
        ${ipHtml}
      </div>
    </div>
  `;

  // 2. AÑOS
  html += `<div class="pc-anios" style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap">`;
  anios.forEach(a => {
    const act = a === diasAnioVista;
    const tienePend = aniosConPendientes.includes(a) && a < anioActual;
    html += `<button type="button" onclick="cambiarAnioVista(${a})"
      style="flex:1;min-width:70px;padding:10px;border-radius:10px;border:2px solid ${act?'#3b82f6':'#334155'};
             background:${act?'#1e40af':'#0f172a'};color:${act?'#fff':'#94a3b8'};
             font-weight:800;cursor:pointer;font-size:14px;position:relative">
      ${a}${tienePend ? '<span style="position:absolute;top:2px;right:6px;font-size:10px;color:#fbbf24">⚠</span>' : ''}
    </button>`;
  });
  html += `</div>`;

  // 3. ESTADÍSTICAS
  html += `
    <div class="pc-stats" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px">
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#f97316;font-weight:900">💼 TRABAJADOS</div>
        <div style="font-size:22px;font-weight:900;color:#f97316;margin-top:4px">${acumuladosTrab}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#22d3ee;font-weight:900">🏖️ LIBRANZA</div>
        <div style="font-size:22px;font-weight:900;color:#22d3ee;margin-top:4px">${acumuladosLibre}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#fbbf24;font-weight:900">🟡 CADUCAN</div>
        <div style="font-size:22px;font-weight:900;color:#fbbf24;margin-top:4px">${porCaducar}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#ec4899;font-weight:900">🟣 SOLICITADOS</div>
        <div style="font-size:22px;font-weight:900;color:#ec4899;margin-top:4px">${solicitados}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#4ade80;font-weight:900">🟢 APROBADOS</div>
        <div style="font-size:22px;font-weight:900;color:#4ade80;margin-top:4px">${aprobados}</div>
      </div>
      <div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:10px">
        <div style="font-size:10px;color:#94a3b8;font-weight:900">⚪ COMPLETADOS</div>
        <div style="font-size:22px;font-weight:900;color:#94a3b8;margin-top:4px">${completados}</div>
      </div>
    </div>
  `;

  // 4. CALENDARIO
  const nombresMes = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
  html += `
    <div class="pc-calendario" style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;margin-bottom:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <button type="button" onclick="cambiarMesVista(-1)" style="background:#334155;color:#fff;border:none;width:36px;height:36px;border-radius:10px;font-size:18px;font-weight:900;cursor:pointer">◀</button>
        <div style="font-size:16px;font-weight:900;color:#38bdf8">${nombresMes[diasMesVista]} (${diasMesVista+1}) ${diasAnioVista}</div>
        <button type="button" onclick="cambiarMesVista(1)" style="background:#334155;color:#fff;border:none;width:36px;height:36px;border-radius:10px;font-size:18px;font-weight:900;cursor:pointer">▶</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:8px">
        ${["L","M","X","J","V","S","D"].map(d => `<div style="text-align:center;font-size:11px;color:#64748b;font-weight:900">${d}</div>`).join("")}
      </div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">
        ${renderCalendarioMes()}
      </div>
      <div style="margin-top:14px;padding-top:12px;border-top:1px solid #334155;font-size:11px;color:#94a3b8;">
        <div style="font-size:10px;color:#64748b;font-weight:900;letter-spacing:0.5px;margin-bottom:6px">📅 LEYENDA</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;">
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(56,189,248,0.7);border:2px solid #38bdf8"></div>Acumulado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(251,191,36,0.7);border:2px solid #fbbf24"></div>Por caducar</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(239,68,68,0.7);border:2px solid #ef4444"></div>Caducado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(236,72,153,0.7);border:2px solid #ec4899"></div>Solicitado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(74,222,128,0.7);border:2px solid #4ade80"></div>Aprobado</div>
          <div style="display:flex;align-items:center;gap:6px"><div style="width:14px;height:14px;border-radius:4px;background:rgba(148,163,184,0.7);border:2px solid #94a3b8"></div>Completado</div>
        </div>
      </div>
    </div>
  `;

  // 5. VACACIONES
  {
    const vr = vacResumen(diasAnioVista);
    const asignadas = vr.asignadas;
    const usadas = vr.usadas;
    const restantes = Math.max(0, asignadas - usadas);
    const pasadas = usadas > asignadas && asignadas > 0;
    const caducadas = vr.caducado && restantes > 0;
    const color = pasadas ? "#f87171" : (restantes === 0 && asignadas > 0 ? "#fbbf24" : "#22d3ee");
    const fmtPlazo = (d) => d.getDate() + " feb " + d.getFullYear();
    // Lo que sobró del año anterior y aún se puede gastar (hasta fin de febrero de este año)
    const vrPrev = vacResumen(diasAnioVista - 1);
    const pendientesPrev = (!vrPrev.caducado && vrPrev.asignadas > 0) ? Math.max(0, vrPrev.restantes) : 0;
    let htmlArrastreVac = "";
    if(pendientesPrev > 0){
      htmlArrastreVac += `<div style="margin-top:10px;background:#422006;border:1px solid #f59e0b;border-radius:8px;padding:8px 10px;font-size:12px;color:#fde68a;font-weight:700">📦 Te quedan <b>${pendientesPrev}</b> día${pendientesPrev!==1?"s":""} de ${diasAnioVista-1} · caducan el ${fmtPlazo(vrPrev.plazo)}</div>`;
    }
    if(vr.deAnterior > 0){
      htmlArrastreVac += `<div style="margin-top:6px;font-size:11px;color:#94a3b8">↪️ ${vr.deAnterior} día${vr.deAnterior!==1?"s":""} de ene-feb se descuentan de ${diasAnioVista-1}</div>`;
    }
    if(vr.delSiguiente > 0){
      htmlArrastreVac += `<div style="margin-top:6px;font-size:11px;color:#94a3b8">↪️ Incluye ${vr.delSiguiente} día${vr.delSiguiente!==1?"s":""} cogido${vr.delSiguiente!==1?"s":""} en ene-feb de ${diasAnioVista+1}</div>`;
    }
    if(asignadas > 0 && restantes > 0){
      htmlArrastreVac += `<div style="margin-top:6px;font-size:11px;color:${caducadas?"#f87171":"#94a3b8"}">${caducadas ? "❌ Caducaron el" : "⏳ Se pueden coger hasta el"} ${fmtPlazo(vr.plazo)}</div>`;
    }
    
    const fechasVac = vacacionesAnio.filter(d => !d.noCuenta).map(d => d.fecha);
    const rangosVac = obtenerRangosFechas(fechasVac);
    let htmlFechasVac = "";
    if (rangosVac.length > 0) {
      htmlFechasVac = `<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #164e63; display:flex; flex-direction:column; gap:6px;">`;
      htmlFechasVac += `<div style="font-size:10px; color:#22d3ee; font-weight:800; letter-spacing:0.5px;">📅 DÍAS COGIDOS</div>`;
      rangosVac.forEach(r => {
        htmlFechasVac += `<div style="display:flex; justify-content:space-between; background:#0f172a; padding:6px 8px; border-radius:6px;">
          <span style="font-size:12px; color:#fff; font-weight:700;">${r.texto}</span>
          <span style="font-size:12px; color:#22d3ee; font-weight:900;">${r.dias} ${r.dias===1?'día':'días'}</span>
        </div>`;
      });
      htmlFechasVac += `</div>`;
    }

    const sinDias = (restantes === 0 || asignadas === 0) && pendientesPrev === 0;
    const btnDisabled = sinDias ? "opacity:0.5; pointer-events:none;" : "";
    const btnDisAttr = sinDias ? "disabled" : "";

    html += `
      <div class="pc-vacaciones" style="background:#1e293b;border:1px solid #164e63;border-radius:12px;padding:14px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <div style="font-size:11px;color:#22d3ee;font-weight:900;letter-spacing:1px">🏖️ VACACIONES ${diasAnioVista}</div>
          <div style="display:flex;gap:6px">
            <button type="button" onclick="abrirModalDiasAsignados()"
              style="background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:6px;padding:4px 8px;font-weight:800;font-size:11px;cursor:pointer">
              ✏️ Asignados: ${asignadas}
            </button>
            <button type="button" onclick="abrirModalVacaciones()" style="background:#0f172a;color:#22d3ee;border:1px solid #0891b2;border-radius:6px;padding:4px 8px;font-weight:800;font-size:11px;cursor:pointer; ${btnDisabled}" ${btnDisAttr}>+ Añadir</button>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <div>
            <div style="font-size:11px;color:#94a3b8;font-weight:700">USADAS</div>
            <div style="font-size:26px;font-weight:900;color:${color};line-height:1.1">${usadas}<span style="font-size:16px;color:#64748b">/${asignadas || "—"}</span></div>
          </div>
          <div style="text-align:right">
            <div style="font-size:11px;color:#94a3b8;font-weight:700">${pasadas ? "TE PASASTE" : (caducadas ? "CADUCADAS" : "TE QUEDAN")}</div>
            <div style="font-size:22px;font-weight:900;color:${pasadas || caducadas ? "#f87171" : "#4ade80"};line-height:1.1">
              ${pasadas ? "−" + (usadas - asignadas) : restantes}
            </div>
          </div>
        </div>
        ${htmlArrastreVac}
        ${htmlFechasVac}
      </div>
    `;
  }

  // 6. DÍAS PERSONALES
  {
    const fechasPer = personalesAnio.map(d => d.fecha);
    const rangosPer = obtenerRangosFechas(fechasPer);
    let htmlFechasPer = "";
    if (rangosPer.length > 0) {
      htmlFechasPer = `<div style="margin-top: 12px; padding-top: 10px; border-top: 1px solid #334155; display:flex; flex-direction:column; gap:6px;">`;
      htmlFechasPer += `<div style="font-size:10px; color:#a78bfa; font-weight:800; letter-spacing:0.5px;">📅 DÍAS COGIDOS</div>`;
      rangosPer.forEach(r => {
        htmlFechasPer += `<div style="display:flex; justify-content:space-between; background:#0f172a; padding:6px 8px; border-radius:6px;">
          <span style="font-size:12px; color:#fff; font-weight:700;">${r.texto}</span>
          <span style="font-size:12px; color:#a78bfa; font-weight:900;">${r.dias} ${r.dias===1?'día':'días'}</span>
        </div>`;
      });
      htmlFechasPer += `</div>`;
    }

    const btnDisabledPer = (personalesRestantes === 0) ? "opacity:0.5; pointer-events:none;" : "";
    const btnDisAttrPer = (personalesRestantes === 0) ? "disabled" : "";

    html += `
      <div class="pc-personales" style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <div style="font-size:11px;color:#a78bfa;font-weight:900;letter-spacing:1px">👤 DÍAS PERSONALES ${diasAnioVista}</div>
          <button type="button" onclick="abrirModalDiaPersonal()" style="background:#0f172a;color:#a78bfa;border:1px solid #7c3aed;border-radius:6px;padding:4px 8px;font-weight:800;font-size:11px;cursor:pointer; ${btnDisabledPer}" ${btnDisAttrPer}>+ Añadir</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">
          <div>
            <div style="font-size:11px;color:#94a3b8;font-weight:700">USADOS</div>
            <div style="font-size:26px;font-weight:900;color:#a78bfa;line-height:1.1">${personalesAnio.length}<span style="font-size:16px;color:#64748b">/2</span></div>
          </div>
          <div style="text-align:right">
            <div style="font-size:11px;color:#94a3b8;font-weight:700">TE QUEDAN</div>
            <div style="font-size:22px;font-weight:900;color:#a78bfa;line-height:1.1">${personalesRestantes}</div>
          </div>
        </div>
        ${htmlFechasPer}
      </div>
    `;
  }

  // 6b. DÍAS NO TRABAJADOS POR LA EMPRESA
  {
    const empresaAnio = diasPersonales.filter(d => d.tipo === "empresa" && parseInt(d.fecha.slice(0,4)) === diasAnioVista);
    if(empresaAnio.length > 0){
      html += `<div style="background:#1e293b;border:1px solid #9a3412;border-radius:12px;padding:14px;margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <div style="font-size:11px;color:#fb923c;font-weight:900;letter-spacing:1px">🏢 NO TRABAJADOS POR LA EMPRESA ${diasAnioVista}</div>
          <div style="font-size:16px;font-weight:900;color:#fb923c">${empresaAnio.length}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${empresaAnio.map(d => `<div onclick="abrirDiaEmpresa('${d.fecha}')" style="display:flex;justify-content:space-between;gap:10px;background:#0f172a;padding:8px;border-radius:6px;cursor:pointer">
            <span style="font-size:12px;color:#fff;font-weight:700;white-space:nowrap">${formatearFechaBonita(d.fecha)}</span>
            <span style="font-size:12px;color:#fdba74;text-align:right">${d.foto ? "📷 " : ""}${escapeHtmlEmpresa(d.nota || "Motivos de la empresa")}</span>
          </div>`).join("")}
        </div>
      </div>`;
    }
  }

  // 7. FESTIVOS
  html += `<div class="pc-festivos" style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:14px;margin-bottom:14px">`;
  html += `<div style="font-size:12px;color:#94a3b8;font-weight:900;letter-spacing:1px;margin-bottom:10px">📅 FESTIVOS ${diasAnioVista}</div>`;

  if(festivosAnio.length === 0){
    html += `<div style="text-align:center;color:#64748b;font-size:13px;padding:14px">No hay festivos este año.</div>`;
  } else {
    html += `<div class="pc-festivos-list">`;
    festivosAnio.forEach(f => {
      const estaEnVacaciones = diasPersonales.find(d => d.fecha === f.fecha && d.tipo === "vacacion");
      const est = estadoFestivo(f);
      const col = estaEnVacaciones ? "#22d3ee" : colorEstadoFestivo(est);
      const dl = diasHastaCaducar(f);
      let txtDias = "";
      let txtDisfrute = "";

      if(est === "porCaducar") txtDias = `<span style="color:#fbbf24;font-weight:900;font-size:11px">${dl}d</span>`;
      else if(est === "caducado") txtDias = `<span style="color:#ef4444;font-weight:900;font-size:11px">caducado</span>`;
      else if(est === "acumulado") txtDias = `<span style="color:#64748b;font-weight:700;font-size:11px">${dl}d</span>`;

      if(f.solicitado && f.fechaDisfrute && !f.sacrificado){
        const disfrutado = f.fechaDisfrute < hoyStr;
        const icono = disfrutado ? '✓' : (f.aprobado ? '✅' : '⏳');
        const colorTxt = disfrutado ? '#64748b' : (f.aprobado ? '#4ade80' : '#ec4899');
        txtDisfrute = `<div style="font-size:10px;color:${colorTxt};margin-top:2px">${icono} Disfrute: ${formatearFechaBonita(f.fechaDisfrute)}</div>`;
      }
      if(f.sacrificado){
        txtDisfrute = `<div style="font-size:10px;color:#fde68a;margin-top:2px">🔥 Sacrificado</div>`;
      }

      html += `
        <div onclick="abrirModalFestivo('${f.fecha}')" style="display:flex;align-items:center;gap:10px;padding:10px;background:#0f172a;border-radius:10px;border:1px solid #1e293b;cursor:pointer">
          <div style="width:12px;height:12px;border-radius:50%;background:${col};flex-shrink:0"></div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;color:#fff;font-weight:700">${formatearFechaBonita(f.fecha)}</div>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px">${f.nombre}</div>
            ${txtDisfrute}
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div style="font-size:10px;color:${col};font-weight:800;text-transform:uppercase">${estaEnVacaciones ? "🏖️ VACACIONES" : nombreEstado(est)}</div>
            ${txtDias}
          </div>
        </div>
      `;
    });
    html += `</div>`;
  }
  html += `</div>`;

  // 8. BOTONES INFERIORES
  html += `
    <div class="pc-botones" style="display:flex;gap:8px;margin-bottom:14px">
      <button type="button" onclick="importarICS()" style="flex:1;background:#0e7490;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:13px;cursor:pointer">📥 Importar .ics</button>
      <button type="button" onclick="abrirModalFestivoNuevo()" style="flex:1;background:#334155;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:800;font-size:13px;cursor:pointer">+ Añadir festivo</button>
    </div>
  `;

  html += `<input type="file" id="icsInput" accept=".ics,text/calendar" style="display:none" onchange="onICSSeleccionado(event)">`;

  cont.innerHTML = html;
}

function renderCalendarioMes(){
  const primerDia = new Date(diasAnioVista, diasMesVista, 1);
  const totalDias = new Date(diasAnioVista, diasMesVista + 1, 0).getDate();
  const diaSemanaInicio = (primerDia.getDay() + 6) % 7;

  const hexToRgba = (hex, alpha) => {
    const h = hex.replace("#","");
    const r = parseInt(h.substring(0,2),16), g = parseInt(h.substring(2,4),16), b = parseInt(h.substring(4,6),16);
    return `rgba(${r},${g},${b},${alpha})`;
  };

  let html = "";
  for(let i = 0; i < diaSemanaInicio; i++) html += `<div style="aspect-ratio:1"></div>`;

  for(let d = 1; d <= totalDias; d++){
    const fechaStr = `${diasAnioVista}-${String(diasMesVista+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    
    const festivoOriginal = festivos.find(f => f.fecha === fechaStr);
    const festivoDisfrute = festivos.find(f => f.fechaDisfrute === fechaStr && f.solicitado);
    const festivo = festivoOriginal || festivoDisfrute;
    const diaPersonal = diasPersonales.find(f => f.fecha === fechaStr);

    let colorEstado = null, etiqueta = "";
    if(festivoOriginal && festivoOriginal.fechaDisfrute && (festivoOriginal.solicitado || festivoOriginal.aprobado)) {
      colorEstado = colorEstadoFestivo("solicitado");
    } else if(festivoDisfrute) {
      colorEstado = colorEstadoFestivo(estadoFestivo(festivoDisfrute));
      etiqueta = "DISF";
    } else if(diaPersonal){
      colorEstado = diaPersonal.tipo === "vacacion" ? "#22d3ee" : (diaPersonal.tipo === "empresa" ? "#fb923c" : "#a78bfa");
      etiqueta = diaPersonal.tipo === "vacacion" ? "VAC" : (diaPersonal.tipo === "empresa" ? "" : "PER");
    } else if(festivo){
      colorEstado = colorEstadoFestivo(estadoFestivo(festivo));
    }

    const hoy = new Date();
    const esHoy = (hoy.getFullYear() === diasAnioVista && hoy.getMonth() === diasMesVista && hoy.getDate() === d);

    let bg, border, colorNum, shadow, fontWeight;
    const esDiaLibre = esDiaNoTrabajado(fechaStr); // 👈 Comprobamos si es Lunes o Domingo

    if(colorEstado){
      bg = hexToRgba(colorEstado, 0.70);
      border = colorEstado;
      colorNum = "#fff";
      fontWeight = "900";
      shadow = "inset 0 0 0 1px rgba(0,0,0,0.2)";
    } else if(esDiaLibre) {
      // 👇 COLOR SUAVE PARA TUS DÍAS DE LIBRANZA 👇
      bg = "#1e293b";          // Fondo un poco más claro
      border = "#475569";      // Borde gris
      colorNum = "#94a3b8";    // Número más suave
      fontWeight = "800";
      shadow = "none";
    } else {
      bg = "#0f172a"; border = "#334155"; colorNum = "#cbd5e1"; fontWeight = "600"; shadow = "none";
    }

    if(esHoy){
      if(!colorEstado){ bg = "#1e3a8a"; border = "#3b82f6"; colorNum = "#fff"; }
      shadow = "0 0 0 3px rgba(59,130,246,0.7), inset 0 0 0 1px rgba(0,0,0,0.2)";
    }

    let click = "";
    if(festivoOriginal){
      if(festivoOriginal.fechaDisfrute && (festivoOriginal.solicitado || festivoOriginal.aprobado)){
        click = `onclick="irADiaDisfrute('${festivoOriginal.fechaDisfrute}')"`;
      } else {
        click = `onclick="abrirModalFestivo('${fechaStr}')"`;
      }
    } else if(festivoDisfrute){
      click = `onclick="abrirModalFestivo('${festivoDisfrute.fecha}')"`;
    } else if(diaPersonal){
      click = diaPersonal.tipo === "empresa"
        ? `onclick="abrirDiaEmpresa('${fechaStr}')"`
        : `onclick="borrarDiaPersonal('${fechaStr}')"`;
    } else if(!esDiaLibre){
      // Día normal de trabajo: se puede marcar como no trabajado por la empresa
      click = `onclick="abrirDiaEmpresa('${fechaStr}')"`;
    }

    html += `
      <div ${click} style="aspect-ratio:1;background:${bg};border:2px solid ${border};border-radius:8px;box-shadow:${shadow};display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px;position:relative;cursor:${colorEstado?'pointer':'default'};transition:transform 0.1s, background 0.15s;">
        <div style="font-size:13px;color:${colorNum};font-weight:${fontWeight};line-height:1;${(diaPersonal && diaPersonal.tipo === "empresa") ? "text-decoration:line-through;text-decoration-thickness:2px;" : ""}">${d}</div>
        ${etiqueta ? `<div style="font-size:7px;color:${colorEstado};font-weight:900;letter-spacing:0.3px;margin-top:2px;line-height:1;">${etiqueta}</div>` : ""}
      </div>
    `;
  }
  return html;
}

function irADiaDisfrute(fechaDisfrute) {
  if(!fechaDisfrute) return;
  const p = fechaDisfrute.split("-");
  diasAnioVista = parseInt(p[0]);
  diasMesVista = parseInt(p[1]) - 1;
  renderDiasTrabajo();
  mostrarToast("📅 Saltando al día de disfrute");
}

function cambiarAnioVista(a){
  // Al cambiar de año: el mes actual si es este año, si no enero
  const hoy = new Date();
  diasAnioVista = a;
  diasMesVista = (a === hoy.getFullYear()) ? hoy.getMonth() : 0;
  renderDiasTrabajo();
}
function cambiarMesVista(delta){
  diasMesVista += delta;
  if(diasMesVista < 0){ diasMesVista = 11; diasAnioVista--; }
  else if(diasMesVista > 11){ diasMesVista = 0; diasAnioVista++; }
  renderDiasTrabajo();
}

/* ==================== SERVIDOR WEB LOCAL (MODO PC) ==================== */
let modoWebActivo = false;
let servidorWeb = null;
let listenerHandle = null;

async function toggleModoWeb() {
  const btn = document.getElementById("btnModoWeb");
  const display = document.getElementById("ipWebDisplay");

  if (modoWebActivo) {
    if (listenerHandle) { try { await listenerHandle.remove(); } catch(e){} listenerHandle = null; }
    if (servidorWeb) { try { await servidorWeb.stop(); } catch(e){} servidorWeb = null; }
    modoWebActivo = false;
    if(btn) { btn.innerHTML = "🌐 ACTIVAR MODO WEB (PC)"; btn.style.background = "#0891b2"; }
    if(display) display.style.display = "none";
    mostrarToast("Modo Web desactivado");
    return;
  }

  try {
    const { HttpServer } = Capacitor.Plugins;
    if (!HttpServer) { alert("⚠️ El plugin no está compilado."); return; }

    listenerHandle = await HttpServer.addListener('request', async (req) => {
      console.log("📥 Petición recibida:", req.path);

      // 1. RECIBIR DATOS DEL PC Y GUARDARLOS EN EL MÓVIL
      if (req.path === '/sync' && req.method === 'POST') {
        try {
          const data = JSON.parse(req.bodyText || req.body);
          console.log("✅ Cambio recibido del PC:", data.key);
          
          if (data.key && data.value !== undefined) {
            safeStorage.set(data.key, data.value);
            
            // 👇 AQUÍ ACTUALIZAMOS LAS VARIABLES PARA QUE SE VEA EN DIRECTO 👇
            if (data.key === "uberCambioFestivos") festivos = loadFestivos();
            if (data.key === "uberCambioDiasPersonales") diasPersonales = loadDiasPersonales();
            if (data.key === "uberCambioVacacionesAsignadas") diasVacacionesAsignados = loadVacacionesAsignados();
            
            // Si estamos en el calendario, lo redibujamos
            if (data.key.includes("Festivos") || data.key.includes("DiasPersonales")) {
              setTimeout(() => { if(typeof renderDiasTrabajo === 'function') renderDiasTrabajo(); }, 100);
            }
          }
          await HttpServer.respond({ requestId: req.requestId, status: 200, bodyText: "OK" });
        } catch (e) {
          console.error("Error procesando sync:", e);
          await HttpServer.respond({ requestId: req.requestId, status: 500, bodyText: "Error" });
        }
        return;
      }

      // 2. ENVIAR TODOS LOS DATOS AL PC (Para que el PC se actualice)
      if (req.path === '/get-all-data' && req.method === 'GET') {
        try {
          const datos = {};
          for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key.startsWith("uberCambio")) {
              datos[key] = localStorage.getItem(key);
            }
          }
          await HttpServer.respond({ 
            requestId: req.requestId, 
            status: 200, 
            bodyText: JSON.stringify(datos), 
            headers: { "Content-Type": "application/json" } 
          });
        } catch (e) {
          await HttpServer.respond({ requestId: req.requestId, status: 500, bodyText: "{}" });
        }
        return;
      }

      // 3. SERVIR LOS ARCHIVOS DE LA APP AL PC (Para que cargue la web)
      let filePath = req.path === '/' ? 'index.html' : req.path;
      filePath = filePath.split('?')[0].replace(/^\//, ''); 

      try {
        const resp = await fetch(filePath);
        if (resp.ok) {
          const text = await resp.text();
          let mime = 'text/plain';
          if (filePath.endsWith('.html') || filePath === 'index.html') mime = 'text/html';
          else if (filePath.endsWith('.js')) mime = 'application/javascript';
          else if (filePath.endsWith('.css')) mime = 'text/css';
          else if (filePath.endsWith('.json')) mime = 'application/json';
          else if (filePath.endsWith('.png')) mime = 'image/png';
          else if (filePath.endsWith('.svg')) mime = 'image/svg+xml';
          else if (filePath.endsWith('.ico')) mime = 'image/x-icon';

          await HttpServer.respond({ 
            requestId: req.requestId, 
            status: 200, 
            bodyText: text, 
            headers: { "Content-Type": mime } 
          });
        } else {
          await HttpServer.respond({ requestId: req.requestId, status: 404, bodyText: "Not found" });
        }
      } catch (e) {
        console.error("Error sirviendo archivo:", e);
        await HttpServer.respond({ requestId: req.requestId, status: 500, bodyText: "Error" });
      }
    });

    // Arrancar servidor en el puerto 8080
    servidorWeb = await HttpServer.start({
      port: 8080, 
      android: {
        notificationTitle: 'CambioVTC - Modo Web',
        notificationText: 'Servidor local activo en el puerto 8080',
        channelId: 'modo_web',
        channelName: 'Modo Web'
      }
    });
    
    modoWebActivo = true;
    
    // Extraer la IP
    let ip = "IP_DEL_MOVIL";
    if (servidorWeb.urls && servidorWeb.urls.length > 0) {
        ip = servidorWeb.urls[0].split(':')[1].replace('//', '');
    } else if (servidorWeb.url) {
        ip = servidorWeb.url.split(':')[1].replace('//', '');
    }
    
    if(btn) { btn.innerHTML = "🔴 DETENER MODO WEB"; btn.style.background = "#7f1d1d"; }
    if(display) {
      display.style.display = "block";
      display.innerHTML = `
        <div style="font-size:13px; color:#fff; margin-bottom:8px;">Abre esta dirección en el navegador de tu PC:</div>
        <div style="font-size:22px; font-weight:900; color:#4ade80; letter-spacing:1px;">http://${ip}:8080</div>
        <div style="font-size:11px; color:#94a3b8; margin-top:8px;">Wi-Fi obligatorio.</div>
      `;
    }
    mostrarToast("🌐 Servidor Web activo en puerto 8080");
  } catch(e) {
    console.error(e);
    alert("❌ Error al iniciar el servidor: " + e.message);
  }
}

function abrirDiasPantalla(){ 
  try{ if(archivarAniosAntiguos()) renderDiasTrabajo(); }catch(e){} 
  const p = document.getElementById("diasPantalla"); 
  if(p)p.style.display = "block"; 
  renderDiasTrabajo(); 

  // 👇 OCULTAR LA CALCULADORA SI ESTAMOS EN EL PC 👇
  if (document.body.classList.contains('modo-desktop')) {
    const app = document.querySelector('.app');
    if (app) app.style.display = 'none';
  }
}

/* ==================== AGRUPAR FECHAS PARA LA TARJETA ==================== */
function agruparFechasParaMostrar(fechas) {
  if (!fechas || fechas.length === 0) return [];
  const sorted = [...fechas].sort();
  const rangos = [];
  let inicio = sorted[0];
  let anterior = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const actual = sorted[i];
    const d1 = new Date(anterior);
    const d2 = new Date(actual);
    const diff = (d2 - d1) / (1000 * 60 * 60 * 24);
    
    if (diff === 1) {
      anterior = actual;
    } else {
      rangos.push({ inicio, fin: anterior });
      inicio = actual;
      anterior = actual;
    }
  }
  rangos.push({ inicio, fin: anterior });

  return rangos.map(r => {
    const p1 = r.inicio.split("-");
    const txtIni = `${p1[2]}/${p1[1]}`;
    if (r.inicio === r.fin) return txtIni;
    const p2 = r.fin.split("-");
    return `${txtIni} al ${p2[2]}/${p2[1]}`;
  });
}
