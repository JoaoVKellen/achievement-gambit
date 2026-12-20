import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ManualCheck, SteamStatus, ThemeChoice } from '../../../shared/api'
import { RefreshButton } from '../components/RefreshButton'
import { Panel, Screen, Segmented, PageTitle, SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { useTheme } from '../theme'
import { PRIVATE_PROFILE_MESSAGE, SteamKeyGuide } from './SteamKeyGuide'
import { AccountRow } from './Accounts'
import { glass } from '../glass'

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

const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'sistema', label: 'Sistema' },
  { value: 'claro', label: 'Claro' },
  { value: 'escuro', label: 'Escuro' }
]

export function Settings({ onThemeChange }: { onThemeChange?: (c: ThemeChoice) => void }): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getSettings(), [])
  const [chosen, setChosen] = useState<ThemeChoice | null>(null)
  if (!data) return <Screen>{null}</Screen>
  const bad = data.steamStatus !== 'ok'
  return (
    <Screen>
      <PageTitle>Definições</PageTitle>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Aparência</SectionTitle>
        <Segmented
          label="Tema" value={chosen ?? data.theme}
          onChange={(c) => { setChosen(c); onThemeChange?.(c); void api().setTheme(c) }}
          options={THEME_OPTIONS}
        />
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Steam</SectionTitle>
        <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8, ...glass(t), ...(bad ? { background: t.warnSoft } : {}) }}>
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

      <UpdatesSection appVersion={data.appVersion} />
    </Screen>
  )
}

export const RELEASES_URL = 'https://github.com/JoaoVKellen/achievement-gambit/releases/latest'

type CheckUi = ManualCheck | { status: 'checking' } | null

/** Versão instalada e botão "Procurar atualizações", que descarrega e instala logo a versão nova. */
export function UpdatesSection({ appVersion }: { appVersion?: string | null }): JSX.Element {
  const t = useTheme()
  const [check, setCheck] = useState<CheckUi>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  const busy = check?.status === 'checking'

  async function run(): Promise<void> {
    if (busy) return
    setCheck({ status: 'checking' })
    let r: ManualCheck
    try {
      r = await api().checkForUpdates()
    } catch {
      r = { status: 'error' }
    }
    if (alive.current) setCheck(r)
  }

  let message: ReactNode = null
  if (check) {
    switch (check.status) {
      case 'checking':
        message = 'A procurar…'
        break
      case 'latest':
        message = 'Já tens a versão mais recente.'
        break
      case 'downloading':
        message = `Encontrei a versão ${check.version}. Está a descarregar, e a app fecha e volta a abrir sozinha para a instalar quando acabar.`
        break
      case 'installing':
        message = `A instalar a versão ${check.version}. A app fecha e volta a abrir sozinha.`
        break
      case 'unavailable':
        message = check.reason === 'portable'
          ? <>A versão Portátil não se atualiza sozinha. Descarrega a nova em <a href={RELEASES_URL} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>github.com › Releases</a>, ou instala o Setup para passares a receber as atualizações automaticamente.</>
          : 'As atualizações só funcionam na app instalada.'
        break
      case 'error':
        message = 'Não foi possível verificar. Confirma a ligação à internet e tenta outra vez.'
        break
    }
  }

  return (
    <section id="atualizacoes" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Atualizações</SectionTitle>
      <p style={{ margin: 0, fontSize: 14, color: t.sub }}>
        Achievement Gambit {appVersion ? `versão ${appVersion}` : '(versão de desenvolvimento)'}
      </p>
      <div>
        <button
          type="button" disabled={busy} onClick={() => void run()} className="ag-chip"
          style={{ height: 40, padding: '0 18px', borderRadius: 999, ...glass(t), color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: busy ? 'default' : 'pointer', opacity: busy ? 0.6 : 1 }}
        >
          {busy ? 'A procurar…' : 'Procurar atualizações'}
        </button>
      </div>
      {message && <p role="status" style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: t.text }}>{message}</p>}
    </section>
  )
}
