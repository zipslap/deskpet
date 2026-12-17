import { describe, expect, it } from 'vitest'
import {
  EMPTY_SELECTION,
  MAX_SELECTION_CHARS,
  hasText,
  parseSelection,
  readSelectionSafely,
  usableRect,
  type Selection,
  type SelectionSource
} from '../src/services/screen/selection'

const DISPLAY = { x: 0, y: 0, w: 1600, h: 1000 }
const raw = (over: Record<string, unknown> = {}) => ({
  trusted: true,
  app: { name: 'Google Chrome', bundleId: 'com.google.Chrome', pid: 42 },
  text: 'heteroscedasticity',
  truncated: false,
  rect: { x: 300, y: 400, w: 220, h: 20 },
  role: 'AXWebArea',
  ...over
})

/** A selection source that answers with whatever it is given, and records how it was called. */
function fakeSource(answer: unknown): SelectionSource & { calls: Array<{ maxChars: number; retry: boolean }> } {
  const calls: Array<{ maxChars: number; retry: boolean }> = []
  return {
    calls,
    async read(maxChars: number, retry = false) {
      calls.push({ maxChars, retry })
      return parseSelection(answer)
    },
    async trusted() {
      return true
    },
    async prompt() {
      return true
    }
  }
}

describe('parseSelection', () => {
  it('reads a well-formed reply', () => {
    expect(parseSelection(raw())).toEqual<Selection>({
      trusted: true,
      app: { name: 'Google Chrome', bundleId: 'com.google.Chrome', pid: 42 },
      text: 'heteroscedasticity',
      truncated: false,
      rect: { x: 300, y: 400, w: 220, h: 20 },
      role: 'AXWebArea'
    })
  })

  it('rejects anything that is not a reply', () => {
    for (const bad of [null, undefined, 42, 'ok', [], {}, { trusted: 'yes' }]) expect(parseSelection(bad)).toBeNull()
  })

  it('accepts a reply with nothing highlighted', () => {
    const s = parseSelection(raw({ text: '', rect: null }))!
    expect(s.text).toBe('')
    expect(s.rect).toBeNull()
    expect(hasText(s)).toBe(false)
  })

  it('drops a rectangle that is not a rectangle', () => {
    for (const bad of [{ x: 1, y: 2, w: 0, h: 10 }, { x: 1, y: 2, w: -5, h: 10 }, { x: 'a', y: 2, w: 3, h: 4 }, 'nope', null]) {
      expect(parseSelection(raw({ rect: bad }))!.rect).toBeNull()
    }
  })

  it('caps very long text and says that it did', () => {
    const s = parseSelection(raw({ text: 'x'.repeat(MAX_SELECTION_CHARS + 500), truncated: false }))!
    expect(s.text).toHaveLength(MAX_SELECTION_CHARS)
    expect(s.truncated).toBe(true)
  })

  it('keeps the app missing rather than inventing one', () => {
    expect(parseSelection(raw({ app: null }))!.app).toBeNull()
    expect(parseSelection(raw({ app: { name: 'x' } }))!.app).toBeNull() // no pid
  })

  it('carries "not granted" through', () => {
    const s = parseSelection({ trusted: false, text: '', truncated: false, rect: null, role: '', app: null })!
    expect(s.trusted).toBe(false)
    expect(hasText(s)).toBe(false)
  })
})

describe('hasText', () => {
  it.each([
    ['word', true],
    ['  ', false],
    ['', false],
    ['\n\t', false]
  ])('%j -> %s', (text, expected) => expect(hasText({ ...EMPTY_SELECTION, text })).toBe(expected))
  it('null is not text', () => expect(hasText(null)).toBe(false))
})

describe('usableRect', () => {
  it('keeps a normal highlight', () => {
    expect(usableRect({ x: 300, y: 400, w: 220, h: 20 }, DISPLAY)).toEqual({ x: 300, y: 400, w: 220, h: 20 })
  })

  it('clips one that hangs off the display', () => {
    expect(usableRect({ x: -50, y: 900, w: 300, h: 300 }, DISPLAY)).toEqual({ x: 0, y: 900, w: 250, h: 100 })
  })

  it('drops one that is entirely off the display', () => {
    expect(usableRect({ x: 2000, y: 50, w: 100, h: 20 }, DISPLAY)).toBeNull()
  })

  it('drops a select-all that reports the whole text view, taller than the screen', () => {
    // what Terminal really answers for Cmd+A: the entire scrollback, starting above the top of the screen
    expect(usableRect({ x: 10, y: -926, w: 1673, h: 2016 }, DISPLAY)).toBeNull()
  })

  it('drops anything covering more than the given fraction of the display', () => {
    expect(usableRect({ x: 0, y: 0, w: 1600, h: 700 }, DISPLAY)).toBeNull() // 70%
    expect(usableRect({ x: 0, y: 0, w: 1600, h: 400 }, DISPLAY)).not.toBeNull() // 40%
    expect(usableRect({ x: 0, y: 0, w: 1600, h: 700 }, DISPLAY, 0.8)).not.toBeNull()
  })

  it('has nothing to do without a rectangle', () => {
    expect(usableRect(null, DISPLAY)).toBeNull()
  })
})

describe('readSelectionSafely', () => {
  const excludes = ['1Password', 'com.bitwarden.desktop']

  it('passes an ordinary app through', async () => {
    const { selection, blockedBy } = await readSelectionSafely(fakeSource(raw()), excludes, 4000)
    expect(blockedBy).toBeNull()
    expect(selection!.text).toBe('heteroscedasticity')
  })

  it('reads nothing from an excluded app, and says which one', async () => {
    const answer = raw({ app: { name: '1Password', bundleId: 'com.agilebits.onepassword', pid: 9 }, text: 'hunter2' })
    const { selection, blockedBy } = await readSelectionSafely(fakeSource(answer), excludes, 4000)
    expect(blockedBy).toBe('1Password')
    expect(selection!.text).toBe('')
    expect(selection!.rect).toBeNull()
  })

  it('matches an excluded app by bundle id too', async () => {
    const answer = raw({ app: { name: 'Bitwarden', bundleId: 'com.bitwarden.desktop', pid: 9 }, text: 'secret' })
    const { blockedBy, selection } = await readSelectionSafely(fakeSource(answer), excludes, 4000)
    expect(blockedBy).toBe('Bitwarden')
    expect(selection!.text).toBe('')
  })

  it('passes the cap and the retry flag down', async () => {
    const src = fakeSource(raw())
    await readSelectionSafely(src, excludes, 1234, true)
    expect(src.calls).toEqual([{ maxChars: 1234, retry: true }])
  })

  it('reports nothing readable as nothing readable', async () => {
    const { selection, blockedBy } = await readSelectionSafely(fakeSource('garbage'), excludes, 4000)
    expect(selection).toBeNull()
    expect(blockedBy).toBeNull()
  })
})
