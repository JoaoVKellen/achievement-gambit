import type { CSSProperties } from 'react'

/** Ícones do tema Bolso, de desenho próprio: 64×48 nas categorias e 64×64 nas listas. */
const SHAPES = {
  'cat-def': '<path fill="url(#bo-g)" d="M14 17h11v-4q0-3 3-3h8q3 0 3 3v4h11q3 0 3 3v6H11v-6q0-3 3-3zm14.5 0h7v-3.5h-7zM11 28.5h16v3h10v-3h16V37q0 3-3 3H14q-3 0-3-3z"/>',
  'cat-taca': '<path fill="url(#bo-g)" d="M21 8h22v4h8c0 9-4 13-10 14-2 3-4 4-6 5v4h6q2 0 2 5H21q0-5 2-5h6v-4c-2-1-4-2-6-5-6-1-10-5-10-14h8zm0 8h-4q1 4 4 6zm22 0v6q3-2 4-6z"/>',
  'cat-eu': '<path fill="url(#bo-g)" d="M10 11q0-3 3-3h38q3 0 3 3v26q0 3-3 3H13q-3 0-3-3zm4 1v24h22V12zm25 4h11v2.5H39zm0 6h11v2.5H39zm0 6h8v2.5h-8zM25 15a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm-8 19q0-8 8-8t8 8z" fill-rule="evenodd"/>',
  'cat-mus': '<path fill="url(#bo-g)" d="M27 12l20-4v24a6.5 5 0 1 1-4-4.6V16l-12 2.4V36a6.5 5 0 1 1-4-4.6z"/>',
  'cat-jogo': '<path fill="url(#bo-g)" fill-rule="evenodd" d="M20 13h24c8 0 11 6 13 16 1 6-1 9-5 9-5 0-7-5-10-8H22c-3 3-5 8-10 8-4 0-6-3-5-9 2-10 5-16 13-16zm-1.5 4.5v3h-3v4h3v3h4v-3h3v-4h-3v-3zM43 16.5a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zm0 7.6a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zm-4-3.9a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zm8 0a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z"/>',
  disc: '<path fill="url(#bo-g)" fill-rule="evenodd" d="M32 10a22 22 0 1 1 0 44 22 22 0 0 1 0-44zm0 15a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/>',
  wr: '<path fill="url(#bo-g)" d="M44 11a12 12 0 0 0-14 16L12 45a4.5 4.5 0 0 0 7 7l18-18a12 12 0 0 0 16-14l-7 7-7-2-2-7z"/>',
  man: '<path fill="url(#bo-g)" d="M32 11a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM13 53q0-19 19-19t19 19z"/>',
  note: '<path fill="url(#bo-g)" d="M25 17l24-5v29a8 6 0 1 1-5-5.5V22l-14 3v21a8 6 0 1 1-5-5.5z"/>',
  all: '<path fill="url(#bo-g)" d="M12 14h18v16H12zM34 14h18v16H34zM12 34h18v16H12zM34 34h18v16H34z"/>',
  lupa: '<path fill="url(#bo-g)" fill-rule="evenodd" d="M28 11a17 17 0 1 1 0 34 17 17 0 0 1 0-34zm0 5.5a11.5 11.5 0 1 0 0 23 11.5 11.5 0 0 0 0-23z"/><path fill="url(#bo-g)" d="M40 36l14 14-4.5 4.5-14-14z"/>',
  card: '<path fill="url(#bo-g)" fill-rule="evenodd" d="M19 10h22l7 7v34q0 3-3 3H19q-3 0-3-3V13q0-3 3-3zm3 4v7h2.5v-7zm5 0v7h2.5v-7zm5 0v7h2.5v-7zm-12 14v20h24V28z"/>'
} as const
export type BoIcon = keyof typeof SHAPES

const medal = (color: string): string => `<path fill="${color}" stroke="#fff" stroke-width="1.5" d="M20 12h24v5h7c0 9-4 12-9 13-2 4-4 5-7 6v6h7v6H22v-6h7v-6c-3-1-5-2-7-6-5-1-9-4-9-13h7z"/>`
/** conquistas: a cor da raridade */
export const MEDALS = { lendaria: '#F0B83A', epica: '#B58AE0', rara: '#6FA8E8', incomum: '#C0C6D2', comum: '#B0744A', 'sem-dados': '#8D93A0' } as const

/** o brilho dos ícones; desenha-se uma vez por ecrã */
export function IconDefs(): JSX.Element {
  return (
    <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      <defs><linearGradient id="bo-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".55" stopColor="#eef0f3" /><stop offset="1" stopColor="#b9bec8" /></linearGradient></defs>
    </svg>
  )
}

/** letter: a letra da loja no cartão; medal: a cor de uma conquista */
export function Icon({ name, letter, tint, style }: { name: BoIcon | 'medal'; letter?: string; tint?: string; style?: CSSProperties }): JSX.Element {
  const body = name === 'medal' ? medal(tint ?? MEDALS.comum) : SHAPES[name]
  return (
    <svg viewBox={name.startsWith('cat-') ? '0 0 64 48' : '0 0 64 64'} aria-hidden="true" style={style}>
      <g dangerouslySetInnerHTML={{ __html: body }} />
      {letter && <text x="32" y="44" textAnchor="middle" fontSize="16" fontWeight="500" fill="#fff">{letter}</text>}
    </svg>
  )
}
