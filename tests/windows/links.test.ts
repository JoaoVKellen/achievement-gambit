import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { appLink, linkFromArgs, parseAppLink, webLink } from '../../src/shared/links'

const ME = '123456789012345678'

describe('links do Ourox', () => {
  it('só aceita um jogo da Steam ou um perfil, num formato fixo', () => {
    expect(parseAppLink('ourox://jogo/570')).toEqual({ kind: 'jogo', id: '570' })
    expect(parseAppLink('OUROX://perfil/' + ME + '/')).toEqual({ kind: 'perfil', id: ME })
    for (const bad of ['ourox://jogar/570', 'ourox://jogo/570?instalar=1', 'ourox://jogo/570/../x', 'ourox://jogo/0', 'ourox://jogo/abc', 'ourox://jogo/12345678901', 'ourox://perfil/12', 'https://x/jogo/570', 'ourox://jogo/570 --jogar=3', 'ourox://jogo/570\n', '', null]) expect(parseAppLink(bad as string)).toBeNull()
  })
  it('tira o link dos argumentos com que o Windows abre a app', () => {
    expect(linkFromArgs(['C:\\Ourox.exe', '--allow-file-access', 'ourox://jogo/570'])).toEqual({ kind: 'jogo', id: '570' })
    expect(linkFromArgs(['C:\\Ourox.exe'])).toBeNull()
  })
  it('o link para mandar leva o jogo depois do #, que o navegador não envia', () => {
    const url = new URL(webLink('https://x.dev', { kind: 'jogo', id: '570' }))
    expect(url.pathname).toBe('/abrir/')
    expect(url.search).toBe('')
    expect(url.hash).toBe('#jogo/570')
  })
})

describe('página do link', () => {
  const run = (hash: string): { href: string | null; text: string } => {
    const el = (): Record<string, unknown> => ({ textContent: '', hidden: false, href: null })
    const els: Record<string, Record<string, unknown>> = { titulo: el(), texto: el(), abrir: el() }
    const script = readFileSync('src/movel/public/abrir/abrir.js', 'utf8')
    new Function('document', 'location', 'addEventListener', script)({ getElementById: (id: string) => els[id] }, { hash }, vi.fn())
    return { href: els.abrir.hidden ? null : (els.abrir.href as string), text: String(els.titulo.textContent) }
  }
  it('o botão leva ao mesmo sítio que a app aceita', () => {
    for (const t of [{ kind: 'jogo', id: '570' }, { kind: 'perfil', id: ME }] as const) expect(run(new URL(webLink('https://x.dev', t)).hash).href).toBe(appLink(t))
  })
  it('um link estragado não abre nada', () => {
    for (const h of ['', '#jogo/570"><script>', '#jogar/1', '#javascript:alert(1)', '#jogo/0']) {
      expect(run(h).href).toBeNull()
      expect(run(h).text).toMatch(/não está completo/)
    }
  })
  it('a página não pede nada a outros sítios, e o Ourox do telemóvel não a esconde', () => {
    expect(readFileSync('src/movel/public/abrir/index.html', 'utf8')).not.toMatch(/(src|<link[^>]*href)="https?:/)
    expect(readFileSync('src/movel/sw.js', 'utf8')).toContain("startsWith('/abrir')")
  })
})
