# 019 · Mostrar compañeros y sus perfiles en la inmersión (fila 27)

- **Origen:** la dueña, desde «Errores y mejoras» (ficha escrita por Codex desde el panel)
- **Para:** Codex
- **Rama:** `codex/019-companeros-detalle-inmersion`
- **Estado:** pendiente
- **Capturas:** hay en el documento, en la fila 27

## Qué hay que conseguir
Dar a los compañeros de una inmersión una presentación cuidada, con sus fotos de perfil cuando existan y acceso al perfil de los amigos reconocidos.

## Lo que pide la dueña, con sus palabras
- **27 · Detalles inmersion:** La parte de Amics o Buddies queda muy pobre. → Quiero que lo montes de forma mas bonita, con las fotos de perfil de los amigos si tienen, que si apretas al nombre puedes ver su perfil...

## Contexto
En src/components/DivePanel.tsx, DivePanel muestra d.buddy como texto dentro de la banda de notas. Dive.buddy es una cadena opcional en src/types.ts. DiveForm usa buddySplit y buddyJoin de src/lib/logbook.ts para combinar amigos seleccionados y texto libre; conserva ese formato. En src/components/Friends.tsx, Face acepta color y photo, y FriendsPanel abre el perfil con friendId y panel 'friend'. Los amigos están en s.friends. src/lib/nav.ts gestiona el regreso entre fichas. El diseño debe seguir la decisión de usar motivos de buceo, colores planos y fuertes. La captura de la fila no está disponible.

## Criterios de aceptación
- [ ] Al abrir una inmersión con compañeros, cada nombre se presenta como elemento individual en una sección identificada, con una composición inspirada en el buceo y legible en escritorio y móvil.
- [ ] Si un nombre coincide exactamente con el de un único amigo, muestra su foto de perfil cuando exista; si no tiene foto, muestra la representación alternativa existente de Face.
- [ ] Al pulsar o activar con teclado el nombre de un amigo identificado, se abre su perfil existente; al volver atrás se recupera la misma inmersión.
- [ ] Los nombres libres y los que coincidan con más de un amigo siguen visibles como texto sin enlace ni atribución de foto a una persona ambigua.
- [ ] Una inmersión sin compañeros no muestra una sección vacía; las notas y el contenido multimedia siguen apareciendo cuando corresponda.
- [ ] La presentación admite uno o varios compañeros y nombres largos sin recortes que impidan leerlos ni desbordamiento horizontal en móvil.
- [ ] Cualquier texto nuevo aparece en catalán, castellano e inglés; consultar la inmersión no modifica los compañeros guardados.

## Modelo y esfuerzo
gpt-6.1-terra, alto: Combina diseño visual de una pantalla con navegación existente y tratamiento de nombres ambiguos.

## Pruebas
Ejecutar `npx tsc -b`, `npx vitest run` y `npm run build`: deben terminar sin errores. Añadir pruebas que cubran coincidencia única, nombres libres, nombres duplicados y ausencia de compañeros. Preparar la copia sin nube con `VITE_SUPABASE_URL= VITE_SUPABASE_KEY= npx vite build --outDir data/cache/codex-solo --emptyOutDir` y servirla con `npx vite preview --outDir data/cache/codex-solo --port 4291 --bypass-lock`. Ejecutar `URL=http://localhost:4291/diveglobe/ node tests/browser/social.mjs` y repetir con `MOBILE=1`; deben terminar en `TODO BIEN`, sin `MAL` ni `PAGEERR`. Añadir o ampliar una prueba de navegador para comprobar foto, alternativa, apertura del perfil y regreso a la inmersión; ejecutarla en escritorio y móvil con el mismo puerto. Comprobar también manualmente los tres idiomas y una inmersión sin compañeros.

## Casos límite a cubrir
Cubrir cero, uno y varios compañeros; foto presente y ausente; nombres libres, duplicados y largos; escritorio y móvil; tres idiomas. Comprobar el comportamiento con y sin sesión usando los amigos disponibles localmente.

## Fuera de alcance
Cambiar el formato guardado de Dive.buddy, el formulario de edición, el sistema de amigos, la sincronización o la base de datos. No inventar perfiles para nombres libres ni elegir entre amigos homónimos.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
