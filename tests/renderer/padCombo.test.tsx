// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { defaultOverlayLayout } from '../../src/shared/overlayLayout'
import { OverlaySection } from '../../src/renderer/src/screens/Settings'
import { installFakeApi } from './fakeApi'

const edit = { layout: defaultOverlayLayout(), save: () => undefined, show: () => undefined }

describe('Botões do overlay na Steam Deck', () => {
  it('no Windows não aparecem', () => {
    installFakeApi()
    render(<OverlaySection edit={edit} hotkey="CommandOrControl+Shift+G" />)
    expect(screen.queryByText('Abrir no Modo de Jogo')).toBeNull()
    expect(screen.getByText('Abrir o overlay')).toBeTruthy()
  })
  it('muda um botão, não deixa repetir o outro e repõe os de origem', async () => {
    const api = installFakeApi()
    render(<OverlaySection edit={edit} hotkey="CommandOrControl+Shift+G" padCombo={['view', 'menu']} />)
    fireEvent.click(screen.getByRole('combobox', { name: 'Segundo botão' }))
    expect(screen.queryByRole('option', { name: 'View' })).toBeNull()
    fireEvent.click(screen.getByRole('option', { name: 'R1' }))
    expect(api.setPadCombo).toHaveBeenCalledWith(['view', 'r1'])
    fireEvent.click(await screen.findByRole('button', { name: 'Repor View + Menu' }))
    expect(api.setPadCombo).toHaveBeenLastCalledWith(['view', 'menu'])
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Repor View + Menu' })).toBeNull())
  })
})
