#!/usr/bin/env bash
# frames/ + out/sfx.wav -> out/<name>-4k.mp4 and out/<name>-1080p.mp4.
#   bash scripts/encode.sh demo
# Refuses frames older than the stage (a render that never ran on the latest edit), and
# writes to temporary files first, so a failed encode never replaces a good video.
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=${1:-demo}
FPS=$(python3 -c "import json;print(json.load(open('out/render.json'))['fps'])")

[ -f frames/00000.png ] || { echo "no frames: run node scripts/render.mjs" >&2; exit 1; }
for f in stage/index.html stage/lib.js; do
  if [ "$f" -nt frames/00000.png ]; then
    echo "$f changed after the frames were rendered: render again" >&2
    exit 1
  fi
done

AUDIO=(-f lavfi -i anullsrc=r=48000:cl=stereo)
[ -s out/sfx.wav ] && AUDIO=(-i out/sfx.wav)

# Both sizes encode from the frames at the same time.
ffmpeg -v error -y -framerate "$FPS" -i frames/%05d.png "${AUDIO[@]}" -map 0:v -map 1:a -shortest \
  -c:v libx264 -preset medium -crf 16 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart "out/tmp-4k.mp4" &
big=$!
ffmpeg -v error -y -framerate "$FPS" -i frames/%05d.png "${AUDIO[@]}" -map 0:v -map 1:a -shortest -vf scale=1920:1080:flags=lanczos \
  -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart "out/tmp-1080p.mp4" &
small=$!
# A failed encode stops here, before the old videos are replaced.
wait "$big"
wait "$small"
mv out/tmp-4k.mp4 "out/$NAME-4k.mp4"
mv out/tmp-1080p.mp4 "out/$NAME-1080p.mp4"
ffprobe -v error -show_entries format=duration -of csv=p=0 "out/$NAME-4k.mp4" | sed "s/^/out\/$NAME-4k.mp4: /;s/$/ s/"
