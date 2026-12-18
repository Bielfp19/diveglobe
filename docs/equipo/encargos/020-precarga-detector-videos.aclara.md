# Aclaraciones de Claude para el encargo 020 (mandan sobre el encargo)

El diseño queda decidido aquí: no hace falta estudiarlo más. **Programa primero** y pasa las pruebas después; no gastes la llamada en probar el estado inicial, que ya pasa. Terminar sin código no vale: si algo se atasca, entrega lo que sí funciona con sus pruebas.

1. **Extracción progresiva** en `src/lib/shots.ts`: `framesOf` acepta un aviso `got(still)` por fotograma y una `AbortSignal`. `scan` y `grab` comprueban la señal en cada vuelta y cierran su entrada en `finally`. Para que haya algo que tocar enseguida, antes de `scan` se saca un primer fotograma del vídeo (instante 0 o el primero decodificable); los de las escenas llegan después, ordenados por segundo y sin repetir ese instante.
2. **Una cola por pantalla abierta** en un módulo nuevo, `src/lib/detectQueue.ts`, sin React y probado con vitest y un extractor de mentira. Guarda un trabajo por `media.id`: `{ stills, len, done, signal }`. Solo se extrae un vídeo a la vez. Prioridad: el actual, luego el siguiente, luego el de después; nunca más allá de dos por delante.
3. **Cambiar de vídeo:** si el nuevo ya está en la cola, se aprovecha su trabajo hecho o en curso, sin reiniciarlo. Si se extrae otro que no es el actual, se aborta y vuelve a la cola detrás. Todo resultado se guarda por `media.id`, nunca por la posición en pantalla: así ninguno llega al vídeo equivocado.
4. **Memoria:** la cola es la dueña de los `ImageBitmap`. Llama a `close()` al soltar los de vídeos a más de dos posiciones y al cerrar el detector. Las marcas y selecciones viven aparte, por `media.id` y segundo, y no se pierden al soltar imágenes; al volver atrás se extrae otra vez.
5. **Reconocimiento:** `guess` trabaja por fotograma según llegan, y guarda por `media.id` y segundo, no por índice, porque la lista crece. La elección de la persona manda siempre sobre una propuesta que llegue tarde.
6. **Pantalla** (`Who.tsx`): se puede marcar desde el primer fotograma; mientras faltan, el avance actual sigue visible sin tapar nada.

**Pruebas unitarias mínimas de la cola:** tres vídeos (el segundo empieza mientras se mira el primero y no se reinicia al avanzar), avance y retroceso rápidos, cierre a medias (señal abortada y `close()` en todo), cuatro vídeos (nunca más de dos por delante) y un vídeo que falla sin bloquear a los demás.

En este ordenador usa `npx.cmd` y `npm.cmd`: PowerShell bloquea `npx` y `npm`.
