// Renders stage/index.html frame by frame at 3840x2160 (a 1600x900 page at 2.4x) into
// frames/%05d.png, and writes out/events.json (key presses and clicks, for the sound mix).
//   node scripts/render.mjs                     full render, 30 fps
//   node scripts/render.mjs --fps 60
//   node scripts/render.mjs --preview 2,6,11    only these times, into out/preview/
//   node scripts/render.mjs --theme dark
//   node scripts/render.mjs --workers 4         parallel pages (default: CPUs - 2)
//   node scripts/render.mjs --resume            keep frames already rendered
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const arg = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null }
const FPS = Number(arg('--fps') ?? 30)
const preview = arg('--preview')?.split(',').map(Number)
const theme = arg('--theme')
const WORKERS = Number(arg('--workers') ?? Math.max(1, os.availableParallelism() - 2))
const resume = process.argv.includes('--resume')

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2.4 })
const url = 'file://' + path.join(ROOT, 'stage/index.html') + (theme ? `?theme=${theme}` : '')
const res = await page.goto(url)
if (res && !res.ok()) throw new Error(`stage did not load: ${res.status()}`)
const total = await page.evaluate('window.ready')
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true })
const events = await page.evaluate('({ keys: window.KEYS(), clicks: window.CLICKS(), total: window.T.total })')
fs.writeFileSync(path.join(ROOT, 'out/events.json'), JSON.stringify(events))

const dir = path.join(ROOT, preview ? 'out/preview' : 'frames')
if (preview || !resume) fs.rmSync(dir, { recursive: true, force: true })
fs.mkdirSync(dir, { recursive: true })
const times = preview ?? Array.from({ length: Math.ceil(total * FPS) }, (_, i) => i / FPS)
// Every frame is a pure function of time, so pages render interleaved frames in parallel.
async function work(k) {
  // One browser per worker: pages in one browser share its screenshot pipeline and run one at a time.
  const b = k === 0 ? browser : await chromium.launch()
  const p = k === 0 ? page : await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2.4 })
  if (k > 0) { await p.goto(url); await p.evaluate('window.ready') }
  for (let i = k; i < times.length; i += WORKERS) {
    // Preview names sort in time order: t0001200ms.png is 1.2 s.
    const name = preview ? `t${String(Math.round(times[i] * 1000)).padStart(7, '0')}ms.png` : `${String(i).padStart(5, '0')}.png`
    const file = path.join(dir, name)
    if (resume && fs.existsSync(file)) continue
    await p.evaluate(`window.render(${times[i]})`)
    await p.screenshot({ path: file })
    if (!preview && i % 300 === k) console.log(`frame ${i}/${times.length}`)
  }
  if (k > 0) await b.close()
}
await Promise.all(Array.from({ length: Math.min(WORKERS, times.length) }, (_, k) => work(k)))
await browser.close()
fs.writeFileSync(path.join(ROOT, 'out/render.json'), JSON.stringify({ fps: FPS, frames: times.length, total }))
console.log(`done: ${times.length} frames, ${total.toFixed(2)} s`)
