import { foldName } from '../../shared/search'

/**
 * Nome comparável entre plataformas: sem ™ ® ©, acentos, apóstrofos nem pontuação, espaços únicos,
 * minúsculas. "Assassin’s Creed" (Ubisoft) e "Assassin's Creed" (Steam) passam a ser o mesmo jogo.
 */
export function normalizeName(name: string): string {
  return foldName(name)
}
