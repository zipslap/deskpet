import { contextBridge, ipcRenderer } from 'electron'
import { parseBubbleMessage, type BubbleMessage } from '../shared/assist-types'
import { Channels } from '../shared/ipc'

// The answer bubble can only: receive one message, say how tall it needs to be, dismiss itself, and move the answer
// into the chat panel. It has no text input and reaches nothing else.
contextBridge.exposeInMainWorld('bubble', {
  onMessage: (cb: (m: BubbleMessage) => void): void => {
    ipcRenderer.on(Channels.bubbleMessage, (_e, payload: unknown) => {
      const m = parseBubbleMessage(payload)
      if (m) cb(m)
    })
  },
  ready: (): void => ipcRenderer.send(Channels.bubbleReady),
  dismiss: (): void => ipcRenderer.send(Channels.bubbleDismiss),
  openChat: (): void => ipcRenderer.send(Channels.bubbleOpenChat),
  setHeight: (h: number): void => ipcRenderer.send(Channels.bubbleSize, { h: Math.round(h) })
})
