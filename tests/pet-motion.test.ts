import { describe, expect, it } from 'vitest'
import { compileSpec, GAITS, parsePetSpec } from '../src/shared/cat3d/pet-spec'
import { MAX_QUESTIONS, designPet, designerSystemPrompt, parseQuestion } from '../src/services/ai/pet-designer'
import { PetChangeFilter, PetChangeProvider } from '../src/services/ai/pet-change'
import { buildSystemPrompt } from '../src/services/ai/prompt'
import type { AssistantContext, ChatProvider } from '../src/services/ai/provider'

const ok = (v: unknown) => {
  const r = parsePetSpec(v)
  if ('error' in r) throw new Error(r.error)
  return r.spec
}
const err = (v: unknown): string => {
  const r = parsePetSpec(v)
  if ('spec' in r) throw new Error('expected an error')
  return r.error
}

describe('motion style', () => {
  it('is optional and defaults to the normal walk', () => {
    expect(ok({ name: 'x' }).motion).toBeUndefined()
    expect(compileSpec(ok({ name: 'x' })).motion).toEqual({ gait: 'walk', tempo: 1, bounce: 1, tailSway: 1, armSwing: 1, sway: 0, hover: 0 })
    expect(compileSpec(null).motion.gait).toBe('walk')
  })
  it('accepts every gait and the numeric settings, filling the rest with defaults', () => {
    for (const g of GAITS) expect(ok({ name: 'x', motion: { gait: g } }).motion).toEqual({ gait: g })
    const c = compileSpec(ok({ name: 'ghost', motion: { gait: 'float', hover: 2, tempo: 0.6 } }))
    expect(c.motion).toMatchObject({ gait: 'float', hover: 2, tempo: 0.6, bounce: 1 })
  })
  it.each([
    [{ gait: 'moonwalk' }, /gait/],
    [{ tempo: 9 }, /tempo/],
    [{ hover: -1 }, /hover/],
    [{ bounce: 'lots' }, /bounce/],
    [{ teleport: 1 }, /Unknown motion/]
  ])('rejects %j', (motion, msg) => expect(err({ name: 'x', motion })).toMatch(msg))
  it('rejects a motion that is not an object', () => expect(err({ name: 'x', motion: 'glide' })).toMatch(/motion/))
})

class Scripted implements ChatProvider {
  calls: string[] = []
  constructor(private readonly replies: string[]) {}
  async *sendMessage(message: string): AsyncIterable<string> {
    this.calls.push(message)
    yield this.replies[Math.min(this.calls.length - 1, this.replies.length - 1)]!
  }
}
const GOOD = JSON.stringify({ plan: 'no legs, tail', name: 'Mermaid', note: 'Gave you a tail.', hide: ['leg'], motion: { gait: 'glide' } })
const ASK = JSON.stringify({ ask: 'Which Mario do you mean?', options: ['the plumber', 'the mushroom', ' '] })

describe('designer prompt', () => {
  it('teaches body plans, motion, self-checking and asking', () => {
    const p = designerSystemPrompt(null)
    for (const s of ['BODY PLAN FIRST', 'NO legs', 'SELF-CHECK', 'MOTION', '"glide"', 'hover', 'ASKING', '"ask"', '"plan"']) expect(p).toContain(s)
  })
})

describe('designer questions', () => {
  it('parseQuestion keeps a clean question and up to four short options', () => {
    expect(parseQuestion(JSON.parse(ASK))).toEqual({ question: 'Which Mario do you mean?', options: ['the plumber', 'the mushroom'] })
    expect(parseQuestion({ ask: '  ' })).toBeNull()
    expect(parseQuestion({ ask: 'q', parts: {} })).toBeNull() // a design that also has an "ask" is a design
    expect(parseQuestion({ name: 'x' })).toBeNull()
  })
  it('returns the question with the conversation so far, and the answer continues it', async () => {
    const p = new Scripted([ASK, GOOD])
    const q = await designPet({ provider: p, instructions: 'make me like Mario', images: [] })
    if (!('question' in q)) throw new Error('expected a question')
    expect(q.question).toMatch(/Mario/)
    expect(q.history).toHaveLength(2)
    const r = await designPet({ provider: p, instructions: 'the plumber', images: [], history: q.history, asked: 1 })
    expect(r).toMatchObject({ spec: { name: 'Mermaid', motion: { gait: 'glide' } } })
    expect(p.calls[1]).toMatch(/^My answer: the plumber/)
  })
  it('does not accept a question once the limit is reached: it is sent back and the AI must design', async () => {
    const p = new Scripted([ASK, GOOD])
    const r = await designPet({ provider: p, instructions: 'x', images: [], asked: MAX_QUESTIONS })
    expect(r).toMatchObject({ spec: { name: 'Mermaid' } })
    expect(p.calls[0]).toMatch(/may not ask any more questions/)
    expect(p.calls[1]).toMatch(/may not ask/)
  })
})

describe('<pet-change> blocks', () => {
  const run = (chunks: string[]) => {
    const found: string[] = []
    const f = new PetChangeFilter((s) => found.push(s))
    const text = chunks.map((c) => f.push(c)).join('') + f.flush()
    return { text, found }
  }
  it('hides the block and reports its sentence, however the reply is chunked', () => {
    const full = 'Ooh, swimming it is!\n<pet-change>turn into a mermaid\nwho glides</pet-change>'
    for (const size of [1, 3, 7, 1000]) {
      const chunks = full.match(new RegExp(`[^]{1,${size}}`, 'g'))!
      expect(run(chunks)).toEqual({ text: 'Ooh, swimming it is!\n', found: ['turn into a mermaid who glides'] })
    }
  })
  it('passes ordinary text, including a lone "<", through unchanged', () => {
    expect(run(['1 < 2 and <b>bold</b>'])).toEqual({ text: '1 < 2 and <b>bold</b>', found: [] })
  })
  it('drops an unfinished block and ignores an empty or oversized one', () => {
    expect(run(['hi <pet-change>turn into'])).toEqual({ text: 'hi ', found: [] })
    expect(run(['a<pet-change>  </pet-change>b'])).toEqual({ text: 'ab', found: [] })
    expect(run([`a<pet-change>${'x'.repeat(700)}</pet-change>b`]).found).toEqual([])
  })
  it('the provider triggers once after the reply completes, and never with a screenshot attached', async () => {
    const reply = 'On it! <pet-change>walk like a penguin</pet-change>'
    const drain = async (ctx?: AssistantContext, signal?: AbortSignal) => {
      const got: string[] = []
      const prov = new PetChangeProvider(new Scripted([reply]), (s) => got.push(s))
      let text = ''
      for await (const c of prov.sendMessage('hi', ctx, signal)) text += c
      return { text, got }
    }
    expect(await drain()).toEqual({ text: 'On it! ', got: ['walk like a penguin'] })
    expect((await drain({ history: [], screenshotBase64: 'AAAA' } as AssistantContext)).got).toEqual([])
    const ac = new AbortController()
    ac.abort()
    expect((await drain(undefined, ac.signal)).got).toEqual([])
  })
})

describe('system prompt', () => {
  it('only mentions pet-change when it is enabled', () => {
    expect(buildSystemPrompt({})).not.toContain('pet-change')
    expect(buildSystemPrompt({ petChange: true })).toMatch(/<pet-change>.*<\/pet-change>/)
  })
})
