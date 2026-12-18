#!/usr/bin/env bash
# Claude manda un encargo a Codex sin pasar por la ventana de Codex: lo hace en su worktree y rellena el informe del encargo.
# Uso: scripts/equipo/codex.sh docs/equipo/encargos/001-tema.md [esfuerzo: low|medium|high] [apartado] [modelo]
# Variables: CODEX_TREE=<carpeta del worktree> (para un segundo Codex en paralelo) y CODEX_BASE=<rama de la que sale el encargo; por defecto nube> (para encadenar encargos).
# Modelo (4.º argumento o variable CODEX_MODEL): gpt-6-luna (por defecto: acotado y pruebas), gpt-6.1-terra (visual), gpt-6.2-sol (varias piezas, base de datos), gpt-6.3-astra (solo atascos).
# Lo que va haciendo se puede leer en directo en data/cache/codex-actividad.log; la última respuesta, en data/cache/codex-<encargo>.txt.
set -euo pipefail
enc="$1"; repo="$(cd "$(dirname "$0")/../.." && pwd)"; tree="${CODEX_TREE:-$repo/../DiveGlobe-codex}"; base="${CODEX_BASE:-nube}"
name="$(basename "$enc" .md)"; branch="codex/${name}"
codex="$(command -v codex || ls -d "$HOME"/.vscode/extensions/openai.chatgpt-*/bin/windows-x86_64/codex.exe 2>/dev/null | sort | tail -1)"
[ -x "$codex" ] || { echo "No encuentro Codex (ni en el PATH ni en la extensión de VS Code)"; exit 1; }
mkdir -p "$repo/data/cache"
# pausa desde el panel: ninguna llamada nueva arranca hasta que se quite. Y turno: si hay un mensaje de la dueña esperando, pasa él delante
while [ -f "$repo/data/cache/PAUSA" ] || { [ -z "${PANEL:-}" ] && [ -n "$(find "$repo/data/cache/TURNO" -mmin -1 2>/dev/null)" ]; }; do sleep 15; done
# el worktree de Codex, con su rama del encargo salida de nube
if [ ! -d "$tree" ]; then git -C "$repo" worktree add "$tree" -b "$branch" "$base"; (cd "$tree" && npm ci --silent)
elif ! git -C "$tree" rev-parse --verify -q "$branch" >/dev/null; then git -C "$tree" switch -c "$branch" "$base"; else git -C "$tree" switch "$branch"; fi
if [ -z "${CODEX_HILO:-}" ] && ls "$repo"/data/cache/ALERTA-* >/dev/null 2>&1 && [ "$name" != "011-auditoria" -o -n "${PARAR_POR_ALERTA:-1}" ]; then echo "NO ARRANCO: hay una alerta sin resolver en data/cache/ALERTA-* (Claude la revisa y la borra)"; exit 4; fi
# marca de «Codex trabajando» (otros procesos esperan a que no haya ninguna)
lock="$repo/data/cache/codex-activo-$name"; echo $$ > "$lock"; trap 'rm -f "$lock"' EXIT
# servidores de pruebas que una llamada anterior dejó abiertos: ocupan los puertos de Codex y la siguiente se queda sin poder probar
if [ "$(ls "$repo"/data/cache/codex-activo-* | wc -l)" -eq 1 ]; then
  powershell.exe -NoProfile -Command 'Get-NetTCPConnection -LocalPort 4291,4292,4293,4283,54429 -State Listen -ErrorAction SilentlyContinue | Select-Object -Expand OwningProcess -Unique | % { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }; exit 0' </dev/null >/dev/null 2>&1 || true
