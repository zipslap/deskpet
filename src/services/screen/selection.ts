import type { Rect } from './rules'
import { isExcluded } from './rules'
import { runHelper } from './windows'

/**
 * What the user has highlighted, read through the macOS Accessibility API by the Swift helper.
 *
 * The *only* thing read is the selection itself: never the rest of the document, never the window title, never the keystrokes.
 * An app that does not report its selection simply yields `text: ''`, and the caller falls back to looking at a screenshot.
 * Reading is refused outright for any app on the user's exclusion list (password managers), exactly as capture is.
 */
export interface Selection {
  /** Accessibility granted. False: nothing can be read at all, whatever the app. */
  trusted: boolean
  /** The app the selection belongs to (the frontmost one). */
  app: { name: string; bundleId: string; pid: number } | null
  /** The highlighted text; '' when nothing is highlighted or the app does not say. */
  text: string
  /** The selection was longer than the cap and was cut. */
  truncated: boolean
  /** Where the highlighted run sits on screen, in the same top-left-origin space as the window snapshot. */
  rect: Rect | null
  /** The accessibility role that held it, e.g. AXTextArea, AXWebArea. Useful only for diagnostics. */
  role: string
}

export const EMPTY_SELECTION: Selection = { trusted: false, app: null, text: '', truncated: false, rect: null, role: '' }

/** Longest selection ever read. A deliberate cap: a whole book highlighted by mistake must not become a request. */
export const MAX_SELECTION_CHARS = 8000

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** Validate the helper's JSON (treated as untrusted, like every other helper reply). */
export function parseSelection(raw: unknown): Selection | null {
  if (!isObj(raw) || typeof raw['trusted'] !== 'boolean') return null
  let app: Selection['app'] = null
  const a = raw['app']
  if (isObj(a) && num(a['pid']) !== null) {
    app = { name: typeof a['name'] === 'string' ? a['name'].slice(0, 80) : '', bundleId: typeof a['bundleId'] === 'string' ? a['bundleId'].slice(0, 200) : '', pid: a['pid'] as number }
  }
  let rect: Rect | null = null
  const r = raw['rect']
  if (isObj(r)) {
    const [x, y, w, h] = [num(r['x']), num(r['y']), num(r['w']), num(r['h'])]
    if (x !== null && y !== null && w !== null && h !== null && w > 0 && h > 0) rect = { x, y, w, h }
  }
  const text = typeof raw['text'] === 'string' ? raw['text'].slice(0, MAX_SELECTION_CHARS) : ''
  return {
    trusted: raw['trusted'],
    app,
    text,
    truncated: raw['truncated'] === true || (typeof raw['text'] === 'string' && raw['text'].length > MAX_SELECTION_CHARS),
    rect,
    role: typeof raw['role'] === 'string' ? raw['role'].slice(0, 60) : ''
  }
}

/** Whether a selection carries text worth sending on its own (as opposed to falling back to the screenshot). */
export const hasText = (s: Selection | null): s is Selection => s !== null && s.text.trim().length > 0

/**
 * The part of a selection rectangle that is actually on this display, or null.
 *
 * Two kinds of rectangle are useless and are rejected: one entirely off the display, and one so large it is really "the
 * whole text view" rather than a highlight (a select-all in a terminal reports the entire scrollback, far taller than the
 * screen). Both would only mislead the perch picker, which uses this to keep the pet off what you are reading.
 */
export function usableRect(rect: Rect | null, display: Rect, maxFraction = 0.6): Rect | null {
  if (!rect) return null
  const x = Math.max(rect.x, display.x)
  const y = Math.max(rect.y, display.y)
  const w = Math.min(rect.x + rect.w, display.x + display.w) - x
  const h = Math.min(rect.y + rect.h, display.y + display.h) - y
  if (w <= 0 || h <= 0) return null
  const area = display.w * display.h
  if (area > 0 && (w * h) / area > maxFraction) return null
  return { x, y, w, h }
}

/** Where "what is highlighted" comes from. The real one runs the Swift helper; tests pass a fake. */
export interface SelectionSource {
  /** The current selection, or null if it could not be read. `retry` costs ~150 ms and is only for a deliberate press. */
  read(maxChars: number, retry?: boolean): Promise<Selection | null>
  /** Is Accessibility already granted? null = unknown. Never prompts. */
  trusted(): Promise<boolean | null>
  /** Ask macOS to show its own permission dialog, once. Returns whether it is granted (false right after a first prompt). */
  prompt(): Promise<boolean | null>
}

export class SwiftSelection implements SelectionSource {
  constructor(
    private readonly helperPath: string,
    private readonly env: Record<string, string> = {}
  ) {}

  async read(maxChars: number, retry = false): Promise<Selection | null> {
    const cap = Math.max(1, Math.min(MAX_SELECTION_CHARS, Math.round(maxChars)))
    return parseSelection(await runHelper(this.helperPath, ['selection', String(cap), ...(retry ? ['retry'] : [])], 3000, this.env))
  }

  async trusted(): Promise<boolean | null> {
    const r = (await runHelper(this.helperPath, ['axcheck'], 3000, this.env)) as { trusted?: unknown } | null
    return typeof r?.trusted === 'boolean' ? r.trusted : null
  }

  async prompt(): Promise<boolean | null> {
    const r = (await runHelper(this.helperPath, ['axprompt'], 8000, this.env)) as { trusted?: unknown } | null
    return typeof r?.trusted === 'boolean' ? r.trusted : null
  }
}

/** Anything but macOS: there is no Accessibility API to ask, so selection reading is simply off. */
export class NoSelection implements SelectionSource {
  async read(): Promise<Selection | null> {
    return null
  }
  async trusted(): Promise<boolean | null> {
    return null
  }
  async prompt(): Promise<boolean | null> {
    return null
  }
}

/**
 * Read the selection unless the app it belongs to is excluded. The app is checked twice: the caller's own frontmost-app
 * check before calling, and here against what the helper reports it actually read from, so a switch mid-read cannot leak.
 */
export async function readSelectionSafely(
  source: SelectionSource,
  excludeApps: readonly string[],
  maxChars: number,
  retry = false
): Promise<{ selection: Selection | null; blockedBy: string | null }> {
  const s = await source.read(maxChars, retry)
  if (!s) return { selection: null, blockedBy: null }
  if (s.app && isExcluded(s.app, excludeApps)) return { selection: { ...s, text: '', truncated: false, rect: null }, blockedBy: s.app.name || s.app.bundleId }
  return { selection: s, blockedBy: null }
}
