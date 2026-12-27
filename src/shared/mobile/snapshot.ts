/** O resumo que o PC envia (cifrado) para o telemóvel. Só o que o ecrã do telemóvel mostra. */
import type { AmbientPalette, Appearance, Platform, ProfilePageView } from '../api'
import type { FriendPage } from '../friendPage'

export const SNAPSHOT_VERSION = 1

export interface MobileGame {
  id: number
  name: string
  stores: Platform[]
  /** jogos de consola: "PS2 · PCSX2" */
  emulation?: string
  appId: number | null
  /** imagem larga e capa ao alto, só da internet; null mostra o nome */
  cover: string | null
  tall?: string
  installed: boolean
  hours: number
  /** segundos desde epoch */
  last: number | null
  done: number
  total: number
}

export interface MobileAchievement {
  id: number
  game: number
  name: string
  text: string | null
  icon: string | null
  rarity: number | null
  /** segundos desde epoch; null em falta */
  at: number | null
}

export interface MobileSnapshot {
  v: number
  /** milissegundos */
  sentAt: number
  look: { appearance: Appearance; palette: AmbientPalette | null }
  /** o perfil como os amigos o veem */
  profile: FriendPage & { level: number; title: string | null }
  numbers: ProfilePageView['numbers']
  /** segundos jogados por dia (AAAA-MM-DD do PC), os últimos 14 */
  days: { day: string; seconds: number }[]
  games: MobileGame[]
  achievements: MobileAchievement[]
  /** jogos cuja lista de conquistas não coube */
  withoutList: number[]
}
