# 015 · Más variedad de dibujos de especies (fila 11)

- **Origen:** la dueña (fila 11)
- **Para:** Codex
- **Rama:** `codex/015-mas-especies`
- **Estado:** pendiente

## Qué hay que conseguir
Hoy los animales de los cromos y «Escull» (el arrecife) se dibujan con código en `src/lib/critters.ts` (canvas, contorno de neopreno `INK`, colores planos, cada uno mira a la derecha, ~100 unidades). Hay poca variedad. Hay que **añadir muchos más dibujos con el mismo estilo** (no se copian de ningún sitio: se crean, así no hay problemas de licencia).

## Cómo
1. Lee `critters.ts` y cómo se elige el dibujo de cada especie (`hash`, familia, grupo en `public/data/species.json`; revisa `Card.tsx`, `MyReef.tsx` y `Album.tsx` para ver dónde se usan). Haz una tabla de qué grupos/familias tienen hoy dibujo propio y cuáles caen en uno genérico, ordenada por **cuántas especies del catálogo afectan**.
2. Dibuja **al menos 20 formas nuevas** que cubran los mayores huecos (ejemplos: raya águila, manta, tiburón martillo, tiburón de arrecife, pez globo, pez erizo, pez ángel, pez mariposa, pez payaso, pez loro, barracuda, atún, pez luna, caballito de mar, pez aguja, mero, morena (si falta), medusa, nudibranquio, estrella de mar, erizo, pulpo/sepia/calamar (si faltan), langosta, cangrejo, gamba limpiadora, tortuga (si falta), foca/lobo marino, delfín, ballena/orca, coral/anémona). Cada una con variaciones de paleta (`Pal`) para que dos especies de la misma forma no sean idénticas, y marcas (`Mark`) cuando encaje.
3. Que la elección sea determinista y estable (la misma especie, siempre el mismo dibujo) y que las especies ya dibujadas **no cambien de aspecto**.

## Criterios de aceptación
- [ ] ≥ 20 formas nuevas, cada una con su función `Draw` y animación suave igual que las existentes (`t`), sin salirse de ±60 unidades.
- [ ] La cobertura sube: el informe da el antes y el después (n.º de especies del catálogo con dibujo propio frente a genérico).
- [ ] Hoja de contacto: una página de pruebas (`tests/browser/critters.mjs` genera una captura con todos los dibujos en una rejilla, claros y sobre fondo de agua) en `data/cache/codex-critters/hoja.png`; **míratela tú y corrige lo que se vea mal** (proporciones, ojos, cortes) antes de dar el encargo por hecho.
- [ ] Pruebas unitarias de la elección determinista (misma especie → mismo dibujo; ninguna especie sin dibujo).
- [ ] No sube de forma notable el tamaño del paquete (`npm run build`: cuenta los KB de más en el informe).

## Modelo y esfuerzo
gpt-6.1-terra, medio: trabajo visual; sube a sol solo si la hoja de contacto sale floja.

## Pruebas
`npx tsc -b`; `npx vitest run`; build sin nube (`data/cache/codex-solo`, 4291) y `tests/browser/critters.mjs`, `cards.mjs`, `screen.mjs`.

## Casos límite a cubrir
Especie sin grupo conocido, nombres científicos raros, móvil y escritorio, pantallas pequeñas (el dibujo no se corta), `prefers-reduced-motion`.

## Fuera de alcance
Publicar, aplicar migraciones en Supabase (las escribes, las aplica Claude cuando la dueña lo diga), tocar `main`, `overpass-api.de`.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**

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
