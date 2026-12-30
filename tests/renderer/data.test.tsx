// @vitest-environment jsdom
import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { DataTopic, OuroxApi } from '../../src/shared/api'
import { useData } from '../../src/renderer/src/data'
import { installFakeApi } from './fakeApi'

/** núcleo a fingir que avisa de mudanças */
function withNotices(over: Partial<OuroxApi>): { notice(topics: DataTopic[] | null): Promise<void> } {
  const listeners = new Set<(t: DataTopic[] | null) => void>()
  installFakeApi({ onDataChanged: (cb) => { listeners.add(cb); return () => void listeners.delete(cb) }, ...over })
  // no núcleo os avisos vêm separados por 200 ms: cada um chega depois de as leituras do anterior terem começado
  return {
    notice: (topics) => act(async () => {
      for (const l of [...listeners]) l(topics)
      await new Promise((r) => setTimeout(r, 5))
    })
  }
}

function Level({ topics, name = 'nivel' }: { topics?: DataTopic[]; name?: string }): JSX.Element {
  const { data } = useData((a) => a.getProfile(), [], 'profile', topics)
  return <p data-testid={name}>{data ? data.level : '…'}</p>
}

describe('useData e os assuntos dos avisos', () => {
  it('sem assuntos, volta a ler com qualquer aviso', async () => {
    const getProfile = vi.fn(async () => ({ level: getProfile.mock.calls.length }) as never)
    const { notice } = withNotices({ getProfile })
    render(<Level />)
    await waitFor(() => expect(screen.getByTestId('nivel').textContent).toBe('1'))
    await notice(['discord'])
    await waitFor(() => expect(screen.getByTestId('nivel').textContent).toBe('2'))
    await notice(null)
    await waitFor(() => expect(screen.getByTestId('nivel').textContent).toBe('3'))
  })

  it('com assuntos, só volta a ler nos avisos gerais e nos seus', async () => {
    const getProfile = vi.fn(async () => ({ level: getProfile.mock.calls.length }) as never)
    const { notice } = withNotices({ getProfile })
    render(<Level topics={['loja']} />)
    await waitFor(() => expect(screen.getByTestId('nivel').textContent).toBe('1'))
    await notice(['discord', 'telemovel'])
    expect(getProfile).toHaveBeenCalledTimes(1)
    await notice(['discord', 'loja'])
    expect(getProfile).toHaveBeenCalledTimes(2)
    await notice(null)
    expect(getProfile).toHaveBeenCalledTimes(3)
  })

  it('dois sítios com a mesma chave partilham a leitura de cada aviso', async () => {
    const getProfile = vi.fn(async () => ({ level: getProfile.mock.calls.length }) as never)
    const { notice } = withNotices({ getProfile })
    render(<><Level name="a" /><Level name="b" /></>)
    await waitFor(() => expect(screen.getByTestId('b').textContent).toBe('1'))
    expect(getProfile).toHaveBeenCalledTimes(1)
    await notice(null)
    await waitFor(() => expect(screen.getByTestId('a').textContent).toBe('2'))
    expect(screen.getByTestId('b').textContent).toBe('2')
    expect(getProfile).toHaveBeenCalledTimes(2)
  })
})
