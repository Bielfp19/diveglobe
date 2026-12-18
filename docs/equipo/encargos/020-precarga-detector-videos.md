# 020 · Precargar vídeos en el detector de animales (fila 21)

- **Origen:** la dueña, desde «Errores y mejoras» (ficha escrita por Codex desde el panel)
- **Para:** Codex
- **Rama:** `codex/020-precarga-detector-videos`
- **Estado:** pendiente
- **Capturas:** hay en el documento, en la fila 21

## Qué hay que conseguir
Reducir la espera al revisar varios vídeos: preparar los siguientes mientras se revisa el actual y permitir interactuar con los primeros fotogramas de cada vídeo mientras se prepara el resto.

## Lo que pide la dueña, con sus palabras
- **21 · Detector animales:** Cuando hay mas de un video por analizar, al pasar al siguiente video, tiene que hacer todo el proceso de carga → Lo mejor seria si puede ir precargando mientras el usuario esta revisando el video anterior o dos videos anteriores. Seria bueno incluso que para un mismo video cargue las primeras imagenes para que ya pueda interactuar y de mientras vaya cargando el resto

## Contexto
En src/components/Who.tsx, el efecto de apertura llama a framesOf y solo precarga el elemento siguiente si es una foto; guess reconoce los fotogramas después de recibir toda la lista. En src/lib/shots.ts, framesOf espera a scan, scenes y grab antes de devolverlos; scan examina hasta 600 instantes y grab extrae los fotogramas. Who conserva estados por id y limita las imágenes abiertas a elementos cercanos. Mantener el reconocimiento, la selección de animales y el guardado de marcas por segundo.

## Criterios de aceptación
- [ ] Con tres vídeos consecutivos, mientras se revisa el primero comienza la preparación del segundo y, cuando los recursos lo permitan, la del tercero; al avanzar se aprovecha el trabajo ya terminado o en curso sin reiniciarlo.
- [ ] En un vídeo con varios fotogramas, se muestra al menos uno y se puede seleccionar y marcar un animal antes de que termine la preparación de todos; los demás aparecen progresivamente y siguen siendo seleccionables.
- [ ] Al avanzar, retroceder rápidamente o cerrar el detector durante la carga, los resultados y el progreso pertenecen al vídeo correcto, no se pierden las selecciones ni las marcas por segundo y se liberan los recursos de trabajos y fotogramas que ya no se necesitan.
- [ ] Una foto, un solo vídeo, un vídeo sin original o no decodificable y una mezcla de fotos y vídeos siguen permitiendo revisar o mostrar la alternativa existente sin bloquear la navegación.
- [ ] La preparación en segundo plano está acotada para evitar cargar simultáneamente toda la colección y da prioridad al vídeo que se está revisando; se comprueba con una colección de al menos cuatro vídeos.
- [ ] Cualquier texto nuevo aparece en catalán, castellano e inglés; comprobar en escritorio y móvil.

## Modelo y esfuerzo
gpt-6.1-terra, alto: El cambio combina extracción progresiva, concurrencia, gestión de recursos y estado interactivo de una pantalla existente.

## Pruebas
Ejecutar `npx tsc -b`, `npx vitest run` y `npm run build`; deben terminar sin errores. Añadir pruebas deterministas del flujo progresivo, la precarga, la navegación durante cargas y la liberación de recursos. Construir la copia sin nube con `VITE_SUPABASE_URL= VITE_SUPABASE_KEY= npx vite build --outDir data/cache/codex-solo --emptyOutDir` y servirla con `npx vite preview --outDir data/cache/codex-solo --port 4291 --bypass-lock`. Ejecutar `URL=http://localhost:4291/diveglobe/ node tests/browser/films.mjs` y `MOBILE=1 URL=http://localhost:4291/diveglobe/ node tests/browser/films.mjs`; deben terminar en TODO BIEN. Añadir y ejecutar una prueba de navegador para los criterios del detector, en escritorio y móvil, usando el mismo puerto; registrar resultados en el informe.

## Casos límite a cubrir
Cubrir cero archivos, uno y varios; vídeos cortos y largos; carga lenta, fallo de decodificación, cambios rápidos y cierre durante preparación. Comprobar escritorio y móvil, tres idiomas y uso con y sin sesión cuando esté disponible.

## Fuera de alcance
Cambiar el modelo de reconocimiento, el cálculo de especies o el almacenamiento de inmersiones; publicar o integrar la rama.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
