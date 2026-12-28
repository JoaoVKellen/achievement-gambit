import { useState } from 'react'
import { formatCode } from '../../../shared/mobile/crypto'
import { Row, Rows, rowButton, SwitchRow } from '../components/SettingRows'
import { SectionTitle } from '../components/ui'
import { api } from '../data'
import { codeProblem, DEVICE_PROBLEMS, deviceKind, deviceName, previewLines, useDevices } from '../devices'
import { fmtAgo } from '../format'
import { rad } from '../glass'
import { useTheme } from '../theme'

/** Definições › Aparelhos: o mesmo histórico no PC e na Steam Deck. */
export function DevicesSection(): JSX.Element | null {
  const t = useTheme()
  const { view, busy, now, run } = useDevices()
  const [typing, setTyping] = useState(false)
  const [code, setCode] = useState('')
  const [asking, setAsking] = useState<string | null>(null)
  if (!view) return null

  const { pairing, preview, linked } = view
  const minutes = pairing ? Math.max(1, Math.ceil((pairing.until - now) / 60_000)) : 0
  const button = (label: string, press: () => void, kind?: 'principal' | 'texto', name?: string): JSX.Element => (
    <button type="button" className="ag-btn" aria-label={name} disabled={busy} style={rowButton(t, kind)} onClick={press}>{label}</button>
  )
  const start = (): void => run(() => api().startDevicePairing())
  const enter = (): void => { if (code.trim()) run(() => api().enterDeviceCode(code)) }
  const stopTyping = (): void => { setTyping(false); setCode('') }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>PC e Steam Deck</SectionTitle>
      <Rows>
        {!view.available ? (
          <Row title="Indisponível neste aparelho" help="O sistema não deixa guardar as chaves em segurança, por isso não dá para ligar outro aparelho." />
        ) : preview ? (
          <div role="group" aria-label="O que vai mudar" style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 22, fontSize: 14, lineHeight: 1.5 }}>
            <strong style={{ fontSize: 17 }}>{preview.from.length > 0 ? `Juntar o histórico de ${preview.from.join(' e ')}?` : 'Ligar este aparelho?'}</strong>
            <ul style={{ margin: 0, paddingLeft: 20 }}>{previewLines(preview).map((l) => <li key={l}>{l}</li>)}</ul>
            <span style={{ color: t.sub }}>O que já tens neste aparelho fica, e passa também para o outro. O perfil e a aparência também ficam iguais: vale a última escolha, ou a do PC se já tinhas escolhido nos dois. Antes de juntar guarda-se uma cópia, e podes desfazer mais tarde.</span>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {button(busy ? 'A juntar…' : 'Juntar', () => { stopTyping(); run(() => api().confirmDeviceLink()) }, 'principal')}
              {button('Cancelar', () => { stopTyping(); run(() => api().cancelDeviceLink()) }, 'texto')}
            </div>
          </div>
        ) : pairing ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 22, fontSize: 14, lineHeight: 1.5 }}>
            <strong style={{ fontSize: 17 }}>Escreve este código no outro aparelho</strong>
            <span data-testid="device-code" style={{ fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 30, fontWeight: 700, letterSpacing: '0.04em', color: t.accentText, userSelect: 'text' }}>{formatCode(pairing.code)}</span>
            <span style={{ color: t.sub }}>Na Steam Deck: Big Picture › Definições › Ligar a outro aparelho. Num PC: Definições › Aparelhos › Escrever código.</span>
            <span style={{ fontSize: 13, color: t.sub }}>Válido durante {minutes} min, para um só aparelho.</span>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {button('Outro código', start)}
              {button('Cancelar', () => run(() => api().cancelDevicePairing()), 'texto')}
            </div>
          </div>
        ) : typing && !linked ? (
          <form style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 22, fontSize: 14 }} onSubmit={(e) => { e.preventDefault(); enter() }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 8, fontWeight: 600 }}>
              Código que o outro aparelho mostra
              <input
                autoFocus type="text" value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX"
                style={{ height: 44, maxWidth: 360, padding: '0 14px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 18, textTransform: 'uppercase' }}
              />
            </label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="ag-btn" disabled={busy || !code.trim()} style={rowButton(t, 'principal')}>{busy ? 'A procurar…' : 'Continuar'}</button>
              {button('Cancelar', () => { stopTyping(); run(() => api().cancelDeviceLink()) }, 'texto')}
            </div>
          </form>
        ) : (
          <Row
            title={linked ? 'Ligar mais um aparelho' : 'O mesmo Ourox no PC e na Steam Deck'}
            help={view.full ? 'Já tens cinco aparelhos ligados. Tira um para ligares outro.' : 'A biblioteca, as horas, as conquistas, o nível, o perfil e a aparência ficam iguais nos dois, mesmo que só um tenha as contas das lojas ligadas. A chave da Steam e as contas nunca saem de cada aparelho.'}
          >
            {!linked && button('Escrever código', () => setTyping(true))}
            {!view.full && button(busy ? 'A preparar…' : 'Mostrar código', start, 'principal')}
          </Row>
        )}
        {linked && !pairing && view.devices.map((d) => {
          const name = deviceName(d)
          return (
            <Row key={d.id} title={name} help={d.sentAt === null ? deviceKind(d) : `${deviceKind(d)}. Enviou dados ${fmtAgo(Math.floor(d.sentAt / 1000), now)}.`}>
              {asking === d.id ? (
                <>
                  {button('Cancelar', () => setAsking(null), 'texto')}
                  {button('Tirar mesmo', () => { setAsking(null); run(() => api().removeDevice(d.id)) }, 'principal', `Confirmar: tirar ${name}`)}
                </>
              ) : button('Tirar', () => setAsking(d.id), undefined, `Tirar ${name}`)}
            </Row>
          )
        })}
        {linked && !pairing && (
          <SwitchRow
            title="Mesma aparência em todos" help="Tema, cores, Início e avisos de conquista. Desliga para este aparelho ter os seus; o perfil continua igual em todos."
            checked={view.sameLook} onChange={(on) => run(() => api().setDeviceSameLook(on))}
          />
        )}
        {linked && !pairing && (
          <Row
            title="Este aparelho"
            help={asking === 'este' ? 'Podes ficar com o histórico que veio dos outros, ou tirá-lo. O que jogaste aqui fica sempre.' : view.syncedAt === null ? 'Ainda não trocou dados.' : `Igual aos outros ${fmtAgo(Math.floor(view.syncedAt / 1000), now)}.`}
          >
            {asking === 'este' ? (
              <>
                {button('Cancelar', () => setAsking(null), 'texto')}
                {button('Desligar e desfazer', () => { setAsking(null); run(() => api().unlinkThisDevice(true)) })}
                {button('Desligar e ficar com tudo', () => { setAsking(null); run(() => api().unlinkThisDevice(false)) }, 'principal')}
              </>
            ) : (
              <>
                {button('Desligar', () => setAsking('este'), undefined, 'Desligar este aparelho')}
                {button(busy ? 'A trocar…' : 'Atualizar agora', () => run(() => api().syncDevices()))}
              </>
            )}
          </Row>
        )}
        {view.problem && <p role="alert" style={{ margin: 0, padding: '12px 18px', fontSize: 13, color: t.warn, background: t.warnSoft }}>{typing && !linked && !preview ? codeProblem(view.problem) : DEVICE_PROBLEMS[view.problem]}</p>}
      </Rows>
    </section>
  )
}
