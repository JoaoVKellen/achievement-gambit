import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../renderer/src/theme'
import { codeFromLink, formatCode, normalizeCode } from '../shared/mobile/crypto'
import { isCompleteCode, type PairResult, type Session } from './session'
import { Icon, type IconName } from './ui'

/** O Chrome do Android oferece instalar com um toque; o Safari não, por isso explica-se. */
interface InstallPrompt extends Event { prompt(): Promise<unknown> }
export const isApple = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

export function Install({ onSkip }: { onSkip: () => void }): JSX.Element {
  const t = useTheme()
  const [offer, setOffer] = useState<InstallPrompt | null>(null)
  const [done, setDone] = useState(false)
  useEffect(() => {
    const ready = (e: Event): void => { e.preventDefault(); setOffer(e as InstallPrompt) }
    const installed = (): void => setDone(true)
    window.addEventListener('beforeinstallprompt', ready)
    window.addEventListener('appinstalled', installed)
    return () => { window.removeEventListener('beforeinstallprompt', ready); window.removeEventListener('appinstalled', installed) }
  }, [])
  const steps: [IconName, string, string][] = isApple()
    ? [['share', 'Carrega em Partilhar', 'No Safari, na barra do navegador'], ['plus', 'Escolhe "Ecrã principal"', 'Desce na lista até encontrares'], ['phone', 'Abre o Ourox pelo ícone', 'E lê outra vez o código que está no PC']]
    : [['share', 'Abre o menu do navegador', 'Os três pontos, em cima à direita'], ['plus', 'Escolhe "Instalar" ou "Adicionar ao ecrã principal"', 'O nome muda com o navegador'], ['phone', 'Abre o Ourox pelo ícone', 'E lê outra vez o código que está no PC']]
  return (
    <main className="mv-pair">
      <img src="/icone-192.png" alt="" width={104} height={104} className="mv-logo" />
      <h1 className="mv-title">{done ? 'Já está instalado' : 'Põe o Ourox no ecrã principal'}</h1>
      <p style={{ color: t.sub }}>{done ? 'Abre-o pelo ícone e lê outra vez o código que está no PC.' : 'Fica com ícone próprio, abre em ecrã inteiro e funciona sem rede.'}</p>
      {!done && (offer
        ? <button type="button" className="mv-button" style={{ background: t.accentBtn, color: t.onAccent }} onClick={() => { void offer.prompt(); setOffer(null) }}>Instalar</button>
        : <ol className="mv-steps">{steps.map(([icon, title, help]) => <li key={title} style={{ borderColor: t.sep }}><span style={{ background: t.accentSoft, color: t.accentText }}><Icon name={icon} size={25} /></span><span><b>{title}</b><span style={{ color: t.sub }}>{help}</span></span></li>)}</ol>)}
      <button type="button" className="mv-link" style={{ color: t.accentText, marginTop: 'auto' }} onClick={onSkip}>Continuar no navegador</button>
    </main>
  )
}

const WHY: Record<Exclude<PairResult, 'ok'>, string> = {
  incompleto: 'O código tem 24 letras e números. Vê se falta algum.',
  recusado: 'Este código já não serve. No PC, carrega em "Outro código" e tenta com o novo.',
  rede: 'Não foi possível falar com o servidor. Vê se o telemóvel tem internet e tenta outra vez.'
}

