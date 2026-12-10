"""Soundtrack: one real key press per typed character (assets/sfx/key-N.wav, enter.wav for a
newline) and one real mouse click per click (assets/sfx/click.wav), at the times the stage
logged in out/events.json. Writes out/sfx.wav (48 kHz stereo, 16-bit). Missing sounds are
skipped, so the video is silent where a recording is missing.
    python3 scripts/mix.py
"""
import array
import json
import pathlib
import random
import wave

ROOT = pathlib.Path(__file__).resolve().parent.parent
SFX = ROOT / "assets" / "sfx"
SR = 48000


def load(name):
    p = SFX / name
    if not p.exists():
        return None
    with wave.open(str(p)) as w:
        if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (SR, 2, 2):
            raise SystemExit(f"{p}: needs 48 kHz stereo 16-bit; run scripts/cut-sounds.sh")
        return array.array("h", w.readframes(w.getnframes()))


def add(track, clip, t, gain):
    start = int(t * SR) * 2
    for i, s in enumerate(clip):
        j = start + i
        if 0 <= j < len(track):
            track[j] += s * gain


ev = json.loads((ROOT / "out" / "events.json").read_text())
track = [0.0] * (int((ev["total"] + 0.5) * SR) * 2)
keys = [k for k in (load(f"key-{i}.wav") for i in range(1, 9)) if k]
enter, click = load("enter.wav"), load("click.wav")
rnd = random.Random(7)  # fixed seed: the same render gives the same soundtrack
for k in ev["keys"] if keys else []:
    if k["ch"] == "\n" and enter:
        add(track, enter, k["t"], 0.45)
    else:
        add(track, rnd.choice(keys), k["t"] + rnd.uniform(-0.006, 0.006), 0.38 + rnd.uniform(-0.06, 0.06))
for c in ev["clicks"] if click else []:
    add(track, click, c, 0.9)

out = array.array("h", (max(-32768, min(32767, int(v))) for v in track))
with wave.open(str(ROOT / "out" / "sfx.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(out.tobytes())
print(f"out/sfx.wav: {len(ev['keys']) if keys else 0} keys, {len(ev['clicks']) if click else 0} clicks")
