import type { SettingsView } from '../../shared/api'
import { OPTIONS, activePalette, styleOf } from '../../shared/appStyle'
import { foldName } from '../../shared/search'
import { openFold } from './components/SettingRows'
import { openLookPart, type LookPart } from './screens/AppStyleSettings'

export type SettingsTab = 'geral' | 'aparencia' | 'lojas' | 'emulacao' | 'jogo' | 'avisos' | 'musica' | 'telemovel' | 'windows'
export const SETTINGS_TABS: { key: SettingsTab; label: string }[] = [
  { key: 'geral', label: 'Geral' },
  { key: 'windows', label: 'Windows' },
  { key: 'aparencia', label: 'Aparência' },
  { key: 'lojas', label: 'Lojas e contas' },
  { key: 'emulacao', label: 'Emulação' },
  { key: 'jogo', label: 'No jogo' },
  { key: 'avisos', label: 'Notificações' },
  { key: 'musica', label: 'Música e Discord' },
  { key: 'telemovel', label: 'Aparelhos' }
]

/** Os separadores deste aparelho: o do Windows não existe na Steam Deck. */
export const tabsFor = (d: SettingsView): typeof SETTINGS_TABS => SETTINGS_TABS.filter((x) => x.key !== 'windows' || d.windows)

/** Uma definição que a pesquisa encontra. O título é o da linha no ecrã (o data-setting dela). */
export interface SettingEntry {
  tab: SettingsTab
  title: string
  /** outras palavras com que se procura */
  words?: string
  /** a linha onde vai parar, quando não é a do título */
  at?: string
  /** a parte da Aparência */
  part?: LookPart
  /** o grupo que é preciso abrir */
  fold?: string
  /** só existe em alguns aparelhos */
  when?: (d: SettingsView) => boolean
}

const WIDGETS = 'overlay-widgets'

const onPets = (d: SettingsView): boolean => !!d.pet
const onWindows = (d: SettingsView): boolean => !!d.windows

