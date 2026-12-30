import type { Theme } from '../renderer/src/theme'
import type { AppStyle } from '../shared/appStyle'
import fita from '../renderer/src/assets/consolas/fd-fita.webp'
import torres from '../renderer/src/assets/consolas/fd-torres.webp'

/** O fundo dos temas de consola, parado (o telemóvel não tem os fundos vivos do PC). Os outros temas ficam com a parede de sempre. */
export function wallFor(s: AppStyle, t: Pick<Theme, 'wall' | 'dark'>): string {
  switch (s.backdrop) {
    case 'torres': return `linear-gradient(rgba(2,4,12,.72),rgba(2,4,12,.45)),url("${torres}") center bottom/cover no-repeat`
    case 'seda': return `linear-gradient(rgba(6,20,54,.62),rgba(6,20,54,.62)),url("${fita}") center/cover no-repeat`
    case 'canais': return t.dark ? `repeating-linear-gradient(rgba(255,255,255,.035) 0 3px,transparent 3px 6px),${t.wall}` : 'repeating-linear-gradient(#fff 0 3px,#EDF1F4 3px 6px)'
    case 'encaixe': return `linear-gradient(#2BA8DB,#2BA8DB) 0 0/5px 100% no-repeat,linear-gradient(#F2604C,#F2604C) 100% 0/5px 100% no-repeat,${t.wall}`
    default: return t.wall
  }
}
