# Decisiones

Lo que ya está decidido y no se vuelve a plantear sin que lo pida la dueña del proyecto. Una línea por decisión, con fecha.

- 2026-12-19 · La dueña aprueba el plan de la película (023). Se implementa por apartados: primero la línea base (025); B a H, cada uno tras revisar el anterior. La banda de profundidad sale apagada por defecto y la aprueba la dueña antes de activarla.
- 2026-12-14 · No se consulta `overpass-api.de`: bloqueó nuestras consultas. Se usa la copia de `data/raw`.
- 2026-12-14 · Diseño con personalidad, sacado del mundo del buceo; nada de interfaz genérica.
- 2026-12-15 · Antes de publicar, la dueña prueba el cambio en su copia privada. Publicar siempre necesita su sí.
- 2026-12-17 · Lo importado nunca entra directo al diario: pasa por la revisión, cada inmersión con su punto.
- 2026-12-17 · En el móvil el globo va despejado: diario, Explorar, cromos y amigos en la barra de abajo; los combates, dentro de Amigos.
- 2026-12-17 · Explorar va por zonas (islas, cabos, mares con nombre), y cada zona enseña sus mejores puntos.
- 2026-12-17 · Claude programa y Codex prueba; Codex también puede programar lo que el tablero le asigne.
- 2026-12-17 · Codex programa la mayoría de las tareas y prueba; Claude orquesta (encargos, revisión, integración) y se queda lo que pide un modelo grande. (Sustituye a la anterior sobre papeles.)
- 2026-12-17 · Toda tarea, también las que la dueña pide directamente a Codex, deja rastro: ficha en `docs/equipo/encargos/`, fila en el tablero y decisiones en este archivo.
- 2026-12-17 · Los errores y mejoras los reparte Claude; mientras tanto, todo lo que se pueda va a Codex.
- 2026-12-17 · En la web con nube, sin sesión solo se ve el globo (con buscador, filtros y Explorar); diario y nube piden entrar. Nada se borra del aparato. (La copia sin nube no cambia.)
- 2026-12-17 · Solo puede opinar de un punto quien tiene una inmersión registrada en él; los demás ven las opiniones que haya.
- 2026-12-17 · En la ficha de un punto público no se muestra de qué fuente es ni sus recuentos: nada que no aporte a quien bucea.
- 2026-12-17 · La sección de espacio en la nube solo se enseña al 80 % del tope o cuando algo ya no cabe.
- 2026-12-18 (la dueña, encargo 010) · Al abrir un regalo, después de la carta y antes de aceptarlo se explica qué incluye DiveGlobe y cómo se comparte. El apartado de inmersiones regaladas solo aparece cuando el regalo trae alguna.
- 2026-12-18 (la dueña y Codex, encargo 014) · Los comentarios con sesión admiten hasta tres capturas y cinco envíos por hora. Los JPEG se guardan en la base de datos con el comentario. Claude revisa los pendientes a petición de la dueña.
- 2026-12-18 (la dueña y Codex, encargo 013) · El diario guarda los datos avanzados propios en unidades métricas en `extra.adv`, plegados al abrir el formulario y la ficha. Las mezclas y las presiones se guardan por separado si la exportación no identifica su relación. `adv` tiene un límite propio de 64 KiB para admitir varias botellas, ordenadores y paradas.

- 2026-12-17 (la dueña): de momento, **todo el código lo programa Codex**. Claude diseña, escribe los encargos, revisa e integra.
- 2026-12-18 (la dueña): aprobado el plan de las filas 6, 13, 12 y 11 del documento de errores. La dueña comprará la suscripción de Codex el 2026-12-19; hasta entonces solo se le encarga lo que puede hacer gpt-6-luna.
- Modelo de Codex por tarea con la suscripción: gpt-6-luna (alto) para cambios acotados y pruebas; gpt-6.1-terra para lo visual; gpt-6.2-sol (medio) para funciones de varias piezas, base de datos y diseño delicado.
- 2026-12-18 (la dueña): hasta el martes se ahorran tokens de Claude. Codex programa, **pasa las pruebas** (tipos, unitarias y de navegador) y también hace las rondas de corrección; Claude solo escribe encargos cerrados, lee el informe y el resumen del diff (`git diff --stat` y los archivos delicados) y decide la integración. La revisión de calidad sigue siendo de Claude. Sin repaso periódico del documento de errores: la dueña avisa cuando hay filas nuevas. El probador (Sonnet) solo se usa cuando Codex no pueda probar algo. Modelo por tarea: el más barato que baste (luna alto → terra → sol medio → astra solo para atascos).
- 2026-12-18 (Claude): el tablero conserva solo los 3 últimos resultados de prueba y las 6 últimas filas de «Hecho»; lo anterior va a `docs/equipo/archivo/`. Se archiva cuando el tablero pase de unos 8 KB, para que cada sesión lea menos.
- 2026-12-18 (Claude, encargo 017): los cromos con el mismo género y nombre mostrado se agrupan con la rareza máxima; si coinciden nombres de géneros distintos se muestra el nombre científico. Las verificaciones y avisos se conservan.
- 2026-12-18 (la dueña): los agentes se gobiernan desde un panel local (`scripts/equipo/panel/`, solo en 127.0.0.1). La pausa (`data/cache/PAUSA`) frena también las colas de Claude. Desde el panel no se publica.
- 2026-12-18 (la dueña): desde el panel se ponen en cola todas las filas de «Errores y mejoras». Las fichas de las filas nuevas las escribe Codex (terra, sin tocar archivos), para ahorrar Claude. Lo que pide Sol o Astra espera el permiso de la dueña, y una ficha con «Tipo: plan» no toca código.
- 2026-12-18 (Claude): el estado en «Repartido» lo escribe el panel a partir de git; no se cambia a mano.
