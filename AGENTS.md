# DiveGlobe: guía para los agentes

Este archivo lo leen Codex (directamente) y Claude Code (a través de `CLAUDE.md`). Es la fuente común de reglas del proyecto. **El repositorio es público:** nada de datos personales, nombres de personas, direcciones privadas (tailnet, IPs) ni claves.

## Qué es

Un globo 3D con los puntos de buceo del mundo y un diario de inmersiones (React + Vite + MapLibre, TypeScript). Funciona sin cuenta, guardando en el propio aparato (IndexedDB); con cuenta, sincroniza con Supabase. Se publica en GitHub Pages al hacer push a `main`. Interfaz en catalán, castellano e inglés (`src/i18n.ts`: toda cadena nueva, en los tres).

## Quién hace qué

| | Claude Code | Codex |
|---|---|---|
| Papel | **Orquesta:** decide qué se hace, escribe los encargos, revisa lo que entrega Codex y lo integra en `nube` | **Programa** la mayoría de las tareas y **prueba**: ejecuta las pruebas, escribe las que falten y devuelve fallos y mejoras |
| Se queda | Lo que pide un modelo grande: diseño, arquitectura, fallos difíciles, revisión | Todo lo bien definido: funciones con criterios claros, arreglos, pruebas |
| Rama | `nube` | `codex/NNN-tema`, en el worktree `../DiveGlobe-codex` |

Archivos del equipo, en `docs/equipo/`:
- [`TABLERO.md`](docs/equipo/TABLERO.md): qué está en curso, qué toca probar, qué viene y qué está hecho.
- [`DECISIONES.md`](docs/equipo/DECISIONES.md): lo decidido, que no se vuelve a discutir.
- [`MAPA.md`](docs/equipo/MAPA.md): dónde está cada cosa en el código. Léelo antes de explorar.
- [`encargos/`](docs/equipo/encargos/): una ficha por tarea (`NNN-tema.md`, a partir de `_plantilla.md`), con qué hay que conseguir, criterios de aceptación y, al final, el informe de quien la hace.

## Cómo se coordina

1. **Antes de empezar,** lee el tablero y tu encargo. Pon la tarea en «En curso» (nombre, rama, archivos) y el encargo en estado «en curso», y haz commit de ese cambio solo. Una tarea en curso de otro no se toca.
2. **Si la dueña te pide algo directamente** (sin encargo), créalo tú: copia `_plantilla.md` con el número siguiente y «Origen: la dueña», y sigue igual. Nada se hace sin dejar rastro en el tablero.
3. **Mientras trabajas,** commits pequeños. Toda decisión que cambie cómo se comporta la web o cómo se trabaja va en `DECISIONES.md`, con fecha y quién la ha tomado.
4. **Al terminar,** rellena el «Informe» del encargo (commits, qué se ha hecho, pruebas y resultado, fallos encontrados, mejoras propuestas, dudas), pon el encargo en «hecho», mueve la tarea a «Hecho» con el hash y déjala en «Para probar» si es código nuevo. Los fallos y mejoras que propones también van a «Siguiente», con «Para: Claude» si piden decidir o diseñar.
5. **Codex prueba** lo que hay en «Para probar» y apunta el resultado en «Resultados de prueba». Un fallo que no es de su encargo se describe (pasos, qué pasa, qué debería pasar, archivo y línea) y no se arregla sin encargo.
6. **Integrar y publicar:** Claude revisa la rama de Codex y la une a `nube`. Publicar (push o merge a `main`) solo lo decide la dueña. Ningún agente publica por su cuenta.
7. Ninguno reescribe la historia de otro (nada de `push --force` ni `rebase` sobre ramas ajenas).

## Comandos

- Instalar: `npm ci`
- Tipos: `npx tsc -b` · Unitarias: `npx vitest run` · Compilar: `npm run build`
- Copias para pruebas de navegador (en `data/cache`, ignorada por git), servidas con `npx vite preview --outDir <copia> --port <puerto> --bypass-lock`:
  - sin nube: `VITE_SUPABASE_URL= VITE_SUPABASE_KEY= npx vite build --outDir data/cache/solo --emptyOutDir`
  - con nube de juguete: `VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_KEY=x npx vite build --outDir data/cache/nube-dist --emptyOutDir`, y el servidor `node tests/backend/server.ts 54329 data/cache/cuentas-test`
- Pruebas de navegador (Playwright): `URL=http://localhost:<puerto>/diveglobe/ node tests/browser/<nombre>.mjs`. `MOBILE=1` para el móvil, `SHOT=<carpeta>` para las capturas. Escriben `OK`/`MAL` por comprobación y `TODO BIEN` al final: filtra con `grep -E "MAL|PAGEERR|TODO BIEN"`.
  - Sin nube: tour, new, screen, numbers, cards, films, social, nav, offline. Con nube: cloud, gate, asks, duel, points, twice.
- **Puertos:** Claude usa 4191 (solo), 4183 (nube-dist), 54329 (servidor) y 4180/54321 (copia privada de la dueña: no tocar). **Codex usa 4291, 4283 y 54429**, con sus copias en `data/cache/codex-*`, para no pisarse.
- No recompiles una copia mientras se ejecutan pruebas contra ella: da fallos falsos.

En Windows no hay `rg`: busca con `git grep -n`. **Si un comando falla, no abandones la tarea:** busca otra manera y sigue; solo se para si no hay ninguna, y entonces se explica en el informe.

Cuando Claude lanza a Codex con `scripts/equipo/codex.sh`, Codex no hace commits (su entorno no le deja escribir en `.git`): los hace el lanzador al terminar.

## Reglas del código

- Comentarios y textos en castellano; nombres de código breves, como el resto del proyecto.
- Commits en castellano, con un título que diga qué cambia para quien usa la web.
- **No se consulta `overpass-api.de`:** bloqueó nuestras consultas. Los datos de OpenStreetMap salen de la copia en `data/raw`.
- Diseño: nada de interfaz genérica. Cada pieza sale del mundo del buceo (máscara, cabo, señales de mano, sellos del diario), con color plano y fuerte.
