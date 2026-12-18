# 024 · Estado de guardado y reproducción de la película (filas 25, 26)

- **Origen:** la dueña, desde «Errores y mejoras» (ficha escrita por Codex desde el panel)
- **Para:** Codex
- **Rama:** `codex/024-pelicula-estado-reproduccion`
- **Estado:** pendiente
- **Capturas:** hay en el documento, en la fila 25, 26

## Qué hay que conseguir
Mantener claro y coherente el estado de guardar y descargar la película, mostrar que se está preparando otro montaje y corregir los cortes, reinicios inesperados y ausencia de música al comienzo de la reproducción.

## Lo que pide la dueña, con sus palabras
- **25 · La pelicula:** Cuando le das a Desa la pelicula, primero que tarda mucho, y despues, lo mas importante, te sale el boton para descargarla, pero si cambias de ventana o cosas asi se vuelve a cambiar al boton de Desa la pelicula. → Debe ser consistente con las ordenes que da el usuario y no liarlo. El boton debe mostrar y hacer lo que el usuario espera.
- **26 · La pelicula:** Al darle a Un altre muntatge, no se percibe que haga nada. Si que veo que modifica un poco el video, pero el usuario debe percibir que estan pasando cosas. Tambien veo problemas en como se reproduce el video. → El usuario debe entender que esta pasando en cada momento en la aplicacion y por tanto si le de a Un altre muntatge debe percibir que se esta ejecutando esa orden. Tambien quiero que soluciones el problema con le reproductor, ya que tiene cortes raros que al descargar el video no salen y a veces vuelve de repente al inicio. Tambien debe sonar la musica desde el inicio

## Contexto
En src/components/Reel.tsx, Reel mantiene los estados de reproducción y exportación; change aborta y limpia la salida, make llama a film y keep descarga el archivo. El efecto de reproducción usa score, Player y requestAnimationFrame. En src/lib/reelMedia.ts, film exporta y Player prepara y sincroniza los medios. src/lib/score.ts genera la música y src/lib/reel.ts planifica el montaje. Revisar también src/i18n.ts y tests/browser/films.mjs. Las capturas indicadas no están disponibles.

## Criterios de aceptación
- [ ] Al solicitar guardar se muestra un estado de preparación o progreso hasta que termine; al terminar se ofrece descargar el archivo generado y el botón ejecuta esa descarga.
- [ ] Cambiar de pestaña o ventana y volver no hace que una película ya preparada vuelva a ofrecer guardar ni pierde la descarga; el archivo se invalida cuando cambian opciones que alteran el resultado y se comunica el nuevo estado.
- [ ] Si la exportación falla o se cancela, se muestra el resultado y se puede volver a intentar; una exportación anterior no sustituye el resultado de otra solicitud posterior.
- [ ] Al pulsar «Un altre muntatge» aparece inmediatamente una indicación perceptible de que se está preparando y se indica cuándo el nuevo montaje está listo; los controles no permiten solicitudes simultáneas ambiguas.
- [ ] Al reproducir una película con varios vídeos y transiciones, la vista previa avanza sin cortes espurios ni saltos inesperados al inicio; pausar, reanudar, buscar y reproducir de nuevo al terminar siguen funcionando.
- [ ] Con música activada y tras la interacción necesaria del usuario, la música suena desde el comienzo de la reproducción y permanece sincronizada al pausar, reanudar y buscar.
- [ ] Los estados y controles nuevos se traducen al catalán, castellano e inglés y funcionan en móvil y escritorio.

## Modelo y esfuerzo
gpt-6.1-terra, alto: Las dos filas comparten el estado de Reel y el reproductor y pueden verificarse juntas; requieren coordinación de interfaz y reproducción asíncrona.

## Pruebas
Ejecutar `npx tsc -b`, `npx vitest run` y `npm run build`. Crear o ampliar pruebas significativas de los estados de exportación, cambio de visibilidad, invalidación, nuevo montaje y sincronización. Preparar la copia sin nube con `VITE_SUPABASE_URL= VITE_SUPABASE_KEY= npx vite build --outDir data/cache/codex-solo --emptyOutDir` y servirla con `npx vite preview --outDir data/cache/codex-solo --port 4291 --bypass-lock`; ejecutar `URL=http://localhost:4291/diveglobe/ node tests/browser/films.mjs` y repetir con `MOBILE=1`. Comprobar también manualmente el audio desde el inicio y las transiciones con varios vídeos, incluida la descarga tras cambiar de ventana. En PowerShell establecer las variables de entorno equivalentes antes de ejecutar los comandos.

## Casos límite a cubrir
Cubrir uno y varios vídeos, cambio de ventana durante y después de exportar, exportación fallida o cancelada, cambios de formato y música, búsqueda, fin de reproducción, móvil, escritorio y tres idiomas.

## Fuera de alcance
Rediseño general de la película y cambios de criterios de edición, variedad o rendimiento que correspondan al plan de la fila 24.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
