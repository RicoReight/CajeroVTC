# Pruebas de Gestor VTC

Abren la app en un navegador simulado (Chromium) con el reloj controlado y comprueban
que funciona lo que ya se rompió alguna vez: contadores de jornada, descanso, avisos,
depósitos, efectivo del día, calendario y zonas calientes.

GitHub las pasa solas en cada cambio (pestaña **Actions** del repo, ✅ o ❌).

Para pasarlas en el ordenador:

    cd tests
    npm install
    npx playwright install chromium
    npm test

Si arreglas un fallo nuevo, añade una prueba en `app.test.mjs` que lo reproduzca.
