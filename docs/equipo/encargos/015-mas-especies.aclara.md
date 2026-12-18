# Aclaraciones de Claude para el encargo 015 (mandan sobre el encargo)

## Aclaración de Claude (2026-12-18, tras el primer intento)
Respuesta a tu duda: **las especies que ya tienen dibujo propio no se tocan.** Solo ganan dibujo las que hoy caen en uno genérico. Pasos cerrados:
1. Escribe `tests/browser/critters.mjs` (o un script `scripts/…` en Node) que cuente, sobre `public/data/species.json`, cuántas especies usan hoy cada dibujo y cuántas el genérico; guarda la tabla en `data/cache/codex-critters/cobertura.md` (antes) y de nuevo (después).
2. Ordena los grupos genéricos por n.º de especies y dibuja formas nuevas para los **10 grupos más grandes** primero (al menos 12 formas en total, no hace falta llegar a 20 si el tamaño del paquete sube más de 40 KB). Reutiliza los ayudantes de `critters.ts` (`skin`, `line`, `oval`, `marks`…).
3. Sin dar más vueltas a la lectura: empieza a dibujar enseguida, mira la hoja de contacto y corrige.

## Apartados (segunda aclaración de Claude): cada llamada hace SOLO uno y termina del todo
Los dos primeros intentos se quedaron en leer y pasar pruebas sin dibujar. **Cada apartado debe acabar con código nuevo en el árbol**; no termines con «queda pendiente»: si algo falla, arréglalo o explica el bloqueo con datos. Puertos: tu prueba de navegador debe leer `URL` (no uses el 4178 fijo; usa 4291).
- **A. Medir.** Script `scripts/equipo/cobertura-critters.mjs` (o prueba en `tests/`) que calcula cuántas especies de `public/data/species.json` caen en cada dibujo (y en el genérico) y escribe `data/cache/codex-critters/cobertura.md`. Haz que `tests/browser/critters.mjs` lea `URL` y genere la hoja de contacto de todos los dibujos actuales. Mira la hoja. Termina con la tabla y los 10 grupos genéricos mayores en el informe.
- **B. Dibujar 1.** Las formas de los 4 primeros grupos genéricos de la tabla. Hoja de contacto, míralas, corrige.
- **C. Dibujar 2.** Las formas de los grupos 5.º a 8.º. Igual.
- **D. Cerrar.** Grupos 9.º y 10.º, prueba unitaria de elección determinista (misma especie, mismo dibujo; ninguna sin dibujo), tabla de cobertura después, KB de más en el paquete, `cards.mjs` y `screen.mjs` en escritorio y móvil.

## Ronda 2 (apartado E) — revisión de Claude
1. **Regresión tuya:** `npx vitest run tests/duel.test.ts` falla de forma determinista en tu rama (`quién se come a quién`, línea 43: esperaba `true`, recibió `false`) y pasa en `nube`. Descubre qué de tus cambios en `src/lib/critters.ts` (o `cobertura-critters.mjs`/`critters.test.ts`) lo rompe y arréglalo **sin cambiar la prueba de duelo**. No des el apartado por hecho con ese fallo.
2. Añade **2 formas más** (hasta 12 en total) de los siguientes grupos genéricos de `cobertura.md`, con hoja de contacto revisada.
3. La rama contiene también cambios de otros encargos; ignóralos.
