// Pruebas de la app Gestor VTC. Cada una reproduce un fallo que ya pasó, para que no vuelva.
// Ejecutar: cd tests && npm install && npx playwright install chromium && npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { arrancarServidor, abrirApp, avanzar, tarjeta, cerrarNavegador } from "./helpers.mjs";

/** Todos los .js de la app (también los de subcarpetas como js/herramientas/). */
function archivosJs(dir = path.join(RAIZ, "js")) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? archivosJs(path.join(dir, e.name)) : e.name.endsWith(".js") ? [path.join(dir, e.name)] : []);
}

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let servidor, URL_APP;
before(async () => { servidor = await arrancarServidor(); URL_APP = servidor.url; });
after(async () => { await cerrarNavegador(); servidor.srv.close(); });

const conCoche = "seleccionarCoche(pinesLista[0].mat)";

// ---------------------------------------------------------------- Código
test("todos los .js tienen sintaxis válida", () => {
  for (const f of archivosJs()) execFileSync(process.execPath, ["--check", f]);
});

test("todos los .js están incluidos en index.html", () => {
  const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
  const faltan = archivosJs().map((f) => path.relative(RAIZ, f).split(path.sep).join("/")).filter((r) => !html.includes(`src="${r}"`));
  assert.deepEqual(faltan, []);
});

test("la app carga sin errores de JavaScript", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP);
  await avanzar(page, 2);
  assert.deepEqual(errores, []);
  assert.match(await page.evaluate(() => document.getElementById("appVersion").textContent), /v\d+/);
  await ctx.close();
});

test("la versión de la app coincide con el número de commits", { skip: !fs.existsSync(path.join(RAIZ, ".git")) }, () => {
  const v = Number(fs.readFileSync(path.join(RAIZ, "js/version.js"), "utf8").match(/APP_VERSION\s*=\s*(\d+)/)[1]);
  let commits;
  try { commits = Number(execFileSync("git", ["-C", RAIZ, "rev-list", "--count", "HEAD"]).toString()); } catch { return; }
  // En un clon parcial no se pueden contar todos: solo comprobamos cuando el historial está completo
  const parcial = execFileSync("git", ["-C", RAIZ, "rev-parse", "--is-shallow-repository"]).toString().trim() === "true";
  if (!parcial) assert.ok(v === commits || v === commits + 1, `APP_VERSION=${v} pero hay ${commits} commits`);
});


test("rediseño: ninguna función del diseño anterior (clasica/) se ha perdido", () => {
  const nombres = (dir) => {
    const out = new Set();
    for (const f of archivosJs(dir)) for (const m of fs.readFileSync(f, "utf8").matchAll(/^(?:async\s+)?function\s+([A-Za-zÀ-ÿ_$][\wÀ-ÿ$]*)\s*\(/gm)) out.add(m[1]);
    return out;
  };
  const antes = nombres(path.join(RAIZ, "clasica", "js")), ahora = nombres(path.join(RAIZ, "js"));
  assert.deepEqual([...antes].filter((n) => !ahora.has(n)), []);
});

test("rediseño: la copia del diseño anterior (clasica/) carga sin errores y comparte los datos", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP.replace("/index.html", "/clasica/index.html"), { datos: { uberCambioIdEmpleado: "12345" } });
  await avanzar(page, 1);
  assert.deepEqual(errores, []);
  assert.match(await page.evaluate(() => document.getElementById("widgetCochePrincipal")?.innerText || ""), /12345/);
  await ctx.close();
});


test("rediseño: las 6 pestañas y todo lo de Más se abren sin errores", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T10:00:00" });
  const r = await page.evaluate(async () => {
    const fallos = [];
    seleccionarCoche(pinesLista[0].mat); cambiarEstadoApp("libre");
    for (const t of ["mapa", "jornada", "coche", "calendario", "mas", "cobrar"]) {
      try { irPestana(t); const activa = document.querySelector("#navInferior .on"); if (!activa || activa.dataset.tab !== t) fallos.push("pestaña " + t + " no marcada"); }
      catch (e) { fallos.push(t + ": " + e.message); }
    }
    irPestana("mas");
    for (const b of document.querySelectorAll("#masPantalla .it")) {
      if (/diseño anterior/.test(b.textContent)) continue;
      try { b.click(); cerrarTodasLasPantallas(); document.querySelectorAll(".ventana").forEach((v) => v.remove()); irPestana("mas"); }
      catch (e) { fallos.push(b.textContent.trim() + ": " + e.message); }
    }
    return fallos;
  });
  assert.deepEqual(r, []);
  assert.deepEqual(errores, []);
  await ctx.close();
});


