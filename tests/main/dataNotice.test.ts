import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDataNotice } from '../../src/main/dataNotice'
import type { DataTopic } from '../../src/shared/api'

describe('aviso de que os dados mudaram', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })
  const setup = (): { sent: (DataTopic[] | null)[]; notify: (t?: DataTopic) => void } => {
    const sent: (DataTopic[] | null)[] = []
    return { sent, notify: createDataNotice((topics) => void sent.push(topics), 200) }
  }

  it('junta num só os avisos de 200 ms, com os assuntos de cada um', () => {
    const { sent, notify } = setup()
    notify('discord')
    notify('loja')
    notify('discord')
    expect(sent).toEqual([])
    vi.advanceTimersByTime(200)
    expect(sent).toEqual([['discord', 'loja']])
  })

  it('um aviso sem assunto vale por tudo, venha antes ou depois', () => {
    const { sent, notify } = setup()
    notify('discord')
    notify()
    vi.advanceTimersByTime(200)
    notify()
    notify('loja')
    vi.advanceTimersByTime(200)
    expect(sent).toEqual([null, null])
  })

  it('cada aviso começa do zero: o assunto anterior não fica preso', () => {
    const { sent, notify } = setup()
    notify()
    vi.advanceTimersByTime(200)
    notify('atualizacao')
    vi.advanceTimersByTime(200)
    expect(sent).toEqual([null, ['atualizacao']])
  })
})
