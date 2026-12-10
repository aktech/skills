#!/usr/bin/env bash
# Cuts the sound effects from your own recordings (none ship with the kit: get files whose
# licence allows use in a video, or record them yourself).
#   assets/sfx/keyboard.mp3  someone typing, close-miked, presses separated by short gaps
#   assets/sfx/click.mp3     one real mouse click
# Writes assets/sfx/key-1.wav ... key-8.wav, enter.wav and click.wav (48 kHz stereo).
# The filters take the boom and hiss out and shorten each press, so typing sounds soft.
set -euo pipefail
cd "$(dirname "$0")/.."
SFX=assets/sfx

if [ -s "$SFX/keyboard.mp3" ]; then
  # Each press starts where the recording comes out of silence.
  # (a while loop, not mapfile: macOS ships bash 3.2)
  starts=()
  while IFS= read -r s; do starts+=("$s"); done < <(ffmpeg -hide_banner -i "$SFX/keyboard.mp3" -af silencedetect=noise=-35dB:d=0.05 -f null - 2>&1 |
    sed -n 's/.*silence_end: \([0-9.]*\).*/\1/p' | head -n 9)
  if [ "${#starts[@]}" -lt 9 ]; then
    echo "found ${#starts[@]} presses in $SFX/keyboard.mp3; need 9 separated by short silences" >&2
    exit 1
  fi
  for i in 0 1 2 3 4 5 6 7; do
    ffmpeg -v error -y -ss "${starts[$i]}" -t 0.165 -i "$SFX/keyboard.mp3" \
      -af "highpass=f=180,lowpass=f=3200,afade=t=out:st=0.06:d=0.05,aresample=48000" -ac 2 "$SFX/key-$((i + 1)).wav"
  done
  ffmpeg -v error -y -ss "${starts[8]}" -t 0.165 -i "$SFX/keyboard.mp3" \
    -af "highpass=f=150,lowpass=f=3000,afade=t=out:st=0.08:d=0.06,aresample=48000" -ac 2 "$SFX/enter.wav"
  echo "wrote $SFX/key-1..8.wav and enter.wav"
else
  echo "no $SFX/keyboard.mp3: typing will be silent"
fi

if [ -s "$SFX/click.mp3" ]; then
  ffmpeg -v error -y -i "$SFX/click.mp3" \
    -af "silenceremove=start_periods=1:start_threshold=-40dB,atrim=0:0.15,highpass=f=150,lowpass=f=5000,afade=t=out:st=0.11:d=0.04,aresample=48000" \
    -ac 2 "$SFX/click.wav"
  echo "wrote $SFX/click.wav"
else
  echo "no $SFX/click.mp3: clicks will be silent"
fi
