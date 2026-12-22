import { useRef, useState, type Dispatch, type SetStateAction } from 'react'

/**
 * Caixa de escrever de uma conversa. O texto sai da caixa logo ao enviar: o Discord pode levar segundos a
 * confirmar e, com o texto ainda lá, cada Enter mandava-o outra vez. As mensagens seguem uma a uma, por
 * ordem; se uma falhar, o texto volta à caixa.
 */
export function useSendQueue(initial = ''): {
  text: string
  setText: Dispatch<SetStateAction<string>>
  error: string | null
  /** há mensagens à espera da confirmação do Discord */
  sending: boolean
  /** send devolve o que correu mal, ou null se a mensagem seguiu */
  submit(send: (text: string) => Promise<string | null>): void
} {
  const [text, setText] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(0)
  const queue = useRef<Promise<void>>(Promise.resolve())
  return {
    text,
    setText,
    error,
    sending: pending > 0,
    submit(send) {
      if (!text.trim()) return
      setText('')
      setError(null)
      setPending((n) => n + 1)
      queue.current = queue.current.then(async () => {
        const problem = await send(text).catch(() => 'A mensagem não foi enviada.')
        if (problem) {
          setError(problem)
          // o que já se escreveu entretanto fica a seguir
          setText((now) => (now ? `${text} ${now}` : text))
        }
        setPending((n) => n - 1)
      })
    }
  }
}
