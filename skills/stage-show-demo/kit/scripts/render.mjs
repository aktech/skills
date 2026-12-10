// Renders stage/index.html frame by frame at 3840x2160 (a 1600x900 page at 2.4x) into
// frames/%05d.png, and writes out/events.json (key presses and clicks, for the sound mix).
//   node scripts/render.mjs                     full render, 30 fps
//   node scripts/render.mjs --fps 60
//   node scripts/render.mjs --preview 2,6,11    only these times, into out/preview/
//   node scripts/render.mjs --theme dark
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null }
const FPS = Number(arg('--fps') ?? 30)
const preview = arg('--preview')?.split(',').map(Number)
const theme = arg('--theme')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2.4 })
const res = await page.goto('file://' + path.join(ROOT, 'stage/index.html') + (theme ? `?theme=${theme}` : ''))
if (res && !res.ok()) throw new Error(`stage did not load: ${res.status()}`)
const total = await page.evaluate('window.ready')
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true })
const events = await page.evaluate('({ keys: window.KEYS(), clicks: window.CLICKS(), total: window.T.total })')
fs.writeFileSync(path.join(ROOT, 'out/events.json'), JSON.stringify(events))

const dir = path.join(ROOT, preview ? 'out/preview' : 'frames')
fs.rmSync(dir, { recursive: true, force: true })
fs.mkdirSync(dir, { recursive: true })
const times = preview ?? Array.from({ length: Math.ceil(total * FPS) }, (_, i) => i / FPS)
for (let i = 0; i < times.length; i++) {
  await page.evaluate(`window.render(${times[i]})`)
  // Preview names sort in time order: t0001200ms.png is 1.2 s.
  const name = preview ? `t${String(Math.round(times[i] * 1000)).padStart(7, '0')}ms.png` : `${String(i).padStart(5, '0')}.png`
  await page.screenshot({ path: path.join(dir, name) })
  if (!preview && i % 150 === 0) console.log(`frame ${i}/${times.length}`)
}
await browser.close()
fs.writeFileSync(path.join(ROOT, 'out/render.json'), JSON.stringify({ fps: FPS, frames: times.length, total }))
console.log(`done: ${times.length} frames, ${total.toFixed(2)} s`)
