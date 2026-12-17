# DiveGlobe: guía para los agentes

Este archivo lo leen Codex (directamente) y Claude Code (a través de `CLAUDE.md`). Es la fuente común de reglas del proyecto. **El repositorio es público:** nada de datos personales, nombres de personas, direcciones privadas (tailnet, IPs) ni claves.

## Qué es

Un globo 3D con los puntos de buceo del mundo y un diario de inmersiones (React + Vite + MapLibre, TypeScript). Funciona sin cuenta, guardando en el propio aparato (IndexedDB); con cuenta, sincroniza con Supabase. Se publica en GitHub Pages al hacer push a `main`. Interfaz en catalán, castellano e inglés (`src/i18n.ts`: toda cadena nueva, en los tres).

## Quién hace qué

| | Claude Code | Codex |
|---|---|---|
| Papel principal | Programa: funciones nuevas, diseño, arreglos | Prueba: escribe y ejecuta pruebas, busca fallos, revisa |
| También puede | Escribir las pruebas de lo que programa | Programar tareas que el tablero le asigne |
| Rama | `nube` | `codex/<tema>`, en su propio worktree |

La coordinación va en [`docs/equipo/TABLERO.md`](docs/equipo/TABLERO.md). Las decisiones que no se vuelven a discutir, en [`docs/equipo/DECISIONES.md`](docs/equipo/DECISIONES.md).

## Cómo se coordina

1. **Antes de empezar,** lee el tablero. Si vas a coger una tarea, pásala a «En curso» con tu nombre, rama y archivos que vas a tocar, y haz commit de ese cambio solo. Una tarea en curso de otro agente no se toca.
2. **Al terminar,** mueve la tarea a «Hecho» con el hash del commit. Si la ha programado Claude, déjala también en «Para probar» con qué ha cambiado y qué conviene probar.
3. **Codex prueba** lo que hay en «Para probar»: ejecuta las pruebas, añade las que falten en `tests/` y apunta el resultado en «Resultados de prueba». Un fallo de la app se describe (pasos, qué pasa, qué debería pasar, archivo y línea si se sabe) y **no se arregla en la misma rama** salvo que el tablero lo asigne.
4. **Publicar** (push o merge a `main`) solo lo decide la persona dueña del proyecto. Ningún agente publica por su cuenta.
5. Ninguno reescribe la historia de otro (nada de `push --force` ni `rebase` sobre ramas ajenas).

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

## Reglas del código

- Comentarios y textos en castellano; nombres de código breves, como el resto del proyecto.
- Commits en castellano, con un título que diga qué cambia para quien usa la web.
- **No se consulta `overpass-api.de`:** bloqueó nuestras consultas. Los datos de OpenStreetMap salen de la copia en `data/raw`.
- Diseño: nada de interfaz genérica. Cada pieza sale del mundo del buceo (máscara, cabo, señales de mano, sellos del diario), con color plano y fuerte.
