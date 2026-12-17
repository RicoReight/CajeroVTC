# Pruebas de Gestor VTC

Abren la app en un navegador simulado (Chromium) con el reloj controlado y comprueban
que funciona lo que ya se rompió alguna vez: contadores de jornada, descanso, avisos,
depósitos, efectivo del día, calendario, zonas calientes y actualizaciones.

También vigilan la estructura del código: que todos los .js estén en index.html, que el
código que se ejecuta al cargar no use nada que cargue después, que no se pierda ninguna
función (ni las que usan los botones), que no haya funciones repetidas y que todas las
pantallas se abran sin errores.

GitHub las pasa solas en cada cambio (pestaña **Actions** del repo, ✅ o ❌).

Para pasarlas en el ordenador:

    cd tests
    npm install
    npx playwright install chromium
    npm test

Si arreglas un fallo nuevo, añade una prueba en `app.test.mjs` que lo reproduzca.
