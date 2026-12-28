import { useEffect, useRef, useState } from 'react'
import type { DevicesPreview, DevicesView } from '../../shared/api'
import { api, useData } from './data'
import { fmtDuration } from './format'

/** com um código à vista pergunta-se muitas vezes, para o ecrã mudar logo que o outro aparelho o lê */
const WAITING_MS = 5000

export const DEVICE_PROBLEMS: Record<NonNullable<DevicesView['problem']>, string> = {
  rede: 'Não foi possível falar com o servidor. Confirma a ligação à internet; a app volta a tentar sozinha.',
  codigo: 'Este código não serve. Confirma-o, ou pede outro no outro aparelho: cada um dura 5 minutos e só serve uma vez.',
  cheio: 'Já tens cinco aparelhos ligados. Tira um para ligares outro.',
  versao: 'O outro aparelho tem uma versão mais nova do Ourox. Atualiza este para continuarem iguais.',
  removido: 'Este aparelho já não está ligado aos outros. O histórico que já tinha juntado ficou cá.',
  dados: 'Não deu para juntar os dados do outro aparelho, e nada mudou neste. Atualiza o Ourox nos dois e tenta outra vez.',
  copia: 'Não deu para guardar a cópia de segurança, por isso nada mudou. Vê se há espaço no disco.'
}

/** Enquanto se escreve o código ninguém volta a tentar por nós, e o mesmo código continua a servir. */
export const codeProblem = (p: NonNullable<DevicesView['problem']>): string =>
  p === 'rede' ? 'Não foi possível falar com o servidor. Confirma a internet e carrega outra vez em Continuar, com o mesmo código.' : DEVICE_PROBLEMS[p]

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

export const deviceName = (d: DevicesView['devices'][number]): string => d.name ?? 'Aparelho novo'
export const deviceKind = (d: DevicesView['devices'][number]): string => (d.kind === 'deck' ? 'Steam Deck' : d.kind === 'pc' ? 'PC' : 'À espera do sim nesse aparelho')

/** O que vai entrar neste aparelho, em linhas curtas. */
export function previewLines(p: DevicesPreview): string[] {
  const out = [
    p.sessions > 0 ? `${plural(p.sessions, 'sessão', 'sessões')} de jogo, ${fmtDuration(p.seconds)} ao todo` : '',
    p.unlocks > 0 ? plural(p.unlocks, 'conquista', 'conquistas') : '',
    p.appUnlocks > 0 ? plural(p.appUnlocks, 'conquista da app', 'conquistas da app') : '',
    p.games > 0 ? `${plural(p.games, 'jogo', 'jogos')} que este aparelho não tinha` : ''
  ].filter(Boolean)
  if (out.length === 0) out.push('Nada de novo: o outro aparelho ainda não tem histórico que falte aqui')
  out.push(p.levelAfter !== p.levelNow ? `O teu nível passa de ${p.levelNow} para ${p.levelAfter}` : `O teu nível continua a ser ${p.levelNow}`)
  return out
}

/** O estado dos aparelhos e uma maneira de fazer pedidos sem respostas trocadas. */
export function useDevices(): { view: DevicesView | null; busy: boolean; now: number; run: (job: () => Promise<DevicesView>) => void } {
  const { data } = useData((a) => a.getDevices(), [])
  const [view, setView] = useState<DevicesView | null>(null)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(Date.now)
  const seq = useRef(0)
  const working = useRef(false)
  useEffect(() => { if (data && !working.current) setView(data) }, [data])

  const waiting = !!view && (view.pairing !== null || view.devices.some((d) => d.name === null))
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now())
      if (!waiting || working.current) return
      const n = seq.current
      // uma resposta que chega depois de se carregar num botão já não vale
      void api().syncDevices().then((v) => { if (n === seq.current) setView(v) }).catch(() => undefined)
    }, waiting ? WAITING_MS : 30_000)
    return () => window.clearInterval(id)
  }, [waiting])

  const run = (job: () => Promise<DevicesView>): void => {
    if (working.current) return
    working.current = true
    const n = ++seq.current
    setBusy(true)
    job().then((v) => { if (n === seq.current) { setNow(Date.now()); setView(v) } }).catch(() => undefined).finally(() => { working.current = false; setBusy(false) })
  }
  return { view, busy, now, run }
}
