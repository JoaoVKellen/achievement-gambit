/**
 * Links do Ourox para mandar a um amigo. O que se manda é uma página https (o Discord não deixa carregar num ourox://),
 * e é o botão dela que abre a app. Um link só mostra uma página: nunca joga nem instala nada.
 */
export const APP_SCHEME = 'ourox'
/** jogo: o número dele na Steam; perfil: o ID do Discord do dono */
export interface AppLink { kind: 'jogo' | 'perfil'; id: string }

const FORMAT = /^ourox:\/\/(?:(jogo)\/([1-9]\d{0,9})|(perfil)\/(\d{15,20}))\/?$/i

export function parseAppLink(url: string): AppLink | null {
  // $ também aceita uma mudança de linha no fim
  const m = typeof url === 'string' && !/\s/.test(url) ? FORMAT.exec(url) : null
  if (!m) return null
  return m[1] ? { kind: 'jogo', id: m[2] } : { kind: 'perfil', id: m[4] }
}

export function linkFromArgs(argv: readonly string[]): AppLink | null {
  for (const a of argv) {
    const link = parseAppLink(a)
    if (link) return link
  }
  return null
}

export const appLink = (l: AppLink): string => `${APP_SCHEME}://${l.kind}/${l.id}`
/** depois do # nada chega ao servidor */
export const webLink = (site: string, l: AppLink): string => `${site}/abrir/#${l.kind}/${l.id}`
