import type { AssistantContext, ChatProvider } from './provider'

const OPEN = '<pet-change>'
const CLOSE = '</pet-change>'
/** Longest instruction accepted from a reply block (the drawer's own limit is 2000). */
const MAX_BODY = 600

/**
 * Streaming filter for `<pet-change>…</pet-change>` blocks: the text inside is never shown or spoken, and each complete block
 * is reported. Text is held back only while it could still be the start of a block.
 */
export class PetChangeFilter {
  private buf = ''
  private inside = false

  constructor(private readonly onRequest: (instruction: string) => void) {}

  push(chunk: string): string {
    this.buf += chunk
    let out = ''
    for (;;) {
      if (!this.inside) {
        const at = this.buf.indexOf(OPEN)
        if (at >= 0) {
          out += this.buf.slice(0, at)
          this.buf = this.buf.slice(at + OPEN.length)
          this.inside = true
          continue
        }
        let keep = 0
        for (let n = Math.min(OPEN.length - 1, this.buf.length); n > 0; n--) {
          if (OPEN.startsWith(this.buf.slice(this.buf.length - n))) {
            keep = n
            break
          }
        }
        out += this.buf.slice(0, this.buf.length - keep)
        this.buf = this.buf.slice(this.buf.length - keep)
        return out
      }
      const end = this.buf.indexOf(CLOSE)
      if (end < 0) {
        if (this.buf.length > MAX_BODY * 2) {
          this.buf = '' // runaway block: drop it
          this.inside = false
        }
        return out
      }
      const body = this.buf.slice(0, end).replace(/\s+/g, ' ').trim()
      this.buf = this.buf.slice(end + CLOSE.length).replace(/^\n+/, '')
      this.inside = false
      if (body && body.length <= MAX_BODY) this.onRequest(body)
    }
  }

  /** The reply ended: release anything held back (an unfinished block is dropped, never shown). */
  flush(): string {
    const rest = this.inside ? '' : this.buf
    this.buf = ''
    this.inside = false
    return rest
  }
}

/**
 * Lets the assistant behind the pet change the pet itself: a reply that ends with `<pet-change>how to change it</pet-change>`
 * hands that sentence to the pet designer. The block is removed from the text. A reply that fails part-way triggers nothing.
 * While a screenshot is attached nothing is triggered, so text on a screen cannot restyle the pet.
 */
export class PetChangeProvider implements ChatProvider {
  constructor(
    private readonly inner: ChatProvider & { dispose?(): void },
    private readonly onRequest: (instruction: string) => void
  ) {}

  dispose(): void {
    this.inner.dispose?.()
  }

  async *sendMessage(message: string, context?: AssistantContext, signal?: AbortSignal): AsyncIterable<string> {
    const locked = Boolean(context?.screenshotBase64)
    const found: string[] = []
    const filter = new PetChangeFilter((s) => found.push(s))
    for await (const chunk of this.inner.sendMessage(message, context, signal)) {
      const safe = filter.push(chunk)
      if (safe) yield safe
    }
    const rest = filter.flush()
    if (rest) yield rest
    if (!locked && !signal?.aborted && found.length > 0) this.onRequest(found[found.length - 1]!)
  }
}
