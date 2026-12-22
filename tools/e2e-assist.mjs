// End-to-end test of the help button: what you have highlighted is read, sent with a screenshot, and answered in the
// balloon beside the pet. Drives the real app (both renderers) with a fake window/selection helper and a fake capturer,
// so nothing is really read from the screen and nothing leaves the machine.
//   npm run e2e:assist
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (process.platform !== 'darwin') {
  console.log('e2e:assist needs the macOS window helper; skipped on this system.')
  process.exit(0)
}

const PORT = await new Promise((resolve, reject) => {
  const srv = createServer()
  srv.once('error', reject)
  srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)) })
})
const userData = mkdtempSync(join(tmpdir(), 'pet-assist-'))
const windowsFile = join(userData, 'windows.json')
const selectionFile = join(userData, 'selection.json')

const DISPLAY = { x: 0, y: 0, w: 1710, h: 1112, main: true }
const FRONT = { id: 1, owner: 'Google Chrome', bundleId: 'com.google.Chrome', pid: 4242, x: 200, y: 120, w: 900, h: 700 }
writeFileSync(windowsFile, JSON.stringify({ frontmost: { name: 'Google Chrome', bundleId: 'com.google.Chrome', pid: 4242 }, windows: [FRONT], displays: [DISPLAY] }))

const setSelection = (over = {}) =>
  writeFileSync(selectionFile, JSON.stringify({
    trusted: true,
    app: { name: 'Google Chrome', bundleId: 'com.google.Chrome', pid: 4242 },
    text: '',
    truncated: false,
    rect: null,
    role: 'AXWebArea',
    ...over
  }))
setSelection()

const lines = []
let failures = 0
const t0 = Date.now()
const ok = (cond, name, detail = '') => {
  if (!cond) failures++
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : detail ? `  -> ${detail}` : ''}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function waitFor(fn, ms = 8000, step = 60) {
  const end = Date.now() + ms
  for (;;) {
    let v = null
    try { v = await fn() } catch {}
    if (v) return v
    if (Date.now() > end) return null
    await sleep(step)
  }
}

const bin = join(process.cwd(), 'node_modules', '.bin', 'electron-vite')
const app = spawn(bin, ['preview'], {
  env: {
    ...process.env,
    PET_E2E: '1', PET_DEBUG: '1', PET_USER_DATA: userData, PET_E2E_PORT: String(PORT),
    PET_SLEEP_AFTER_MS: '600000', PET_REST: '0', PET_VOICE_LIVE: '0', PET_CHAT_TIMEOUT_MS: '6000',
    PET_WINDOW_HELPER: join(process.cwd(), 'tools', 'fake-window-helper.mjs'),
    PET_FAKE_WINDOWS_FILE: windowsFile,
    PET_FAKE_SELECTION_FILE: selectionFile,
    PET_FAKE_CAPTURE: '1',
    PET_SCREEN_PERMISSION: 'granted',
    PET_SAY_BIN: join(process.cwd(), 'tools', 'fake-say.mjs'),
    PET_FAKE_SAY_LOG: join(userData, 'say.log')
  },
  stdio: ['ignore', 'pipe', 'pipe']
})
let stderr = ''
app.stderr.on('data', (d) => (stderr += d))
let buf = ''
app.stdout.on('data', (d) => {
  buf += d
  let i
  while ((i = buf.indexOf('\n')) >= 0) {
    const l = buf.slice(0, i).trim()
    buf = buf.slice(i + 1)
    if (l.startsWith('{')) try { lines.push(JSON.parse(l)) } catch {}
  }
})
const exited = new Promise((r) => app.on('exit', (code, sig) => r({ code, sig })))
const events = (name) => lines.filter((l) => l.event === name)

async function targets() {
  try { return await (await fetch(`http://127.0.0.1:${PORT}/json`)).json() } catch { return [] }
}
class Page {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); const p = this.pending.get(d.id); if (p) { this.pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result) } } }
  static async open(t) {
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
    return new Page(ws)
  }
  send(method, params = {}) { return new Promise((res, rej) => { const id = ++this.id; const timer = setTimeout(() => { this.pending.delete(id); rej(new Error(`${method} timed out`)) }, 10000); this.pending.set(id, { res: (v) => { clearTimeout(timer); res(v) }, rej: (e) => { clearTimeout(timer); rej(e) } }); this.ws.send(JSON.stringify({ id, method, params })) }) }
  async eval(expr) { const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value }
  async mouse(type, x, y) { await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }) }
  async click(x, y) { await this.mouse('mouseMoved', x, y); await this.mouse('mousePressed', x, y); await this.mouse('mouseReleased', x, y) }
  close() { this.ws.close() }
}
const findTarget = async (title) => (await targets()).find((t) => t.type === 'page' && t.title === title)
const bubbleText = async () => {
  const t = await findTarget('What your pet found')
  if (!t) return null
  const p = await Page.open(t)
  try {
    return await p.eval(`JSON.stringify({ body: document.getElementById('body').textContent, note: document.getElementById('note').textContent, phase: document.body.dataset.phase })`)
  } finally { p.close() }
}

