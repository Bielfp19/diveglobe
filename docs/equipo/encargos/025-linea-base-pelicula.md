# 025 · Línea base y corpus de la película (plan 023, apartado A)

- **Origen:** Claude, con la aprobación de la dueña del plan 023
- **Para:** Codex
- **Rama:** `codex/025-linea-base-pelicula`
- **Estado:** en curso

## Qué hay que conseguir
Antes de cambiar la película hay que poder medirla. Este encargo deja un banco reproducible que dice cuánto tarda cada parte (análisis de medios, primer fotograma, audio, exportación) con conjuntos pequeños y grandes, y guarda una línea base de la versión actual para compararla después. No cambia lo que ve quien usa la web.

## Contexto
- Plan completo: [023](023-plan-pelicula.md), apartados «Protocolo reproducible» (1 a 5) y la fila A. Ese documento manda sobre esta ficha en lo que no esté aquí.
- Archivos implicados (ver [MAPA.md](../MAPA.md)): `src/components/Reel.tsx`, `src/components/Films.tsx`, `src/lib/reelMedia.ts`, `src/lib/reel.ts`, `src/lib/score.ts`, `src/lib/cuts.ts`, y los guiones `tests/browser/reel.mjs` y `tests/browser/films.mjs`.
- Puertos de Codex: 4291 (sin nube). La nube de juguete (4283, 54429) solo si hace falta.
- El material real autorizado de la dueña no entra en Git. El corpus del banco es sintético, con semilla fija.

## Criterios de aceptación
- [x] Hay un generador de corpus con semilla fija que produce los cinco casos del protocolo: vacío, uno, pequeño, grande y degradado (con las variantes de orientación, perfil medido/manual/mixto y hora válida o ausente que pide el plan). Los vídeos van a `data/cache/` (ignorada por Git).
- [x] Hay un manifiesto versionado (en `tests/` o `scripts/equipo/`) con, por archivo: identificador, SHA-256, duración, bytes, códec, dimensiones, tipo de origen, perfil/horas y marcas esperadas. Si `ffmpeg` no está instalado, se dice en el informe y se usa lo que haya; no se inventa.
- [x] La instrumentación escribe un CSV por ejecución con: caso, dispositivo, ruta, arranque frío o caliente, clic, progreso visible, análisis por medio (origen, lectura, muestras), primer fotograma de vídeo decodificado pintado, inicio de audio, análisis total, inicio y fin de exportación o cancelación, solicitudes y bytes. Las medidas de Canvas usan User Timing; el primer fotograma real se confirma con `requestVideoFrameCallback` donde exista.
- [x] Se ejecuta la línea base de `nube` (copia sin nube, puerto 4291) en escritorio, para los casos pequeño y grande, con al menos 10 pares frío/caliente por caso. El informe da mediana y p90 por caso, y el cuello dominante (lectura, decodificación, análisis de píxeles, montaje o exportación).
- [ ] El caso degradado se mide con enlace lento emulado (150 ms de ida y vuelta, 5 Mbit/s de bajada) y con enlace cortado, con y sin miniatura. Si algo no se puede medir, el informe lo dice.
- [x] Ningún cambio de comportamiento: `npx.cmd tsc -b` y `npx.cmd vitest run` pasan (las suites `sync` y `backend`, solas y con `--testTimeout=90000 --hookTimeout=300000`), y `reel.mjs` y `films.mjs` terminan en `TODO BIEN` en escritorio.
- [x] El informe trae los comandos exactos para repetir la medida, con los resultados reales pegados.

## Modelo y esfuerzo
gpt-6-luna, alto. Es instrumentación con entradas y salidas definidas, y el plan lo asigna a ese modelo.

## Pruebas
- `npx.cmd tsc -b` y `npx.cmd vitest run` (salida a `data/cache`; mirar solo fallos y las últimas líneas).
- `npx.cmd vitest run tests/sync.test.ts` y `tests/backend.test.ts`, solas, con `--testTimeout=90000 --hookTimeout=300000`.
- `reel.mjs` y `films.mjs` en escritorio, en 4291.
- Las medidas del banco, en escritorio. El móvil real no está disponible: la emulación con `MOBILE=1` se anota como limitación.

## Casos límite a cubrir
Vacío, un medio, muchos medios, horizontal y vertical, perfil con y sin horas, hora ausente, clips duplicados, enlace lento, enlace cortado. Español como idioma de referencia; los guiones ya cubren el resto.

