import { isLibraryView, type LibraryViewKind } from '../../shared/libraryView'

/** Vista da Biblioteca, escolhida em Definições › Aparência e guardada neste PC. */
const VIEW_KEY = 'ourox-biblioteca-vista'
const OLD_VIEW_KEY = 'gambit-biblioteca-vista'

export function readLibraryView(): LibraryViewKind {
  const v = typeof localStorage !== 'undefined' ? (localStorage.getItem(VIEW_KEY) ?? localStorage.getItem(OLD_VIEW_KEY)) : null
  return isLibraryView(v) ? v : 'banner'
}

export function saveLibraryView(v: LibraryViewKind): void {
  try {
    localStorage.setItem(VIEW_KEY, v)
  } catch {
    // sem armazenamento: a escolha não fica guardada
  }
}
