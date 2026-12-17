import { join } from 'node:path'
import { BrowserWindow, screen, type Rectangle } from 'electron'
import type { BubbleMessage } from '../shared/assist-types'
import { Channels } from '../shared/ipc'

/** Width of the balloon, and the range its height may take (the renderer asks for what its text needs). */
export const BUBBLE_W = 320
export const BUBBLE_MIN_H = 86
export const BUBBLE_MAX_H = 360

/**
 * The answer bubble: a small, non-focusable balloon beside the pet that shows what he found and fades away on its own.
 *
 * Created when there is something to say and destroyed when there is not, like the chat panel, so an idle pet costs no
 * second renderer. It never takes focus (you keep typing in whatever app you were in) and it is always placed on the
 * same display as the pet, flipping to his other side or below him when there is no room.
 */
export interface BubbleHooks {
  /** The user dismissed it, or it timed out. */
  onClose: () => void
  /** "chat": carry this answer on in the panel. */
  onOpenChat: () => void
  /** Above other apps and on every Space, matching the pet. */
  bringWithMe?: () => boolean
}

export class BubbleWindow {
  private win: BrowserWindow | null = null
  private message: BubbleMessage = { text: '', phase: 'thinking' }
  private hideTimer: NodeJS.Timeout | null = null
  private height = BUBBLE_MIN_H
  private side: 'left' | 'right' = 'left'
  private below = false

  constructor(
    private readonly anchor: () => Rectangle,
    private readonly hooks: BubbleHooks
  ) {}

  get isOpen(): boolean {
    return this.win !== null && !this.win.isDestroyed()
  }
  get webContents(): Electron.WebContents | null {
    return this.isOpen ? this.win!.webContents : null
  }
  get current(): BubbleMessage {
    return { ...this.message }
  }

  /** Show (or update) the bubble. Every call restarts the fade-out clock, so a streaming answer never vanishes mid-sentence. */
  show(message: BubbleMessage, autoHideMs: number): void {
    this.message = message
    if (!this.isOpen) this.create()
    else this.push()
    this.arm(autoHideMs)
  }

  private create(): void {
    const pet = this.anchor()
    this.height = BUBBLE_MIN_H
    const { x, y, side, below } = this.placement(pet, this.height)
    this.side = side
    this.below = below
    const win = new BrowserWindow({
      x,
      y,
      width: BUBBLE_W,
      height: this.height,
      show: false,
      transparent: true,
      backgroundColor: '#00000000',
      frame: false,
      hasShadow: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      focusable: false, // reading his answer must never take the cursor out of what you are writing
      acceptFirstMouse: true,
      ...(process.platform === 'darwin' ? { type: 'panel' as const } : {}),
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/bubble.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        spellcheck: false
      }
    })
    this.win = win
    this.applyLevel()

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-navigate', (e) => e.preventDefault())
    win.webContents.session.setPermissionRequestHandler((_wc, _p, cb) => cb(false))
    win.webContents.session.setPermissionCheckHandler(() => false)

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) win.showInactive()
    })
    win.on('closed', () => {
      if (this.win === win) {
        this.win = null
        this.clearTimer()
        this.hooks.onClose()
      }
    })

    const query = { side, below: below ? '1' : '0' }
    const devUrl = process.env['ELECTRON_RENDERER_URL']
    if (devUrl) void win.loadURL(`${devUrl}/bubble.html?${new URLSearchParams(query).toString()}`)
    else void win.loadFile(join(import.meta.dirname, '../renderer/bubble.html'), { query })
  }

  applyLevel(): void {
    const win = this.win
    if (!win || win.isDestroyed()) return
    const bring = this.hooks.bringWithMe?.() !== false
    win.setAlwaysOnTop(true, process.platform === 'darwin' ? 'floating' : 'screen-saver')
    if (process.platform !== 'win32') win.setVisibleOnAllWorkspaces(bring, process.platform === 'darwin' ? { visibleOnFullScreen: true } : undefined)
  }

  /** The renderer measured its text: give it that height, within bounds, keeping the balloon anchored to the pet. */
  setHeight(h: number): void {
    if (!this.isOpen || !Number.isFinite(h)) return
    const next = Math.round(Math.min(BUBBLE_MAX_H, Math.max(BUBBLE_MIN_H, h)))
    if (next === this.height) return
    this.height = next
    this.reposition()
  }

  /** Put it beside the pet again (he moved, or it changed height). */
  reposition(): void {
    if (!this.isOpen) return
    const pet = this.anchor()
    const { x, y, side, below } = this.placement(pet, this.height)
    this.win!.setBounds({ x, y, width: BUBBLE_W, height: this.height })
    if (side !== this.side || below !== this.below) {
      // the tail has to point back at him, so a flip is re-sent as part of the message the renderer already validates
      this.side = side
      this.below = below
      this.push()
    }
  }

  /**
   * Beside the pet and a little above him, kept on his display. Flips to his left when there is no room on the right,
   * and below him when there is none above.
   */
  private placement(pet: Rectangle, h: number): { x: number; y: number; side: 'left' | 'right'; below: boolean } {
    const wa = screen.getDisplayMatching(pet).workArea
    const gap = 6
    // "side" names where the PET is relative to the balloon, which is the way the tail must point.
    let side: 'left' | 'right' = 'left'
    let x = pet.x + pet.width - 24 // tail near his head, balloon stretching to the right
    if (x + BUBBLE_W > wa.x + wa.width) {
      side = 'right'
      x = pet.x + 24 - BUBBLE_W
    }
    x = Math.round(Math.min(Math.max(x, wa.x), wa.x + wa.width - BUBBLE_W))
    let below = false
    let y = pet.y - h + 10
    if (y < wa.y) {
      below = true
      y = pet.y + pet.height - 10
    }
    y = Math.round(Math.min(Math.max(y, wa.y), wa.y + wa.height - h))
    return { x, y, side, below }
  }

  private push(): void {
    if (this.isOpen && !this.win!.webContents.isLoading()) {
      this.win!.webContents.send(Channels.bubbleMessage, { ...this.message, side: this.side, below: this.below })
    }
  }

  /** The renderer loaded and asked for the current message. Sent unconditionally: it asked, so it is ready for it. */
  sendLatest(): void {
    if (this.isOpen) this.win!.webContents.send(Channels.bubbleMessage, { ...this.message, side: this.side, below: this.below })
  }

  openChat(): void {
    this.hooks.onOpenChat()
  }

  private arm(ms: number): void {
    this.clearTimer()
    if (ms <= 0) return
    this.hideTimer = setTimeout(() => this.close(), ms)
    this.hideTimer.unref()
  }
  private clearTimer(): void {
    if (this.hideTimer) clearTimeout(this.hideTimer)
    this.hideTimer = null
  }

  close(): void {
    const win = this.win
    this.clearTimer()
    if (!win || win.isDestroyed()) return
    win.close() // -> 'closed' -> hooks.onClose
  }
}
