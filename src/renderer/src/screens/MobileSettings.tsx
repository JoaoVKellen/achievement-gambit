import { useEffect, useRef, useState } from 'react'
import type { MobileView } from '../../../shared/api'
import { formatCode } from '../../../shared/mobile/crypto'
import { MAX_DEVICES } from '../../../shared/mobile/protocol'
import { QrCode } from '../components/QrCode'
import { Row, Rows, rowButton } from '../components/SettingRows'
import { SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { fmtAgo } from '../format'
import { useTheme } from '../theme'

/** com o código à vista pergunta-se muitas vezes, para o ecrã mudar logo que o telemóvel o lê */
const WAITING_MS = 3000
const IDLE_MS = 30_000

/** Definições › Aparelhos: ligar o Ourox do telemóvel a este PC. */
export function MobileSection(): JSX.Element | null {
  const t = useTheme()
  const { data } = useData((a) => a.getMobile(), [], undefined, ['telemovel'])
  const [view, setView] = useState<MobileView | null>(null)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now)
  const seq = useRef(0)
  useEffect(() => { if (data) setView(data) }, [data])

  const pairing = view?.pairing ?? null
  const waiting = pairing !== null
  const linked = (view?.devices.length ?? 0) > 0
  useEffect(() => {
    if (!waiting && !linked) return
    const look = (): void => {
      const n = seq.current
      // uma resposta que chega depois de o utilizador carregar num botão já não vale
      void api().refreshMobile().then((v) => { if (n === seq.current) setView(v) }).catch(() => undefined)
    }
    if (!waiting) look()
    const id = window.setInterval(() => { setNow(Date.now()); look() }, waiting ? WAITING_MS : IDLE_MS)
    return () => window.clearInterval(id)
  }, [waiting, linked])

  if (!view) return null
  const run = (job: Promise<MobileView>): void => {
    const n = ++seq.current
    setBusy(true)
    setAsking(null)
    void job.then((v) => { if (n === seq.current) { setNow(Date.now()); setView(v) } }).catch(() => undefined).finally(() => setBusy(false))
  }
  const minutes = pairing ? Math.max(1, Math.ceil((pairing.until - now) / 60_000)) : 0
  const code = pairing ? formatCode(pairing.code) : ''

  return (
    <>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Ourox no telemóvel</SectionTitle>
        <Rows>
          {!view.available ? (
            <Row title="Indisponível neste PC" help="O Windows não deixa guardar as chaves em segurança, por isso não dá para ligar um telemóvel." />
          ) : pairing ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'center', padding: 22 }}>
              <QrCode text={pairing.link} size={232} label="Código QR para ligar o telemóvel" />
              <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12, fontSize: 14, lineHeight: 1.5 }}>
                <strong style={{ fontSize: 17 }}>Lê este código com o telemóvel</strong>
                <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <li>Aponta a câmara do telemóvel ao código e abre a página.</li>
                  <li>Instala o Ourox no ecrã principal, como a página explica.</li>
                  <li>Abre-o pelo ícone e lê outra vez este código.</li>
                </ol>
                <span style={{ color: t.sub }}>Ou escreve o código à mão no telemóvel:</span>
                <span data-testid="mobile-code" style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 18, fontWeight: 700, letterSpacing: '0.04em', color: t.accentText, userSelect: 'text' }}>
                  {code.slice(0, 14)}<br />{code.slice(15)}
                </span>
                <span style={{ fontSize: 13, color: t.sub }}>Válido durante {minutes} min, para um só telemóvel.</span>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="ag-btn" disabled={busy} style={rowButton(t)} onClick={() => run(api().startMobilePairing())}>Outro código</button>
                  <button type="button" className="ag-btn" disabled={busy} style={rowButton(t, 'texto')} onClick={() => run(api().cancelMobilePairing())}>Cancelar</button>
                </div>
              </div>
            </div>
          ) : (
            <Row
              title="Ver a biblioteca no telemóvel"
              help={view.full ? `Já tens ${MAX_DEVICES} telemóveis ligados. Desliga um para ligares outro.` : 'A biblioteca, as conquistas e o perfil no iPhone ou no Android. Os jogos continuam a correr no PC.'}
            >
              <button type="button" className="ag-btn" disabled={busy || view.full} style={rowButton(t, 'principal')} onClick={() => run(api().startMobilePairing())}>{busy ? 'A preparar…' : 'Ligar telemóvel'}</button>
            </Row>
          )}
          {view.problem === 'rede' && (
            <p role="alert" style={{ margin: 0, padding: '12px 18px', fontSize: 13, color: t.warn, background: t.warnSoft }}>
              Não foi possível falar com o servidor. Vê se o PC tem internet; o que ficou por fazer repete-se sozinho.
            </p>
          )}
        </Rows>
      </section>
      {linked && (
        <section aria-label="Telemóveis ligados" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SectionTitle>Telemóveis ligados</SectionTitle>
          <Rows>
            {view.devices.map((d) => {
              const name = d.name ?? 'Telemóvel'
              return (
                <Row key={d.id} title={name} help={d.seenAt === null ? 'Ainda não recebeu dados' : `Recebeu dados ${fmtAgo(Math.floor(d.seenAt / 1000))}`}>
                  {asking === d.id ? (
                    <>
                      <button type="button" className="ag-btn" style={rowButton(t, 'texto')} onClick={() => setAsking(null)}>Cancelar</button>
                      <button type="button" className="ag-btn" disabled={busy} aria-label={`Confirmar: desligar ${name}`} style={rowButton(t, 'principal')} onClick={() => run(api().unlinkMobile(d.id))}>Desligar mesmo</button>
                    </>
                  ) : (
                    <button type="button" className="ag-btn" aria-label={`Desligar ${name}`} style={rowButton(t)} onClick={() => setAsking(d.id)}>Desligar</button>
                  )}
                </Row>
              )
            })}
          </Rows>
        </section>
      )}
      {view.available && (
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: t.sub, maxWidth: 640 }}>
          O PC envia o resumo cifrado quando algo muda, no máximo de 30 em 30 minutos. A chave vai só no código: o servidor não consegue ler nada. As chaves das lojas, as pastas e as mensagens do Discord nunca saem do PC.
        </p>
      )}
    </>
  )
}
