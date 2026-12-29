#!/usr/bin/env node
// DeskPet look tool: check a look file, apply it, undo it, or show the current one. No network, no dependencies.
//   node pet.js check <look.json>
//   node pet.js apply <look.json>     (DeskPet must be closed)
//   node pet.js undo                  (DeskPet must be closed)
//   node pet.js show
// It reads and writes one file only: pet.json in DeskPet's data folder. The rules mirror DeskPet 0.14.0.
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const PARTS = ['torso', 'head', 'ear', 'upperArm', 'foreArm', 'leg', 'tailSegment', 'tailTip', 'phone']
const VOXEL_ROLES = ['fur', 'furHi', 'chest', 'pink', 'nose', 'mouth']
const ROLES = [...VOXEL_ROLES, 'eye', 'pupil']
const GAITS = ['walk', 'hop', 'glide', 'float', 'waddle']
const MOTION = { tempo: [0.5, 2], bounce: [0, 3], tailSway: [0, 3], armSwing: [0, 2.5], sway: [0, 3], hover: [0, 4] }
const MAX = { perPart: 48, total: 160, colours: 40, history: 10 }

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const inRange = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const isVec = (v, lo, hi) => Array.isArray(v) && v.length === 3 && v.every((n) => inRange(n, lo, hi))
const need = (ok, message) => { if (!ok) throw new Error(message) }
function hex(v) {
  if (typeof v !== 'string' || !/^#([0-9a-f]{6}|[0-9a-f]{3})$/i.test(v)) return null
  const h = v.slice(1).toLowerCase()
  return '#' + (h.length === 3 ? [...h].map((c) => c + c).join('') : h)
}

/** Returns a clean look, or throws an Error that says what to fix. */
export function parseLook(raw) {
  need(isObj(raw), 'The look must be a JSON object.')
  const look = { name: 'Custom pet', palette: {}, parts: {}, hide: [], scale: 1 }
  if (raw.name !== undefined) {
    need(typeof raw.name === 'string', '"name" must be a string.')
    look.name = raw.name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40) || look.name
  }
  if (raw.palette !== undefined) {
    need(isObj(raw.palette), '"palette" must be an object.')
    for (const [k, v] of Object.entries(raw.palette)) {
      need(ROLES.includes(k), `Unknown palette colour "${k}". Use: ${ROLES.join(', ')}.`)
      need(hex(v), `Palette colour "${k}" must be a hex colour like "#3fb8a6".`)
      look.palette[k] = hex(v)
    }
  }
  if (raw.scale !== undefined) {
    need(inRange(raw.scale, 0.6, 1.15), '"scale" must be a number from 0.6 to 1.15.')
    look.scale = raw.scale
  }
  if (raw.motion !== undefined) {
    need(isObj(raw.motion), '"motion" must be an object.')
    look.motion = {}
    for (const [k, v] of Object.entries(raw.motion)) {
      if (k === 'gait') need(GAITS.includes(v), `motion.gait must be one of: ${GAITS.join(', ')}.`)
      else {
        need(Object.hasOwn(MOTION, k), `Unknown motion setting "${k}". Use: gait, ${Object.keys(MOTION).join(', ')}.`)
        need(inRange(v, ...MOTION[k]), `motion.${k} must be a number from ${MOTION[k].join(' to ')}.`)
      }
      look.motion[k] = v
    }
  }
  if (raw.hide !== undefined) {
    need(Array.isArray(raw.hide), '"hide" must be a list of part names.')
    for (const p of raw.hide) need(PARTS.includes(p), `Cannot hide "${p}". Parts: ${PARTS.join(', ')}.`)
    look.hide = [...new Set(raw.hide)]
  }
  let total = 0
  const colours = new Set()
  if (raw.parts !== undefined) {
    need(isObj(raw.parts), '"parts" must be an object keyed by part name.')
    for (const [part, edit] of Object.entries(raw.parts)) {
      need(PARTS.includes(part), `Unknown part "${part}". Parts: ${PARTS.join(', ')}.`)
      need(isObj(edit) && Array.isArray(edit.shapes), `Part "${part}" needs a "shapes" list.`)
      need(edit.shapes.length <= MAX.perPart, `Part "${part}" has too many shapes (max ${MAX.perPart}).`)
      const shapes = edit.shapes.map((s, i) => {
        const at = `${part}.shapes[${i}]`
        need(isObj(s), `${at} must be an object.`)
        need(s.kind === 'ellipsoid' || s.kind === 'box', `${at}.kind must be "ellipsoid" or "box".`)
        need(isVec(s.center, -16, 16), `${at}.center must be three numbers between -16 and 16.`)
        need(isVec(s.radii, 0.25, 14), `${at}.radii must be three half-sizes between 0.25 and 14.`)
        const carve = s.carve === true
        let color = 'fur'
        if (!carve || s.color !== undefined) {
          color = VOXEL_ROLES.includes(s.color) ? s.color : hex(s.color)
          need(color, `${at}.color must be one of ${VOXEL_ROLES.join(', ')} or a hex colour.`)
          if (color.startsWith('#')) colours.add(color)
        }
        return { kind: s.kind, center: s.center, radii: s.radii, color, ...(carve ? { carve } : {}) }
      })
      total += shapes.length
      look.parts[part] = { replace: edit.replace === true, shapes }
    }
  }
  need(total <= MAX.total, `Too many shapes in total (${total}; max ${MAX.total}).`)
  need(colours.size <= MAX.colours, `Too many custom colours (${colours.size}; max ${MAX.colours}).`)
  return look
}

