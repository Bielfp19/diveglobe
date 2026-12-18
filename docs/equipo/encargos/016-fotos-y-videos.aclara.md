# Aclaraciones de Claude para el encargo 016 (mandan sobre el encargo)

## Cómo se ejecuta (aclaración de Claude)
Se lanza por apartados, uno por llamada: **15**, **16** y **18** (el 17 ya está hecho en la rama: solo comprueba que su prueba sigue pasando y añade el mensaje «No coincide con ninguna inmersión tuya» con «Añadir una inmersión nueva»). Cada apartado acaba con código nuevo en el árbol, su prueba y una captura revisada; no termines con «queda pendiente». Crea `tests/browser/photoflow.mjs` en el apartado 15 y amplíalo en los demás. Tus puertos: 4291, 4283, 54429.

## Ronda 2 (apartado F) — revisión de Claude
Cierra lo que tus informes dejaron pendiente, sin dejar nada «sin aprobar»:
1. `tests/browser/new.mjs` se interrumpe sin resultado en tu rama (escritorio y móvil): averigua por qué (espera infinita, selector, o regresión real de los campos nuevos) y déjalo en `TODO BIEN`.
2. Casos del apartado 16 pendientes: sin GPS, cambio de punto de una inmersión existente (las fotos ya guardadas siguen asociadas; coherencia al moverla), con y sin cuenta, ca/es/en.
3. Apartado 18: vídeos (no solo fotos) en la galería de la inmersión creada desde medios, y que los archivos añadidos persisten tras recargar.
4. Pega los resultados reales de `photoflow`, `new`, `screen` en ambos tamaños.

## Apartado G (último) — escribir las pruebas que faltan
Tu apartado F no cambió nada: dijiste que `photoflow` no cubre varios casos y no los escribiste. **Escríbelos ahora en `tests/browser/photoflow.mjs`** (con fixtures en `tests/fixtures/`, p. ej. un JPEG sin EXIF GPS y otro con GPS; si `exif` no se puede generar a mano, escribe los bytes mínimos en el propio script): (a) fotos sin GPS: no propone punto, ofrece elegir/pedir uno; (b) mover una inmersión existente que ya tiene fotos a otro punto: las fotos siguen asociadas y visibles; (c) añadir un vídeo desde el formulario y ver que persiste tras recargar; (d) ca/es/en: los textos nuevos de 15, 16 y 18 existen en los tres idiomas (comprobación contra `src/i18n.ts`). **Si alguna prueba revela un fallo, arréglalo en el código.** Termina con las pruebas escritas y pasando, no con «pendiente».
