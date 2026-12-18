# 009 · Bolitas vecinas y foto del regalo centrada

- **Origen:** la ronda de navegador sobre los encargos 004 y 006, repartido por Claude
- **Para:** Codex
- **Rama:** `codex/009-bolitas-y-foto-del-regalo`
- **Estado:** hecho

Capturas fuera de git, en `../DiveGlobe/data/cache/errores/` (`d-globo-zona.png`, `d-regalo-horizontal.png`).

## 1. Bolitas vecinas que se tapan (fila 7)
Con Dolfi Nord (3 inm.), Carall Bernat y la Vaca a unos 48–52 px, no se agrupan y se pisan: la insignia «3 inm.» queda tapada.
- Causa: `src/lib/globe.ts`, `bunch`: `const y = s.lat / Math.cos(...)` no es Mercator. A 42° la separación vertical sale de unos 80 px cuando es de unos 48. Usa la proyección buena en grados: `y = 180/π · ln(tan(π/4 + lat·π/360))`, para el punto y para el centro del grupo.
- [ ] Prueba unitaria con dos puntos a unos 48 px a latitud 42° (se agrupan) y a unos 90 px (no).
- [ ] `src/styles.css` (`.medal > b.hid`): el nombre oculto tiene `opacity:0` pero recibe clics y se come los de la bolita de al lado. Que no reciba eventos mientras está oculto (`pointer-events: none`, y que vuelva con el hover/foco como ahora).

## 5. Foto horizontal del regalo, descentrada en escritorio
Marco de 394 px con imagen de 360 px: 8 px de hueco a la izquierda y 22 a la derecha (`src/features.css`, `.gphoto .giftshot`, `img { max-width: min(100%, 360px) }`).
- [ ] El hueco es igual a ambos lados con foto horizontal, vertical y panorámica, en escritorio y móvil. La × sigue entera.

## Pruebas
`npx tsc -b`, `npx vitest run tests/globe.test.ts` (y la suite si cabe; las pruebas de base de datos van mejor solas: `npx vitest run tests/backend.test.ts tests/sync.test.ts --hookTimeout=300000`).

---

## Informe de Codex

- **Commits:** ninguno; el lanzador hará el commit.
- **Hecho:** el agrupador mide la latitud con Mercator en grados; añadida prueba para dos puntos a 48 px y 91 px aproximados a 42°. Los nombres ocultos de los medallones no capturan clics y recuperan eventos al mostrar el nombre. La foto del regalo usa una cuadrícula centrada para repartir el espacio a ambos lados, manteniendo el botón de quitar en su posición.
- **Pruebas:** `npx.cmd vitest run tests/globe.test.ts` (5/5); `npx.cmd tsc -b`; `git diff --check`. Todo pasa.
- **Pendiente:** revisión visual de fotos horizontales, verticales y panorámicas en escritorio y móvil; confirmar que la × queda entera. No se pudo hacer desde esta ronda sin arrancar la copia de navegador.
- **Fallos encontrados:** ninguno.
- **Mejoras propuestas:** ninguna.
- **Dudas:** ninguna.
