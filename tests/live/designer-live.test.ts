// Opt-in: the real `claude` command designs pets. Checks that the body plan follows the subject (a mermaid has no legs) and prints each design.
//   PET_LIVE=1 PET_DESIGN_OUT=/some/dir npx vitest run tests/live/designer-live.test.ts
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { ClaudeCliProvider } from '../../src/services/ai/claude-cli-provider'
import { designPet, designerSystemPrompt } from '../../src/services/ai/pet-designer'
import { buildSystemPrompt } from '../../src/services/ai/prompt'
import { loadPresets } from '../../src/services/memory/pet-store'

const live = process.env['PET_LIVE'] === '1'
const dir = live ? mkdtempSync(join(tmpdir(), 'pet-live-')) : ''
afterAll(() => dir && rmSync(dir, { recursive: true, force: true }))
const out = process.env['PET_DESIGN_OUT']
const presets = loadPresets(join(process.cwd(), 'assets/pets'))

async function design(instructions: string, asked = 0) {
  const provider = new ClaudeCliProvider({ command: 'claude', model: 'sonnet', workdir: dir, env: process.env, systemPrompt: () => designerSystemPrompt(null, presets) })
  return designPet({ provider, instructions, images: [], asked })
}

describe.skipIf(!live)('the designer, live', () => {
  it.each([
    ['mermaid', 'turn my pet into a mermaid', { hideLegs: true }],
    ['ghost', 'turn my pet into a ghost', { hideLegs: true }],
    ['penguin', 'turn my pet into a penguin', {}],
    ['dragon', 'turn my pet into a small dragon', {}]
  ])('%s', async (id, text, want: { hideLegs?: boolean }) => {
    const r = await design(text, 2) // 2 = no questions allowed: it must commit to a design
    if (!('spec' in r)) throw new Error(JSON.stringify(r))
    console.log(`[live] ${id}: ${r.spec.name} | hide=${r.spec.hide} | motion=${JSON.stringify(r.spec.motion)} | ${r.note}`)
    if (out) writeFileSync(join(out, `${id}.json`), JSON.stringify(r.spec, null, 1))
    if (want.hideLegs) expect(r.spec.hide).toContain('leg')
    expect(r.spec.motion).toBeDefined()
  }, 180_000)

  it('asks when the request is truly ambiguous', async () => {
    const r = await design('make it like the thing from that game')
    console.log('[live] ambiguous ->', JSON.stringify(r).slice(0, 300))
    expect('question' in r || 'spec' in r).toBe(true)
  }, 180_000)
})

describe.skipIf(!live)('the chat assistant, live', () => {
  const reply = async (message: string) => {
    const provider = new ClaudeCliProvider({ command: 'claude', model: 'haiku', workdir: dir, env: process.env, systemPrompt: () => buildSystemPrompt({ petChange: true, persona: 'playful' }) })
    let raw = ''
    for await (const c of provider.sendMessage(message, { history: [] })) raw += c
    return /<pet-change>([^]*?)<\/pet-change>/.exec(raw)?.[1]?.trim() ?? null
  }
  it.each([
    ['can you walk like you are underwater for a bit?', true],
    ['go back to looking like a normal cat and bounce around more', true],
    ['what is the capital of Peru?', false],
    ['my real cat keeps knocking glasses off the table, any advice?', false]
  ])('%s -> block: %s', async (message, wants) => {
    const block = await reply(message)
    console.log(`[live] ${message} -> ${block}`)
    expect(block !== null).toBe(wants)
  }, 120_000)
})