export const SETTINGS_INDEX: SettingEntry[] = [
  { tab: 'geral', title: 'Fechar a janela deixa o Ourox em segundo plano', words: 'minimizar tabuleiro relógio sair' },
  { tab: 'geral', title: 'Iniciar o Ourox com o Windows', words: 'arranque ligar o pc automático', when: (d) => d.openAtLogin !== null },
  { tab: 'geral', title: 'Perguntar onde fiquei ao fechar um jogo', words: 'nota frase resumo sessão lembrar' },
  { tab: 'geral', title: 'Guardar cópias dos saves', words: 'progresso gravação jogo salvar repor backup segurança ligar desligar' },
  { tab: 'geral', title: 'Pasta das cópias', words: 'saves disco externo backup', at: 'Guardar cópias dos saves' },
  { tab: 'geral', title: 'Espaço para as cópias', words: 'saves gb disco limite', at: 'Guardar cópias dos saves' },
  { tab: 'geral', title: 'Usar um código', words: 'desbloquear segredo abrir cena cartão tema conjunto perfil' },
  { tab: 'geral', title: 'Registo da app', words: 'log erros problema ajuda' },
  { tab: 'geral', title: 'Procurar atualizações', words: 'versão nova atualizar update' },

  { tab: 'windows', title: 'Jogos recentes no ícone do Ourox', words: 'barra de tarefas botão direito lista tabuleiro relógio', when: onWindows },
  { tab: 'windows', title: 'Progresso e novidades na barra de tarefas', words: 'instalação percentagem ponto dourado ícone conquista', when: onWindows },
  { tab: 'windows', title: 'Jogos no menu Iniciar', words: 'atalho atalhos pesquisa', when: onWindows },
  { tab: 'windows', title: 'Abrir links do Ourox', words: 'amigo discord partilhar mandar jogo perfil', when: onWindows },
  { tab: 'windows', title: 'Procura rápida', words: 'atalho teclas abrir jogo caixa pesquisa', when: onWindows },
  { tab: 'windows', title: 'Teclas da procura rápida', words: 'atalho teclado mudar', when: (d) => !!d.windows?.quick },
  { tab: 'windows', title: 'Claro ou escuro como o Windows', words: 'modo tema automático sistema noite dia', when: onWindows },
  { tab: 'windows', title: 'Cor de destaque do Windows', words: 'botões sistema acento', when: onWindows },
  { tab: 'windows', title: 'Abrir em Big Picture ao ligar o PC', words: 'arranque tv ecrã inteiro iniciar', when: (d) => !!d.windows && d.openAtLogin !== null },

  { tab: 'aparencia', part: 'temas', title: 'Temas', words: 'tema skin cores visual' },
  { tab: 'aparencia', part: 'temas', title: 'Trocar temas com amigos', words: 'código partilhar tema' },
  { tab: 'aparencia', part: 'medida', title: 'Tom', words: 'tons fundo cinzento base modo claro escuro noite dia', when: (d) => activePalette(d.appearance) === null },
  { tab: 'aparencia', part: 'medida', title: 'Cor', words: 'modo claro escuro destaque botões' },
  { tab: 'aparencia', part: 'medida', title: 'Bordas', words: 'moldura painéis' },
  { tab: 'aparencia', part: 'medida', title: 'Opções do tema', words: 'neon bd cena cenário luzes trama destaque efeitos tinta cor', when: (d) => !!OPTIONS[styleOf(d.appearance).palette] },
  { tab: 'aparencia', part: 'medida', title: 'Fundo', words: 'imagem desenho janela fotografia foto minha papel de parede wallpaper hd alta definição desfoque escurecer clarear' },
  { tab: 'aparencia', part: 'medida', title: 'Letra', words: 'fonte tipo texto' },
  { tab: 'aparencia', part: 'medida', title: 'Menu', words: 'barra lateral posição navegação' },
  { tab: 'aparencia', part: 'medida', title: 'Forma', words: 'cantos vidro sólido material disposição contínuo blocos' },
  { tab: 'aparencia', part: 'medida', title: 'Ícone da app', words: 'barra de tarefas logótipo' },
  { tab: 'aparencia', part: 'inicio', title: 'O teu Início, por peças', words: 'ordem secções desafios novidades recentes' },
  { tab: 'aparencia', part: 'inicio', title: 'Arranque do tema', words: 'entrada abertura logótipo consola animação' },
  { tab: 'aparencia', part: 'inicio', title: 'Jogos na Biblioteca', words: 'vista capa banner caixa disco logótipo' },
  { tab: 'aparencia', part: 'inicio', title: 'Jogos a 100%', words: 'platina selo moldura completos' },
  { tab: 'aparencia', part: 'inicio', title: 'Lojas', words: 'nome ícone etiqueta plataforma' },

  { tab: 'lojas', title: 'Conta da Steam', words: 'ligar atualizar família' },
  { tab: 'lojas', title: 'Contas das lojas', words: 'epic gog xbox ea ubisoft rockstar playstation psn nintendo battle.net ligar' },
  { tab: 'lojas', title: 'Pastas de jogos', words: 'sem loja disco juntar jogo antigo' },
  { tab: 'lojas', title: 'Chave da Steam', words: 'api web key conquistas', fold: 'steam-key' },
  { tab: 'lojas', title: 'Chave do GG.deals', words: 'api key preços comprar ggdeals', fold: 'precos' },
  { tab: 'lojas', title: 'Chave da SteamGridDB', words: 'api key imagens capas dos jogos', fold: 'imagens' },

  { tab: 'emulacao', title: 'Emuladores', words: 'retroarch pcsx2 dolphin duckstation ppsspp consola' },
  { tab: 'emulacao', title: 'Pastas dos jogos', words: 'roms consola iso' },
  { tab: 'emulacao', title: 'RetroAchievements', words: 'conquistas retro conta chave' },

  { tab: 'jogo', title: 'Abrir o overlay', words: 'atalho teclas', when: (d) => !d.padCombo },
  { tab: 'jogo', title: 'Abrir no Ambiente de Trabalho', words: 'overlay atalho teclas', when: (d) => !!d.padCombo },
  { tab: 'jogo', title: 'Abrir no Modo de Jogo', words: 'overlay botões comando steam deck', when: (d) => !!d.padCombo },
  { tab: 'jogo', title: 'Seguir a luz do jogo', words: 'overlay vidro claro escuro' },
  { tab: 'jogo', title: 'Widgets', words: 'overlay fixos hora música sessão conquista chat amigos', fold: WIDGETS },
  { tab: 'jogo', title: 'Arrumar widgets', words: 'overlay arrastar posição', fold: WIDGETS },
  { tab: 'jogo', title: 'Opacidade dos fixos', words: 'overlay transparência widgets', fold: WIDGETS },
  { tab: 'jogo', title: 'Só aparecem quando há novidades', words: 'overlay widgets fixos esconder', fold: WIDGETS },
  { tab: 'jogo', title: 'Encolher os fixos e abrir ao passar o rato', words: 'overlay widgets minimizar', fold: WIDGETS },
  { tab: 'jogo', title: 'Escolher o pet', words: 'pets kitsu ouro fénix gelatina sombra geada grifo boneco ecrã animal', when: onPets },
  { tab: 'jogo', title: 'Vestir o pet', words: 'roupa roupas armadura samurai cavaleiro feiticeiro pirata viking astronauta detetive coroa óculos acessório vestir', when: onPets },
  { tab: 'jogo', title: 'Onde aparece o pet', words: 'pets sempre jogos overlay', when: (d) => !!d.pet?.pet },
  { tab: 'jogo', title: 'Tamanho do pet', words: 'pets grande pequeno', when: (d) => !!d.pet?.pet },
  { tab: 'jogo', title: 'Pet sossegado', words: 'pets dormir quieto canto', when: (d) => !!d.pet?.pet },
  { tab: 'jogo', title: 'Permissões dos pets', words: 'traquinices autorizar janelas', fold: 'pet-permissoes', when: onPets },
  { tab: 'jogo', title: 'Aspirar e minimizar janelas', words: 'pets gelatina permissão', fold: 'pet-permissoes', when: onPets },
  { tab: 'jogo', title: 'Empurrar janelas', words: 'pets sombra permissão', fold: 'pet-permissoes', when: onPets },
  { tab: 'jogo', title: 'Congelar janelas', words: 'pets geada gelo permissão', fold: 'pet-permissoes', when: onPets },
  { tab: 'jogo', title: 'Levar janelas', words: 'pets grifo permissão', fold: 'pet-permissoes', when: onPets },
  { tab: 'jogo', title: 'Frequência das traquinices', words: 'pets minutos vezes', fold: 'pet-permissoes', when: onPets },
  { tab: 'jogo', title: 'Apps em que nenhum pet mexe', words: 'pets proibir lista programas', fold: 'pet-permissoes', when: onPets },
  { tab: 'jogo', title: 'Big Picture', words: 'tv ecrã inteiro comando sofá', when: (d) => !!d.bigPicture },
  { tab: 'jogo', title: 'Ao ligar um comando', words: 'big picture gamepad xbox playstation', when: (d) => !!d.bigPicture },
  { tab: 'jogo', title: 'Confirmar na Switch', words: 'big picture nintendo comando botão', when: (d) => !!d.bigPicture },

  { tab: 'avisos', title: 'Mostrar um pop-up quando desbloqueio uma conquista', words: 'notificação aviso' },
  { tab: 'avisos', title: 'Aviso de conquista', words: 'notificação pop-up estilo aspeto ilha épico cartucho' },
  { tab: 'avisos', title: 'Posição do aviso', words: 'notificação pop-up canto ecrã teste' },
  { tab: 'avisos', title: 'Som', words: 'notificação pop-up barulho áudio ficheiro mp3' },
  { tab: 'avisos', title: 'Volume', words: 'notificação som barulho áudio' },
  { tab: 'avisos', title: 'Ilha no jogo', words: 'notificação overlay pílula música' },
  { tab: 'avisos', title: 'Mostrar mensagens novas por cima do jogo', words: 'notificação discord chat overlay' },
  { tab: 'avisos', title: 'Avisar quando chega uma mensagem', words: 'notificação discord chat' },
  { tab: 'avisos', title: 'Mostrar as reações dos amigos', words: 'notificação discord coração susto' },

  { tab: 'musica', title: 'Fonte da música', words: 'spotify windows ligar conta playlists' },
  { tab: 'musica', title: 'Discord', words: 'entrar conta ligar amigos' },
  { tab: 'musica', title: 'Mostrar o meu jogo no Discord', words: 'presença a jogar estado' },
  { tab: 'musica', title: 'Partilhar o meu perfil Ourox com amigos', words: 'discord privacidade' },
  { tab: 'musica', title: 'Escrever no chat durante o jogo', words: 'discord atalho teclas overlay mensagem' },

  { tab: 'telemovel', title: 'PC e Steam Deck', words: 'aparelhos ligar sincronizar histórico código' },
  { tab: 'telemovel', title: 'Ourox no telemóvel', words: 'iphone android qr aparelhos' }
]

