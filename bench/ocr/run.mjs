// Runs every engine against the same fictional photos in headless Chromium and writes
// results/results.json and results/summary.md.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const engines = process.argv.slice(2).length ? process.argv.slice(2) : ['tesseract', 'tesseract-clean', 'paddle-v6-tiny', 'own-v6-tiny', 'own-v5-mobile', 'own-v6-small']
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 4180, strictPort: true, hmr: false, watch: null }, logLevel: 'error' })
await server.listen()
const origin = 'http://localhost:4180'
const browser = await chromium.launch()
const outside = new Set()
const problems = []
const runs = []

async function page() {
  const context = await browser.newContext()
  const tab = await context.newPage()
  tab.on('request', request => { if (!request.url().startsWith(origin) && !request.url().startsWith('blob:') && !request.url().startsWith('data:')) outside.add(request.url()) })
  tab.on('console', message => {
    // ONNX Runtime logs unused-initializer warnings from the converted models as errors.
    if (message.type() === 'error' && !message.text().includes('W:onnxruntime')) problems.push(message.text())
    if (message.text().startsWith('bench ')) console.log(message.text())
  })
  tab.on('pageerror', error => problems.push(String(error)))
  await tab.goto(origin)
  await tab.waitForFunction(() => 'bench' in window)
  return { context, tab }
}

// Each engine's results are saved as soon as it finishes, so an interrupted comparison
// resumes where it stopped. Delete results/raw/ to start over.
mkdirSync('results/raw', { recursive: true })
async function cached(file, produce) {
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const value = await produce()
  writeFileSync(file, JSON.stringify(value))
  return value
}

for (const name of engines) {
  runs.push(await cached(`results/raw/${name}.json`, async () => {
    const { context, tab } = await page()
    console.log(`running ${name}`)
    const run = await tab.evaluate(name => window.bench.run(name), name)
    await context.close()
    return run
  }))
}

// Phone-like timing: Chromium's CPU throttle on a small subset, one thread, like a page
// without cross-origin isolation.
const throttled = []
for (const name of engines) {
  throttled.push(await cached(`results/raw/${name}.throttled.json`, async () => {
    const { context, tab } = await page()
    const cdp = await context.newCDPSession(tab)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    console.log(`throttled ${name}`)
    const run = await tab.evaluate(name => window.bench.run(name, { labels: ['cream', 'conditioner'], conditions: ['clean', 'curved'] }), name)
    await context.close()
    return run
  }))
}
await browser.close()
await server.close()

const percent = value => `${Math.round(value * 100)}%`
const median = values => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] }
const lines = ['| Engine | Exact names | Near names | Character error | Median time | Start-up |', '| --- | --- | --- | --- | --- | --- |']
for (const run of runs) {
  const total = run.results.reduce((sum, r) => sum + r.total, 0)
  const exact = run.results.reduce((sum, r) => sum + r.exact, 0)
  const near = run.results.reduce((sum, r) => sum + r.near, 0)
  const cer = run.results.reduce((sum, r) => sum + r.cer, 0) / run.results.length
  lines.push(`| ${run.name} | ${percent(exact / total)} | ${percent(near / total)} | ${percent(cer)} | ${median(run.results.map(r => r.ms))} ms | ${run.initMs} ms |`)
}
const conditions = [...new Set(runs[0].results.map(r => r.condition))]
lines.push('', `| Exact names by condition | ${runs.map(run => run.name).join(' | ')} |`, `| --- |${runs.map(() => ' --- |').join('')}`)
for (const condition of conditions) {
  const cells = runs.map(run => {
    const rows = run.results.filter(r => r.condition === condition)
    return percent(rows.reduce((s, r) => s + r.exact, 0) / rows.reduce((s, r) => s + r.total, 0))
  })
  lines.push(`| ${condition} | ${cells.join(' | ')} |`)
}
lines.push('', '| 4x CPU throttle, median time | Start-up |', '| --- | --- |')
for (const run of throttled) lines.push(`| ${run.name}: ${median(run.results.map(r => r.ms))} ms | ${run.initMs} ms |`)
// How well a name's lowest character confidence separates misread names from correct
// ones. The app marks names below its CHECK_BELOW value for the person to check.
for (const run of runs.filter(run => run.results.some(r => r.names))) {
  const names = run.results.flatMap(r => r.names ?? [])
  const wrong = names.filter(name => !name.correct)
  const right = names.filter(name => name.correct)
  lines.push('', `| ${run.name}: mark names below | Misread names marked | Correct names marked |`, '| --- | --- | --- |')
  for (const limit of [0.5, 0.7, 0.8, 0.85, 0.9, 0.95]) {
    const share = list => percent(list.filter(name => name.confidence < limit).length / list.length)
    lines.push(`| ${limit} | ${share(wrong)} of ${wrong.length} | ${share(right)} of ${right.length} |`)
  }
}
lines.push('', `Requests to other origins: ${outside.size ? [...outside].join(', ') : 'none'}`)
lines.push(`Page errors: ${problems.length ? [...new Set(problems.map(problem => problem.slice(0, 90) + '…'))].join(' / ') : 'none'}`)

mkdirSync('results', { recursive: true })
writeFileSync('results/results.json', JSON.stringify({ runs, throttled }, null, 2))
writeFileSync('results/summary.md', lines.join('\n') + '\n')
console.log(lines.join('\n'))
