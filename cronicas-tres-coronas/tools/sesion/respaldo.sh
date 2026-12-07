#!/bin/bash
# Copia el proyecto a EMIL/cronicas-tres-coronas, regenera el bundle y sube. Uso: respaldo.sh "mensaje"
set -e
SRC=/home/user/cronicas; DST=/home/user/EMIL/cronicas-tres-coronas
find "$DST" -mindepth 1 -maxdepth 1 ! -name RESPALDO.md ! -name historial.bundle -exec rm -rf {} +
(cd "$SRC" && git ls-files -z | xargs -0 -I{} cp --parents {} "$DST/")
(cd "$SRC" && git bundle create "$DST/historial.bundle" --all >/dev/null 2>&1)
cd /home/user/EMIL && git add -A cronicas-tres-coronas && git commit -qm "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01DLFAF7FeCs4f9UNtQydHmN" && for i in 1 2 3 4; do git push -q -u origin claude/cronicas-proyecto-inicial-1igvow && break || sleep $((2**i)); done
git log --oneline | head -1
