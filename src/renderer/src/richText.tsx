import { rad } from './glass'
import { createElement, Fragment, type ReactNode } from 'react'

/** Só imagens e vídeos das CDNs da Steam (as mesmas que a CSP da janela deixa carregar). */
export function isSteamMedia(src: string | null): src is string {
  if (!src) return false
  try {
    const u = new URL(src)
    return u.protocol === 'https:' && (u.hostname.endsWith('.steamstatic.com') || u.hostname.endsWith('.akamaihd.net'))
  } catch {
    return false
  }
}

const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'noscript', 'template', 'svg', 'math'])
const KEEP: Record<string, string> = {
  p: 'p', ul: 'ul', ol: 'ol', li: 'li', strong: 'strong', b: 'strong', em: 'em', i: 'em', u: 'u',
  h1: 'h3', h2: 'h3', h3: 'h3', h4: 'h4', h5: 'h4', h6: 'h4', blockquote: 'blockquote'
}

function convert(node: Node, key: string): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (node.nodeType !== Node.ELEMENT_NODE) return null
  const el = node as Element
  const tag = el.tagName.toLowerCase()
  if (DROP.has(tag)) return null
  const kids = (): ReactNode[] => Array.from(el.childNodes).map((c, i) => convert(c, `${key}.${i}`))
  if (tag === 'br') return createElement('br', { key })
  if (tag === 'img') {
    const src = el.getAttribute('src')
    return isSteamMedia(src) ? createElement('img', { key, src, alt: '', loading: 'lazy', style: { maxWidth: '100%', height: 'auto', borderRadius: rad(8), display: 'block', margin: '8px 0' } }) : null
  }
  if (tag === 'video') {
    // animações curtas da página da Steam (sem som, em ciclo)
    const sources = [el.getAttribute('src'), ...Array.from(el.querySelectorAll('source')).map((s) => s.getAttribute('src'))].filter(isSteamMedia)
    if (sources.length === 0) return null
    const poster = el.getAttribute('poster')
    return createElement(
      'video',
      { key, autoPlay: true, muted: true, loop: true, playsInline: true, poster: isSteamMedia(poster) ? poster : undefined, style: { maxWidth: '100%', borderRadius: rad(8), display: 'block', margin: '8px 0' } },
      sources.map((s, i) => createElement('source', { key: i, src: s }))
    )
  }
  const mapped = KEEP[tag]
  if (mapped) return createElement(mapped, { key }, kids())
  // div, span, a e o resto: fica só o conteúdo
  return createElement(Fragment, { key }, kids())
}

/**
 * Mostra o HTML da página da Steam sem nunca o injetar: é lido com DOMParser (não executa nada)
 * e convertido em elementos React só com etiquetas seguras.
 */
export function RichText({ html }: { html: string }): JSX.Element {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return <>{Array.from(doc.body.childNodes).map((n, i) => convert(n, String(i)))}</>
}
