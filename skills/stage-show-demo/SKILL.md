---
name: stage-show-demo
description: Use when making a short demo video of a product flow or proposed feature (a workflow, an approval, an editor, a settings change) with a mock app window, typing, clicks and highlights, keyboard and click sounds and no narration, that must be reproducible frame for frame. Also when such a video looks blurry, has empty margins, drifts out of sync with its sounds, or changes between renders.
---

# Stage show demos

A stage show is a short video of a flow in a mock app window: the cursor moves, text types, cards appear, the view changes, and every key press and click has a real sound. It is built from one HTML page and rendered frame by frame, so the same source always gives the same video.

## The one rule

**Every frame is a pure function of time.** The stage page defines `render(t)`, which sets every element from `t` alone. No timers, no animations, no state carried between frames. That is what makes renders reproducible, lets any frame be rendered on its own, and keeps sounds in sync: the page itself logs when each key and click happens.

## Start

```sh
cp -R <this skill>/kit my-demo && cd my-demo
npm ci --ignore-scripts && npx playwright install chromium
```

Needs node, python3 and ffmpeg. Out of the box the kit films a sample "notes to checklist" flow in `stage/index.html`. Then follow `kit/README.md`: write the scene, preview, render, mix, encode, check.

## Rules learned the hard way

| Rule | Why |
|---|---|
| Lay the page out at 1600x900 and render at deviceScaleFactor 2.4 (3840x2160) | Real 4K with large, readable UI. Upscaling shows, and 1920x1080 pages look small inside a 4K frame |
| The app window fills the frame (18 px edge); size content to the window | Wide margins around a small window read as wasted space |
| Nothing beside the app window (no log, "behind the scenes" or caption panel) unless asked. The app's own sidebar is part of the app | A second panel halves the space for the product |
| Use the product's real logos, fonts and colours; light mode unless told otherwise. A fictional product gets a plain text wordmark and one accent colour, never an invented logo | Generic stand-ins look fake. Fill single-colour SVG logos with the brand colour so they show on light backgrounds |
| Real recordings for keys and clicks, filtered (`scripts/cut-sounds.sh`), keys quieter than clicks | Synthesised clicks sound cheap; unfiltered keys sound harsh |
| Show the state a step leaves behind (the run history, the editing context) before moving on | A viewer cannot follow a change they never see land |
| One concrete scenario, placeholder people (alice, bob) and data | Real names and data leak; a vague scenario explains nothing |
| Preview first (`check.sh preview`), look at every frame, fix, then render | A full render takes minutes; a preview takes seconds |
| Never encode frames older than the stage | `encode.sh` refuses; a stale render looks finished and is wrong |
| Look at frames pulled from the final mp4, and compare click sounds with the logged click times (`check.sh video`) | A successful encode proves nothing about what is on screen |
| Keep the previous mp4 until a new one exists, and keep a copy of any draft someone is reviewing | People give feedback on drafts; deleting one loses it |

## Common mistakes

- **Content that pops in mid-frame or depends on the previous frame**: compute it from `t` (`Stage.typed`, `Stage.fade`, `Stage.show`).
- **Cursor targets that miss after a layout change**: measure target centres in `measure()` with the right view shown, never hard-code coordinates.
- **A highlight drawn before the element exists**: start the highlight after the element's fade-in (`[id, start, end]` in `overlay`).
- **Typing that runs past its time**: derive the next step's time from the text length and the typing speed, as the sample does.
- **A blank frame when the view changes**: show the new view in the same frame the old one goes, and fade only the new view's content in (`Stage.show` on its children). Never hide one view before the next is visible.
- **Sounds off by a fraction of a second**: the mix uses the times the page logged; never time sounds by hand.