function dataFolder() {
  if (process.env.DESKPET_DATA_DIR) return process.env.DESKPET_DATA_DIR
  if (process.platform === 'darwin') return join(homedir(), 'Library', 'Application Support', 'DeskPet')
  if (process.platform === 'win32') return join(process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'), 'DeskPet')
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), '.config'), 'DeskPet')
}

/** true, false, or null when it cannot be checked. */
function isRunning() {
  try {
    if (process.platform === 'win32') return execFileSync('tasklist', ['/FI', 'IMAGENAME eq DeskPet.exe', '/NH'], { encoding: 'utf8' }).includes('DeskPet.exe')
    // on a Mac, match the app's path: a build made from source runs under another process name
    const pattern = process.platform === 'darwin' ? ['-f', 'DeskPet\\.app/Contents/MacOS/'] : ['-ix', 'deskpet']
    execFileSync('pgrep', pattern, { stdio: 'ignore' })
    return true
  } catch (e) {
    return e.status === 1 ? false : null
  }
}

function readState(file) {
  if (!existsSync(file)) return { current: null, history: [] }
  let raw
  try { raw = JSON.parse(readFileSync(file, 'utf8')) } catch { throw new Error(`${file} is not readable JSON. Nothing was changed.`) }
  need(isObj(raw), `${file} is not in the expected format. Nothing was changed.`)
  return { current: raw.current ?? null, history: Array.isArray(raw.history) ? raw.history.slice(-MAX.history) : [] }
}

function writeState(file, state) {
  const tmp = `${file}.tmp`
  writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', { mode: 0o600 })
  renameSync(tmp, file)
  try { chmodSync(file, 0o600) } catch { /* not supported on every file system */ }
}

function main([command, path]) {
  const load = () => {
    need(path, `Usage: node pet.js ${command} <look.json>`)
    const raw = JSON.parse(readFileSync(path, 'utf8'))
    need(isObj(raw) && ['palette', 'parts', 'hide', 'scale', 'motion'].some((k) => k in raw), `${path} has no look in it (palette, parts, hide, scale or motion).`)
    return parseLook(raw)
  }
  if (command === 'check') return console.log(`OK: "${load().name}" is a valid DeskPet look.`)
  const folder = dataFolder()
  const file = join(folder, 'pet.json')
  if (command === 'show') return console.log(JSON.stringify(readState(file).current, null, 2))
  need(command === 'apply' || command === 'undo', 'Usage: node pet.js check|apply <look.json>, or undo, or show')
  const look = command === 'apply' ? load() : null
  need(existsSync(folder), `No DeskPet data folder at ${folder}. Open DeskPet once, then quit it and try again.`)
  const running = isRunning()
  need(running !== true, 'DeskPet is open. Quit it first (right-click the pet, Quit), then run this again.')
  if (running === null) console.error('Could not check whether DeskPet is open. If it is, quit it and run this again.')
  const state = readState(file)
  if (command === 'apply') {
    writeState(file, { current: look, history: [...state.history, state.current].slice(-MAX.history) })
    return console.log(`Applied "${look.name}". Open DeskPet to see it.`)
  }
  need(state.history.length > 0, 'There is no earlier look to go back to.')
  const previous = state.history.pop() ?? null
  writeState(file, { current: previous, history: state.history })
  console.log(`Went back to "${previous?.name ?? 'the default cat'}". Open DeskPet to see it.`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try { main(process.argv.slice(2)) } catch (e) { console.error(e.message); process.exitCode = 1 }
}
