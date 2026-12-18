#!/usr/bin/env bash
# ¿Qué está haciendo Codex ahora mismo? Un vistazo: procesos marcados, edad de la última actividad, alertas y qué cambió cada rama.
repo="$(cd "$(dirname "$0")/../.." && pwd)"; c="$repo/data/cache"; now=$(date +%s)
echo "== Ahora ($(date +%H:%M))"
l=$(ls "$c"/codex-activo-* 2>/dev/null); [ -n "$l" ] && echo "TRABAJANDO: $(basename $l | sed 's/codex-activo-//')" || echo "NADA EN MARCHA"
f="$c/codex-actividad.log"; [ -f "$f" ] && echo "última escritura del registro: hace $(( (now-$(date -r "$f" +%s))/60 )) min"
ls "$c"/ALERTA-* 2>/dev/null | sed 's/^/ALERTA: /'; for a in "$c"/ALERTA-*; do [ -f "$a" ] && cat "$a"; done
echo "== Ramas (cambios de código desde el último commit de Claude en su base)"
for b in $(git -C "$repo" branch --list 'codex/*' | tr -d '+* ' | tail -6); do echo "$b: $(git -C "$repo" log -1 --format='%h %ar' $b) · $(git -C "$repo" diff --name-only HEAD~1 $b -- src tests supabase scripts 2>/dev/null | wc -l) archivos de código en su último commit"; done