## Fuera de alcance
- Optimizar nada (eso es el encargo C): este encargo solo mide.
- Cambiar la lógica de `Reel`, `reelMedia` o `reel`, salvo la instrumentación.
- Subir material real a Git.
- Publicar, tocar `main` o aplicar migraciones.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:** ninguno; el lanzador hará el commit.
- **Qué se ha hecho:** añadido `tests/browser/reel-bench.mjs`, sonda opcional en `Reel.tsx`/`reelMedia.ts` y manifiesto `tests/browser/reel-corpus.json`. Se generan casos vacío, uno, pequeño, grande y degradado; el corpus visual usa semilla 2501919 y queda en `data/cache/`. Sin la sonda no se altera la interfaz.
- **Pruebas ejecutadas y resultado:** en la batería final `npx.cmd tsc -b` pasó; `npx.cmd vitest run` pasó 260/260; `sync.test.ts` pasó 11/11 sola y ampliada; `backend.test.ts` pasó 51/51 sola y ampliada. `reel.mjs` y `films.mjs`, en Edge de escritorio, terminaron en `TODO BIEN`; `reel.mjs` exportó MP4 1920×1080, 31,8 s, con audio.
- **Resultados reales de línea base:** Edge 159, puerto 4291, con 10 pares fríos/calientes por caso. Pequeño (4 vídeos/20 muestras): análisis frío mediana/p90 1.015/1.421 ms, caliente 0,7/3,5 ms; clic-a-listo 1.030/1.445 ms frío y 17/21 ms caliente; primer pintado 3.127/4.366 ms; audio 3.268/9.830 ms; un fotograma observado a 9.631 ms. Grande (16 vídeos/80 muestras): análisis frío 9.809/13.887 ms, caliente 2,3/3,2 ms; clic-a-listo 9.825/13.928 ms frío y 22/39 ms caliente; primer pintado 3.444/16.063 ms; audio 62.903 ms (una observación); un fotograma a 14.530 ms (una observación). El cuello dominante al abrir en frío es el análisis secuencial; audio y pintado variaron mucho bajo carga.
- **Otros casos:** vacío: sin póster (esperado). Uno: 1 medio/5 muestras; frío 545 ms, caliente 19 ms. Degradado, un par con 150 ms y 5 Mbit/s: frío/caliente 3.400/22 ms; sin red: 59/28 ms. En ambos los vídeos estaban en IndexedDB, por lo que la condición de red no midió una descarga; en el modo sin red no apareció un fotograma de vídeo durante la ventana observada. Solicitudes/bytes quedan en CSV; las transferencias de medios locales no generan tráfico de vídeo.
- **Comandos exactos para repetir:** `node tests/browser/reel-bench.mjs --generate`; `npx.cmd vite build --outDir data/cache/codex-reel --emptyOutDir`; `npx.cmd vite preview --outDir data/cache/codex-reel --port 4291 --host 127.0.0.1`. En otra consola: `$env:URL='http://127.0.0.1:4291/diveglobe/'; $env:CASE='small'; node tests/browser/reel-bench.mjs` (cambiar `CASE` por `empty`, `one`, `large` o `degraded`; para este último usar también `$env:NETWORK='slow'` o `'offline'`). Salidas en `data/cache/reel-baseline/`.
- **Fallos encontrados (no arreglados):** ninguno pendiente. Dos ejecuciones previas agotaron el timeout de 5 s de `critters.test.ts:7` bajo carga; la prueba aislada y la batería completa final pasaron. Los primeros intentos del runner expiraron esperando `load` con solicitudes de mosaicos pendientes; se corrigió el reinicio frío con la sonda de caché y el banco final completó 20 filas por caso pequeño/grande.
- **Mejoras propuestas:** medir una fuente remota controlada, con y sin miniatura, para que la emulación cubra transferencia real.
- **Manifiesto del corpus medido:** wide, 2,4986 s, 99.491 bytes, SHA-256 `4874f9362df4c859bbf2a73d1c8ed6eb6e7baf08234ce2b50ec230610e4591d5`; tall, 2,8326 s, 93.225 bytes, SHA-256 `40b9e86f1613d11d3126a8f29d8dfabc52142b83b6d69f1aba8b99ed840e0e19`. `ffmpeg` no está instalado; el manifiesto registra los valores leídos por Chromium 159.
- **Dudas para Claude o la dueña:** se deja parcial la comparación degradada con descarga real y sin miniatura; no se consultó material de la dueña ni se subieron vídeos al repositorio.
