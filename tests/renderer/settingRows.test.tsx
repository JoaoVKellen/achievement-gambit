// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Dropdown, Fold } from '../../src/renderer/src/components/SettingRows'

const OPTIONS = [{ value: 'a', label: 'Dunas' }, { value: 'b', label: 'Grelha' }, { value: 'c', label: 'Ondas' }]

describe('Dropdown', () => {
  it('pelo teclado: abre, anda, salta pela letra e escolhe', () => {
    const onChange = vi.fn()
    render(<Dropdown label="Fundo" value="a" options={OPTIONS} onChange={onChange} />)
    const box = screen.getByRole('combobox', { name: 'Fundo' })
    expect(box.textContent).toBe('Dunas')
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    expect(screen.getByRole('option', { name: 'Dunas' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    expect(box.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: 'Grelha' }).id)
    fireEvent.keyDown(box, { key: 'o' })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledExactlyOnceWith('c')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('o Esc fecha só a lista (fica tratado, para a app não voltar atrás) e carregar fora também a fecha', () => {
    const onChange = vi.fn()
    render(<Dropdown label="Fundo" value="a" options={OPTIONS} onChange={onChange} />)
    const box = screen.getByRole('combobox')
    fireEvent.click(box)
    // fireEvent devolve false quando o evento foi tratado
    expect(fireEvent.keyDown(box, { key: 'Escape' })).toBe(false)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(fireEvent.keyDown(box, { key: 'Escape' })).toBe(true)
    fireEvent.click(box)
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('Fold', () => {
  it('fechado mostra o resumo; aberto mostra o conteúdo e lembra-se disso', () => {
    const fold = <Fold id="teste" title="Grupo" summary="Tudo de sempre"><p>Lá dentro</p></Fold>
    const { unmount } = render(fold)
    const head = screen.getByRole('button', { name: 'Grupo' })
    expect(head.getAttribute('aria-expanded')).toBe('false')
    expect(head.textContent).toContain('Tudo de sempre')
    expect(screen.queryByText('Lá dentro')).toBeNull()
    fireEvent.click(head)
    expect(screen.getByText('Lá dentro')).toBeTruthy()
    expect(head.textContent).not.toContain('Tudo de sempre')
    unmount()
    render(fold)
    expect(screen.getByText('Lá dentro')).toBeTruthy()
  })
})
