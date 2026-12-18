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
- [ ] Hay un generador de corpus con semilla fija que produce los cinco casos del protocolo: vacío, uno, pequeño, grande y degradado (con las variantes de orientación, perfil medido/manual/mixto y hora válida o ausente que pide el plan). Los vídeos van a `data/cache/` (ignorada por Git).
- [ ] Hay un manifiesto versionado (en `tests/` o `scripts/equipo/`) con, por archivo: identificador, SHA-256, duración, bytes, códec, dimensiones, tipo de origen, perfil/horas y marcas esperadas. Si `ffmpeg` no está instalado, se dice en el informe y se usa lo que haya; no se inventa.
- [ ] La instrumentación escribe un CSV por ejecución con: caso, dispositivo, ruta, arranque frío o caliente, clic, progreso visible, análisis por medio (origen, lectura, muestras), primer fotograma de vídeo decodificado pintado, inicio de audio, análisis total, inicio y fin de exportación o cancelación, solicitudes y bytes. Las medidas de Canvas usan User Timing; el primer fotograma real se confirma con `requestVideoFrameCallback` donde exista.
- [ ] Se ejecuta la línea base de `nube` (copia sin nube, puerto 4291) en escritorio, para los casos pequeño y grande, con al menos 10 pares frío/caliente por caso. El informe da mediana y p90 por caso, y el cuello dominante (lectura, decodificación, análisis de píxeles, montaje o exportación).
- [ ] El caso degradado se mide con enlace lento emulado (150 ms de ida y vuelta, 5 Mbit/s de bajada) y con enlace cortado, con y sin miniatura. Si algo no se puede medir, el informe lo dice.
- [ ] Ningún cambio de comportamiento: `npx.cmd tsc -b` y `npx.cmd vitest run` pasan (las suites `sync` y `backend`, solas y con `--testTimeout=90000 --hookTimeout=300000`), y `reel.mjs` y `films.mjs` terminan en `TODO BIEN` en escritorio.
- [ ] El informe trae los comandos exactos para repetir la medida, con los resultados reales pegados.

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

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):** pasos, qué pasa, qué debería pasar, archivo y línea.
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