export function Connect({ session, removed, first }: { session: Session; removed: boolean; first: string | null }): JSX.Element {
  const t = useTheme()
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pair = async (raw: string): Promise<void> => {
    setBusy(true)
    setError(null)
    const r = await session.pair(raw)
    setBusy(false)
    if (r !== 'ok') setError(WHY[r])
  }
  // o código que veio no endereço (só em quem ficou no navegador)
  const started = useRef(false)
  useEffect(() => {
    if (!first || started.current) return
    started.current = true
    void pair(first)
  })
  return (
    <main className="mv-pair">
      <h1 className="mv-title">Liga o telemóvel ao teu PC</h1>
      {removed && <p role="status" style={{ color: t.sub }}>Este telemóvel foi desligado no PC. Para voltar a ligar, lê um código novo.</p>}
      <p style={{ color: t.sub }}>No PC, abre Definições › Aparelhos, carrega em Ligar telemóvel e {typing ? 'escreve aqui o código.' : 'aponta a câmara ao código.'}</p>
      {typing ? (
        <form style={{ display: 'flex', flexDirection: 'column', gap: 12 }} onSubmit={(e) => { e.preventDefault(); void pair(text) }}>
          <label htmlFor="codigo" style={{ fontSize: 14, fontWeight: 600 }}>Código que está no PC</label>
          <input
            id="codigo" className="mv-code" value={text} autoFocus autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="K7QM-2XRA-…"
            style={{ background: t.fill, borderColor: t.edge, color: t.text }}
            onChange={(e) => {
              const full = normalizeCode(e.target.value)
              setText(full ? formatCode(full) : e.target.value.toUpperCase())
            }}
          />
          <button type="submit" className="mv-button" disabled={busy || !isCompleteCode(text)} style={{ background: t.accentBtn, color: t.onAccent }}>{busy ? 'A ligar…' : 'Ligar'}</button>
        </form>
      ) : <Scanner paused={busy} onCode={(link) => void pair(link)} onFail={() => { setTyping(true); setError('Sem acesso à câmara. Escreve o código à mão, ou autoriza a câmara nas definições do telemóvel.') }} />}
      {busy && !typing && <p role="status">A ligar…</p>}
      {error && <p role="alert" style={{ color: t.warn, background: t.warnSoft, padding: '12px 14px', borderRadius: 14 }}>{error}</p>}
      <p style={{ fontSize: 14, color: t.sub }}>Só este telemóvel consegue abrir os teus dados. A chave vem no código e não passa pelo servidor.</p>
      <button type="button" className="mv-link" style={{ color: t.accentText, marginTop: 'auto' }} onClick={() => { setError(null); setTyping(!typing) }}>{typing ? 'Ler com a câmara' : 'Escrever o código à mão'}</button>
    </main>
  )
}

const READ_EVERY_MS = 150
/** lado maior da imagem a ler: chega para o código e não aquece o telemóvel */
const READ_SIZE = 640

/** Lê o QR com a câmara. O Safari não tem leitor próprio, por isso o jsQR corre aqui; só se descarrega neste ecrã. */
function Scanner({ paused, onCode, onFail }: { paused: boolean; onCode: (link: string) => void; onFail: () => void }): JSX.Element {
  const t = useTheme()
  const video = useRef<HTMLVideoElement>(null)
  const live = useRef({ paused, onCode, onFail })
  live.current = { paused, onCode, onFail }
  useEffect(() => {
    let stream: MediaStream | null = null
    let timer = 0
    let off = false
    let last = ''
    const start = async (): Promise<void> => {
      const [{ default: read }, media] = await Promise.all([import('jsqr'), navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment' } })])
      stream = media
      const v = video.current
      if (off || !v) return media.getTracks().forEach((x) => x.stop())
      v.srcObject = media
      await v.play()
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      timer = window.setInterval(() => {
        if (live.current.paused || !ctx || !v.videoWidth) return
        const k = Math.min(1, READ_SIZE / Math.max(v.videoWidth, v.videoHeight))
        canvas.width = Math.round(v.videoWidth * k)
        canvas.height = Math.round(v.videoHeight * k)
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
        const found = read(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' })?.data
        // o mesmo código não se tenta duas vezes: só serve uma
        if (!found || found === last || !codeFromLink(found)) return
        last = found
        live.current.onCode(found)
      }, READ_EVERY_MS)
    }
    start().catch(() => { if (!off) live.current.onFail() })
    return () => {
      off = true
      window.clearInterval(timer)
      stream?.getTracks().forEach((x) => x.stop())
    }
  }, [])
  return <div className="mv-camera" style={{ color: t.accentBright }}><video ref={video} muted playsInline aria-label="Câmara" /><i /><i /><i /><i /></div>
}
