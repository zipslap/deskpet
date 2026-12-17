/** What the pet shows about his help button, and what the answer bubble shows. Built in main, validated again by each preload bridge. */

export interface AssistUiState {
  /** The help button exists at all (assist.enabled, and a selection source on this OS). */
  available: boolean
  /** Something is highlighted right now, so pressing will act on it rather than on the picture alone. */
  ready: boolean
  /** A request is in flight. */
  busy: boolean
  /** Accessibility has not been granted, so only the screenshot can be used. The button still works. */
  needsPermission: boolean
}

export const IDLE_ASSIST_STATE: AssistUiState = { available: false, ready: false, busy: false, needsPermission: false }

export function parseAssistState(v: unknown): AssistUiState | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  for (const k of ['available', 'ready', 'busy', 'needsPermission'] as const) if (typeof o[k] !== 'boolean') return null
  return { available: o['available'] as boolean, ready: o['ready'] as boolean, busy: o['busy'] as boolean, needsPermission: o['needsPermission'] as boolean }
}

/** How far along the answer in the bubble is. */
export type BubblePhase = 'thinking' | 'streaming' | 'done' | 'error'

export interface BubbleMessage {
  text: string
  phase: BubblePhase
  /** A one-line note above the answer: what was actually read ("read 18 characters you highlighted in Google Chrome"). */
  note?: string
  /** Which side of the balloon the pet is on, so the tail points back at him. */
  side?: 'left' | 'right'
  /** The balloon sits below him (no room above), so the tail points up. */
  below?: boolean
}

/** Longest answer the bubble will render. Anything more belongs in the chat panel. */
export const MAX_BUBBLE_CHARS = 4000

const PHASES: readonly string[] = ['thinking', 'streaming', 'done', 'error']

export function parseBubbleMessage(v: unknown): BubbleMessage | null {
  if (typeof v !== 'object' || v === null) return null
  const { text, phase, note, side, below } = v as Record<string, unknown>
  if (typeof text !== 'string' || typeof phase !== 'string' || !PHASES.includes(phase)) return null
  return {
    text: text.slice(0, MAX_BUBBLE_CHARS),
    phase: phase as BubblePhase,
    ...(typeof note === 'string' && note !== '' ? { note: note.slice(0, 200) } : {}),
    ...(side === 'left' || side === 'right' ? { side } : {}),
    ...(typeof below === 'boolean' ? { below } : {})
  }
}
