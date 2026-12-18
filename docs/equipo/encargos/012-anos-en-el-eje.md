# 012 · Años en el eje de las gráficas del diario (fila 14)

- **Origen:** la dueña (fila 14)
- **Para:** Codex
- **Rama:** `codex/012-anos-en-el-eje`
- **Estado:** pendiente

## Qué hay que conseguir
En las gráficas con tiempo en el eje X del diario (revisa `src/components/Stats.tsx`, `src/lib/numbers.ts` y `LogPanel.tsx`; es la de «Xifres»/Cifras por meses o años) hay que ver **los años**, sin saturar: **2 o 3 etiquetas** (al principio, en medio y al final) y solo si hay años distintos; si todo cae en un año, una sola o ninguna extra. Nada se solapa (ya se arregló un solape en el encargo 006: no lo rompas).

## Criterios de aceptación
- [ ] Datos de varios años: se ven 3 etiquetas de año (inicio, medio, fin; con solo 2 años, 2). Con un solo año, solo ese año una vez.
- [ ] Nunca se solapan etiquetas, ni con 20 años de datos, ni en 320 px de ancho.
- [ ] Prueba unitaria de la función que elige qué años mostrar (0, 1, 2, 3, 20 años) y ampliación de `numbers.mjs` para comprobarlo en el navegador.

## Modelo y esfuerzo
gpt-6-luna, alto: cambio acotado.

## Pruebas
`npx tsc -b`; `npx vitest run`; build sin nube en `data/cache/codex-solo`, vista previa en 4291; `URL=http://localhost:4291/diveglobe/ node tests/browser/numbers.mjs` (también con `MOBILE=1`).

## Casos límite a cubrir
Sin inmersiones, una sola, años no consecutivos, móvil y escritorio, tres idiomas.

## Fuera de alcance
Publicar, aplicar migraciones en Supabase, tocar `main`, `overpass-api.de`. Lo que no esté en este encargo.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
