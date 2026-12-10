// Stage helpers. Every frame is a pure function of the time t in seconds: the scene's
// render(t) sets every element from t alone, so any frame can be rendered in any order
// and two renders of the same t are identical.

window.Stage = (() => {
  const clamp = x => Math.max(0, Math.min(1, x))
  // 0 before t0, 1 after t0 + d, linear in between.
  const fade = (t, t0, d = 0.28) => clamp((t - t0) / d)
  const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
  const $ = id => document.getElementById(id)

  // Fade an element in at t0 (rising 8px) and, if t1 is given, out at t1.
  function show(el, t, t0, t1 = 1e9) {
    const o = t < t1 ? fade(t, t0) : 1 - fade(t, t1)
    el.style.opacity = o
    el.style.transform = `translateY(${(1 - fade(t, t0)) * 8}px)`
  }
  // Take an element out of the layout (display none) when off is true.
  const gone = (el, on) => { el.style.display = on ? '' : 'none' }

  // Typing: the text typed by time t, at cps characters per second from t0.
  const typed = (text, t, t0, cps) => text.slice(0, Math.max(0, Math.min(text.length, Math.floor((t - t0) * cps + 1e-6))))
  // One key event per character, for the sound mix.
  const keys = (text, t0, cps) => [...text].map((ch, i) => ({ t: t0 + i / cps, ch }))

  // The cursor: a list of [time, x, y] points, eased between them.
  function cursorAt(points, t) {
    let [, x, y] = points[0]
    for (let i = 1; i < points.length; i++) {
      const [t0, x0, y0] = points[i - 1]
      const [t1, x1, y1] = points[i]
      if (t <= t1) {
        const k = ease(clamp((t - t0) / Math.max(0.001, t1 - t0)))
        return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]
      }
      x = x1
      y = y1
    }
    return [x, y]
  }

  // Draws the cursor, a ring on each click, and a highlight box around one element.
  function overlay(t, { points, clicks, highlights = [], end = 1e9 }) {
    const [x, y] = cursorAt(points, t)
    const cur = $('cur')
    cur.style.left = x - 4 + 'px'
    cur.style.top = y - 2 + 'px'
    cur.style.opacity = t < end ? 1 : 0
    const ring = $('ring')
    let ro = 0
    let rs = 0.6
    for (const c of clicks) {
      const d = t - c
      if (d >= -0.05 && d < 0.45) {
        ro = 1 - clamp(d / 0.45)
        rs = 0.6 + 0.8 * clamp((d + 0.05) / 0.5)
        ring.style.left = x + 'px'
        ring.style.top = y + 'px'
      }
    }
    ring.style.opacity = ro
    ring.style.transform = `translate(-50%,-50%) scale(${rs})`
    const hl = $('hl')
    let ho = 0
    for (const [id, a, b] of highlights) {
      if (t >= a && t < b) {
        const r = $(id).getBoundingClientRect()
        Object.assign(hl.style, { left: r.left - 8 + 'px', top: r.top - 8 + 'px', width: r.width + 16 + 'px', height: r.height + 16 + 'px' })
        ho = fade(t, a) * (1 - fade(t, b - 0.3, 0.3))
      }
    }
    hl.style.opacity = ho
  }

  // Centre of an element, for cursor targets. Measure with the element's view visible.
  function centre(id) {
    const r = $(id).getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }

  return { clamp, fade, ease, $, show, gone, typed, keys, cursorAt, overlay, centre }
})()
