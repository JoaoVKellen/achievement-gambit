/** Vistas da Biblioteca (0.18.1): como cada jogo aparece no cartão. */
export type LibraryViewKind = 'banner' | 'capa' | 'caixa' | 'disco' | 'logo'

export const LIBRARY_VIEWS: { value: LibraryViewKind; label: string }[] = [
  { value: 'banner', label: 'Banner' },
  { value: 'capa', label: 'Capa' },
  { value: 'caixa', label: 'Caixa 3D' },
  { value: 'disco', label: 'Disco' },
  { value: 'logo', label: 'Logótipo' }
]

export const isLibraryView = (v: unknown): v is LibraryViewKind => LIBRARY_VIEWS.some((o) => o.value === v)

/** Consolas de cartucho: na vista Disco aparece um cartucho. */
export const CARTRIDGE_SYSTEMS = new Set(['nes', 'snes', 'n64', 'gb', 'gbc', 'gba', 'nds', 'md', 'switch'])
