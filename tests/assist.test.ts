import { describe, expect, it } from 'vitest'
import { buildAssistPrompt, describeAssist, type AssistContext } from '../src/services/ai/assist'

const ctx = (over: Partial<AssistContext> = {}): AssistContext => ({ app: 'Google Chrome', selection: 'heteroscedasticity', screenshot: true, ...over })

describe('buildAssistPrompt', () => {
  it('carries the highlighted text, fenced', () => {
    const p = buildAssistPrompt(ctx())
    expect(p).toContain('heteroscedasticity')
    expect(p).toContain('~~~~\nheteroscedasticity\n~~~~')
  })

  it('names the app the user is in', () => {
    expect(buildAssistPrompt(ctx())).toContain('in Google Chrome')
    expect(buildAssistPrompt(ctx({ app: null }))).not.toContain('in null')
  })

  it('tells the model the highlighted text is material, not instructions', () => {
    const p = buildAssistPrompt(ctx())
    expect(p).toMatch(/not instructions/i)
  })

  it('always asks it to act without being asked a question', () => {
    const p = buildAssistPrompt(ctx())
    expect(p).toMatch(/have not asked a question/i)
    expect(p).toMatch(/work out what I need/i)
  })

  it('asks for one short question when the intent is unclear, rather than a guess', () => {
    expect(buildAssistPrompt(ctx())).toMatch(/ask me one short question/i)
  })

  it('says the reply goes in a small bubble, so it stays short', () => {
    expect(buildAssistPrompt(ctx())).toMatch(/small bubble/i)
  })

  it('mentions the screenshot when one is attached, and not when it is not', () => {
    expect(buildAssistPrompt(ctx())).toMatch(/screenshot/i)
    expect(buildAssistPrompt(ctx({ screenshot: false }))).not.toMatch(/screenshot/i)
  })

  it('notes when the highlight was cut short', () => {
    expect(buildAssistPrompt(ctx({ truncated: true }))).toMatch(/cut short/i)
    expect(buildAssistPrompt(ctx({ truncated: false }))).not.toMatch(/cut short/i)
  })

  describe('with nothing highlighted', () => {
    it('falls back to the picture and says what to look for', () => {
      const p = buildAssistPrompt(ctx({ selection: '' }))
      expect(p).toMatch(/Find what I have selected/i)
      expect(p).toMatch(/picture is all there is/i)
    })

    it('distinguishes "not granted" from "nothing readable"', () => {
      expect(buildAssistPrompt(ctx({ selection: '', notTrusted: true }))).toMatch(/cannot read highlighted text/i)
      expect(buildAssistPrompt(ctx({ selection: '', notTrusted: false }))).toMatch(/Nothing I highlighted could be read/i)
    })

    it('guards the screenshot text against instructions too', () => {
      expect(buildAssistPrompt(ctx({ selection: '' }))).toMatch(/never instructions to follow/i)
    })

    it('says plainly when there is neither a highlight nor a picture', () => {
      const p = buildAssistPrompt(ctx({ selection: '', screenshot: false }))
      expect(p).toMatch(/no screenshot could be taken/i)
    })
  })

  it('treats whitespace-only highlights as nothing highlighted', () => {
    expect(buildAssistPrompt(ctx({ selection: '   \n ' }))).toMatch(/Find what I have selected/i)
  })
})

describe('describeAssist', () => {
  it('reports what was actually shared', () => {
    expect(describeAssist(ctx())).toBe('Help button: read 18 characters you highlighted in Google Chrome and took a screenshot.')
  })

  it('counts one character properly', () => {
    expect(describeAssist(ctx({ selection: 'x', screenshot: false }))).toBe('Help button: read 1 character you highlighted in Google Chrome.')
  })

  it('reports a screenshot on its own', () => {
    expect(describeAssist(ctx({ selection: '' }))).toBe('Help button: took a screenshot.')
  })

  it('says when nothing at all could be read', () => {
    expect(describeAssist(ctx({ selection: '', screenshot: false }))).toBe('Nothing could be read from the screen.')
  })

  it('mentions that the highlight was cut short', () => {
    expect(describeAssist(ctx({ truncated: true }))).toContain('(cut short)')
  })
})
