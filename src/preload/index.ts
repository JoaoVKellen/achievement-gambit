import { contextBridge, ipcRenderer } from 'electron'
import { PET_EVENT_CHANNEL, type PetEvent } from '../shared/pet/events'
import { DATA_CHANGED_CHANNEL, INVOKE_METHODS, OVERLAY_EVENT_CHANNEL, channelOf, type DataTopic, type OuroxApi, type OverlayEvent } from '../shared/api'

const invokers = Object.fromEntries(
  INVOKE_METHODS.map((m) => [m, (...args: unknown[]) => ipcRenderer.invoke(channelOf(m), ...args)])
)

const api = {
  ...invokers,
  onDataChanged(cb: (topics: DataTopic[] | null) => void): () => void {
    const listener = (_e: unknown, topics?: DataTopic[] | null): void => cb(topics ?? null)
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
  },
  onPetEvent(cb: (e: PetEvent) => void): () => void {
    const listener = (_e: unknown, ev: PetEvent): void => cb(ev)
    ipcRenderer.on(PET_EVENT_CHANNEL, listener)
    return () => {
      ipcRenderer.removeListener(PET_EVENT_CHANNEL, listener)
    }
  }
} as OuroxApi

contextBridge.exposeInMainWorld('ourox', api)
