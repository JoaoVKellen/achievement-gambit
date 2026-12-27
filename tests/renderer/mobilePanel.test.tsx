// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MobileSection } from '../../src/renderer/src/screens/MobileSettings'
import type { MobileView } from '../../src/shared/api'
import { installFakeApi } from './fakeApi'

const none: MobileView = { available: true, devices: [], full: false, pairing: null, problem: null }
const CODE = 'K7QM2XRA94TDHW3PE1V86NCB'
const pairing = (): MobileView => ({ ...none, pairing: { code: CODE, link: `https://perfis.example/#ligar=${CODE}`, until: Date.now() + 300_000 } })
const phone = { id: 'b'.repeat(16), name: 'iPhone', linkedAt: Date.now(), seenAt: Date.now() - 12 * 60_000 }

afterEach(() => vi.useRealTimers())

describe('Definições › Telemóvel', () => {
  it('mostra o QR e o código escrito, com o prazo', async () => {
    const api = installFakeApi({ getMobile: vi.fn(async () => none), startMobilePairing: vi.fn(async () => pairing()) })
    render(<MobileSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar telemóvel' }))
    expect(await screen.findByRole('img', { name: 'Código QR para ligar o telemóvel' })).toBeTruthy()
    expect(api.startMobilePairing).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('mobile-code').textContent).toBe('K7QM-2XRA-94TDHW3P-E1V8-6NCB')
    expect(screen.getByText(/Válido durante (5|4) min/)).toBeTruthy()
  })
  it('quando o telemóvel lê o código, o QR sai e ele aparece na lista', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    installFakeApi({ getMobile: async () => pairing(), refreshMobile: vi.fn().mockResolvedValueOnce(pairing()).mockResolvedValue({ ...none, devices: [phone] }) })
    render(<MobileSection />)
    await screen.findByRole('img', { name: 'Código QR para ligar o telemóvel' })
    await vi.advanceTimersByTimeAsync(8000)
    const list = await screen.findByRole('region', { name: 'Telemóveis ligados' })
    expect(within(list).getByText('iPhone')).toBeTruthy()
    expect(within(list).getByText('Recebeu dados há 12 min')).toBeTruthy()
    expect(screen.queryByRole('img', { name: 'Código QR para ligar o telemóvel' })).toBeNull()
  })
  it('desligar pede confirmação', async () => {
    const api = installFakeApi({ getMobile: async () => ({ ...none, devices: [phone] }), refreshMobile: async () => ({ ...none, devices: [phone] }), unlinkMobile: vi.fn(async () => none) })
    render(<MobileSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Desligar iPhone' }))
    expect(api.unlinkMobile).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar: desligar iPhone' }))
    await waitFor(() => expect(api.unlinkMobile).toHaveBeenCalledWith(phone.id))
    await waitFor(() => expect(screen.queryByText('iPhone')).toBeNull())
  })
  it('diz o que se passa sem rede, com cinco telemóveis e sem a cifra do sistema', async () => {
    installFakeApi({ getMobile: async () => none, startMobilePairing: async () => ({ ...none, problem: 'rede' }) })
    const a = render(<MobileSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar telemóvel' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/internet/)
    a.unmount()
    installFakeApi({ getMobile: async () => ({ ...none, full: true, devices: [phone] }), refreshMobile: async () => ({ ...none, full: true, devices: [phone] }) })
    const b = render(<MobileSection />)
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'Ligar telemóvel' })).disabled).toBe(true)
    b.unmount()
    installFakeApi({ getMobile: async () => ({ ...none, available: false }) })
    render(<MobileSection />)
    expect(await screen.findByText(/não deixa guardar as chaves em segurança/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ligar telemóvel' })).toBeNull()
  })
})
