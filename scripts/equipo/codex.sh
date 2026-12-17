#!/usr/bin/env bash
# Claude manda un encargo a Codex sin pasar por la ventana de Codex: lo hace en su worktree y rellena el informe del encargo.
# Uso: scripts/equipo/codex.sh docs/equipo/encargos/001-tema.md [esfuerzo: low|medium|high]
# Lo que va haciendo se puede leer en directo en data/cache/codex-actividad.log; la última respuesta, en data/cache/codex-<encargo>.txt.
set -euo pipefail
enc="$1"; repo="$(cd "$(dirname "$0")/../.." && pwd)"; tree="$repo/../DiveGlobe-codex"
name="$(basename "$enc" .md)"; branch="codex/${name}"
codex="$(command -v codex || ls -d "$HOME"/.vscode/extensions/openai.chatgpt-*/bin/windows-x86_64/codex.exe 2>/dev/null | sort | tail -1)"
[ -x "$codex" ] || { echo "No encuentro Codex (ni en el PATH ni en la extensión de VS Code)"; exit 1; }
# el worktree de Codex, con su rama del encargo salida de nube
if [ ! -d "$tree" ]; then git -C "$repo" worktree add "$tree" -b "$branch" nube; (cd "$tree" && npm ci --silent)
elif ! git -C "$tree" rev-parse --verify -q "$branch" >/dev/null; then git -C "$tree" switch -c "$branch" nube; else git -C "$tree" switch "$branch"; fi
mkdir -p "$repo/data/cache"
cd "$tree"
# el .git del worktree vive en el repositorio principal: sin permiso de escritura ahí, Codex no puede hacer commits
"$codex" exec --add-dir "$repo/.git" -c model_reasoning_effort="${2:-medium}" -s workspace-write -c sandbox_workspace_write.network_access=true -o "$repo/data/cache/codex-$name.txt" \
  "Eres Codex, del equipo de DiveGlobe. Lee AGENTS.md, docs/equipo/MAPA.md, docs/equipo/TABLERO.md y docs/equipo/DECISIONES.md. Haz el encargo $enc en la rama $branch, siguiendo las reglas de AGENTS.md: márcalo en curso en el tablero, haz commits pequeños, y al acabar rellena el «Informe de Codex» del encargo, actualiza el tablero y apunta en DECISIONES.md lo que hayas decidido. No publiques ni hagas merge. No contestes solo con un estado ni pares después de leer: no hay nadie que te responda, así que trabaja hasta tener el encargo terminado y el informe escrito (o hasta que algo te lo impida, y entonces explícalo en el informe). Al final, resume en cinco líneas como máximo." </dev/null 2>&1 | tee "$repo/data/cache/codex-actividad.log"
