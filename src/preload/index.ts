import { contextBridge, ipcRenderer } from 'electron'
import { DATA_CHANGED_CHANNEL, INVOKE_METHODS, channelOf, type GambitApi } from '../shared/api'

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
  }
} as GambitApi

contextBridge.exposeInMainWorld('gambit', api)
