import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BP_THEMES, TOAST_POSITIONS, type BpTheme, type DevicesView, type ManualCheck, type NotificationSettings, type SettingsView } from '../../../shared/api'
import { OVERLAY_WIDGETS, WIDGET_LABELS } from '../../../shared/overlayLayout'
import { PAD_BUTTONS, PAD_BUTTON_LABELS, type PadCombo } from '../../../shared/padCombo'
import { OPTIONS, isPalco } from '../../../shared/appStyle'
import { GENERAL_ONLY, api, useData } from '../data'
import { DEVICE_PROBLEMS, deviceName } from '../devices'
import { fmtAgo } from '../format'
import { storeName, storeStates, type StoreId } from './BpStores'
import { showNotes } from '../components/UpdateBanner'
import { POSITION_LABELS } from '../screens/NotificationSettings'
import { T } from './pieces'

/**
 * Definições do Big Picture: só as que fazem sentido no sofá, uma por linha. Cima e baixo escolhem a linha,
 * esquerda e direita mudam o valor e o botão de confirmar liga, desliga ou faz a ação.
 */
export interface BpRow {
  id: string
  /** título do grupo, na primeira linha de cada um */
  group?: string
  title: string
  help?: string
  value?: string
  /** muda o valor; sem ela a linha é um botão */
  step?(dir: -1 | 1): void
  press(): void
}

export const BP_THEME_NAMES: Record<BpTheme, string> = { ourox: 'Ourox', bolso: 'Bolso', prisma: 'Cristal', cinema: 'Cinema', conves: 'Convés' }

export const BP_THEME_HELP: Record<BpTheme, string> = {
  ourox: 'O destaque em grande e a fila por baixo.', bolso: 'Um menu em cruz com uma cor por mês.', prisma: 'Cartões altos de vidro, com luz por trás.',
  cinema: 'A arte do jogo enche o ecrã, com as capas em baixo.', conves: 'O jogo escolhido maior e quatro números por baixo.'
}

/** A versão já descarregada e pronta a instalar, ou null. */
export function useUpdateReady(): string | null {
  const { data } = useData((a) => a.getUpdateState(), [], undefined, ['atualizacao'])
  return data?.ready ? data.version : null
}

/** Uma linha discreta no Início, em vez do aviso da app: instala-se nas Definições, quando se quiser. */
export function BpVersion({ style }: { style?: CSSProperties }): JSX.Element | null {
  const v = useUpdateReady()
  return v ? <span data-testid="bp-versao" style={style}>Versão {v} pronta. Instala-a em Definições.</span> : null
}

export const onOff = (v: boolean): string => (v ? 'Ligado' : 'Desligado')
/** o valor a seguir na lista, a dar a volta */
export function cycle<T>(list: readonly T[], value: T, dir: -1 | 1): T {
  return list[(list.indexOf(value) + dir + list.length) % list.length]
}

function updateText(c: ManualCheck): string {
  switch (c.status) {
    case 'latest': return 'Já tens a versão mais recente.'
    case 'downloading': return `A descarregar a versão ${c.version}. A app volta a abrir sozinha no fim.`
    case 'installing': return `A instalar a versão ${c.version}.`
    case 'unavailable': return 'Esta versão não se atualiza sozinha.'
    case 'error': return c.reason === 'a-publicar' ? 'Há uma versão a ser publicada. Tenta daqui a uns minutos.' : 'Não foi possível verificar. Confirma a ligação à internet.'
  }
}

