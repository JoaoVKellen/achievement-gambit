// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRef, type MutableRefObject } from 'react'
import { BigPicture } from '../../src/renderer/src/bigpicture/BigPicture'
import type { PadEvent } from '../../src/renderer/src/gamepad'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { DevicesSection } from '../../src/renderer/src/screens/DeviceSettings'
import type { DevicesView } from '../../src/shared/api'
import { devices as none, installFakeApi, settings } from './fakeApi'

const CODE = 'K7QM2XRA94TDHW3P'
const preview: DevicesView = { ...none, preview: { from: ['PC-DO-JOAO'], sessions: 12, seconds: 40 * 3600, unlocks: 0, appUnlocks: 3, games: 1, levelNow: 4, levelAfter: 9 } }
const linked: DevicesView = { ...none, linked: true, syncedAt: Date.now() - 120_000, devices: [{ id: 'b'.repeat(16), name: 'steamdeck', kind: 'deck', sentAt: Date.now() - 3_600_000 }] }

afterEach(() => vi.useRealTimers())

describe('Definições › Aparelhos', () => {
  it('mostra o código, e sai dele quando o outro aparelho o lê', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    installFakeApi({ startDevicePairing: async () => ({ ...none, linked: true, pairing: { code: CODE, until: Date.now() + 300_000 } }), syncDevices: vi.fn(async () => linked) })
    render(<DevicesSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Mostrar código' }))
    expect((await screen.findByTestId('device-code')).textContent).toBe('K7QM-2XRA-94TD-HW3P')
    await vi.advanceTimersByTimeAsync(6000)
    expect(await screen.findByText('steamdeck')).toBeTruthy()
    expect(screen.queryByTestId('device-code')).toBeNull()
  })
  it('escrever o código mostra o que vai mudar e só junta com o sim', async () => {
    const api = installFakeApi({ enterDeviceCode: vi.fn(async () => preview), confirmDeviceLink: vi.fn(async () => linked) })
    render(<DevicesSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Escrever código' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: CODE } })
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    const box = await screen.findByRole('group', { name: 'O que vai mudar' })
    expect(box.textContent).toContain('12 sessões de jogo, 40 h ao todo')
    expect(box.textContent).toContain('3 conquistas da app')
    expect(box.textContent).toContain('1 jogo que este aparelho não tinha')
    expect(box.textContent).toContain('de 4 para 9')
    expect(api.confirmDeviceLink).not.toHaveBeenCalled()
    await waitFor(() => expect((screen.getByRole('button', { name: 'Juntar' }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Juntar' }))
    expect(await screen.findByText(/^Igual aos outros há 2 min/)).toBeTruthy()
  })
  it('desligar pergunta se fica ou sai o que veio dos outros', async () => {
    const api = installFakeApi({ getDevices: async () => linked, unlinkThisDevice: vi.fn(async () => none) })
    render(<DevicesSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Desligar este aparelho' }))
    fireEvent.click(screen.getByRole('button', { name: 'Desligar e desfazer' }))
    await waitFor(() => expect(api.unlinkThisDevice).toHaveBeenCalledWith(true))
  })
  it('diz o que correu mal', async () => {
    installFakeApi({ getDevices: async () => ({ ...none, problem: 'codigo' }) })
    render(<DevicesSection />)
    expect((await screen.findByRole('alert')).textContent).toMatch(/pede outro/)
  })
})

describe('Big Picture › Ligar a outro aparelho', () => {
  function open(over: Parameters<typeof installFakeApi>[0]) {
    const api = installFakeApi({ getSettings: async () => ({ ...settings, padCombo: ['view', 'menu'] }), ...over })
    const ref = createRef<((a: PadEvent) => void) | null>() as MutableRefObject<((a: PadEvent) => void) | null>
    ref.current = null
    render(<LaunchProvider><BigPicture actionRef={ref} padKind="xbox" padConnected switchConfirm="direita" solid={false} deck onExit={vi.fn()} /></LaunchProvider>)
    const press = (a: PadEvent): void => { act(() => ref.current?.(a)) }
    const go = async (name: RegExp): Promise<void> => {
      await screen.findByRole('button', { name: 'Definições' })
      for (let i = 0; i < 4; i++) press('nextTab')
      await screen.findByRole('button', { name })
      for (let i = 0; i < 30 && !screen.getByRole('button', { name }).getAttribute('aria-current'); i++) press('down')
      press('confirm')
    }
    return { api, press, go }
  }
  it('abre o teclado da Steam, mostra o que muda e junta, só com o comando', async () => {
    const { api, press, go } = open({ enterDeviceCode: vi.fn(async () => preview), confirmDeviceLink: vi.fn(async () => linked) })
    await go(/^Ligar a outro aparelho/)
    const box = await screen.findByRole('textbox', { name: 'Código do outro aparelho' })
    expect(api.openSteamKeyboard).toHaveBeenCalled()
    fireEvent.change(box, { target: { value: CODE } })
    press('confirm')
    expect(api.enterDeviceCode).toHaveBeenCalledWith(CODE)
    await screen.findByRole('dialog', { name: 'Juntar o histórico de PC-DO-JOAO?' })
    await waitFor(() => expect((screen.getByRole('button', { name: 'Juntar' }) as HTMLButtonElement).disabled).toBe(false))
    press('confirm')
    await waitFor(() => expect(api.confirmDeviceLink).toHaveBeenCalled())
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: /^Ligado a steamdeck/ })).toBeTruthy()
  })
  it('voltar atrás cancela a ligação', async () => {
    const { api, press, go } = open({ getDevices: async () => preview, cancelDeviceLink: vi.fn(async () => none) })
    await go(/^Ligar a outro aparelho/)
    await screen.findByRole('dialog', { name: /Juntar/ })
    press('back')
    await waitFor(() => expect(api.cancelDeviceLink).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('desligar começa no Cancelar', async () => {
    const { api, press, go } = open({ getDevices: async () => linked, unlinkThisDevice: vi.fn(async () => none) })
    await go(/^Desligar dos outros/)
    await screen.findByRole('dialog', { name: 'Desligar este aparelho?' })
    press('confirm')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.unlinkThisDevice).not.toHaveBeenCalled()
    press('confirm')
    await screen.findByRole('dialog')
    press('right')
    press('confirm')
    await waitFor(() => expect(api.unlinkThisDevice).toHaveBeenCalledWith(false))
  })
})
