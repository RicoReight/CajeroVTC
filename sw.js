/* Service worker de Gestor VTC
   - Archivos de la app (html, js, css, json):
       · Fuera de jornada: siempre la última versión de GitHub (y se guarda copia).
       · En jornada: la copia guardada, para que si Android cierra la app y la vuelves a
         abrir sigas con la misma versión. La nueva entra al acabar la jornada.
         La página avisa al SW con postMessage({ tipo: 'jornada', activa }).
         Seguridad: si el modo jornada lleva más de 16 h, se ignora.
       · Peticiones con ?comprobar=… van siempre a la red (para ver si hay versión nueva).
   - Resto (mapas, librerías, fuentes): como antes, red con copia de respaldo. */

const CACHE_APP = 'gestorvtc-app';
const CACHE_OTROS = 'pwa-cache';
const MODO_JORNADA_MAX_MS = 16 * 60 * 60 * 1000;

const HOSTNAME_WHITELIST = [
  self.location.hostname,
  'fonts.gstatic.com',
  'fonts.googleapis.com',
  'cdn.jsdelivr.net',
  'unpkg.com',
  'tessdata.projectnaptha.com',
  'tile.openstreetmap.org',
  'a.tile.openstreetmap.org',
  'b.tile.openstreetmap.org',
  'c.tile.openstreetmap.org'
];

const CLAVE_MODO = new URL('__modo_jornada__', self.registration.scope).href;
let modoJornada = null; // { activa, desde } — se lee de la caché la primera vez

async function leerModoJornada() {
  if (modoJornada === null) {
    try {
      const r = await (await caches.open(CACHE_APP)).match(CLAVE_MODO);
      modoJornada = r ? await r.json() : { activa: false, desde: 0 };
    } catch (e) { modoJornada = { activa: false, desde: 0 }; }
  }
  return modoJornada.activa && (Date.now() - modoJornada.desde) < MODO_JORNADA_MAX_MS;
}

async function guardarModoJornada(activa) {
  const actual = await leerModoJornada();
  if (activa && actual) return;                       // ya estaba: se mantiene la hora de inicio
  modoJornada = { activa: !!activa, desde: activa ? Date.now() : 0 };
  const c = await caches.open(CACHE_APP);
  await c.put(CLAVE_MODO, new Response(JSON.stringify(modoJornada), { headers: { 'Content-Type': 'application/json' } }));
}

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      // Se conserva la copia de la app (si no, en jornada se perdería la versión en uso)
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_APP && k !== CACHE_OTROS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  const d = event.data || {};
  if (d.tipo === 'jornada') event.waitUntil(guardarModoJornada(!!d.activa));
});

// Clave de caché sin parámetros (?cache-bust, etc.)
function claveSinQuery(req) { const u = new URL(req.url); u.search = ''; u.hash = ''; return u.href; }

async function archivoApp(req) {
  const url = new URL(req.url);
  if (url.searchParams.has('comprobar')) return fetch(req, { cache: 'no-store' });

  const cache = await caches.open(CACHE_APP);
  const clave = claveSinQuery(req);

  if (await leerModoJornada()) {
    const guardado = await cache.match(clave);
    if (guardado) return guardado;
  }
  try {
    const resp = await fetch(req, { cache: 'no-store' });
    if (resp && resp.ok) cache.put(clave, resp.clone()).catch(() => {});
    return resp;
  } catch (e) {
    const guardado = await cache.match(clave);
    if (guardado) return guardado;
    throw e;
  }
}

const getFixedUrl = (req) => {
  const now = Date.now();
  const url = new URL(req.url);
  url.protocol = self.location.protocol;
  if (url.hostname === self.location.hostname) {
    url.search += (url.search ? '&' : '?') + 'cache-bust=' + now;
  }
  return url.href;
};

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (HOSTNAME_WHITELIST.indexOf(url.hostname) === -1) return;
  if (url.pathname.endsWith('/sw.js')) return;

  const isAppFile = url.hostname === self.location.hostname &&
    (/\.(?:html|js|css|json|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/') || event.request.mode === 'navigate');

  if (isAppFile) {
    event.respondWith(archivoApp(event.request));
    return;
  }

  // Librerías externas (.js/.css de cdn/unpkg): red primero, copia de respaldo (como antes)
  if (/\.(?:js|css|json)$/.test(url.pathname)) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then(resp => { const copy = resp.clone(); caches.open(CACHE_OTROS).then(c => c.put(event.request, copy)); return resp; })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  const cached = caches.match(event.request);
  const fixedUrl = getFixedUrl(event.request);
  const fetched = fetch(fixedUrl, { cache: 'no-store' });
  const fetchedCopy = fetched.then(resp => resp.clone());

  event.respondWith(
    Promise.race([fetched.catch(_ => cached), cached])
      .then(resp => resp || fetched)
      .catch(_ => {})
  );

  event.waitUntil(
    Promise.all([fetchedCopy, caches.open(CACHE_OTROS)])
      .then(([response, cache]) => response.ok && cache.put(event.request, response))
      .catch(_ => {})
  );
});
