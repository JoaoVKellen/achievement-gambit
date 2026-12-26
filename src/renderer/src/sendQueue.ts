import { useRef, useState, type Dispatch, type SetStateAction } from 'react'

/**
 * Caixa de escrever de uma conversa. O texto sai da caixa logo ao enviar: o Discord pode levar segundos a
 * confirmar e, com o texto ainda lá, cada Enter mandava-o outra vez. As mensagens seguem uma a uma, por
 * ordem; se uma falhar, o texto volta à caixa da mesma conversa (cada uma tem o seu rascunho).
 */
export function useSendQueue(initial = '', conversation = ''): {
  text: string
  setText: Dispatch<SetStateAction<string>>
  error: string | null
  /** há mensagens à espera da confirmação do Discord */
  sending: boolean
  /** send devolve o que correu mal, ou null se a mensagem seguiu */
  submit(send: (text: string) => Promise<string | null>): void
} {
  const [texts, setTexts] = useState<Record<string, string>>({ [conversation]: initial })
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [waiting, setWaiting] = useState<Record<string, number>>({})
  const text = texts[conversation] ?? ''
  const setText: Dispatch<SetStateAction<string>> = (v) =>
    setTexts((all) => ({ ...all, [conversation]: typeof v === 'function' ? v(all[conversation] ?? '') : v }))
  const setError = (e: string | null): void => setErrors((all) => ({ ...all, [conversation]: e }))
  const setPending = (change: number): void => setWaiting((all) => ({ ...all, [conversation]: (all[conversation] ?? 0) + change }))
  const queue = useRef<Promise<void>>(Promise.resolve())
  return {
    text,
    setText,
    error: errors[conversation] ?? null,
    sending: (waiting[conversation] ?? 0) > 0,
    submit(send) {
      if (!text.trim()) return
      setText('')
      setError(null)
      setPending(1)
      queue.current = queue.current.then(async () => {
        const problem = await send(text).catch(() => 'A mensagem não foi enviada.')
        if (problem) {
          setError(problem)
          // o que já se escreveu entretanto fica a seguir
          setText((now) => (now ? `${text} ${now}` : text))
        }
        setPending(-1)
      })
    }
  }
}
