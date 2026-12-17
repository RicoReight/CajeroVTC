📑 Resumen de la Estructura (Actualizado · v436)

Orden de carga en index.html: version.js → core.js → … → jornada-tiempo.js → jornada.js → …
La app carga el código desde GitHub: lo que se sube a main llega al reabrir la app
(solo hay que recompilar el APK si se añade un plugin de Capacitor).

00. version.js (Versión)
- APP_VERSION = número de commits del repo desde el primero (v436 = 436 commits).
- Se muestra al final del menú de herramientas (⚙️) como "Gestor VTC · vNNN".
- Hay que subirlo en cada cambio (la prueba automática avisa si no cuadra).

01. core.js (El motor)
- Constantes del dinero (billetes, monedas).
- Variables globales del estado (stock, propinas, festivos).
- Funciones de guardar/cargar en el móvil y utilidades de texto y fechas.
- Depósitos: saldo arrastrado (loadSaldoArrastre / saveSaldoArrastre) y
  calcularPendienteDeposito() = viajes pendientes + lo que quedó del último depósito.
- Efectivo por día: archivarOpsPorDia() guarda los totales de cada día ANTES de borrar
  las operaciones (al depositar, reset mensual o borrar historial) y totalesOpsDia(fecha)
  suma lo pendiente + lo archivado (+ corrección manual si la hay). Fechas en hora local.

02. calculadora.js (Pantalla principal)
- Lógica del botón "Calcular" y el algoritmo de cambio.
- Botón de guardar operación y lectura de precios por OCR (Tesseract, carga bajo demanda).
- Al guardar un viaje, enlaza la operación con el estado de la jornada.

03. caja.js (Menú Caja)
- Lista de billetes/monedas en caja y aviso de monedas sobrantes para la hucha.
- Recomendaciones de cambio basadas en lo que usas de verdad.

04. calendario.js (Días de trabajo)
- Calendario visual, festivos, días personales y archivos .ics.
- Al cambiar de año abre enero (o el mes actual si es este año).
- Vacaciones: las de un año se pueden coger hasta fin de febrero del siguiente
  (vacResumen, vacDescontadosDelAnterior). Los días de ene-feb gastan primero lo que
  sobró. El año anterior no se archiva hasta que caducan.
- Días no trabajados por la empresa (tipo "empresa"): se marcan tocando un día de
  trabajo, salen tachados en naranja; motivo, foto del comunicado (prueba, se guarda
  aparte en uberCambioFotoEmpresa_<fecha>), resumen automático del comunicado por OCR
  según tu turno y flota (resumirComunicadoEmpresa) y botón de compartir/guardar foto.

05. herramientas.js (Herramientas)
- Depósitos, Modo Peaje, Reponer Caja, PINs, Hucha y diagnóstico.
- Depósito: lo que no se pudo dar en billetes (o lo dado de más) se arrastra al
  siguiente; chuleta con ✏️ para ajustar el saldo. Se pone a cero en el reset mensual.
- PINs: historial de coches arriba (últimos 5 + "Ver todo") con iconos de lo reportado
  (sucio, rayones, golpes, gasolina/batería, vídeo); tocar una matrícula muestra todos
  los días que la llevaste y sus reportes.
- Revisión del coche (checklist + vídeo con compartir), se guarda en el día correcto.

06. mapa.js (Mapas)
- GPS, mapa de Leaflet, polígonos (AMB, ZBE), historial de rutas con colores por estado.
- Zonas calientes:
  · Agrupa recogidas a menos de 400 m (ZONA_RADIO_M). Solo cuentan los últimos 60 días.
  · Cada recogida guarda la espera en Libre y los km hechos en Libre antes del viaje;
    se usan por dentro para ordenar las zonas (rápidas arriba). En pantalla solo km.
  · "Calibrada" = 4 recogidas y al menos 2 con datos nuevos; si no, "Recopilando NN %".
  · Barra de fiabilidad = cantidad de datos + concentración + datos nuevos.
  · Aviso "🔥 Zona caliente cerca" en Libre a < 400 m (1 vez cada 2 h por zona), con
    interruptor en la propia pantalla.

07. sistema.js (Sistema y arranque)
- Panel de reseteos, borrados de historial, notificaciones push, copia de seguridad
  (incluye saldo arrastrado, efectivo archivado, vacaciones y registro de estados) e init().

08. jornada-tiempo.js (NUEVO · Cuentas de tiempo de la jornada)
- Único sitio donde se calcula el tiempo. Lo usan la tarjeta, el menú de estado, el
  resumen, el historial y los avisos, así que siempre dan los mismos números.
- Los contadores guardados solo llevan tramos terminados; el tramo en curso se calcula
  desde tiempoInicioEstado (segundosTramoActual).
- tiemposHoy() → libre, ocupado, incidencia, descanso, fuera, efectivo (Libre+Ocupado),
  total (efectivo+Incidencia+Fuera).
- restanteParaDescanso(): 6 h efectivas, se reinicia tras un descanso completo.
- Descanso completo = 30 min acumulados (se puede partir), con 30 s de margen.
- restanteParaPlegar(): hora de plegar configurada (por defecto 6h 30m) − jornada.
- Constantes: LIMITE_SIN_DESCANSO_SEG, DESCANSO_MINIMO_SEG, avisos 15 min antes.

09. jornada.js (Control de Jornada)
- Los 5 estados: ⚫ Fuera App, 🟢 Libre, 🔴 Ocupado, 🟠 Incidencia y 🟣 Descanso
  (cambiarEstadoApp guarda el tramo terminado y deja registro en uberCambioLogEstados).
- Tarjeta: reloj del estado actual, "Faltan para descanso" y "Faltan para plegar";
  en Descanso solo la cuenta atrás centrada; en días libres (descanso, festivo,
  vacaciones, empresa) un texto centrado; al acabar la jornada, "Finalizado".
- Avisos nativos: 6 h (solo en Libre/Ocupado), "Descanso completado", y fin de jornada
  15 min antes de plegar: Ocupado = "después de este viaje se acaba el turno",
  Libre = "te quedan 15 min", Incidencia/Descanso/Fuera = sin aviso.
- Cambio de día: el tramo en curso se reparte a medianoche.
- Resumen de fin de jornada e historial de las últimas 31 jornadas (efectivo editable ✏️).

🧪 tests/ (Pruebas automáticas)
- app.test.mjs: navegador simulado con el reloj controlado; reproduce los fallos ya
  arreglados para que no vuelvan. GitHub las pasa solas en cada push (pestaña Actions).
- Ver tests/LEEME.md para pasarlas en el ordenador.
