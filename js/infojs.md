📑 Resumen de la Estructura (Actualizado · v444)

La app carga el código desde GitHub: lo que se sube a main llega al reabrir la app
(solo hay que recompilar el APK si se añade un plugin de Capacitor).
En jornada se sigue con la versión guardada; la nueva entra al acabar (ver sw.js).

Orden de carga (index.html) — importa: el código que se ejecuta al cargar solo puede usar
lo que ya se ha cargado antes (hay una prueba que lo comprueba):
version → actualizaciones → core → calculadora → caja → calendario (+ calendario/*)
→ herramientas (+ herramientas/*) → mapa (+ mapa/*) → jornada-tiempo → jornada/* → jornada
→ sistema/* → sistema (llama a init()) → sync

────────────────────────────────────────────────────────────────────────────
00. version.js · actualizaciones.js · sw.js (Versión y actualizaciones)
- APP_VERSION = nº de commits del repo (subirlo en cada cambio; una prueba lo vigila).
- actualizaciones.js: avisa al service worker de si estás en jornada (coche asignado y
  jornada no apagada), mira cada 30 min si hay versión nueva y la muestra al final del
  menú ⚙️ ("🆕 Versión vNNN disponible" + botón "Actualizar ahora").
- sw.js: en jornada sirve la copia guardada de la app; fuera, siempre la última. Límite
  de seguridad 16 h. Las peticiones ?comprobar=… van siempre a la red.

01. core.js (El motor)
- Dinero (billetes, monedas), variables globales, guardar/cargar, utilidades de fechas.
- Depósitos: saldo arrastrado y calcularPendienteDeposito().
- Efectivo por día: archivarOpsPorDia() antes de borrar operaciones y totalesOpsDia().

02. calculadora.js (Pantalla principal) — cálculo de cambio, guardar viaje, OCR del precio.
03. caja.js (Menú Caja) — inventario, hucha (aviso) y recomendaciones de cambio.

04. calendario.js + calendario/ (Días de trabajo)
- calendario.js: variables, utilidades de festivos (estado, caducidad), vacaciones
  (vacResumen: las de un año valen hasta fin de febrero del siguiente), archivar años,
  límite de depósito.
- calendario/pantalla.js: pantalla del calendario, mes, cambiar mes/año, modo PC.
- calendario/festivos.js: modal de festivo, festivo nuevo, importar .ics.
- calendario/empresa.js: días no trabajados por la empresa (motivo, foto, OCR con resumen
  según tu turno/flota, compartir).
- calendario/dias.js: días no trabajados (semana), días asignados, días personales.
- calendario/vacaciones.js: modal para añadir vacaciones.

05. herramientas.js + herramientas/ (Herramientas)
- herramientas.js: variables compartidas (cocheActual, pinesLista…) y loadPines.
- herramientas/depositos.js: depósito (arrastre del sobrante), historial, depósito
  manual y chuleta.
- herramientas/coches.js: PINs, ID de empleado (uberCambioIdEmpleado, por defecto 42487), asignar/liberar coche, historial de coches con reportes,
  revisión del coche y vídeo.
- herramientas/hucha.js · cambio-billetes.js (usa la hucha primero) · reponer.js ·
  diagnostico.js · movimiento.js · peaje.js.

06. mapa.js + mapa/ (Mapas)
- mapa.js: variables del mapa, Leaflet, polígonos (AMB, ZBE) y pantalla del mapa.
- mapa/zonas.js: detección de zona por GPS (aviso de cambio de zona).
- mapa/recorridos.js: puntos del recorrido, km, rutas por estado, map matching (OSRM).
- mapa/gps.js: procesar cada posición, permisos, geolocalización en segundo plano.
- mapa/zonas-calientes.js: zonas calientes (400 m, 60 días, espera y km en Libre para
  ordenar, "Calibrada" = 4 recogidas y 2 con datos nuevos, barra de fiabilidad) y aviso
  "🔥 Zona caliente cerca".

07. jornada-tiempo.js (Cuentas de tiempo de la jornada)
- Único sitio donde se calcula el tiempo: tiemposHoy(), restanteParaDescanso(),
  restanteParaPlegar(), descanso acumulado (se puede partir; 30 min con 30 s de margen).

08. jornada.js + jornada/ (Control de Jornada)
- jornada.js: estado (estadoApp, contadores), arranque, cambiarEstadoApp (guarda el tramo
  y deja registro en uberCambioLogEstados), iniciar/detener jornada, cambio de día.
- jornada/tarjeta.js: tarjeta principal (reloj, "Faltan para…", Descanso centrado,
  días libres, Finalizado) y resumen del mapa.
- jornada/menu-estado.js: menú deslizante "Estado de la jornada".
- jornada/avisos.js: aviso de 6 h, descanso completado, fin de jornada según estado.
- jornada/historial.js: historial, resumen de fin de jornada, detalle (efectivo ✏️).
- jornada/kms-viajes.js: km y viajes del día.

09. sistema.js + sistema/ (Sistema y arranque)
- sistema.js: init() (arranque), menú lateral, pantalla siempre activa, barras de
  Android, próximo reset, gestos, limpieza de vídeos antiguos.
- sistema/ajustes.js: reservas, topes, panel de reseteos.
- sistema/reset.js: reseteos (cuenta, propinas, historiales, estadísticas, todo).
- sistema/historial-ops.js: historial de operaciones.
- sistema/avisos.js: campana de avisos y notificaciones programadas.
- sistema/sonidos.js · sistema/backup.js (debug, copia de seguridad, imagen compartida, 💾 Memoria de la app).
- core.js safeStorage.set: si la memoria está llena borra el recorrido GPS más viejo (nunca el de hoy) y reintenta; devuelve true/false.

10. sync.js — sincronización.

────────────────────────────────────────────────────────────────────────────
🧪 tests/ (Pruebas automáticas, 30)
- app.test.mjs: navegador simulado con el reloj controlado. Reproducen los fallos ya
  arreglados y vigilan: sintaxis, que todos los .js estén en index.html, orden de carga,
  que ninguna función se pierda o esté repetida, todas las pantallas sin errores,
  jornada, descanso, avisos, depósitos, efectivo, calendario, zonas calientes y
  actualizaciones.
- GitHub las pasa en cada push (pestaña Actions). Ver tests/LEEME.md.

## Correcciones a mano (por consola, modo debug)
- Km extra de un día: localStorage uberCambioKmsExtra_<fecha> (se suman a los del recorrido en calcularKmsTotales).
- Tiempos de hoy: abrirCorregirTiemposHoy() / guardarCorregirTiemposHoy() (sin botón; se abre desde consola).
