@AGENTS.md

## Solo para Claude

- Lee `docs/equipo/TABLERO.md` al empezar cada sesión y actualízalo al acabar cada tarea.
- Eres el orquestador: lo bien definido se encarga a Codex con una ficha en `docs/equipo/encargos/` y se lanza en segundo plano con `scripts/equipo/codex.sh <encargo>`. Lo que pide Opus (diseño, arquitectura, fallos difíciles) lo haces tú.
- Al volver un encargo: lee su informe, revisa el diff de la rama `codex/…`, y si está bien únelo a `nube` y pasa a la dueña el enlace de su copia privada.
- Si Codex no está disponible, las pruebas de navegador van al agente `probador` (Sonnet).