let pet
try {
  console.log(`platform ${process.platform} ${process.arch}, node ${process.version}`)
  const petTarget = await waitFor(() => findTarget('Desktop pet'), 40000, 250)
  ok(!!petTarget, 'pet window loads')
  if (!petTarget) throw new Error('pet page never appeared; stderr:\n' + stderr.slice(-2000))
  pet = await Page.open(petTarget)

  // ---- the button appears, and lights up only when something is highlighted ----
  ok(!!(await waitFor(() => pet.eval(`!!document.getElementById('help')`), 5000)), 'the pet has a help button')
  const readyBefore = await pet.eval(`document.getElementById('help').dataset.ready`)
  ok(readyBefore !== '1', 'it is not lit while nothing is highlighted', String(readyBefore))

  setSelection({ text: 'heteroscedasticity', rect: { x: 300, y: 400, w: 220, h: 20 } })
  ok(!!(await waitFor(() => pet.eval(`document.getElementById('help').dataset.ready === '1' && !document.getElementById('help').hidden`), 9000)), 'it lights up when something is highlighted')

  // ---- pressing it reads the highlight, attaches a screenshot and answers in the balloon ----
  await pet.eval(`document.getElementById('help').click()`)
  const shown = await waitFor(bubbleText, 20000)
  ok(!!shown, 'a balloon appears beside him')
  const noted = await waitFor(async () => {
    const s = await bubbleText()
    return s && JSON.parse(s).note ? JSON.parse(s).note : null
  }, 10000)
  ok(/read 18 characters you highlighted in Google Chrome/.test(noted ?? ''), 'the balloon says exactly what was read', String(noted))
  ok(/took a screenshot/.test(noted ?? ''), 'and that a screenshot went with it', String(noted))
  ok(!!(await waitFor(async () => {
    const s = await bubbleText()
    return s && JSON.parse(s).phase === 'done'
  }, 20000)), 'the answer finishes')
  const done = JSON.parse(await bubbleText())
  ok(/heteroscedasticity/.test(done.body), 'the answer is about what was highlighted', done.body.slice(0, 120))

  const sent = events('assist')[0]
  ok(sent?.chars === 18 && sent?.screenshot === true && sent?.automatic === false, 'it went out as one deliberate, screenshot-bearing request', JSON.stringify(sent))

  // ---- the exclusion list wins over the help button ----
  setSelection({ text: 'hunter2', app: { name: '1Password', bundleId: 'com.1password.1password', pid: 77 } })
  await sleep(400)
  await pet.eval(`document.getElementById('help').click()`)
  ok(!!(await waitFor(async () => {
    const s = await bubbleText()
    return s && /1Password/.test(JSON.parse(s).body) && /exclusion list/.test(JSON.parse(s).body)
  }, 15000)), 'nothing is read out of an app on the exclusion list')
  ok(events('assist').length === 1, 'and no request was sent for it', String(events('assist').length))

  // ---- he perches out of the way rather than wandering over the window ----
  const perches = events('perch')
  ok(perches.length > 0, 'he looks for a spot out of the way of what you are working in', String(perches.length))
  ok(perches.some((p) => p.kind === 'clear' || p.kind === 'on'), 'and finds one', JSON.stringify(perches.at(-1)))

  // ---- the transcript keeps a record of what was shared ----
  const point = (await pet.eval(`window.__cat3d ? window.__cat3d.bodyPoint() : null`)) || [50, 50]
  await pet.click(point[0], point[1])
  const ct = await waitFor(() => findTarget('Chat'), 8000)
  if (ct) {
    const chat = await Page.open(ct)
    const read = () => chat.eval(`[...document.querySelectorAll('#log li')].map(li => li.className + '|' + li.textContent).join('\\n')`)
    const log = (await waitFor(async () => (await read()) || null, 8000)) ?? ''
    ok(/Help button: read 18 characters you highlighted/.test(log), 'the transcript records what was shared', JSON.stringify(log).slice(0, 300))
    chat.close()
  } else ok(false, 'the chat panel opens to show the transcript')
  ok(!existsSync(join(userData, 'say.log')), 'spoken replies are off by default: the help bubble was text only, no speech was generated')
} catch (err) {
  failures++
  console.log(`FAIL  threw: ${err.message}`)
  console.log('--- stderr (tail) ---\n' + stderr.slice(-2000))
} finally {
  pet?.close()
  app.kill('SIGTERM')
  await Promise.race([exited, sleep(5000)])
  try { rmSync(userData, { recursive: true, force: true }) } catch {}
}

const secs = ((Date.now() - t0) / 1000).toFixed(1)
console.log(failures === 0 ? `\nALL PASSED in ${secs}s` : `\n${failures} FAILED in ${secs}s`)
process.exit(failures === 0 ? 0 : 1)
