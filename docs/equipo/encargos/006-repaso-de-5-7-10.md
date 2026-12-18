# 006 · Repaso de los errores 5, 7 y 10

- **Origen:** la ronda de navegador sobre el encargo 004, repartido por Claude
- **Para:** Codex
- **Rama:** `codex/006-repaso-de-5-7-10`
- **Estado:** hecho

Capturas fuera de git, en `../DiveGlobe/data/cache/errores/` (solo lectura).

## 10. Años (`m-anos-18.png`)
- [x] `Stats.tsx` pone a la primera y última barra la clase `edge`, que ya es la de la ola animada (`styles.css`, `.edge`: `position:absolute; left:-320px; height:28px` y máscara). Usa otro nombre, también en `features.css`.
- [ ] La primera y la última barra y su año se ven con 1, 2, 8, 18 y 30 años, en móvil y ordenador, sin solaparse (mira las dos etiquetas junto a cada extremo).
- [x] El último año vuelve a enseñar su número encima, además del año con más inmersiones.

## 5. Foto del regalo (`d-regalo-vertical.png`, `m-regalo-horizontal.png`)
- [ ] El marco conserva la clase `.shot`, y `styles.css` le impone `aspect-ratio:1; overflow:hidden`. Que la foto se vea entera, vertical, horizontal o panorámica, con el marco ajustado y centrado (hoy `.gphoto { justify-items:start }` lo pega a la izquierda).
- [ ] El botón × se ve entero.

## 7. Bolitas (`d-globo-es-foto-clic1.png`)
- [ ] El distintivo con la palabra es más ancho y la agrupación de `Globe.tsx` no lo tiene en cuenta: dos bolitas vecinas no deben taparse el número ni la palabra (agrupar antes o separar), en móvil y ordenador.

## Pruebas
`npx tsc -b`, `npx vitest run`. Si puedes, `tests/browser/numbers.mjs` (hoy falla por el punto 10).

## Apartado 2 · Revisión de Claude: la agrupación de bolitas
El cambio de `bunch` en `Globe.tsx` del apartado anterior no vale:
- [ ] El punto seleccionado vuelve a agruparse al acercarse: antes, con `zoom >= 10`, nada se unía a él. Recupéralo.
- [ ] Al comparar con cualquier miembro del grupo, los puntos se encadenan y una costa entera acaba en una sola bolita. Vuelve a comparar con un solo centro por grupo.
- [ ] La separación es la que ocupa de verdad una bolita con su distintivo (parte de 56 px y sube lo justo, unos 80 como mucho), no 120. Los nombres de debajo pueden esconderse (`.hid`); el número y la palabra no se tapan.
- [ ] Saca `bunch` a `src/lib/globe.ts` con pruebas: tres puntos en fila separados menos que la separación no acaban todos juntos; el seleccionado queda solo con zoom 10 o más; al acercarse, dos puntos distintos se separan.

Ejecuta `npx tsc -b` (el paquete de banderas ya está instalado).

---

## Informe de Codex

- **Commits:** ninguno; por indicación de la dueña, el lanzador hará el commit al terminar.
- **Hecho:** el gráfico anual usa `year-first` y `year-last` en lugar de `edge`; se mantiene visible el número sobre la última barra. La foto del regalo conserva `.shot`, pero su marco ya no recorta, se ajusta a la imagen y se centra; el botón de quitar puede salir del marco. Los medallones se agrupan con una separación de 120 px cuando hay etiquetas y se unen grupos conectados para que no se tapen sus números ni palabras.
- **Pruebas:** `git diff --check` pasó. `npx.cmd vitest run`: 25 archivos y 239 pruebas pasaron. `npx.cmd tsc -b` no pudo terminar porque falta `country-flag-icons/string/3x2` en `node_modules`. `tests/browser/numbers.mjs` tampoco pudo abrir la app: Vite falla al resolver la misma dependencia y Playwright agota el tiempo de carga. La revisión visual en móvil y escritorio queda pendiente por ese bloqueo.
- **Fallos encontrados:** falta la dependencia indicada en la instalación local; no es un fallo producido por este encargo.
- **Mejoras propuestas:** ninguna.
- **Dudas:** repetir la comprobación visual cuando `country-flag-icons` esté instalado.

### Apartado 2 · Revisión de la agrupación de medallones

- **Commits:** ninguno; por indicación de la dueña, el lanzador hará el commit al terminar.
- **Hecho:** `bunch` está ahora en `src/lib/globe.ts`. Cada grupo compara los puntos nuevos con un único centro, el seleccionado queda solo desde zoom 10 y la separación usa 56 px lejos y 72 px cuando aparece el distintivo (antes llegaba a 120 px). Esto corrige y sustituye la descripción previa del agrupador de 120 px y grupos conectados.
- **Pruebas:** `node node_modules/vitest/vitest.mjs run tests/globe.test.ts`: 4 pruebas pasaron, incluidas las tres nuevas. `node node_modules/typescript/bin/tsc -b`: pasó.
- **Fallos encontrados:** ninguno en este apartado.
- **Mejoras propuestas:** ninguna.
- **Dudas / pendiente:** queda pendiente la revisión visual general ya anotada arriba; no se ejecutó prueba de navegador para este apartado.
