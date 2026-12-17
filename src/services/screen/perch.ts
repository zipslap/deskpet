import { bodyAt, boxOverlaps, type Box, type Point } from '../../shared/perimeter'

/**
 * Where to put the pet so he is least in the way.
 *
 * Pure geometry over the window list: no pixels are read to decide this. Two kinds of spot, in order of preference:
 *
 *   'clear' - bare desktop beside the window you are working in. Covers nothing at all, so it is always preferred.
 *   'on'    - the least precious corner of that window, when there is no bare desktop left (a maximised window, a
 *             full-screen app). Corners are tried in a fixed order: the bottom corners first, because the top of almost
 *             every window is toolbars, tabs and menus that get clicked constantly, and the middle is the content itself.
 *
 * Anything he would cover that matters is rejected outright rather than scored: what you have highlighted (plus a margin, so
 * he does not even crowd it), the desktop icons, and anything outside the work area. If every candidate is rejected, this
 * returns null and the caller leaves him exactly where he is - standing still is better than sitting on your work.
 */
export interface PerchWorld {
  /** The display's work area (no menu bar, no Dock). */
  area: Box
  /** Every visible app window on that display, any order. */
  windows: Box[]
  /** The window you are working in, if it is known. Perching happens around this one. */
  front: Box | null
  /** Desktop icons: never stood on. */
  obstacles?: Box[]
  /** What you have highlighted: never covered, never crowded. */
  avoid?: Box | null
  /** Pet window size. */
  size: number
}

export type PerchKind = 'clear' | 'on'

export interface Perch {
  /** The pet window's top-left corner. */
  x: number
  y: number
  kind: PerchKind
  /** Plain words for the log and the pet's tooltip. */
  why: string
}

export interface PerchOptions {
  /** Grid step for bare-desktop candidates, in DIPs. */
  step?: number
  /** Gap kept between his body and a window's own edge when he sits on it. */
  inset?: number
  /** He stays where he is while his current spot scores within this factor of the best one (stops him twitching). */
  stickiness?: number
}

/** How much clear space to keep around a highlight, as a fraction of the pet's size. */
const AVOID_MARGIN = 0.5

const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + by * 2, h: b.h + by * 2 })
const inside = (b: Box, a: Box): boolean => b.x >= a.x - 1 && b.y >= a.y - 1 && b.x + b.w <= a.x + a.w + 1 && b.y + b.h <= a.y + a.h + 1
const centre = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })

/** Shortest distance from a point to a box (0 inside it). */
function distanceTo(p: Point, b: Box): number {
  const dx = Math.max(b.x - p.x, 0, p.x - (b.x + b.w))
  const dy = Math.max(b.y - p.y, 0, p.y - (b.y + b.h))
  return Math.hypot(dx, dy)
}

/** Hard rules that no spot may break, whatever it scores. */
function allowed(p: Point, world: PerchWorld): boolean {
  const body = bodyAt(p, world.size)
  if (!inside(body, world.area)) return false
  if (world.avoid && boxOverlaps(body, grow(world.avoid, world.size * AVOID_MARGIN))) return false
  return !(world.obstacles ?? []).some((o) => boxOverlaps(body, o))
}

/** A spot on bare desktop: breaks no hard rule and is under no window at all. */
function isClear(p: Point, world: PerchWorld): boolean {
  if (!allowed(p, world)) return false
  const body = bodyAt(p, world.size)
  return !world.windows.some((w) => boxOverlaps(body, w))
}

/**
 * Bare desktop, as close to the window you are working in as possible (so he stays at hand rather than wandering off to
 * the far corner), preferring to sit low rather than high.
 */
function bestClear(world: PerchWorld, step: number): Perch | null {
  const a = world.area
  const target = world.front ?? a
  let best: { p: Point; score: number } | null = null
  for (let y = a.y; y <= a.y + a.h - world.size; y += step) {
    for (let x = a.x; x <= a.x + a.w - world.size; x += step) {
      const p = { x, y }
      if (!isClear(p, world)) continue
      // nearness to the front window dominates; height is only a tie-break, so he settles low on an empty desktop
      const score = distanceTo(centre(bodyAt(p, world.size)), target) + (a.y + a.h - y) * 0.05
      if (!best || score < best.score) best = { p, score }
    }
  }
  return best ? { x: best.p.x, y: best.p.y, kind: 'clear', why: 'on the bare desktop, covering nothing' } : null
}

/** Named anchors inside a window, least precious first. */
function anchorsIn(win: Box, size: number, inset: number): Array<{ p: Point; name: string }> {
  const right = win.x + win.w - size - inset
  const left = win.x + inset
  const bottom = win.y + win.h - size - inset
  const top = win.y + inset
  const midX = win.x + win.w / 2 - size / 2
  return [
    { p: { x: right, y: bottom }, name: 'bottom-right corner' },
    { p: { x: left, y: bottom }, name: 'bottom-left corner' },
    { p: { x: midX, y: bottom }, name: 'bottom edge' },
    { p: { x: right, y: top }, name: 'top-right corner' },
    { p: { x: left, y: top }, name: 'top-left corner' },
    { p: { x: right, y: win.y + win.h / 2 - size / 2 }, name: 'right edge' },
    { p: { x: left, y: win.y + win.h / 2 - size / 2 }, name: 'left edge' }
  ]
}

/** The least precious corner of the window you are working in (or of the largest one, if the front is not known). */
function bestOnWindow(world: PerchWorld, inset: number): Perch | null {
  const win = world.front ?? [...world.windows].sort((a, b) => b.w * b.h - a.w * a.h)[0]
  if (!win) return null
  for (const { p, name } of anchorsIn(win, world.size, inset)) {
    if (allowed(p, world)) return { x: Math.round(p.x), y: Math.round(p.y), kind: 'on', why: `in the ${name} of the window, clear of what you highlighted` }
  }
  return null
}

/**
 * The spot to put him in, or null if there is nowhere that does not get in the way (he should then stay put and sit still).
 * `from` is where he is now: a spot that is still good enough wins, so he does not shuffle about on every check.
 */
export function pickPerch(world: PerchWorld, from?: Point | null, opts: PerchOptions = {}): Perch | null {
  const step = Math.max(8, Math.round(opts.step ?? world.size / 2))
  const inset = opts.inset ?? 8
  const stickiness = opts.stickiness ?? 1.35

  const best = bestClear(world, step) ?? bestOnWindow(world, inset)
  if (!best || !from) return best

  // He is already somewhere that breaks no rule and is no worse in kind: leave him there.
  const staying = isClear(from, world) ? 'clear' : allowed(from, world) ? 'on' : null
  if (staying === null) return best
  if (staying === 'clear' && best.kind === 'clear') {
    const target = world.front ?? world.area
    const here = distanceTo(centre(bodyAt(from, world.size)), target)
    const there = distanceTo(centre(bodyAt({ x: best.x, y: best.y }, world.size)), target)
    if (here <= Math.max(there * stickiness, there + world.size)) return { x: Math.round(from.x), y: Math.round(from.y), kind: 'clear', why: 'already out of the way' }
  } else if (staying === 'on' && best.kind === 'on') {
    return { x: Math.round(from.x), y: Math.round(from.y), kind: 'on', why: 'already out of the way' }
  }
  return best
}
