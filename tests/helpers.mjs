// Utilidades comunes para las pruebas: servidor estático de la app y navegador simulado.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".mp3": "audio/mpeg" };

/** Respuestas sustituidas (ruta → contenido), para simular que GitHub publica una versión nueva. */
export const sustituciones = {};

export function arrancarServidor() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const ruta = decodeURIComponent(req.url.split("?")[0]);
      if (sustituciones[ruta] !== undefined) {
        res.writeHead(200, { "Content-Type": TIPOS[path.extname(ruta)] || "text/plain", "Cache-Control": "no-store" });
        res.end(sustituciones[ruta]); return;
      }
      const archivo = path.join(RAIZ, ruta === "/" ? "index.html" : ruta);
      if (!archivo.startsWith(RAIZ) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": TIPOS[path.extname(archivo)] || "application/octet-stream" });
      fs.createReadStream(archivo).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => resolve({ srv, url: `http://localhost:${srv.address().port}/index.html` }));
  });
}

let navegador = null;
export async function abrirNavegador() {
  if (!navegador) navegador = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  return navegador;
}
export async function cerrarNavegador() { if (navegador) { await navegador.close(); navegador = null; } }

/**
 * Abre la app con el reloj simulado en `fecha` (hora local de Madrid) y datos previos opcionales.
 * Devuelve { page, errores } — errores acumula los fallos de JavaScript de la página.
 */
export async function abrirApp(url, { fecha = "2026-12-17T08:00:00", datos = {}, antes = "" } = {}) {
  const b = await abrirNavegador();
  const ctx = await b.newContext({ viewport: { width: 412, height: 900 }, timezoneId: "Europe/Madrid", locale: "es-ES" });
  const page = await ctx.newPage();
  const errores = [];
  page.on("pageerror", (e) => errores.push(String(e)));
  page.on("dialog", (d) => d.accept().catch(() => {}));
  // Nada de internet: solo la app local (mapas, OCR, etc. no hacen falta para las pruebas)
  await page.route("**/*", (r) => (/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(r.request().url()) ? r.continue() : r.abort()));
  const pre = Object.entries(datos).map(([k, v]) => `localStorage.setItem(${JSON.stringify(k)}, ${JSON.stringify(typeof v === "string" ? v : JSON.stringify(v))});`).join("");
  await page.addInitScript(`try{${pre}}catch(e){}; ${antes}`);
  await page.clock.install({ time: new Date(fecha + "+01:00") });
  await page.goto(url);
  await page.clock.runFor(1500);
  return { page, ctx, errores };
}

/** Avanza el reloj simulado (minutos) y deja correr los temporizadores de la app. */
export async function avanzar(page, minutos) {
  await page.clock.fastForward(Math.round(minutos * 60000));
  await page.clock.runFor(11000);
}

/** Texto de la tarjeta de jornada (estado, reloj y contadores). */
export async function tarjeta(page) {
  return page.evaluate(() => {
    const w = document.getElementById("widgetCochePrincipal");
    return w ? w.innerText.replace(/\s+/g, " ") : "";
  });
}
