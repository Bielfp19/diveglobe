# 023 · Plan de mejora de la película (fila 24)

- **Origen:** la dueña, desde «Errores y mejoras» (ficha escrita por Codex desde el panel)
- **Para:** Codex
- **Rama:** `codex/023-plan-pelicula`
- **Estado:** pendiente
- **Tipo:** plan (no se toca código: se entrega el plan en el informe y la dueña decide)
- **Capturas:** hay en el documento, en la fila 24

## Qué hay que conseguir
Investigar y proponer en el informe un plan completo para mejorar la película, con tareas que Codex pueda ejecutar después y modelos elegidos para cada una.

## Lo que pide la dueña, con sus palabras
- **24 · La pelicula:** Si hay muchos videos tarda mucho en cargar. Cuando la inmersión no tiene datos de profundidad de forma “analogica”, donde se sabe la profundidad en cada minuto, no tiene sentido mostrar la profundidad de forma analógica y que salga encima en el video. → La pelicula tiene que ser un video con una edicion sencilla pero de 10. Ahora misma las transiciones entre videos son horribles, no se que criterio eliges para saber cuales son los mejores momentos, tarda mucho en cargar... No se si ocupa demasiado la parte donde pone la profundidad y sale el buzo, o almenos debería poder el usuario elegir si sale o no sale. Es importante que no todos los videos salgan exactamente igual, especialmente el tema de la musica debe variar, el ritmo de los videos debe variar, porque si no estaremos creando siempre exactamente lo mismo y los usuarios aborreceran la pelicula. Creo que esta tarea es muy complicada y hay que planificarla muy bien. Cuando llegue el momento de hacerla, quiero que me propongas un plan. Lo debe hacer todo codex, pero tendrá que hacer labores de investigacion, de buenas practicas con la edicion de video... y tendremos que seleccionar muy bien los modelos usados para cada tarea que salga de este punto, porque seguramente se requiera un Sol y en algun punto muy concreto un Astra.

## Contexto
Partir de src/components/Reel.tsx: Reel y useStory; src/components/Films.tsx: Films; src/lib/reelMedia.ts: study, film y Player; src/lib/reel.ts: worth, windows, plan, legOf y paintReel; src/lib/score.ts: score; src/lib/cuts.ts: gather. El análisis actual estudia los medios secuencialmente y la selección usa nitidez, luz, movimiento y marcas. La música se genera a partir de una semilla y BEAT fija el ritmo. Las dos capturas de la fila no están disponibles en este encargo.

## Criterios de aceptación
- [ ] El informe explica el recorrido actual desde la carga y análisis de muchos vídeos hasta la reproducción y exportación, identifica costes y propone cómo medirlos con conjuntos pequeños y grandes.
- [ ] Investiga buenas prácticas de edición de vídeo y cita fuentes y su aplicación concreta a transiciones, selección de momentos, ritmo y música.
- [ ] Propone cómo evitar la representación analógica de profundidad cuando no exista un perfil temporal de profundidad y cómo permitir al usuario elegir si aparece la banda con profundidad y buzo.
- [ ] Propone mejoras de transiciones y selección de momentos, y mecanismos de variedad perceptible entre montajes en música y ritmo sin perder coherencia.
- [ ] Descompone el trabajo en encargos ordenados con dependencias, criterios verificables, pruebas, riesgos y modelo y esfuerzo recomendados para cada uno; justifica los casos que requieran Sol o Astra.
- [ ] Incluye un procedimiento reproducible para comparar tiempos de carga, resultado visual y variedad antes y después, en móvil y escritorio.
- [ ] No modifica código ni implementa las mejoras; entrega el plan en el informe para revisión antes de iniciar los encargos resultantes.

## Modelo y esfuerzo
gpt-6.2-sol, alto: La dueña pide investigación y planificación cuidadosa de una función compleja que atraviesa análisis, edición, música y rendimiento.

## Pruebas
Comprobar mediante lectura del informe que cada requisito de la fila figura en una tarea con criterios y método de validación. Anotar los comandos y datos necesarios para las mediciones futuras. No es necesario compilar ni ejecutar pruebas de navegador para un informe sin cambios de código.

## Casos límite a cubrir
Contemplar cero, uno y muchos vídeos; inmersiones con y sin perfil temporal; móvil, escritorio y tres idiomas. Señalar las incógnitas derivadas de no disponer de las capturas.

## Fuera de alcance
Cambios de código, implementación del plan y resolución de las filas 25 y 26.

---

## Informe de Codex
_Lo rellena quien hace el encargo al acabar._

- **Commits:**
- **Qué se ha hecho:**
- **Pruebas ejecutadas y resultado:**
- **Fallos encontrados (no arreglados):**
- **Mejoras propuestas:**
- **Dudas para Claude o la dueña:**
