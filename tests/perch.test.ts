import { describe, expect, it } from 'vitest'
import { pickPerch, type PerchWorld } from '../src/services/screen/perch'
import { bodyAt, boxOverlaps, type Box } from '../src/shared/perimeter'

const S = 100
const AREA: Box = { x: 0, y: 30, w: 1600, h: 1000 }
/** A window with room to spare on the desktop around it. */
const FRONT: Box = { x: 300, y: 200, w: 700, h: 500 }
/** A window filling the whole work area: nothing bare is left. */
const FULL: Box = { ...AREA }

const world = (over: Partial<PerchWorld> = {}): PerchWorld => ({ area: AREA, windows: [FRONT], front: FRONT, size: S, ...over })

const body = (p: { x: number; y: number }) => bodyAt(p, S)
const coversNoWindow = (p: { x: number; y: number }, w: PerchWorld) => !w.windows.some((win) => boxOverlaps(body(p), win))

describe('pickPerch: bare desktop is always preferred', () => {
  it('finds a clear spot beside the window rather than on it', () => {
    const w = world()
    const perch = pickPerch(w)
    expect(perch).not.toBeNull()
    expect(perch!.kind).toBe('clear')
    expect(coversNoWindow(perch!, w)).toBe(true)
  })

  it('settles near the window it belongs to, not in a far corner', () => {
    const perch = pickPerch(world())!
    // within a pet's width or so of the window it is perching beside
    const gap = Math.min(
      Math.abs(perch.x + S - FRONT.x),
      Math.abs(perch.x - (FRONT.x + FRONT.w)),
      Math.abs(perch.y + S - FRONT.y),
      Math.abs(perch.y - (FRONT.y + FRONT.h))
    )
    expect(gap).toBeLessThanOrEqual(S)
  })

  it('stays inside the work area', () => {
    const perch = pickPerch(world())!
    const b = body(perch)
    expect(b.x).toBeGreaterThanOrEqual(AREA.x - 1)
    expect(b.y).toBeGreaterThanOrEqual(AREA.y - 1)
    expect(b.x + b.w).toBeLessThanOrEqual(AREA.x + AREA.w + 1)
    expect(b.y + b.h).toBeLessThanOrEqual(AREA.y + AREA.h + 1)
  })
})

describe('pickPerch: on a window, when there is no bare desktop', () => {
  it('takes the bottom-right corner of a maximised window', () => {
    const perch = pickPerch(world({ windows: [FULL], front: FULL }))
    expect(perch).not.toBeNull()
    expect(perch!.kind).toBe('on')
    expect(perch!.why).toContain('bottom-right')
    // low and to the right
    expect(perch!.x).toBeGreaterThan(FULL.x + FULL.w / 2)
    expect(perch!.y).toBeGreaterThan(FULL.y + FULL.h / 2)
  })

  it('moves to the other bottom corner when the highlight is bottom-right', () => {
    const avoid: Box = { x: 1200, y: 800, w: 350, h: 180 }
    const perch = pickPerch(world({ windows: [FULL], front: FULL, avoid }))!
    expect(perch.kind).toBe('on')
    expect(perch.why).toContain('bottom-left')
    expect(boxOverlaps(body(perch), avoid)).toBe(false)
  })

  it('prefers the bottom of a window to its top (toolbars and tabs live up there)', () => {
    const perch = pickPerch(world({ windows: [FULL], front: FULL }))!
    expect(perch.y).toBeGreaterThan(FULL.y + FULL.h / 2)
  })

  it('uses the largest window when the frontmost one is unknown', () => {
    const small: Box = { x: 0, y: 30, w: 200, h: 200 }
    const perch = pickPerch({ area: AREA, windows: [small, FULL], front: null, size: S })!
    expect(perch.kind).toBe('on')
    expect(perch.x).toBeGreaterThan(FULL.x + FULL.w / 2)
  })
})

describe('pickPerch: what it refuses to cover', () => {
  it('never covers the highlight, and keeps a margin from it', () => {
    const avoid: Box = { x: 700, y: 500, w: 300, h: 120 }
    const perch = pickPerch(world({ avoid }))!
    expect(boxOverlaps(body(perch), avoid)).toBe(false)
    const margin: Box = { x: avoid.x - S * 0.5, y: avoid.y - S * 0.5, w: avoid.w + S, h: avoid.h + S }
    expect(boxOverlaps(body(perch), margin)).toBe(false)
  })

  it('never stands on a desktop icon', () => {
    // leave only a narrow strip of bare desktop, and cover part of it with icons
    const strip: Box = { x: 0, y: 30, w: 1600, h: 860 }
    const icons: Box[] = [
      { x: 0, y: 890, w: 800, h: 140 },
      { x: 900, y: 890, w: 700, h: 140 }
    ]
    const perch = pickPerch({ area: AREA, windows: [strip], front: strip, obstacles: icons, size: S })
    expect(perch).not.toBeNull()
    for (const icon of icons) expect(boxOverlaps(body(perch!), icon)).toBe(false)
  })

  it('gives up (null) when the highlight leaves nowhere to stand, so he stays put and sits still', () => {
    // a full-screen window whose every candidate corner is inside the highlight
    const perch = pickPerch({ area: AREA, windows: [FULL], front: FULL, avoid: { ...AREA }, size: S })
    expect(perch).toBeNull()
  })
})

describe('pickPerch: stickiness', () => {
  it('leaves him where he is when his spot is already out of the way', () => {
    const w = world()
    const here = pickPerch(w)!
    // another clear spot, a little further from the window, should not pull him off a good one
    const other = { x: here.x, y: here.y }
    const again = pickPerch(w, other)!
    expect({ x: again.x, y: again.y }).toEqual(other)
    expect(again.why).toContain('already out of the way')
  })

  it('moves him when where he stands has become covered', () => {
    const w = world()
    const onTopOfTheWindow = { x: FRONT.x + 100, y: FRONT.y + 100 }
    const perch = pickPerch(w, onTopOfTheWindow)!
    expect(perch.kind).toBe('clear')
    expect({ x: perch.x, y: perch.y }).not.toEqual(onTopOfTheWindow)
  })

  it('moves him off a spot that the highlight has grown over', () => {
    const w = world({ windows: [FULL], front: FULL })
    const corner = pickPerch(w)!
    const covered = pickPerch({ ...w, avoid: { x: corner.x - 20, y: corner.y - 20, w: 300, h: 200 } })!
    expect({ x: covered.x, y: covered.y }).not.toEqual({ x: corner.x, y: corner.y })
  })
})