export function useBpSettings(onOpenSettings: () => void, devices: { view: DevicesView | null; run: (job: () => Promise<DevicesView>) => void; open: () => void }, onStore: (id: StoreId | 'todas') => void): BpRow[] {
  const { data, reload } = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  const update = useUpdateReady()
  const [s, setS] = useState<SettingsView | null>(data)
  const [notes, setNotes] = useState<Record<string, string>>({})
  // toques seguidos no comando partem sempre do último valor, e não do que ainda está a ser guardado
  const latest = useRef(s)
  const pending = useRef(0)
  const put = (next: SettingsView | null): void => { latest.current = next; setS(next) }
  useEffect(() => { if (data && pending.current === 0) put(data) }, [data])
  if (!s) return []

  const note = (id: string, text: string): void => setNotes((n) => ({ ...n, [id]: text }))
  const save = (id: string, change: (cur: SettingsView) => { next: SettingsView; send: () => Promise<unknown> }): void => {
    if (!latest.current) return
    const { next, send } = change(latest.current)
    put(next)
    note(id, '')
    pending.current++
    send().catch(() => note(id, 'Não foi possível guardar.')).finally(() => { pending.current--; if (pending.current === 0) reload() })
  }
  const act = (id: string, busy: string, run: () => Promise<string>): void => {
    note(id, busy)
    run().then((t) => note(id, t), () => note(id, 'Não deu. Tenta outra vez.'))
  }
  const choice = (row: Omit<BpRow, 'press' | 'step'>, step: (dir: -1 | 1) => void): BpRow => ({ ...row, help: notes[row.id] || row.help, step, press: () => step(1) })
  const button = (row: Omit<BpRow, 'press' | 'step'>, press: () => void): BpRow => ({ ...row, help: notes[row.id] || row.help, press })

  const notif = (id: string, change: (n: NotificationSettings) => Partial<NotificationSettings>): void => save(id, (cur) => {
    const n = { ...cur.notifications, ...change(cur.notifications) }
    const { customSound: _file, ...send } = n
    return { next: { ...cur, notifications: n }, send: () => api().setNotifications(send) }
  })
  const combo = (id: string, at: 0 | 1, dir: -1 | 1): void => save(id, (cur) => {
    const c = [...(cur.padCombo as PadCombo)] as PadCombo
    c[at] = cycle(PAD_BUTTONS.filter((b) => b !== c[1 - at]), c[at], dir)
    return { next: { ...cur, padCombo: c }, send: () => api().setPadCombo(c) }
  })

  const deviceRows = (): BpRow[] => {
    const v = devices.view
    if (!v?.available) return []
    const bad = v.problem && DEVICE_PROBLEMS[v.problem]
    if (!v.linked) return [button({ id: 'ligar', group: 'PC e Steam Deck', title: 'Ligar a outro aparelho', help: bad || 'A biblioteca, as horas, as conquistas, o nível e o perfil ficam iguais nos dois.' }, devices.open)]
    return [
      button({ id: 'trocar', group: 'PC e Steam Deck', title: v.devices.length > 0 ? `Ligado a ${v.devices.map(deviceName).join(', ')}` : 'À espera do outro aparelho', help: bad || (v.syncedAt === null ? 'Ainda não trocou dados.' : `Iguais ${fmtAgo(Math.floor(v.syncedAt / 1000))}. Carrega para atualizar agora.`) }, () => devices.run(() => api().syncDevices())),
      choice({ id: 'aparencia', title: 'Mesma aparência em todos', help: 'Tema, cores e avisos de conquista.', value: onOff(v.sameLook) }, () => devices.run(() => api().setDeviceSameLook(!v.sameLook))),
      button({ id: 'desligar', title: 'Desligar dos outros aparelhos' }, devices.open)
    ]
  }

  const deck = s.padCombo !== undefined
  const rows: BpRow[] = [
    ...(update ? [button({ id: 'instalar', group: 'Versão nova', title: `Instalar a versão ${update}`, help: 'Fecha e volta a abrir o Ourox.' }, () => act('instalar', 'A reiniciar…', async () => { await api().installUpdate(); return 'A reiniciar…' }))] : []),
    choice({ id: 'bp-tema', group: 'Big Picture', title: 'Tema', help: BP_THEME_HELP[s.bigPicture.theme], value: BP_THEME_NAMES[s.bigPicture.theme] }, (d) => save('bp-tema', (cur) => {
      const theme = cycle(BP_THEMES, cur.bigPicture.theme, d)
      return { next: { ...cur, bigPicture: { ...cur.bigPicture, theme } }, send: () => api().setBigPictureSettings({ theme }) }
    }))
  ]
  const look = s.bigPicture.theme
  if (isPalco(look)) {
    const colors = OPTIONS[look]![0].options
    rows.push(choice({ id: 'bp-cor', title: 'Cor', value: (colors[s.bigPicture.color] ?? colors[0]).name }, (d) => save('bp-cor', (cur) => {
      const color = cycle(colors.map((_, i) => i), cur.bigPicture.color, d)
      return { next: { ...cur, bigPicture: { ...cur.bigPicture, color } }, send: () => api().setBigPictureSettings({ color }) }
    })))
  }
  const flipText = (): void => save('letra', (cur) => {
    const bigText = !cur.bigPicture.bigText
    return { next: { ...cur, bigPicture: { ...cur.bigPicture, bigText } }, send: () => api().setBigPictureSettings({ bigText }) }
  })
  rows.push(choice({ id: 'letra', title: 'Tamanho da letra', help: look === 'bolso' && !deck ? 'Com a letra grande, o menu enche o ecrã.' : undefined, value: s.bigPicture.bigText ? 'Grande' : 'Normal' }, flipText))
  // as que precisam de atenção primeiro; as por ligar ficam em "Todas as lojas"
  const linked = storeStates(s).filter((x) => x.linked)
  linked.sort((a, b) => Number(b.bad) - Number(a.bad)).forEach((x, i) => rows.push(button({ id: `loja-${x.id}`, group: i === 0 ? 'Lojas e contas' : undefined, title: storeName(x.id), value: x.text }, () => onStore(x.bad ? x.id : 'todas'))))
  const ok = linked.filter((x) => !x.bad).length
  rows.push(button({ id: 'lojas', group: linked.length === 0 ? 'Lojas e contas' : undefined, title: 'Todas as lojas', value: ok === 1 ? '1 ligada' : `${ok} ligadas` }, () => onStore('todas')))
  if (s.padCombo) {
    rows.push(
      choice({ id: 'botao1', group: 'Overlay', title: 'Primeiro botão', help: 'Carrega nos dois ao mesmo tempo, com o jogo à frente, para abrir e fechar.', value: PAD_BUTTON_LABELS[s.padCombo[0]] }, (d) => combo('botao1', 0, d)),
      choice({ id: 'botao2', title: 'Segundo botão', help: 'O jogo também os recebe: escolhe dois que ele não use juntos.', value: PAD_BUTTON_LABELS[s.padCombo[1]] }, (d) => combo('botao2', 1, d))
    )
  }
  // na Steam Deck o overlay só se vê: o chat e os amigos não aparecem lá
  for (const w of OVERLAY_WIDGETS.filter((x) => !deck || (x !== 'chat' && x !== 'amigos'))) {
    const id = `widget-${w}`
    const flip = (): void => save(id, (cur) => {
      const l = cur.overlayLayout
      const next = { ...l, widgets: { ...l.widgets, [w]: { ...l.widgets[w], overlay: !l.widgets[w].overlay } } }
      return { next: { ...cur, overlayLayout: next }, send: () => api().setOverlayLayout(next) }
    })
    rows.push(choice({ id, group: rows.some((r) => r.group === 'Overlay') ? undefined : 'Overlay', title: `${WIDGET_LABELS[w]} no overlay`, value: onOff(s.overlayLayout.widgets[w].overlay) }, flip))
  }
  rows.push(
    choice({ id: 'avisos', group: 'Conquistas', title: 'Avisos de conquista', value: onOff(s.notifications.enabled) }, () => notif('avisos', (n) => ({ enabled: !n.enabled }))),
    choice({ id: 'posicao', title: 'Onde aparecem', value: POSITION_LABELS[s.notifications.position] }, (d) => notif('posicao', (n) => ({ position: cycle(TOAST_POSITIONS, n.position, d) }))),
    choice({ id: 'volume', title: 'Volume do som', value: `${s.notifications.volume}%` }, (d) => notif('volume', (n) => ({ volume: Math.min(100, Math.max(0, n.volume + d * 10)) }))),
    button({ id: 'testar', title: 'Experimentar o aviso' }, () => act('testar', 'A mostrar…', async () => { await api().testNotification(); return 'É assim que vais ver cada conquista.' })),
    ...deviceRows(),
    button({ id: 'biblioteca', group: 'App', title: 'Atualizar a biblioteca', help: 'Procura jogos e conquistas novos.' }, () => act('biblioteca', 'A atualizar…', async () => { await api().refresh(); return 'Biblioteca atualizada.' })),
    button({ id: 'versao', title: 'Procurar atualizações', help: s.appVersion ? `Tens a versão ${s.appVersion}.` : undefined }, () => act('versao', 'A procurar…', async () => updateText(await api().checkForUpdates()))),
    button({ id: 'novidades', title: 'Ver as novidades desta versão' }, showNotes),
    button({ id: 'todas', title: 'Todas as definições', help: 'Aparência e o resto. Sai do Big Picture; usa o ecrã tátil ou o rato.' }, onOpenSettings)
  )
  return rows
}

