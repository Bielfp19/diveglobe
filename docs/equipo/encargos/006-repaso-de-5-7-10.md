# 006 · Repaso de los errores 5, 7 y 10

- **Origen:** la ronda de navegador sobre el encargo 004, repartido por Claude
- **Para:** Codex
- **Rama:** `codex/006-repaso-de-5-7-10`
- **Estado:** pendiente

Capturas fuera de git, en `../DiveGlobe/data/cache/errores/` (solo lectura).

## 10. Años (`m-anos-18.png`) — roto
- [ ] `Stats.tsx` pone a la primera y última barra la clase `edge`, que ya es la de la ola animada (`styles.css`, `.edge`: `position:absolute; left:-320px; height:28px` y máscara). Usa otro nombre, también en `features.css`.
- [ ] La primera y la última barra y su año se ven con 1, 2, 8, 18 y 30 años, en móvil y ordenador, sin solaparse (mira las dos etiquetas junto a cada extremo).
- [ ] El último año vuelve a enseñar su número encima, además del año con más inmersiones.

## 5. Foto del regalo (`d-regalo-vertical.png`, `m-regalo-horizontal.png`) — sigue mal
- [ ] El marco conserva la clase `.shot`, y `styles.css` le impone `aspect-ratio:1; overflow:hidden`. Que la foto se vea entera, vertical, horizontal o panorámica, con el marco ajustado y centrado (hoy `.gphoto { justify-items:start }` lo pega a la izquierda).
- [ ] El botón × se ve entero.

## 7. Bolitas (`d-globo-es-foto-clic1.png`)
- [ ] El distintivo con la palabra es más ancho y la agrupación de `Globe.tsx` no lo tiene en cuenta: dos bolitas vecinas no deben taparse el número ni la palabra (agrupar antes o separar), en móvil y ordenador.

## Pruebas
`npx tsc -b`, `npx vitest run`. Si puedes, `tests/browser/numbers.mjs` (hoy falla por el punto 10).

---

## Informe de Codex
_Lo rellena Codex al acabar._
