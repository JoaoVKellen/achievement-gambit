import type { DataTopic } from '../shared/api'

/**
 * Aviso de que os dados mudaram, para os ecrãs voltarem a ler. Durante uma recolha chegam dezenas
 * seguidos: juntam-se num só a cada `ms`. Com assunto, só relê quem o mostra; sem assunto, releem todos.
 */
export function createDataNotice(send: (topics: DataTopic[] | null) => void, ms: number): (topic?: DataTopic) => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  let all = false
  let topics = new Set<DataTopic>()
  return (topic) => {
    if (topic === undefined) all = true
    else topics.add(topic)
    if (timer) return
    timer = setTimeout(() => {
      const about = all ? null : [...topics]
      timer = null
      all = false
      topics = new Set()
      send(about)
    }, ms)
  }
}
