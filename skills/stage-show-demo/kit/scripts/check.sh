#!/usr/bin/env bash
# Looks at what you made, so you can check it with your own eyes.
#   bash scripts/check.sh preview 2,6,11   render those times, tile them into out/sheet.png
#   bash scripts/check.sh video demo       pull 8 frames from out/demo-1080p.mp4 into out/sheet.png,
#                                          and list when each click sound starts in out/sfx.wav
set -euo pipefail
cd "$(dirname "$0")/.."

tile() { # tile the PNGs given as arguments, 2 per row, 1600 px wide each
  local args=() n=0
  for f in "$@"; do args+=(-i "$f"); n=$((n + 1)); done
  local rows=$(((n + 1) / 2)) graph=""
  [ $((n % 2)) -eq 1 ] && { args+=(-i "$1"); n=$((n + 1)); }
  for ((i = 0; i < n; i++)); do graph+="[$i]scale=1600:-1[s$i];"; done
  for ((r = 0; r < rows; r++)); do graph+="[s$((2 * r))][s$((2 * r + 1))]hstack[r$r];"; done
  for ((r = 0; r < rows; r++)); do graph+="[r$r]"; done
  graph+="vstack=$rows"
  [ "$rows" -eq 1 ] && graph="${graph%vstack=1}null"
  ffmpeg -v error -y "${args[@]}" -filter_complex "$graph" out/sheet.png
  echo "out/sheet.png"
}

case "${1:-}" in
  preview)
    node scripts/render.mjs --preview "$2"
    tile out/preview/*.png
    ;;
  video)
    v="out/${2:-demo}-1080p.mp4"
    d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$v")
    rm -rf out/check && mkdir -p out/check
    for i in 1 2 3 4 5 6 7 8; do
      ffmpeg -v error -y -ss "$(python3 -c "print($d * $i / 9)")" -i "$v" -frames:v 1 "out/check/$i.png"
    done
    tile out/check/*.png
    if [ -s out/sfx.wav ]; then
      # Each logged click should have a sound starting within 20 ms of it.
      ffmpeg -hide_banner -i out/sfx.wav -af silencedetect=n=-40dB:d=0.3 -f null - 2>&1 |
        sed -n 's/.*silence_end: \([0-9.]*\).*/\1/p' > out/check/sounds.txt
      python3 - <<'PY'
import json
starts = [float(x) for x in open("out/check/sounds.txt")]
for c in json.load(open("out/events.json"))["clicks"]:
    near = min(starts, key=lambda s: abs(s - c), default=None)
    ok = near is not None and abs(near - c) <= 0.02
    print(f"click at {c:6.2f} s: {'sound at %.3f s, ok' % near if ok else 'NO SOUND within 20 ms'}")
PY
    fi
    ;;
  *) echo "usage: bash scripts/check.sh preview <t1,t2,...> | video [name]" >&2; exit 2 ;;
esac
