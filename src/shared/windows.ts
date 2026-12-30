/** O que o Ourox faz fora da sua janela, em Definições › Windows. Tudo se liga e desliga. */
export type StartMenuChoice = 'nenhum' | 'escolhidos' | 'todos'
export const START_MENU_CHOICES: readonly StartMenuChoice[] = ['nenhum', 'escolhidos', 'todos']

export interface WindowsSettings {
  /** últimos jogos no botão direito do ícone (barra de tarefas e junto ao relógio) */
  recent: boolean
  /** percentagem da instalação e ponto dourado no ícone da barra de tarefas */
  progress: boolean
  /** jogos com atalho no menu Iniciar */
  startMenu: StartMenuChoice
  /** claro ou escuro como o Windows */
  theme: boolean
  /** botões com a cor de destaque do Windows */
  accent: boolean
  /** ao ligar o PC, o Ourox abre logo no Big Picture */
  bigPicture: boolean
  /** o Ourox abre os links que os amigos mandam */
  links: boolean
  /** procura rápida por cima de tudo, e as teclas dela */
  quick: boolean
  quickHotkey: string
}
/** nunca Ctrl+Alt: num teclado português é o Alt Gr */
export const DEFAULT_QUICK_HOTKEY = 'CommandOrControl+Shift+Space'
export const DEFAULT_WINDOWS: WindowsSettings = { recent: true, progress: true, startMenu: 'nenhum', theme: false, accent: false, bigPicture: false, links: true, quick: true, quickHotkey: DEFAULT_QUICK_HOTKEY }

/** Um jogo no menu Iniciar: escolhido, não escolhido, ou lá por estarem todos. */
export type InStartMenu = 'sim' | 'nao' | 'todos'