export function settingEntry(title: string): SettingEntry {
  const e = SETTINGS_INDEX.find((x) => x.title === title)
  if (!e) throw new Error(`Definição desconhecida: ${title}`)
  return e
}

const PART_LABELS: Record<LookPart, string> = { temas: 'Temas', medida: 'À tua medida', inicio: 'Início e Biblioteca' }
/** onde está, como se lê no ecrã: "Aparência › À tua medida" */
export function tabLabel(e: SettingEntry): string {
  const tab = SETTINGS_TABS.find((x) => x.key === e.tab)?.label ?? ''
  return e.part ? `${tab} › ${PART_LABELS[e.part]}` : tab
}

/** Todas as palavras procuradas têm de aparecer; as que estão no título contam mais. */
export function findSettings(query: string, d: SettingsView): SettingEntry[] {
  if (!query.trim()) return []
  const words = foldName(query).split(' ')
  return SETTINGS_INDEX
    .filter((e) => !e.when || e.when(d))
    .map((e) => {
      const title = foldName(e.title)
      const all = ` ${title} ${foldName(`${e.words ?? ''} ${tabLabel(e)}`)}`
      if (!words.every((w) => all.includes(` ${w}`))) return { e, score: 0 }
      const inTitle = words.filter((w) => ` ${title}`.includes(` ${w}`)).length
      // "som" quer a linha Som antes de outra que só fale de som
      return { e, score: 1 + inTitle * 2 + (words.some((w) => title.startsWith(w)) ? 1 : 0) + (words.includes(title) ? 2 : 0) }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e)
}

/** Antes de abrir o separador: deixa aberta a parte da Aparência e o grupo onde a definição está. */
export function prepareSetting(e: SettingEntry): void {
  if (e.part) openLookPart(e.part)
  if (e.fold) openFold(e.fold)
}

// a procura em curso: só há uma de cada vez
let looking = 0
/** Deixa de procurar a linha (outra escolhida, ou as Definições fecharam). */
export function stopReveal(): void { window.clearTimeout(looking) }

/** Vai até à definição e assinala-a. As linhas podem ainda estar a carregar: espera por elas até 2 segundos. */
export function revealSetting(e: SettingEntry): void {
  stopReveal()
  const name = e.at ?? e.title
  let tries = 0
  const find = (): void => {
    const el = [...document.querySelectorAll<HTMLElement>('#settings-panel [data-setting]')].find((x) => x.dataset.setting === name)
    if (!el) {
      if (++tries < 40) looking = window.setTimeout(find, 50)
      return
    }
    el.scrollIntoView?.({ block: 'center' })
    // o foco fica na linha: o Tab a seguir vai para o controlo dela
    el.tabIndex = -1
    el.focus({ preventScroll: true })
    el.classList.add('ag-found')
    window.setTimeout(() => el.classList.remove('ag-found'), 2400)
  }
  looking = window.setTimeout(find, 50)
}
