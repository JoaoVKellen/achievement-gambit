import { contextBridge, ipcRenderer } from 'electron'
import { DATA_CHANGED_CHANNEL, INVOKE_METHODS, OVERLAY_EVENT_CHANNEL, channelOf, type GambitApi, type OverlayEvent } from '../shared/api'

const invokers = Object.fromEntries(
  INVOKE_METHODS.map((m) => [m, (...args: unknown[]) => ipcRenderer.invoke(channelOf(m), ...args)])
)

const api = {
  ...invokers,
  onDataChanged(cb: () => void): () => void {
    const listener = (): void => cb()
    ipcRenderer.on(DATA_CHANGED_CHANNEL, listener)
    return () => {
      ipcRenderer.removeListener(DATA_CHANGED_CHANNEL, listener)
    }
  },
  onOverlayEvent(cb: (e: OverlayEvent) => void): () => void {
    const listener = (_e: unknown, ev: OverlayEvent): void => cb(ev)
    ipcRenderer.on(OVERLAY_EVENT_CHANNEL, listener)
    return () => {
      ipcRenderer.removeListener(OVERLAY_EVENT_CHANNEL, listener)
    }
  }
} as GambitApi

contextBridge.exposeInMainWorld('gambit', api)