interface RowsProps {
  rows: BpRow[]
  on: (i: number) => boolean
  item: (i: number) => { onMouseEnter: () => void; ref?: (el: HTMLElement | null) => void }
}

export function BpSettings(p: RowsProps): JSX.Element {
  return <BpRows title="Definições" width={1240} {...p} />
}

/** Lista de escolhas por linhas, com o título da página por cima. */
export function BpRows({ title, note, alert = false, width, rows, on, item }: RowsProps & {
  title: string; width: number
  /** uma frase ao lado do título; alert = é um erro */
  note?: string; alert?: boolean
}): JSX.Element {
  return (
    <div style={{ position: 'absolute', left: 96, width: width + 48, top: 150, bottom: 100, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 24 }}>
        <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.02em' }}>{title}</span>
        {note && <span role={alert ? 'alert' : undefined} style={{ fontSize: T(20), color: alert ? '#FFB4A8' : '#C9CED8' }}>{note}</span>}
      </div>
      <div className="bp-scroll" style={{ flex: 1, minHeight: 0, padding: '14px 24px 24px', margin: '0 -24px' }}>
        <div style={{ width, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {rows.map((r, i) => {
            const foc = on(i)
            const { ref, onMouseEnter } = item(i)
            return (
              <div key={r.id} ref={ref} style={{ display: 'flex', flexDirection: 'column', gap: 12, scrollMargin: 30 }}>
                {r.group && <h2 style={{ margin: 0, fontSize: T(22), fontWeight: 700, color: '#C9D4FF', padding: `${i === 0 ? 0 : 20}px 8px 0` }}>{r.group}</h2>}
                <button
                  type="button" className="bp-btn bp-fx" aria-label={r.value ? `${r.title}: ${r.value}` : r.title} aria-current={foc || undefined}
                  onMouseEnter={onMouseEnter} onClick={r.press}
                  style={{ minHeight: 92, padding: '16px 28px', borderRadius: 26, display: 'flex', alignItems: 'center', gap: 28, color: '#fff', background: foc ? 'rgba(255,255,255,0.22)' : 'rgba(20,22,28,0.55)', boxShadow: foc ? '0 20px 40px rgba(0,0,0,0.4), 0 0 0 3px rgba(255,255,255,0.7)' : 'none' }}
                >
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <span style={{ fontSize: T(26), fontWeight: 700 }}>{r.title}</span>
                    {r.help && <span role="status" style={{ fontSize: T(19), color: '#C9CED8' }}>{r.help}</span>}
                  </span>
                  {r.value && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: T(24), fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {r.step && <span aria-hidden="true" style={{ opacity: foc ? 1 : 0 }}>‹</span>}{r.value}{r.step && <span aria-hidden="true" style={{ opacity: foc ? 1 : 0 }}>›</span>}
                    </span>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
