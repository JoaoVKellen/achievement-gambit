import { MobileStore, type MobileNamespace, type ObjectStorage } from '../../server/mobile'

type Store = { fetch(req: Request): Promise<Response>; alarm(): Promise<void> }
type StoreClass = new (state: { storage: ObjectStorage }, env: undefined, now: () => number) => Store
/** Durable Objects em memória: cada nome tem o seu armazenamento, como na Cloudflare. */
export function memObjects(now: () => number, Kind: StoreClass = MobileStore): MobileNamespace & { all: Map<string, { store: Store; data: Map<string, unknown>; alarm: number | null }> } {
  const all = new Map<string, { store: Store; data: Map<string, unknown>; alarm: number | null }>()
  return {
    all,
    idFromName: (name) => name,
    get: (id) => {
      const name = id as string
      let e = all.get(name)
      if (!e) {
        const data = new Map<string, unknown>()
        const storage: ObjectStorage = {
          get: async <T>(k: string) => structuredClone(data.get(k)) as T | undefined,
          put: async (k, v) => void data.set(k, structuredClone(v)),
          delete: async (k) => data.delete(k),
          deleteAll: async () => data.clear(),
          setAlarm: async (t) => void (all.get(name)!.alarm = t)
        }
        e = { store: new Kind({ storage }, undefined, now), data, alarm: null }
        all.set(name, e)
      }
      const { store } = e
      return { fetch: (req) => store.fetch(req) }
    }
  }
}