test("zonas calientes: las recogidas recientes pesan más que las antiguas", async () => {
  const pts = (lat, fechas) => fechas.map((f) => [f, { lat, lon: 2.15, tipo: "A", time: 0 }]);
  const marc = {};
  for (const [f, p] of [...pts(41.40, ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04"]), ...pts(41.30, ["2026-12-14", "2026-12-15", "2026-12-16"])]) (marc[f] = marc[f] || []).push(p);
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T10:00:00", datos: { uberCambioMarcadoresViajes: marc } });
  const z = await page.evaluate(() => obtenerZonasCalientes().zonas.map((x) => [Math.round(x.lat * 100) / 100, x.count, x.ultimaFecha]));
  assert.deepEqual(z, [[41.3, 3, "2026-12-16"], [41.4, 4, "2026-11-04"]]);
  await ctx.close();
});

// ---------------------------------------------------------------- Jornada
test("el reloj grande avanza y la tarjeta cuadra con el menú", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP);
  await page.evaluate(`${conCoche}; cambiarEstadoApp('libre')`);
  await avanzar(page, 25);
  assert.match(await tarjeta(page), /00:2[56]/);
  await page.evaluate("cambiarEstadoApp('ocupado')");
  await avanzar(page, 20);
  const menu = await page.evaluate(() => { abrirMenuEstado(); const t = document.getElementById("drawerEstado").innerText; cerrarMenuEstado(); return t; });
  assert.match(menu, /Libre[\s\S]{0,40}?0h 25m/);
  assert.match(menu, /Ocupado[\s\S]{0,40}?0h 2[01]m/);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("reabrir la app no duplica tiempo ni pone el reloj a cero", async () => {
  const { page, ctx } = await abrirApp(URL_APP);
  await page.evaluate(`${conCoche}; cambiarEstadoApp('libre')`);
  await avanzar(page, 30);
  await page.reload(); await page.clock.runFor(2000);
  await page.reload(); await page.clock.runFor(12000);
  const libre = await page.evaluate(() => segundosLibreHoy + Math.floor((Date.now() - tiempoInicioEstado) / 1000));
  assert.ok(libre >= 30 * 60 && libre < 32 * 60, `Libre = ${libre} s`);
  assert.match(await tarjeta(page), /00:3[01]/);
  await ctx.close();
});

test("a medianoche el tramo en curso se reparte entre los dos días", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-15T23:00:00" });
  await page.evaluate(`${conCoche}; cambiarEstadoApp('libre')`);
  await page.clock.fastForward(90 * 60000); await page.clock.runFor(65000);
  const r = await page.evaluate(() => ({ hoy: fechaLocalStr(), ayer: +localStorage.getItem("uberCambioTiempoLibre_2026-12-15") }));
  assert.equal(r.hoy, "2026-12-16");
  assert.ok(r.ayer >= 59 * 60 && r.ayer <= 60 * 60, `día 15: ${r.ayer} s`);
  await ctx.close();
});

for (const [nombre, pasos, esperado] of [
  ["descanso de 29 min 45 s seguidos reinicia la cuenta de 6 h", [["libre", 240], ["descanso", 29.75], ["libre", 10]], /5h 4\dm/],
  ["descanso partido 15 + 15 reinicia la cuenta de 6 h", [["libre", 240], ["descanso", 15], ["libre", 5], ["descanso", 15], ["libre", 10]], /5h 4\dm/],
  ["descanso de 10 min NO reinicia la cuenta de 6 h", [["libre", 240], ["descanso", 10], ["libre", 10]], /1h 4\dm/],
]) {
  test(nombre, async () => {
    const { page, ctx } = await abrirApp(URL_APP);
    await page.evaluate(conCoche);
    for (const [estado, min] of pasos) { await page.evaluate(`cambiarEstadoApp('${estado}')`); await avanzar(page, min); }
    assert.match(await tarjeta(page), esperado);
    await ctx.close();
  });
}

test("en Descanso la tarjeta muestra la cuenta atrás centrada", async () => {
  const { page, ctx } = await abrirApp(URL_APP);
  await page.evaluate(`${conCoche}; cambiarEstadoApp('libre')`);
  await avanzar(page, 60);
  await page.evaluate("cambiarEstadoApp('descanso')");
  await avanzar(page, 18);
  assert.match(await tarjeta(page), /Te quedan 12min/);
  await ctx.close();
});

test("al acabar la jornada el descanso también pone Finalizado", async () => {
  const { page, ctx } = await abrirApp(URL_APP);
  await page.evaluate(`${conCoche}; cambiarEstadoApp('incidencia')`);
  await avanzar(page, 400);
  const t = await tarjeta(page);
  assert.equal((t.match(/Finalizado/g) || []).length, 2, t);
  await ctx.close();
});

test("aviso de fin de jornada según el estado (Libre / Ocupado / Incidencia)", async () => {
  const mock = `window.__n={p:[]};window.Capacitor={isNativePlatform:()=>false,getPlatform:()=>'web',Plugins:{LocalNotifications:{
    schedule:async o=>{o.notifications.forEach(n=>{__n.p=__n.p.filter(x=>x.id!==n.id);__n.p.push(n)})},
    getPending:async()=>({notifications:__n.p.slice()}),
    cancel:async o=>{const ids=o.notifications.map(n=>n.id);__n.p=__n.p.filter(x=>!ids.includes(x.id))},
    addListener:()=>({remove(){}}),requestPermissions:async()=>({display:'granted'}),checkPermissions:async()=>({display:'granted'}),createChannel:async()=>{}}}};`;
  const { page, ctx } = await abrirApp(URL_APP, { antes: mock });
  await page.evaluate(conCoche);
  const aviso = async (estado) => { await page.evaluate(`cambiarEstadoApp('${estado}')`); await page.clock.runFor(3000); return page.evaluate(() => (__n.p.find((n) => n.id === 800003) || {}).body || null); };
  assert.match(await aviso("libre"), /15 minutos para plegar/);
  assert.match(await aviso("ocupado"), /después de este viaje/);
  assert.equal(await aviso("incidencia"), null);
  await ctx.close();
});

test("días libres del calendario: la tarjeta pone el tipo de día", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T10:00:00", datos: { uberCambioDiasPersonales: [{ fecha: "2026-12-17", tipo: "vacacion" }] } });
  await avanzar(page, 1);
  assert.match(await tarjeta(page), /Vacaciones/);
  await ctx.close();
});

// ---------------------------------------------------------------- Caja y depósitos
test("el sobrante de un depósito pasa al siguiente (75,23 → 75 + viaje 11,97 = 12,20)", async () => {
  const { page, ctx } = await abrirApp(URL_APP);
  const r = await page.evaluate(() => {
    saveHistorialOps([{ precio: 4086 }, { precio: 3437 }]);
    const antes = calcularPendienteDeposito();
    saveSaldoArrastre(antes - 7500); saveHistorialOps([]);
    saveHistorialOps([{ precio: 1197 }]);
    return [antes, calcularPendienteDeposito()];
  });
  assert.deepEqual(r, [7523, 1220]);
  await ctx.close();
});

test("el efectivo del día no se pierde al depositar", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T10:00:00" });
  const r = await page.evaluate(() => {
    const ahora = new Date().toISOString();
    saveHistorialOps([{ precio: 1197, propina: 3, fecha: ahora }, { precio: 2000, propina: 50, fecha: ahora }]);
    archivarOpsPorDia(loadHistorialOps()); saveHistorialOps([]);
    saveHistorialOps([{ precio: 800, propina: 0, fecha: ahora }]);
    return totalesOpsDia("2026-12-17");
  });
  assert.deepEqual(r, { efectivo: 3997, propinas: 53 });
  await ctx.close();
});

test("un viaje a las 00:30 cuenta en su día, no en el anterior", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T00:30:00" });
  const r = await page.evaluate(() => { saveHistorialOps([{ precio: 1000, fecha: new Date().toISOString() }]); return [totalesOpsDia("2026-12-17").efectivo, totalesOpsDia("2026-12-16").efectivo]; });
  assert.deepEqual(r, [1000, 0]);
  await ctx.close();
});

// ---------------------------------------------------------------- Calendario
test("vacaciones: lo que sobra del año se arrastra hasta fin de febrero", async () => {
  const vac = [...Array(18)].map((_, i) => ({ fecha: `2026-07-${String(i + 1).padStart(2, "0")}`, tipo: "vacacion" })).concat([{ fecha: "2027-01-12", tipo: "vacacion" }, { fecha: "2027-01-13", tipo: "vacacion" }]);
  const datos = { uberCambioVacacionesAsignadas: { 2026: 22, 2027: 22 }, uberCambioDiasPersonales: vac };
  let { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-16T10:00:00", datos });
  let r = await page.evaluate(() => vacResumen(2026));
  assert.equal(r.usadas, 20); assert.equal(r.restantes, 2);
  await ctx.close();
  ({ page, ctx } = await abrirApp(URL_APP, { fecha: "2027-01-20T10:00:00", datos }));
  r = await page.evaluate(() => [vacResumen(2027).usadas, vacResumen(2027).deAnterior]);
  assert.deepEqual(r, [0, 2]);
  await ctx.close();
});

test("cambiar de año en el calendario abre enero", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-16T10:00:00" });
  const r = await page.evaluate(() => { abrirDiasPantalla(); diasMesVista = 2; cambiarAnioVista(2027); return diasMesVista; });
  assert.equal(r, 0);
  await ctx.close();
});

// ---------------------------------------------------------------- Zonas calientes
test("zonas calientes: ignora recogidas de hace más de 60 días y calibra con datos nuevos", async () => {
  const P = (lat, n, nuevo) => Array(n).fill(Object.assign({ lat, lon: 2.17, tipo: "A" }, nuevo ? { espera: 300, metrosLibre: 400 } : {}));
  const datos = { uberCambioMarcadoresViajes: {
    "2026-09-10": P(41.40, 5),
    "2026-12-01": P(41.387, 2), "2026-12-05": P(41.387, 2), "2026-12-09": P(41.387, 1, true), "2026-12-12": P(41.387, 1, true),
  } };
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-16T10:00:00", datos });
  const zonas = await page.evaluate(() => obtenerZonasCalientes().zonas.map((z) => ({ lat: +z.lat.toFixed(2), estado: z.estado })));
  assert.equal(zonas.length, 1);
  assert.equal(zonas[0].lat, 41.39);
  assert.equal(zonas[0].estado, "Calibrada");
  await ctx.close();
});

