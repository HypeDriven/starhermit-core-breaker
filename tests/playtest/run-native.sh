#!/bin/sh
# Plays one persona's script through the real UI offscreen; `save NAME` frames
# land in out/playtest/PERSONA/NAME.png.
#   sh tests/playtest/run-native.sh PERSONA     (script: tests/playtest/native/PERSONA.play)
out="$PWD/out/playtest/$1"; mkdir -p "$out"; rm -f "$out"/*.png
start=$(date +%s)
STARHERMIT_RENDER_CHECK_PNG="$out" "$STARHERMIT" . --render-check --no-motion-blur --guest --script "tests/playtest/native/$1.play" > "$out/log.txt" 2>&1
echo "exit $? after $(( $(date +%s) - start ))s"
grep -E 'play_script|rror|FAIL|line [0-9]' "$out/log.txt" | head -20 | cut -c1-400
