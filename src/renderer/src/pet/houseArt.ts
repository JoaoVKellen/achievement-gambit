import type { Grain, HouseScene } from '../../../shared/pet/house'
import cabana175 from '../assets/casa/cabana-175.webp'
import cabana205 from '../assets/casa/cabana-205.webp'
import cabana278 from '../assets/casa/cabana-278.webp'
import floresta175 from '../assets/casa/floresta-175.webp'
import floresta205 from '../assets/casa/floresta-205.webp'
import floresta278 from '../assets/casa/floresta-278.webp'
import gruta175 from '../assets/casa/gruta-175.webp'
import gruta205 from '../assets/casa/gruta-205.webp'
import gruta278 from '../assets/casa/gruta-278.webp'
import recife175 from '../assets/casa/recife-175.webp'
import recife205 from '../assets/casa/recife-205.webp'
import recife278 from '../assets/casa/recife-278.webp'
import vulcao175 from '../assets/casa/vulcao-175.webp'
import vulcao205 from '../assets/casa/vulcao-205.webp'
import vulcao278 from '../assets/casa/vulcao-278.webp'
import observatorio175 from '../assets/casa/observatorio-175.webp'
import observatorio205 from '../assets/casa/observatorio-205.webp'
import observatorio278 from '../assets/casa/observatorio-278.webp'
import atrasFino from '../assets/casa/atras-fino.webp'
import atrasLargo from '../assets/casa/atras-largo.webp'
import frenteFino from '../assets/casa/frente-fino.webp'
import frenteLargo from '../assets/casa/frente-largo.webp'
import tacaFino from '../assets/casa/taca-fino.webp'
import tacaLargo from '../assets/casa/taca-largo.webp'
import bolaFino from '../assets/casa/bola-fino.webp'
import bolaLargo from '../assets/casa/bola-largo.webp'

/** Cada cenário em três tamanhos, já desenhados píxel a píxel. */
const SCENES: Record<HouseScene, Record<number, string>> = {
  cabana: { 175: cabana175, 205: cabana205, 278: cabana278 },
  floresta: { 175: floresta175, 205: floresta205, 278: floresta278 },
  gruta: { 175: gruta175, 205: gruta205, 278: gruta278 },
  recife: { 175: recife175, 205: recife205, 278: recife278 },
  vulcao: { 175: vulcao175, 205: vulcao205, 278: vulcao278 },
  observatorio: { 175: observatorio175, 205: observatorio205, 278: observatorio278 }
}
export const scenePicture = (s: HouseScene, width: number): string => SCENES[s][width]
/** A banheira tem duas partes: a de trás fica na casa e a da frente por cima do pet. A bola é uma tira de oito quadros. */
export const FURNITURE_ART: Record<Grain, { atras: string; frente: string; taca: string; bola: string }> = {
  fino: { atras: atrasFino, frente: frenteFino, taca: tacaFino, bola: bolaFino },
  largo: { atras: atrasLargo, frente: frenteLargo, taca: tacaLargo, bola: bolaLargo }
}
