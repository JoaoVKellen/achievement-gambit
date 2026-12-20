import type { Appearance, LayoutChoice, LookChoice, ModeChoice, SteamStatus } from '../../../shared/api'
import { RefreshButton } from '../components/RefreshButton'
import { Panel, Screen, Segmented, PageTitle, SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { DEFAULT_APPEARANCE, useTheme } from '../theme'
import { PRIVATE_PROFILE_MESSAGE, SteamKeyGuide } from './SteamKeyGuide'
import { AccountRow } from './Accounts'
import { glass, pane } from '../glass'

export const STEAM_MESSAGES: Record<SteamStatus, string> = {
  ok: 'A Steam está ligada e as conquistas são atualizadas automaticamente.',
  offline: 'Sem ligação à internet. A app usa os dados guardados e volta a tentar mais tarde.',
  'perfil-privado': PRIVATE_PROFILE_MESSAGE,
  chave: 'A Steam recusou a chave. Confirma que a copiaste completa e que é a tua.',
  erro: 'Algo correu mal ao falar com a Steam. A app tenta outra vez no próximo ciclo.',
  'sem-chave': 'Falta a chave da Steam Web API para recolher as conquistas. O guia para a obter está mais abaixo.',
  'sem-conta': 'A Steam tem de estar instalada e com a sessão iniciada neste PC.'
}

export const STEAM_ERROR_MESSAGES: Record<string, string> = {
  'perfil-privado': 'Perfil Steam privado.',
  chave: 'A Steam recusou a chave.',
  offline: 'Sem ligação à Steam.',
  erro: 'Erro inesperado ao falar com a Steam.'
}

const MODE_OPTIONS: { value: ModeChoice; label: string }[] = [
  { value: 'escuro', label: 'Escuro' },
  { value: 'claro', label: 'Claro' }
]
const LOOK_OPTIONS: { value: LookChoice; label: string }[] = [
  { value: 'vidro', label: 'Vidro' },
  { value: 'solido', label: 'Sólido' }
]
const LAYOUT_OPTIONS: { value: LayoutChoice; label: string }[] = [
  { value: 'blocos', label: 'Blocos' },
  { value: 'continuo', label: 'Contínuo' }
]

export function Settings({ appearance: shown, onAppearanceChange }: { appearance?: Appearance; onAppearanceChange?: (a: Appearance) => void }): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getSettings(), [])
  const appearance = shown ?? data?.appearance ?? DEFAULT_APPEARANCE
  const change = onAppearanceChange ?? ((a: Appearance) => { void api().setAppearance(a) })
  if (!data) return <Screen>{null}</Screen>
  const bad = data.steamStatus !== 'ok'
  return (
    <Screen>
      <PageTitle>Definições</PageTitle>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <SectionTitle>Aparência</SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Tema</span>
            <Segmented label="Tema" value={appearance.mode} onChange={(mode) => change({ ...appearance, mode })} options={MODE_OPTIONS} />
            <span style={{ fontSize: 12, color: t.sub }}>Também na lua/sol da barra de cima.</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Material</span>
            <Segmented label="Material" value={appearance.look} onChange={(look) => change({ ...appearance, look })} options={LOOK_OPTIONS} />
            <span style={{ fontSize: 12, color: t.sub }}>Vidro fosco translúcido ou painéis sólidos.</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Disposição</span>
            <Segmented label="Disposição" value={appearance.layout} onChange={(layout) => change({ ...appearance, layout })} options={LAYOUT_OPTIONS} />
            <span style={{ fontSize: 12, color: t.sub }}>Painéis separados, ou tudo num só painel com linhas.</span>
          </div>
        </div>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Steam</SectionTitle>
        <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, ...pane(t), ...(bad ? { background: t.warnSoft } : {}) }}>
          {data.steamName && <span style={{ fontSize: 13, color: t.sub }}>Conta: {data.steamName}</span>}
          <p role={bad ? 'status' : undefined} style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: bad ? t.warn : t.text }}>
            {STEAM_MESSAGES[data.steamStatus]}
          </p>
        </Panel>
        <div><RefreshButton /></div>
        {data.steamErrors.length > 0 && (
          <ul aria-label="Erros da última recolha" style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: t.sub, lineHeight: 1.6 }}>
            {data.steamErrors.map((c) => <li key={c}>{STEAM_ERROR_MESSAGES[c] ?? `Erro: ${c}`}</li>)}
          </ul>
        )}
      </section>

      <section id="contas" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Contas das lojas</SectionTitle>
        <p style={{ margin: 0, fontSize: 14, color: t.sub, lineHeight: 1.5 }}>
          Liga cada loja uma vez, na página oficial dela, para veres toda a biblioteca, também os jogos não instalados. Cada loja tem o seu guia.
        </p>
        {data.accounts.map((a) => <AccountRow key={a.id} a={a} />)}
        <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
          Battle.net e Rockstar Games: os jogos instalados aparecem sozinhos, sem ligar conta. As conquistas vêm da lista da Steam do mesmo jogo.
        </p>
      </section>

      <section id="steam-key" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Chave da Steam</SectionTitle>
        <SteamKeyGuide hasKey={data.hasKey} steamName={data.steamName} />
      </section>

      <p style={{ margin: 0, fontSize: 13, color: t.sub }}>
        Achievement Gambit {data.appVersion ? `versão ${data.appVersion}` : '(versão de desenvolvimento)'}
      </p>
    </Screen>
  )
}