// ---------------------------------------------------------------- Tiempo de jornada (jornada-tiempo.js)
test("tarjeta, menú, historial y resumen usan el mismo tiempo", async () => {
  const { page, ctx } = await abrirApp(URL_APP);
  await page.evaluate(`${conCoche}; cambiarEstadoApp('libre')`);
  await avanzar(page, 95);
  await page.evaluate("cambiarEstadoApp('ocupado')"); await avanzar(page, 40);
  await page.evaluate("cambiarEstadoApp('incidencia')"); await avanzar(page, 12);
  const r = await page.evaluate(() => {
    const T = tiemposHoy();
    guardarJornadaEnHistorial();
    const h = JSON.parse(localStorage.getItem("uberCambioHistorialJornadas")).find((d) => d.fecha === fechaLocalStr());
    abrirMenuEstado(); const menu = document.getElementById("drawerEstado").innerText; cerrarMenuEstado();
    return { T, hTotal: h.totalJornada, menu, tarjeta: document.getElementById("widgetCochePrincipal").innerText,
             plegar: formatoHM(restanteParaPlegar()), descanso: formatoHM(restanteParaDescanso()) };
  });
  assert.equal(r.hTotal, r.T.total);
  assert.ok(/JORNADA/i.test(r.menu) && r.menu.includes(formatoLocal(r.T.total)), "menú: " + r.menu);
  assert.ok(r.tarjeta.includes(r.plegar), `tarjeta sin ${r.plegar}`);
  assert.ok(r.tarjeta.includes(r.descanso), `tarjeta sin ${r.descanso}`);
  await ctx.close();
});
function formatoLocal(s) { return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`; }

// ---------------------------------------------------------------- Depósito manual
test("el botón 'Añadir depósito manual' registra el depósito con sus billetes", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T18:00:00" });
  const r = await page.evaluate(() => {
    abrirCierrePantalla();
    toggleDepositoManual();
    const visible = document.getElementById("depositoManualBox").style.display === "block";
    document.getElementById("depManualFechaTxt").value = "2026-12-11";
    document.getElementById("depManualHoraTxt").value = "17:23";
    document.getElementById("depManualImporte").value = "75";
    window.__depManualCounts = { 5000: 1, 2000: 1, 500: 1 };
    actualizarSumaDepManual();
    const suma = document.getElementById("depManualPiezasSuma").innerText;
    añadirDepositoManual();
    const c = loadCierres().slice(-1)[0];
    return { visible, suma, c: { total: c.total, manual: c.manual, usados: c.usados, dia: new Date(c.fecha).getDate() } };
  });
  assert.equal(r.visible, true);
  assert.match(r.suma, /coincide/);
  assert.deepEqual(r.c, { total: 7500, manual: true, usados: [0, 1, 1, 0, 1], dia: 11 });
  assert.deepEqual(errores, []);
  await ctx.close();
});

// ---------------------------------------------------------------- Actualizaciones (sw.js + actualizaciones.js)
test("en jornada se sigue con la versión guardada; al acabar entra la nueva", async () => {
  const { abrirNavegador, sustituciones } = await import("./helpers.mjs");
  const b = await abrirNavegador();
  const ctx = await b.newContext({ timezoneId: "Europe/Madrid" });
  const page = await ctx.newPage();
  const errores = []; page.on("pageerror", (e) => errores.push(String(e)));
  page.on("dialog", (d) => d.accept().catch(() => {}));
  const versionReal = Number(fs.readFileSync(path.join(RAIZ, "js/version.js"), "utf8").match(/APP_VERSION\s*=\s*(\d+)/)[1]);
  try {
    await page.goto(URL_APP);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();                                         // ahora la página la controla el SW
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.evaluate(() => { seleccionarCoche(pinesLista[0].mat); cambiarEstadoApp("libre"); avisarSWJornada(true); });
    await page.waitForTimeout(500);

    // GitHub publica una versión nueva a mitad de jornada
    sustituciones["/js/version.js"] = "const APP_VERSION = 99999;";
    await page.reload(); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => APP_VERSION), versionReal, "en jornada debe seguir la versión en uso");
    await page.evaluate(() => comprobarVersionNueva());
    assert.match(await page.evaluate(() => document.getElementById("appVersion").innerText), /v99999 disponible · entrará al acabar la jornada/);

    // Acaba la jornada → al reabrir entra la nueva
    await page.evaluate(() => { liberarCoche(); avisarSWJornada(true); });
    await page.waitForTimeout(500);
    await page.reload(); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => APP_VERSION), 99999);
    assert.deepEqual(errores, []);
  } finally {
    delete sustituciones["/js/version.js"];
    await ctx.close();
  }
});

test("'Actualizar ahora' carga la versión nueva aunque estés en jornada", async () => {
  const { abrirNavegador, sustituciones } = await import("./helpers.mjs");
  const b = await abrirNavegador();
  const ctx = await b.newContext({ timezoneId: "Europe/Madrid" });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.accept().catch(() => {}));
  try {
    await page.goto(URL_APP);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.evaluate(() => { seleccionarCoche(pinesLista[0].mat); cambiarEstadoApp("libre"); avisarSWJornada(true); });
    await page.waitForTimeout(500);
    sustituciones["/js/version.js"] = "const APP_VERSION = 99998;";
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => actualizarAhora())]);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => APP_VERSION), 99998);
    // sigue en jornada después de actualizar
    assert.equal(await page.evaluate(() => estadoApp), "libre");
  } finally {
    delete sustituciones["/js/version.js"];
    await ctx.close();
  }
});

// ---------------------------------------------------------------- Red de seguridad general
test("todas las pantallas y ventanas se abren sin errores", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T10:00:00" });
  const r = await page.evaluate(async () => {
    const fallos = [];
    const nombres = Object.keys(window).filter((k) => /^(abrir|mostrar|render|ver)[A-ZÁÉÍÓÚ]/.test(k) && typeof window[k] === "function" && window[k].length === 0);
    for (const n of nombres.sort()) {
      try { const x = window[n](); if (x && x.then) await Promise.race([x, new Promise((res) => setTimeout(res, 300))]); }
      catch (e) { fallos.push(n + ": " + e.message); }
    }
    // Las que necesitan datos
    const mat = pinesLista[0].mat, hoy = fechaLocalStr();
    for (const [n, args] of [["abrirChecklistCoche", [mat, hoy]], ["abrirDiaEmpresa", [hoy]], ["abrirReportesMatricula", [mat]]]) {
      try { window[n](...args); } catch (e) { fallos.push(n + ": " + e.message); }
    }
    return { fallos, n: nombres.length };
  });
  assert.deepEqual(r.fallos, []);
  assert.ok(r.n >= 55, `solo ${r.n} pantallas encontradas`);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("ninguna función declarada en los .js se ha perdido", async () => {
  const nombres = [];
  for (const f of archivosJs()) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/^(?:async\s+)?function\s+([A-Za-zÀ-ÿ_$][\wÀ-ÿ$]*)\s*\(/gm)) nombres.push(m[1]);
  }
  // Funciones a las que llama el HTML (onclick=...) también tienen que existir
  const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
  for (const m of html.matchAll(/on(?:click|change|input)="([A-Za-zÀ-ÿ_$][\wÀ-ÿ$]*)\(/g)) nombres.push(m[1]);
  // …y las de los botones que crea el JavaScript (onclick='x(' / onclick="x(" / onclick=\"x(\")
  for (const f of archivosJs()) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/on(?:click|change|input)=\\?["'](?:event\.stopPropagation\(\);\s*)?([A-Za-zÀ-ÿ_$][\wÀ-ÿ$]*)\(/g)) {
      if (!["document", "this", "event", "window", "if", "history"].includes(m[1])) nombres.push(m[1]);
    }
  }
  const { page, ctx } = await abrirApp(URL_APP);
  const faltan = await page.evaluate((ns) => [...new Set(ns)].filter((n) => typeof window[n] !== "function"), nombres);
  assert.deepEqual(faltan, []);
  await ctx.close();
});

test("los botones 'Resetear estadísticas' y 'Resetear todo' funcionan", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP);
  const r = await page.evaluate(() => {
    statsOps.operations = 42; saveStats();
    resetEstadisticas();
    const tras = statsOps.operations;
    stock[0] = 3; saveStock(); resetTodo();
    return { tras, stock0: stock[0] };
  });
  assert.deepEqual(r, { tras: 0, stock0: 0 });
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("ninguna función está definida dos veces (la segunda tapaba a la primera)", () => {
  const visto = {}, dobles = [];
  for (const f of archivosJs()) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(/^(?:async\s+)?function\s+([A-Za-zÀ-ÿ_$][\wÀ-ÿ$]*)\s*\(/gm)) {
      const donde = path.relative(RAIZ, f);
      if (visto[m[1]]) dobles.push(`${m[1]}: ${visto[m[1]]} y ${donde}`); else visto[m[1]] = donde;
    }
  }
  assert.deepEqual(dobles, []);
});

test("cambio de billetes: la recomendación con hucha se aplica y el banco tiene que cuadrar", async () => {
  const alertas = [];
  const { page, ctx } = await abrirApp(URL_APP);
  page.removeAllListeners("dialog");
  page.on("dialog", (d) => { alertas.push(d.message()); d.accept().catch(() => {}); });
  const r = await page.evaluate(() => {
    abrirCambioPantalla();
    window.renderCambioResultado = () => {};            // solo queremos ver el estado
    __recomendacionCambio = { entregar: { 2000: 1 }, pedir: { 1000: 1, 500: 2 }, sacarHucha: { 100: 3 } };
    aplicarRecomendacionCambio(2000);
    const ok = JSON.parse(JSON.stringify(cambioState.sacarHucha));
    __recomendacionCambio = { entregar: { 1000: 1 }, pedir: { 2000: 1 }, sacarHucha: {} };
    aplicarRecomendacionCambio(2000);                     // este no cuadra → aviso
    return ok;
  });
  assert.deepEqual(r, { 100: 3 });
  assert.equal(alertas.length, 1);
  assert.match(alertas[0], /no cuadran/);
  await ctx.close();
});

test("cambio de billetes: en el banco nunca entregas monedas, todo cuadra y la hucha no se contradice", async () => {
  const { page, ctx } = await abrirApp(URL_APP);
  const r = await page.evaluate(() => {
    const st = {2000:5,1000:15,500:4,200:9,100:10,50:8,20:12,10:8,5:19,2:14,1:19};
    const hu = {100:15,50:6,20:79,10:70,5:141,2:69,1:127};
    denominations.forEach((d,i) => { stock[i] = st[d.c] || 0; hucha[i] = hu[d.c] || 0; });
    statsOps.operations = 200;
    const sp = {500:120,200:150,100:200,50:90,20:100,10:60,5:50,2:30,1:30};
    denominations.forEach((d,i) => statsOps.spent[i] = sp[d.c] || 0);
    const html = renderRecomendacionCambio();
    const { entregar, pedir, sacarHucha } = __recomendacionCambio;
    const val = (o) => Object.keys(o).reduce((t,c) => t + c*o[c], 0);
    const moneda = (c) => denominations.find(d => d.c === +c).type === "coin";
    const mover = (rec => (rec.monedasSobran||[]).map(x => x.d.c))(calcularIntercambiosRecomendados());
    return { html, banco: val(entregar) === val(pedir), pidesMonedas: Object.keys(pedir).some(moneda), entregasMonedas: Object.keys(entregar).some(moneda),
             contradiccion: Object.keys(sacarHucha).filter(c => sacarHucha[c] > 0 && mover.includes(+c)) };
  });
  assert.ok(r.banco, "lo que entregas en el banco = lo que te da");
  assert.equal(r.entregasMonedas, false);
  assert.deepEqual(r.contradiccion, []);
  assert.match(r.html, /SACA DE LA HUCHA/);
  await ctx.close();
});

test("inventario: entra y sale deslizando con animación, y las sugerencias llevan a su pantalla", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP);
  const r = await page.evaluate(async () => {
    const st = {2000:5,1000:15,500:4,200:1,100:10,50:8,20:12,10:8,5:19,2:14,1:19};
    denominations.forEach((d,i) => { stock[i] = st[d.c] || 0; hucha[i] = d.c === 200 ? 3 : (d.c === 500 ? 50 : 0); });
    statsOps.operations = 200;
    const sp = {500:120,200:150,100:200,50:90,20:100,10:60,5:50,2:30,1:30};
    denominations.forEach((d,i) => statsOps.spent[i] = sp[d.c] || 0);
    const d = document.getElementById("drawer");
    toggleMenu(); drawerTab("caja");
    const anim = getComputedStyle(d).animationName;
    const box = document.getElementById("recomendacionesBox").innerHTML;
    toggleMenu();
    const cerrandoVisible = d.classList.contains("active") && d.classList.contains("cerrando");
    return { anim, box, cerrandoVisible };
  });
  assert.equal(r.anim, "entraDer");
  assert.ok(r.cerrandoVisible);
  await page.clock.runFor(400);
  assert.equal(await page.evaluate(() => document.getElementById("drawer").classList.contains("active")), false);
  assert.match(r.box, /SE TE AGOTAN/); assert.match(r.box, /abrirReponerPantalla/);
  assert.match(r.box, /5 €<small>de la hucha/, "billete que está en la hucha sale de la hucha, no del banco");
  assert.match(r.box, /BILLETES DE MÁS/); assert.match(r.box, /abrirCambioPantalla/); assert.match(r.box, /abrirCierrePantalla/);
  assert.match(r.box, /abrirDiagnostico/);
  // Cada botón abre su pantalla y cierra el inventario
  for (const [fn, id] of [["abrirReponerPantalla","reponerPantalla"],["abrirCambioPantalla","cambioPantalla"],["abrirCierrePantalla","cierrePantalla"],["abrirDiagnostico","diagnosticoPantalla"]]) {
    const ok = await page.evaluate(([fn, id]) => {
      cerrarTodasLasPantallas(); toggleMenu(); drawerTab("caja");
      const b = [...document.querySelectorAll("#recomendacionesBox button")].find(x => x.getAttribute("onclick").includes(fn));
      b.click();
      return document.getElementById(id).style.display === "block" && !document.getElementById("drawer").classList.contains("active");
    }, [fn, id]);
    assert.ok(ok, fn);
  }
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("reponer: si faltan monedas que no están en la hucha, cambia un billete (hucha y luego caja) y la cuenta cuadra", async () => {
  const alertas = [];
  const { page, errores, ctx } = await abrirApp(URL_APP);
  page.removeAllListeners("dialog");
  page.on("dialog", (d) => { alertas.push(d.message()); d.accept().catch(() => {}); });
  const r = await page.evaluate(() => {
    const st = {2000:5,1000:15,500:10,200:1,100:10,50:8,20:12,10:8,5:19,2:14,1:19};
    denominations.forEach((d,i) => { stock[i] = st[d.c] || 0; hucha[i] = d.c === 1000 ? 2 : 0; });
    statsOps.operations = 200;
    const sp = {500:120,200:150,100:200,50:90,20:100,10:60,5:50,2:30,1:30};
    denominations.forEach((d,i) => statsOps.spent[i] = sp[d.c] || 0);
    abrirReponerPantalla(); reponerState.modo = "auto";
    denominations.forEach(d => { if(d.type === "bill") reponerState.marcados[d.c] = false; });   // solo las monedas
    renderReponerInicio();
    const html = document.getElementById("reponerDinamico").innerHTML;
    const plan = planBilleteHuchaReponer(calcularFaltantes(configuracionRecomendada().viajes, configuracionRecomendada().colchon).faltantes);
    const caja0 = denominations.reduce((t,d,i) => t + d.c*stock[i], 0), sumaHucha = denominations.reduce((t,d,i) => t + (d.c===1000 ? 0 : 0), 0), hucha0 = denominations.reduce((t,d,i) => t + d.c*hucha[i], 0);
    confirmarReponer();
    const caja1 = denominations.reduce((t,d,i) => t + d.c*stock[i], 0), hucha1 = denominations.reduce((t,d,i) => t + d.c*hucha[i], 0);
    return { html, plan, cajaSube: caja1 - caja0, huchaBaja: hucha0 - hucha1 };
  });
  assert.match(r.html, /CAMBIA UN BILLETE/);
  assert.ok(r.plan && r.plan.valor > 0);
  assert.deepEqual(r.plan.billetes, { 1000: 2 }, "primero los billetes de la hucha");
  const deCaja = Object.keys(r.plan.billetesCaja).reduce((t,c) => t + c*r.plan.billetesCaja[c], 0);
  assert.ok(deCaja > 0, "y lo que falte, de los billetes que sobran en la caja");
  assert.equal(r.huchaBaja, 2000, "sale de la hucha el billete");
  assert.equal(r.cajaSube, r.plan.valor - deCaja, "en la caja: entran monedas por todo el valor y salen los billetes de la caja");
  assert.match(alertas.at(-1), /Billete cambiado por monedas/);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("billetes que sobran: se proponen a la hucha y se mueven con confirmación", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP);
  const r = await page.evaluate(() => {
    const st = {2000:5,1000:15,500:4,200:9,100:10,50:8,20:12,10:8,5:19,2:14,1:19};
    denominations.forEach((d,i) => { stock[i] = st[d.c] || 0; hucha[i] = 0; });
    statsOps.operations = 200;
    const sp = {500:120,200:150,100:200,50:90,20:100,10:60,5:50,2:30,1:30};
    denominations.forEach((d,i) => statsOps.spent[i] = sp[d.c] || 0);
    const html = renderRecomendacionCambio();
    const a = JSON.parse(JSON.stringify(__billetesAHucha));
    const caja0 = denominations.reduce((t,d,i) => t + d.c*stock[i], 0);
    moverBilletesSobrantesAHucha();
    const caja1 = denominations.reduce((t,d,i) => t + d.c*stock[i], 0), h1 = denominations.reduce((t,d,i) => t + d.c*hucha[i], 0);
    renderStockList();
    return { html, a, baja: caja0 - caja1, h1, sug: document.getElementById("recomendacionesBox").innerHTML };
  });
  assert.match(r.html, /BILLETES QUE SOBRAN/);
  const valor = Object.keys(r.a).reduce((t,c) => t + c*r.a[c], 0);
  assert.ok(valor > 0);
  assert.equal(r.baja, valor); assert.equal(r.h1, valor);
  assert.deepEqual(errores, []);
  await ctx.close();
});

for (const [fecha, f, borra] of [
  ["2027-02-20T10:00:00", { trabajado: true, solicitado: false }, false],                                        // libranza aún sin caducar
  ["2027-03-01T10:00:00", { trabajado: true, solicitado: false }, true],                                         // ya caducó en febrero
  ["2027-03-01T10:00:00", { trabajado: true, solicitado: true, aprobado: false, fechaDisfrute: null }, false],   // solicitado sin respuesta
  ["2027-03-01T10:00:00", { trabajado: true, solicitado: true, aprobado: true, fechaDisfrute: "2027-02-15" }, true], // disfrutado
]) {
  test(`calendario: el año se borra solo cuando todo está completado (${fecha.slice(0,10)} ${JSON.stringify(f)})`, async () => {
    const { page, ctx } = await abrirApp(URL_APP, { fecha, datos: { uberCambioDiasNoTrabajados: JSON.stringify([1]),
      uberCambioFestivos: JSON.stringify([{ fecha: "2026-10-12", nombre: "Día Nacional", sacrificado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, ...f }]) } });
    const quedan = await page.evaluate(() => { archivarAniosAntiguos(); return festivos.filter(x => x.fecha.startsWith("2026")).length; });
    assert.equal(quedan, borra ? 0 : 1);
    await ctx.close();
  });
}

test("calendario: un año se borra solo cuando ya ha pasado febrero y no queda nada pendiente", async () => {
  const datos = {
    uberCambioDiasNoTrabajados: JSON.stringify([1]),
    uberCambioVacacionesAsignadas: JSON.stringify({ "2026": 30 }),
    uberCambioFestivos: JSON.stringify([
      { fecha: "2026-10-12", nombre: "Libranza", trabajado: false, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false },
      { fecha: "2026-12-25", nombre: "Navidad", trabajado: true, solicitado: true, aprobado: true, fechaSolicitud: "2026-12-26", fechaDisfrute: "2027-02-20", sacrificado: false }
    ]) };
  const prueba = async (fecha, extra) => {
    const { page, ctx } = await abrirApp(URL_APP, { fecha, datos: { ...datos, ...(extra || {}) } });
    const r = await page.evaluate(() => { archivarAniosAntiguos(); return festivos.filter(f => f.fecha.startsWith("2026")).length; });
    if (fecha === "2027-03-01T10:00:00" && !extra) {
      await page.clock.runFor(1200);
      const res = await page.evaluate(() => ({ lista: cargarResumenesAnios(), modal: (document.getElementById("modalResumenAnio") || {}).innerText || "" }));
      assert.equal(res.lista[0].anio, 2026); assert.equal(res.lista[0].disfrutados, 1);
      assert.match(res.modal, /Resumen de 2026/);
    }
    await ctx.close(); return r;
  };
  assert.equal(await prueba("2027-02-20T10:00:00"), 2, "en febrero aún no se borra");
  assert.equal(await prueba("2027-03-01T10:00:00"), 0, "pasado febrero y todo completado: se borra");
  // Un festivo trabajado solicitado sin fecha de disfrute sigue pendiente: no se borra
  const pend = JSON.stringify([{ fecha: "2026-12-25", nombre: "Navidad", trabajado: true, solicitado: true, aprobado: false, fechaSolicitud: "2026-12-26", fechaDisfrute: null, sacrificado: false }]);
  assert.equal(await prueba("2027-03-01T10:00:00", { uberCambioFestivos: pend }), 1, "con algo pendiente no se borra");
});

test("festivos: cada uno dice en qué día de la semana cayó y si era tu día libre", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-29T10:00:00", datos: {
    uberCambioDiasNoTrabajados: JSON.stringify([0, 1]),
    uberCambioFestivos: JSON.stringify([
      { fecha: "2026-06-24", nombre: "San Juan", trabajado: true, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false },
      { fecha: "2026-10-12", nombre: "Hispanidad", trabajado: true, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false }
    ]) } });
  const r = await page.evaluate(() => {
    abrirDiasPantalla(); renderDiasTrabajo();
    const lista = document.querySelector(".pc-festivos-list").innerText;
    abrirModalFestivo("2026-10-12");
    const modal = document.getElementById("modalFestivo").innerText;
    return { lista, modal, e1: estadoFestivo(festivos[0]), e2: estadoFestivo(festivos[1]) };
  });
  assert.match(r.lista, /San Juan\s*Miércoles · día de trabajo/);
  assert.match(r.lista, /Hispanidad\s*Lunes · tu día libre/i);
  assert.match(r.modal, /lunes, tu día libre/);
  assert.equal(r.e1, "caducado");
  assert.notEqual(r.e2, "caducado");
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("festivos: quitar la solicitud pide confirmación y si cancelas no se pierde nada", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-29T10:00:00", datos: {
    uberCambioDiasNoTrabajados: JSON.stringify([0, 1]),
    uberCambioFestivos: JSON.stringify([{ fecha: "2026-06-24", nombre: "San Juan", trabajado: true, solicitado: true, aprobado: true, fechaSolicitud: "2026-10-13", fechaDisfrute: "2026-09-24", sacrificado: false }]) } });
  const dialogos = [];
  page.removeAllListeners("dialog");
  page.on("dialog", d => { dialogos.push(d.message()); d.dismiss().catch(() => {}); });
  const r = await page.evaluate(() => { abrirModalFestivo("2026-06-24"); setFestivoSolicitado(false); return JSON.parse(JSON.stringify(festivos[0])); });
  assert.match(dialogos[0] || "", /Quitar la solicitud/);
  assert.equal(r.solicitado, true); assert.equal(r.aprobado, true); assert.equal(r.fechaDisfrute, "2026-09-24");
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("ventanas de abajo: deslizar hacia abajo las cierra, un toque corto no, y las fijas no", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP);
  const r = await page.evaluate(async () => {
    const espera = (ms) => new Promise(res => setTimeout(res, ms));
    const deslizar = async (el, desde, hasta) => {
      const t = (y) => new Touch({ identifier: 1, target: el, clientX: 200, clientY: y });
      el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [t(desde)], changedTouches: [t(desde)] }));
      for (let y = desde; y <= hasta; y += 20) el.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [t(y)], changedTouches: [t(y)] }));
      el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [t(hasta)] }));
    };
    const out = {};
    uiVentana("vPrueba", "<h3>Hola</h3><p>texto</p>");
    await deslizar(document.querySelector("#vPrueba h3"), 300, 320); await espera(300);
    out.cortoSigue = !!document.getElementById("vPrueba");
    await deslizar(document.querySelector("#vPrueba h3"), 300, 500); await espera(300);
    out.largoCierra = !document.getElementById("vPrueba");
    uiVentana("vFija", "<h3>Fija</h3>", { cerrarFuera: false });
    await deslizar(document.querySelector("#vFija h3"), 300, 500); await espera(300);
    out.fijaSigue = !!document.getElementById("vFija");
    uiCerrar("vFija");
    // Fija pero que se cierra tocando fuera (como la de un festivo): deslizando también se cierra
    const m = uiVentana("vFija2", "<h3>Fija2</h3>", { cerrarFuera: false });
    m.addEventListener("click", (e) => { if (e.target === m) m.remove(); });
    await deslizar(document.querySelector("#vFija2 h3"), 300, 500); await espera(300);
    out.fija2Cierra = !document.getElementById("vFija2");
    return out;
  });
  assert.ok(r.cortoSigue, "un movimiento pequeño no la cierra");
  assert.ok(r.largoCierra, "deslizar hacia abajo la cierra");
  assert.ok(r.fijaSigue, "las que no se cierran tocando fuera tampoco se cierran deslizando");
  assert.ok(r.fija2Cierra, "las que se cierran tocando fuera con su propio aviso también se cierran deslizando");
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("cobrar: sin precio y con dinero recibido es propina y se guarda como tal", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP);
  const r = await page.evaluate(() => {
    const ops0 = statsOps.operations, tips0 = totalTips, caja0 = denominations.reduce((t,d,i) => t + d.c*stock[i], 0);
    document.getElementById("price").value = "";
    addMoney(200); addMoney(200); addMoney(200); addMoney(2);
    const lbl = document.getElementById("cobrarDevLbl").textContent, val = document.getElementById("cobrarDev").textContent;
    confirmTransaction();
    const op = loadHistorialOps().slice(-1)[0];
    return { lbl, val, ops: statsOps.operations - ops0, tips: totalTips - tips0, caja: denominations.reduce((t,d,i) => t + d.c*stock[i], 0) - caja0, op };
  });
  assert.match(r.lbl, /PROPINA/i); assert.match(r.val, /6,02/);
  assert.equal(r.tips, 602); assert.equal(r.caja, 602); assert.equal(r.ops, 0);
  assert.equal(r.op.precio, 0); assert.equal(r.op.propina, 602); assert.equal(r.op.cambio, 0); assert.equal(r.op.esViajeUber, false);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("festivos: rechazado apunta el día, vuelve a sin solicitar y avisa si lo pides otra vez", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-30T10:00:00", datos: {
    uberCambioDiasNoTrabajados: JSON.stringify([0, 1]),
    uberCambioFestivos: JSON.stringify([{ fecha: "2026-12-25", nombre: "Navidad", trabajado: true, solicitado: true, aprobado: false, fechaSolicitud: "2026-12-28", fechaDisfrute: "2027-01-15", sacrificado: false }]) } });
  const dialogos = [];
  page.removeAllListeners("dialog");
  page.on("dialog", d => { dialogos.push(d.message()); d.message().includes("Pedirlo igual") ? d.dismiss().catch(() => {}) : d.accept().catch(() => {}); });
  const r = await page.evaluate(() => {
    abrirModalFestivo("2026-12-25"); setFestivoRechazado();
    const f = JSON.parse(JSON.stringify(festivos[0]));
    const modal = document.getElementById("modalFestivo").innerText;
    diasAnioVista = 2027; diasMesVista = 0; abrirDiasPantalla(); renderDiasTrabajo();
    const celda = [...document.querySelectorAll(".cal-g .cd")].find(c => c.querySelector("b") && c.querySelector("b").textContent === "15");
    // Volver a pedir el mismo día: avisa y, si dices que no, no se guarda
    abrirModalFestivo("2026-12-25"); setFestivoSolicitado(true);
    document.getElementById("fdFecha").value = "2027-01-15"; document.getElementById("fdGuardar").click();
    return { f, modal, rech: celda.className, txt: celda.innerText, despues: festivos[0].solicitado };
  });
  assert.equal(r.f.solicitado, false); assert.equal(r.f.fechaDisfrute, null);
  assert.deepEqual(r.f.rechazados.map(x => x.fecha), ["2027-01-15"]);
  assert.match(r.modal, /Te rechazaron/);
  assert.match(r.rech, /rech/); assert.match(r.txt, /RECH/);
  assert.ok(dialogos.some(m => /ya te lo rechazaron/.test(m)));
  assert.equal(r.despues, false);
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("globito: la web le manda al APK el color del estado y gestiona el permiso", async () => {
  const { page, errores, ctx } = await abrirApp(URL_APP, { antes: `
    window.__burbuja = { llamadas: [], permiso: false, activa: true, pidio: 0 };
    window.AndroidBurbuja = {
      setEstado: (c, j) => window.__burbuja.llamadas.push(c + "|" + j),
      tienePermiso: () => window.__burbuja.permiso, activada: () => window.__burbuja.activa,
      setActivada: (v) => { window.__burbuja.activa = v; }, pedirPermiso: () => { window.__burbuja.pidio++; } };` });
  await page.clock.runFor(3000);
  const r = await page.evaluate(() => {
    const sinPermiso = document.getElementById("btnBurbujaToggle").textContent;
    toggleBurbuja();
    const pidio = window.__burbuja.pidio;
    window.__burbuja.permiso = true; pintarAjusteBurbuja();
    const conPermiso = document.getElementById("btnBurbujaToggle").textContent;
    const filaJ = getComputedStyle(document.getElementById("filaBurbujaJornada")).display, jor1 = document.getElementById("btnBurbujaJornada").textContent;
    toggleBurbujaSiempre();
    const jor2 = document.getElementById("btnBurbujaJornada").textContent, ultimaLlamada = window.__burbuja.llamadas.slice(-1)[0];
    toggleBurbuja();
    return { filaJ, jor1, jor2, ultimaLlamada, sinPermiso, pidio, conPermiso, tras: document.getElementById("btnBurbujaToggle").textContent, activa: window.__burbuja.activa, llamadas: window.__burbuja.llamadas };
  });
  assert.equal(r.sinPermiso, "Dar permiso"); assert.equal(r.pidio, 1);
  assert.equal(r.conPermiso, "ON"); assert.equal(r.tras, "OFF"); assert.equal(r.activa, false);
  assert.notEqual(r.filaJ, "none"); assert.equal(r.jor1, "ON"); assert.equal(r.jor2, "OFF"); assert.match(r.ultimaLlamada, /\|true$/);
  assert.ok(r.llamadas.length >= 1 && /^#[0-9a-f]{6}\|(true|false)$/.test(r.llamadas[0]), JSON.stringify(r.llamadas));
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("festivo de hoy: no es acumulado hasta acabar la jornada; si el día pasa sin jornada, no trabajado", async () => {
  const fest = (fecha, extra) => Object.assign({ fecha, nombre: "F", trabajado: true, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false }, extra || {});
  const { page, errores, ctx } = await abrirApp(URL_APP, { fecha: "2027-01-06T08:00:00", datos: {
    uberCambioDiasNoTrabajados: JSON.stringify([0, 1]),
    uberCambioHistorialJornadas: JSON.stringify([{ fecha: "2026-12-20", totalJornada: 30000 }, { fecha: "2027-01-05", totalJornada: 30000 }]),
    uberCambioFestivos: JSON.stringify([fest("2027-01-01"), fest("2027-01-04"), fest("2027-01-06"), fest("2027-01-02", { confirmado: true }), fest("2026-12-25")]) } });
  const r = await page.evaluate(() => {
    const est = (d) => estadoFestivo(festivos.find(f => f.fecha === d));
    revisarFestivosNoTrabajados();
    const a = { hoy: est("2027-01-06"), lunes: est("2027-01-04"), sinJornada: est("2027-01-01"), auto: festivos.find(f => f.fecha === "2027-01-01").autoNoTrabajado, manual: est("2027-01-02"), viejo: est("2026-12-25") };
    // termina la jornada de hoy: ya cuenta como acumulado
    safeStorage.set("uberCambioHistorialJornadas", JSON.stringify([{ fecha: "2026-12-20" }, { fecha: "2027-01-05" }, { fecha: "2027-01-06", totalJornada: 30000 }]));
    a.trasJornada = est("2027-01-06");
    abrirModalFestivo("2027-01-01"); a.modal = document.getElementById("modalFestivo").innerText;
    setFestivoTrabajado(true); a.trasManual = est("2027-01-01"); revisarFestivosNoTrabajados(); a.sigueManual = est("2027-01-01");
    return a;
  });
  assert.equal(r.hoy, "hoy");
  assert.notEqual(r.lunes, "libre", "un festivo en día libre no se toca");
  assert.equal(r.sinJornada, "libre"); assert.equal(r.auto, true);
  assert.notEqual(r.manual, "libre", "si lo marcaste a mano no se cambia");
  assert.notEqual(r.viejo, "libre", "los de antes de 2027 no se tocan");
  assert.equal(r.trasJornada, "acumulado");
  assert.match(r.modal, /no hiciste jornada/);
  assert.notEqual(r.trasManual, "libre"); assert.notEqual(r.sigueManual, "libre");
  assert.deepEqual(errores, []);
  await ctx.close();
});

test("el código que se ejecuta al cargar no usa nada de archivos que cargan después", async () => {
  const acorn = await import("acorn"); const walk = await import("acorn-walk");
  const html = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
  const files = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map((m) => m[1]);
  const declEn = {}, asts = {};
  files.forEach((f, i) => {
    asts[f] = acorn.parse(fs.readFileSync(path.join(RAIZ, f), "utf8"), { ecmaVersion: "latest", locations: true });
    for (const st of asts[f].body) {
      if (st.type === "FunctionDeclaration" || st.type === "ClassDeclaration") declEn[st.id.name] ??= i;
      if (st.type === "VariableDeclaration") for (const d of st.declarations) if (d.id.type === "Identifier") declEn[d.id.name] ??= i;
    }
  });
  const problemas = [];
  files.forEach((f, i) => {
    for (const st of asts[f].body) {
      if (st.type === "FunctionDeclaration") continue;
      const usados = new Set();
      walk.recursive(st, null, {
        FunctionExpression() {}, ArrowFunctionExpression() {}, FunctionDeclaration() {},
        Identifier(n) { usados.add(n.name); },
        MemberExpression(n, s, c) { c(n.object, s); if (n.computed) c(n.property, s); },
        Property(n, s, c) { if (n.computed) c(n.key, s); c(n.value, s); },
      });
      for (const u of usados) if (declEn[u] > i) problemas.push(`${f}:${st.loc.start.line} usa ${u} de ${files[declEn[u]]}`);
    }
  });
  assert.deepEqual(problemas, []);
});

// ---------------------------------------------------------------- Sin coche no hay jornada
test("sin coche no se puede cambiar de estado ni cuenta el tiempo", async () => {
  const { page, ctx } = await abrirApp(URL_APP);
  await page.evaluate("cambiarEstadoApp('libre')");
  await avanzar(page, 30);
  const r = await page.evaluate(() => ({ estado: estadoApp, total: tiemposHoy().total }));
  assert.notEqual(r.estado, "libre");
  assert.equal(r.total, 0);
  await ctx.close();
});

test("al abrir la app con un estado puesto pero sin coche, se apaga sin sumar (fallo 18/12 00:16)", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T00:16:00", datos: {
    uberCambioEstadoApp: "fuera", uberCambioCocheActual: "", uberCambioTiempoInicioEstado: String(new Date("2026-12-17T17:10:00+01:00").getTime()),
  } });
  await avanzar(page, 1);
  const r = await page.evaluate(() => ({ estado: estadoApp, total: tiemposHoy().total, tarjeta: document.getElementById("widgetCochePrincipal").innerText }));
  assert.equal(r.estado, "offline");
  assert.equal(r.total, 0);
  await ctx.close();
});

test("al liberarse el coche solo a la hora de fin, la jornada se apaga y cuenta hasta esa hora", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T09:00:00", datos: { uberCambioHoraFinJornada: "18:00" } });
  await page.evaluate(`${conCoche}; cambiarEstadoApp('libre')`);
  await page.clock.fastForward(9 * 3600000 + 5 * 60000);   // 18:05
  await page.evaluate(() => checkResetCoche());
  const r = await page.evaluate(() => ({ estado: estadoApp, coche: cocheActual, libre: segundosLibreHoy }));
  assert.equal(r.estado, "offline");
  assert.equal(r.coche, "");
  assert.ok(Math.abs(r.libre - 9 * 3600) < 120, `libre = ${r.libre}`);
  await ctx.close();
});

test("sin coche la tarjeta dice en qué punto del día estás", async () => {
  let { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T08:30:00" });
  await avanzar(page, 1);
  assert.match(await tarjeta(page), /Hoy empiezas a las 09:00/);
  await avanzar(page, 60);                                   // 09:31
  assert.match(await tarjeta(page), /Esperando asignación de coche/);
  await page.evaluate(`${conCoche}; cambiarEstadoApp('libre')`);
  await avanzar(page, 120);
  await page.evaluate(() => finalizarJornadaCompleta());
  await page.waitForTimeout(800); await avanzar(page, 1);
  assert.match(await tarjeta(page), /Jornada terminada/);
  await ctx.close();
});

test("la hora de empezar el turno se cambia en la configuración y la usa la tarjeta", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T08:30:00" });
  const r = await page.evaluate(() => {
    renderResetPanel();
    document.getElementById("inputInicioTurno").value = "07:00";
    document.getElementById("inputMiFlota").value = "Cupra";
    guardarHoraJornadaDesdeReset();
    return [cargarMiTurnoEmpresa(), cargarMiFlotaEmpresa()];
  });
  assert.deepEqual(r, ["07:00", "Cupra"]);
  await avanzar(page, 1);
  assert.match(await tarjeta(page), /Esperando asignación de coche/);
  await ctx.close();
});

test("al abrir tras una actualización, la pantalla de carga dice 'Actualizado a vNNN'", async () => {
  const v = Number(fs.readFileSync(path.join(RAIZ, "js/version.js"), "utf8").match(/APP_VERSION\s*=\s*(\d+)/)[1]);
  const { page, ctx } = await abrirApp(URL_APP, { datos: { uberCambioUltimaVersionVista: String(v - 3) } });
  let txt = "";
  for (let i = 0; i < 20 && !/Actualizado|Listo/.test(txt); i++) {   // esperar a que termine de arrancar
    await page.clock.runFor(250);
    txt = await page.evaluate(() => (document.querySelector(".splash-sub") || {}).textContent || "");
  }
  assert.match(txt, new RegExp("Actualizado a v" + v));
  assert.equal(await page.evaluate(() => localStorage.getItem("uberCambioUltimaVersionVista")), String(v));
  await page.reload(); await page.clock.runFor(1500);
  assert.doesNotMatch(await page.evaluate(() => (document.querySelector(".splash-sub") || {}).textContent || ""), /Actualizado/);
  await ctx.close();
});

test("aviso para fichar: 20 min antes del turno, solo los días que trabajas", async () => {
  // Jueves 17/12/2026 a las 07:00. Descanso por defecto: domingo y lunes. Vacaciones el 22/12.
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-17T07:00:00", datos: {
    uberCambioMiTurnoInicio: "09:00", uberCambioDiasNoTrabajados: [0, 1],
    uberCambioDiasPersonales: [{ fecha: "2026-12-22", tipo: "vacacion" }],
  } });
  const r = await page.evaluate(() => calcularAvisosFichar(new Date()).map((n) => {
    const d = new Date(n.schedule.at);
    return fechaLocalStr(d) + " " + [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, "0")).join(":");
  }));
  assert.equal(r[0], "2026-12-17 08:39:40");
  assert.ok(r.includes("2026-12-18 08:39:40") && r.includes("2026-12-19 08:39:40"));
  assert.ok(!r.some((x) => x.startsWith("2026-12-20") || x.startsWith("2026-12-21")), "domingo/lunes no");
  assert.ok(!r.some((x) => x.startsWith("2026-12-22")), "vacaciones no");
  const cero = await page.evaluate(() => { localStorage.setItem("uberCambioAvisoFicharMin", "0"); return calcularAvisosFichar(new Date()).length; });
  assert.equal(cero, 0);
  await ctx.close();
});

test("configuración del aviso para fichar: se elige la hora y muestra cuándo avisa", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T08:00:00", datos: { uberCambioMiTurnoInicio: "09:00" } });
  const r = await page.evaluate(() => {
    renderResetPanel();
    const antes = document.getElementById("textoAvisoFichar").textContent;
    document.getElementById("inputHoraFichar").value = "08:45"; actualizarTextoAvisoFichar();
    const vista = document.getElementById("textoAvisoFichar").textContent;
    guardarHoraJornadaDesdeReset();
    const min = minutosAvisoFichar();
    document.getElementById("chkAvisoFichar").checked = false; guardarHoraJornadaDesdeReset();
    return { antes, vista, min, apagado: minutosAvisoFichar() };
  });
  assert.match(r.antes, /08:39:40/);
  assert.match(r.vista, /08:44:40/);
  assert.equal(r.min, 15);
  assert.equal(r.apagado, 0);
  await ctx.close();
});

test("memoria llena: se borran los recorridos GPS más viejos y se guarda igual", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T10:00:00" });
  const r = await page.evaluate(() => {
    const real = Storage.prototype.setItem;
    let llena = true;
    Storage.prototype.setItem = function(k, v){
      if (llena && k === "uberCambioCheck_2026-12-18_1234ABC") {
        if (this.getItem("uberCambioRecorrido_2026-12-01") !== null) throw new DOMException("full", "QuotaExceededError");
      }
      return real.call(this, k, v);
    };
    localStorage.setItem("uberCambioRecorrido_2026-12-01", "[]");
    localStorage.setItem("uberCambioRecorrido_2026-12-10", "[]");
    localStorage.setItem("uberCambioRecorrido_2026-12-18", "[]");
    const ok = safeStorage.set("uberCambioCheck_2026-12-18_1234ABC", JSON.stringify({ video: { path: "x" } }));
    Storage.prototype.setItem = real;
    return { ok, guardado: !!localStorage.getItem("uberCambioCheck_2026-12-18_1234ABC"),
      viejo: localStorage.getItem("uberCambioRecorrido_2026-12-01"), medio: localStorage.getItem("uberCambioRecorrido_2026-12-10"),
      hoy: localStorage.getItem("uberCambioRecorrido_2026-12-18") };
  });
  assert.equal(r.ok, true);
  assert.equal(r.guardado, true);
  assert.equal(r.viejo, null, "el recorrido más viejo se borra");
  assert.equal(r.medio, "[]", "los demás se quedan");
  assert.equal(r.hoy, "[]", "el de hoy nunca se borra");
  await ctx.close();
});

test("ID de empleado: sale en la pantalla principal y en pins, y se puede cambiar", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T10:00:00" });
  const r = await page.evaluate(() => {
    actualizarBotonCochePrincipal();
    const principal = (document.getElementById("widgetCochePrincipal") || {}).textContent || "";
    renderPinesResultados();
    const pins = (document.getElementById("pinesResultados") || {}).textContent || "";
    renderResetPanel();
    document.getElementById("inputIdEmpleado").value = "";
    guardarHoraJornadaDesdeReset();
    return { principal, pins, vacio: htmlIdEmpleado(false) };
  });
  assert.match(r.principal, /42487/);
  assert.match(r.pins, /42487/);
  assert.equal(r.vacio, "");
  await ctx.close();
});

test("corregir tiempos de hoy a mano (en Descanso el tramo en curso sigue sumando)", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T13:20:00", datos: {
    uberCambioCocheActual: "9444NDF", uberCambioEstadoApp: "descanso",
    uberCambioTiempoInicioEstado: String(new Date("2026-12-18T13:12:00").getTime()) } });
  const r = await page.evaluate(() => {
    abrirCorregirTiemposHoy();
    const set = (id, v) => { document.getElementById(id).value = v; };
    set("corrH_libre", 1); set("corrM_libre", 40); set("corrH_ocupado", 1); set("corrM_ocupado", 47);
    set("corrH_fuera", 1); set("corrM_fuera", 4); set("corrH_descanso", 0); set("corrM_descanso", 8); set("corrViajes", 9);
    guardarCorregirTiemposHoy();
    const T = tiemposHoy();
    return { T, viajes: contarViajesDia("2026-12-18"), guardadoLibre: localStorage.getItem("uberCambioTiempoLibre_2026-12-18") };
  });
  assert.equal(r.T.libre, 6000);
  assert.equal(r.T.ocupado, 6420);
  assert.equal(r.T.fuera, 3840);
  assert.equal(Math.round(r.T.descanso / 60), 8);
  assert.equal(r.viajes, 9);
  assert.equal(r.guardadoLibre, "6000");
  await ctx.close();
});

test("si los contadores guardados se pierden se recuperan del historial al abrir", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T13:20:00", datos: {
    uberCambioCocheActual: "9444NDF", uberCambioEstadoApp: "descanso",
    uberCambioTiempoInicioEstado: String(new Date("2026-12-18T13:12:00").getTime()),
    uberCambioHistorialJornadas: JSON.stringify([{ fecha: "2026-12-18", sLibre: 6000, sOcupado: 6420, sIncidencia: 0, sFuera: 3840, sDescanso: 0, viajes: 7, kms: 60 }]) } });
  const r = await page.evaluate(() => ({ T: tiemposHoy(), viajes: contarViajesDia("2026-12-18") }));
  assert.equal(r.T.libre, 6000);
  assert.equal(r.T.ocupado, 6420);
  assert.equal(r.T.fuera, 3840);
  assert.equal(r.viajes, 7);
  await ctx.close();
});

test("la limpieza de recorridos también borra los 'Matched' antiguos", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T10:00:00" });
  const r = await page.evaluate(() => {
    localStorage.setItem("uberCambioRecorridoMatched_2026-11-01", "[1]");
    localStorage.setItem("uberCambioRecorrido_2026-11-01", "[1]");
    localStorage.setItem("uberCambioRecorridoMatched_2026-12-17", "[1]");
    limpiarRutasAntiguas(7);
    return [localStorage.getItem("uberCambioRecorridoMatched_2026-11-01"), localStorage.getItem("uberCambioRecorrido_2026-11-01"), localStorage.getItem("uberCambioRecorridoMatched_2026-12-17")];
  });
  assert.deepEqual(r, [null, null, "[1]"]);
  await ctx.close();
});

test("km extra a mano se suman a los del recorrido", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-18T13:00:00", datos: { "uberCambioKmsExtra_2026-12-18": "67.53" } });
  const km = await page.evaluate(() => calcularKmsTotales("2026-12-18"));
  assert.equal(km, "67.53");
  await ctx.close();
});

test("festivo en día de libranza: caduca como las vacaciones, a fin de febrero del año siguiente", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-24T10:00:00", datos: { uberCambioDiasNoTrabajados: JSON.stringify([5]) } });
  const r = await page.evaluate(() => {
    const cad = fechaCaducidad("2026-12-25");
    const max = fechaMaximaDisfrute("2026-12-25");
    const f = { fecha: "2026-12-25", nombre: "Navidad", trabajado: false, solicitado: true, aprobado: true, fechaDisfrute: "2027-02-10" };
    const trab = fechaLocalStr(fechaCaducidad("2026-12-24"));   // jueves trabajado: 2 meses
    return { cad: fechaLocalStr(cad), max: fechaLocalStr(max), pendiente: estaPendiente(f), trab, vac: fechaLocalStr(vacFinPlazo(2026)) };
  });
  assert.equal(r.cad, "2027-02-28");
  assert.equal(r.max, "2027-02-28");
  assert.equal(r.vac, "2027-02-28");
  assert.equal(r.trab, "2027-02-24");
  assert.equal(r.pendiente, true);
  await ctx.close();
});

test("el reset automático del día 22 se hace al pasar ese día y pone a cero lo entregado de más", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2026-12-24T00:40:00", datos: {
    uberCambioDiaReset: "22", uberCambioUltimoResetPropinas: "2026-11-22T08:00:00.000Z", uberCambioSaldoArrastre: "-69" } });
  const r = await page.evaluate(() => { checkAutoResetPropinas(); return { saldo: loadSaldoArrastre(), ultimo: ultimoResetPropinas.slice(0,10), prox: fechaLocalStr(proximoResetDesde(new Date(ultimoResetPropinas))) }; });
  assert.equal(r.saldo, 0);
  assert.equal(r.ultimo, "2026-12-23");
  assert.equal(r.prox, "2027-01-22");
  await ctx.close();
});

test("festivos por caducar: aviso los días de trabajo a la hora del turno y la campana se agita", async () => {
  const { page, ctx } = await abrirApp(URL_APP, { fecha: "2027-02-21T01:55:00", datos: {
    uberCambioMiTurnoInicio: "09:00", uberCambioDiasNoTrabajados: JSON.stringify([1]),
    uberCambioFestivos: JSON.stringify([{ fecha: "2026-10-12", nombre: "Día Nacional", trabajado: true, solicitado: false, aprobado: false, fechaSolicitud: null, fechaDisfrute: null, sacrificado: false }]) } });
  const r = await page.evaluate(() => {
    const l = calcularAvisosFestivosTurno(new Date());
    actualizarBotonCochePrincipal();
    return { dias: l.map(n => fechaLocalStr(n.schedule.at) + " " + n.schedule.at.getHours()), agita: !!document.querySelector("#widgetCochePrincipal .campana-agita") };
  });
  // El 12/10 cae en lunes (libranza): caduca el 28/02 del año siguiente. Avisa a las 9 los días de trabajo hasta el 28, el lunes 22 no.
  assert.deepEqual(r.dias, ["2027-02-21 9", "2027-02-23 9", "2027-02-24 9", "2027-02-25 9", "2027-02-26 9", "2027-02-27 9", "2027-02-28 9"]);
  assert.equal(r.agita, true);
  await ctx.close();
});