fi
# el encargo y sus aclaraciones vienen de la rama de Claude: la rama de Codex puede ser anterior y no tenerlos
for f in "${enc%.md}.aclara.md" "$enc"; do [ -f "$repo/$f" ] && { [ "$f" = "$enc" ] && [ -f "$tree/$f" ] && continue; mkdir -p "$tree/$(dirname "$f")"; cp "$repo/$f" "$tree/$f"; }; done
cd "$tree"
# Codex no puede escribir en .git desde su entorno protegido: los commits los hace este script cuando termina
paso="${3:-}"; que="Haz el encargo $enc (si existe ${enc%.md}.aclara.md, léelo también: manda sobre el encargo)"; [ -n "$paso" ] && que="Haz SOLO el apartado $paso del encargo $enc; los apartados se definen en ${enc%.md}.aclara.md, léelo primero (los demás van en otras llamadas)"
modelo="${4:-${CODEX_MODEL:-gpt-6-luna}}"; esf="${2:-medium}"
# decisión posterior de Claude: data/cache/modelo-<encargo> con «modelo esfuerzo» sustituye a lo pedido (sirve si el script ya está en marcha)
if [ -f "$repo/data/cache/modelo-$name" ]; then read -r modelo esf < "$repo/data/cache/modelo-$name"; fi
if [ -n "${CODEX_HILO:-}" ]; then
  # mensaje desde el panel a un hilo que ya existe (CODEX_MENSAJE: archivo con el texto)
  paso="mensaje"
  { cat "$CODEX_MENSAJE"; printf '\n\n(Mensaje desde el panel. Si te pide cambios, hazlos en la rama %s, pasa las pruebas que toquen y apúntalo en el informe del encargo. NO uses git add ni git commit: lo hace el lanzador. No publiques.)\n' "$branch"; } | "$codex" exec resume -m "$modelo" -c model_reasoning_effort="$esf" -c sandbox_mode=workspace-write -c sandbox_workspace_write.network_access=true -o "$repo/data/cache/codex-$name.txt" "$CODEX_HILO" - 2>&1 | tee -a "$repo/data/cache/codex-actividad.log"
else
"$codex" exec -m "$modelo" -c model_reasoning_effort="$esf" -s workspace-write -c sandbox_workspace_write.network_access=true -o "$repo/data/cache/codex-$name.txt" \
  "Eres Codex, del equipo de DiveGlobe. Lee AGENTS.md, docs/equipo/MAPA.md y docs/equipo/DECISIONES.md. $que en la rama $branch. NO uses git add ni git commit: el lanzador hace el commit cuando terminas. Actualiza el tablero y añade al «Informe de Codex» del encargo lo que has hecho, las pruebas y lo que falte, sin borrar lo que ya haya. Antes de terminar, pasa tú las pruebas: npx tsc -b, npx vitest run (las suites sync y backend, solas y con --testTimeout=90000 --hookTimeout=300000) y las de navegador que pida el encargo, en tus puertos; pega en el informe los resultados reales y no des nada por bueno sin ejecutarlo. No publiques. En PowerShell usa npx.cmd y npm.cmd. Programa primero y prueba después: no gastes la llamada en probar el estado inicial. No contestes solo con un estado ni pares después de leer: nadie te va a responder, así que trabaja hasta terminar (o hasta que algo lo impida, y entonces explícalo en el informe). AHORRA CONTEXTO: no leas archivos enteros si basta una parte (usa git grep -n y lee por rangos); no vuelques salidas largas: redirige tsc, vitest, build y Playwright a un archivo en data/cache y mira solo los fallos y las últimas 30 líneas; no repitas una ejecución larga sin haber cambiado algo. Al final, resume en cinco líneas como máximo." </dev/null 2>&1 | tee -a "$repo/data/cache/codex-actividad.log"
fi
git add -A && { git diff --cached --quiet || git commit -qm "Codex, encargo $name${paso:+, apartado $paso}"; }
git log --oneline -1
# vigilancia: una llamada que no cambia código ni pruebas es un fallo (salvo la auditoría, los planes y los mensajes)
if [ "$name" != "011-auditoria" ] && [ -z "${CODEX_HILO:-}" ] && ! grep -q "^- \*\*Tipo:\*\* plan" "$enc"; then
  n=$(git diff --name-only HEAD~1 HEAD -- src tests scripts supabase public 2>/dev/null | { grep -v "^scripts/equipo/codex.sh" || true; } | wc -l)
  if [ "$n" -eq 0 ]; then echo "$(date +%H:%M) $name${paso:+ apartado $paso}: terminó SIN cambiar código ni pruebas" > "$repo/data/cache/ALERTA-$name${paso:+-$paso}.txt"; echo "ALERTA: llamada vacía"; exit 3; fi
fi
