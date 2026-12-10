# Stage show demo kit

A short demo video of a product flow, rendered frame by frame from one HTML page: a mock app window, a cursor, typing, clicks, highlights, keyboard and click sounds. Same source, same video.

## Start

```sh
cp -R <skill folder>/kit my-demo && cd my-demo
npm ci --ignore-scripts && npx playwright install chromium
```

Needs node, python3 and ffmpeg.

## Make a video

| Step | Command | What |
|---|---|---|
| 1. Sounds | `bash scripts/cut-sounds.sh` | Cuts key and click sounds from your recordings (see Sound) |
| 2. Scene | edit `stage/index.html` | The app window, the flow, its timeline (see Scene) |
| 3. Preview | `bash scripts/check.sh preview 1,4,8,12` | Renders those times into `out/sheet.png`; look at it, fix, repeat |
| 4. Render | `node scripts/render.mjs` | Every frame into `frames/`, several pages in parallel (30 fps; `--fps 60`, `--theme dark`, `--workers N`, `--resume` to keep frames already rendered) |
| 5. Mix | `python3 scripts/mix.py` | Keys and clicks at the times the page logged, into `out/sfx.wav` |
| 6. Encode | `bash scripts/encode.sh demo` | `out/demo-4k.mp4` and `out/demo-1080p.mp4` |
| 7. Check | `bash scripts/check.sh video demo` | 8 frames from the final video into `out/sheet.png`, and for each click whether a sound starts within 20 ms |

## Scene

`stage/index.html` is the whole video. Keep its shape:

- **`T`**: the timeline in seconds. Derive each step from the one before (typing time = text length / `CPS`), so changing a sentence moves everything after it.
- **`render(t)`**: sets every element from `t` alone. Use `Stage.show(el, t, start, end)` to fade in and out, `Stage.gone(el, on)` to take an element out of the layout, `Stage.typed(text, t, start, cps)` for typing.
- **`measure()`**: finds cursor targets (`Stage.centre(id)`) with the right view shown. Never hard-code coordinates.
- **`points()`**: the cursor path as `[time, x, y]`; it eases between points. Arrive at a button on its click time.
- **`KEYS()` and `CLICKS()`**: the key presses and click times; the mix reads them, so sounds always line up.
- **`overlay(t, {...})`**: draws the cursor, click rings and one highlight box (`[elementId, start, end]`).
- **Views**: the sample has two (`chat`, `lists`). Switch views in one frame with `Stage.gone`, then fade in the new view's content; never leave a frame with no view.
- **`window.ready`**: waits for fonts, measures, and returns the length in seconds.

Layout: the page is 1600x900 and renders at 2.4x (3840x2160). The window fills the frame with an 18 px edge. Replace the CSS tokens at the top with the product's colours and fonts; put its fonts in `assets/fonts/` and logos in `assets/logos/`.

## Sound

None ships with the kit: use recordings whose licence allows use in a video, or record your own.

- `assets/sfx/keyboard.mp3`: someone typing, close-miked, presses separated by short gaps. The first 8 presses become `key-1..8.wav`, the 9th `enter.wav`.
- `assets/sfx/click.mp3`: one real mouse click, becomes `click.wav`.

Missing files render as silence.
