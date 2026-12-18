import type { BubbleMessage } from '../shared/assist-types'

interface BubbleApi {
  onMessage(cb: (m: BubbleMessage) => void): void
  ready(): void
  dismiss(): void
  openChat(): void
  setHeight(h: number): void
}
declare global {
  interface Window {
    bubble: BubbleApi
  }
}

const noteEl = document.getElementById('note') as HTMLSpanElement
const bodyEl = document.getElementById('body') as HTMLDivElement
const dots = document.getElementById('dots') as HTMLSpanElement
const closeBtn = document.getElementById('close') as HTMLButtonElement
const chatBtn = document.getElementById('chat') as HTMLButtonElement

const params = new URLSearchParams(location.search)
// Which way the tail points: set by the main process from where the pet is, so it always points back at him.
document.body.dataset['side'] = params.get('side') === 'right' ? 'right' : 'left'
document.body.dataset['below'] = params.get('below') === '1' ? '1' : '0'

closeBtn.addEventListener('click', () => window.bubble.dismiss())
chatBtn.addEventListener('click', () => window.bubble.openChat())
// Escape dismisses, as it does everywhere else in the app.
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') window.bubble.dismiss()
})

/**
 * Ask the main process for exactly the height the text needs, so a one-line answer is a one-line bubble and a long one
 * grows to its cap instead of leaving a half-empty balloon over the user's work.
 */
let lastReported = -1
function reportHeight(): void {
  // header + the text's own height + the window's transparent margins (see bubble.css)
  const needed = Math.ceil(bodyEl.scrollHeight + (document.querySelector('header') as HTMLElement).offsetHeight + 34)
  if (Math.abs(needed - lastReported) < 6) return
  lastReported = needed
  window.bubble.setHeight(needed)
}

let text = ''
window.bubble.onMessage((m) => {
  document.body.dataset['phase'] = m.phase
  if (m.side) document.body.dataset['side'] = m.side
  if (m.below !== undefined) document.body.dataset['below'] = m.below ? '1' : '0'
  noteEl.textContent = m.note ?? ''
  noteEl.title = m.note ?? ''
  chatBtn.hidden = m.phase === 'thinking'
  if (m.phase === 'thinking') {
    text = ''
    bodyEl.textContent = ''
    bodyEl.append(dots)
    dots.hidden = false
    reportHeight()
    return
  }
  dots.hidden = true
  if (m.text !== text) {
    text = m.text
    // textContent, never innerHTML: the answer is model output and is shown as plain text, markdown and all.
    // Trailing blank lines are trimmed, or they inflate the balloon with empty space over the user's work.
    bodyEl.textContent = text.replace(/\s+$/, '')
  }
  reportHeight()
  // follow a stream as it arrives, unless the user has scrolled up to read something
  const atBottom = bodyEl.scrollHeight - bodyEl.scrollTop - bodyEl.clientHeight < 24
  if (m.phase === 'streaming' && atBottom) bodyEl.scrollTop = bodyEl.scrollHeight
})

window.bubble.ready()
