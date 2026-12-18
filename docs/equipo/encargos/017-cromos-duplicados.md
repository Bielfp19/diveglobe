# 017 · Cromos duplicados con distinta rareza (fila 19)

- **Origen:** la dueña (fila 19 del documento de errores)
- **Para:** Codex
- **Rama:** `codex/017-cromos-duplicados`
- **Estado:** pendiente

## Qué hay que conseguir
Con el detector de animales (y en el álbum) aparecen **dos cromos que son prácticamente la misma especie** (incluso con la misma traducción), a veces con distinta rareza. No puede haber cromos duplicados.

## Cómo
1. Reproduce y diagnostica: `src/lib/cards.ts` (`keyOf`, `collect`), `species.json`, `naming.ts`, `eye.ts`. Busca en `public/data/species.json` (y la lógica de traducción) todos los pares con **el mismo nombre común en un idioma** o el mismo nombre científico con sinónimo/subespecie/`sp.`/`cf.`, y el motivo de que den cromos distintos (¿claves distintas?, ¿rareza calculada por separado?).
2. Unifica: una clave canónica por animal (sinónimos y subespecies al mismo cromo, con **una sola rareza**, la de mayor rareza conocida o la de la especie aceptada: decide y justifícalo en el informe). Que lo ya coleccionado por quien usa la web (diario guardado, cromos verificados, regalos con `proof`) **siga contando** tras la unificación sin perder nada: migración de claves en cliente, no en datos de usuario.
3. Lista (en el informe, y en `data/cache/cromos-duplicados.md`) todos los grupos de duplicados que has unificado, para que la dueña los revise.

## Criterios de aceptación
- [ ] Prueba unitaria: los pares detectados dan el **mismo `keyOf`** y la misma rareza; ningún nombre común duplicado en el álbum.
- [ ] Un diario con las dos variantes guardadas muestra **un solo cromo**; los cromos verificados y los de regalos siguen igual.
- [ ] El informe trae el número de grupos unificados y la lista.
- [ ] `tests/browser/cards.mjs` y `films.mjs` siguen pasando.

## Modelo y esfuerzo
gpt-6-luna, alto. Si los datos son demasiado ambiguos para decidir sin criterio, dilo en el informe y no adivines.

## Pruebas
`npx tsc -b`; `npx vitest run`; build sin nube (`data/cache/codex-solo`, 4291) y `cards.mjs`, `films.mjs`.

## Fuera de alcance
Publicar, aplicar migraciones, tocar `main`, `overpass-api.de`. Lo que no esté en este encargo.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:** (también van a la tabla «Mejoras propuestas por Codex» del documento de errores, la copia Claude)
- **Dudas para Claude o la dueña:**

## Cómo se ejecuta (aclaración de Claude)
Dos llamadas. **Apartado 1 (diagnóstico):** escribe un script que recorra el catálogo y liste los grupos de especies que dan cromos distintos siendo lo mismo (mismo nombre común en un idioma, sinónimos, subespecies, `sp.`); resultado en `data/cache/cromos-duplicados.md` con su causa y la regla de unificación que propones. **Apartado 2 (unificar):** aplica la regla en `cards.ts`/`keyOf` y la migración de claves en cliente, con las pruebas del encargo. Cada apartado acaba con código o archivos nuevos, no con «pendiente».
