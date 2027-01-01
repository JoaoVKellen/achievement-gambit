import { useEffect, useRef, useState } from 'react'
import { addBlock, blocksFromSections, copyBlock, factKey, place, removeBlock, type BlockFacts, type BlockKind, type ProfileBlock, type ProfileLayout } from '../../../shared/profileBlocks'
import type { ProfileCustom } from '../../../shared/profileCustom'
import { GENERAL_ONLY, useData } from '../data'

/** quantos passos se podem desfazer */
const STEPS = 60

/** A montagem da grelha: o bloco escolhido, as mudanças e desfazer. */
export interface BlockEditing {
  blocks: ProfileBlock[]
  selected: number | null
  /** muda quando o bloco escolhido tem de ficar à vista */
  reveal: number
  select(id: number | null): void
  setLayout(l: ProfileLayout): void
  change(next: ProfileBlock[]): void
  patch(id: number, p: Partial<ProfileBlock>): void
  add(kind: BlockKind): void
  copy(id: number): void
  remove(id: number): void
  undo: (() => void) | null
  redo: (() => void) | null
}

export function useBlockEditing(custom: ProfileCustom | null, save: (c: ProfileCustom) => void, on: boolean): BlockEditing | null {
  const [selected, setSelected] = useState<number | null>(null)
  const [reveal, setReveal] = useState(0)
  const [steps, setSteps] = useState<{ past: ProfileBlock[][]; next: ProfileBlock[][] }>({ past: [], next: [] })
  const active = on && custom?.layout === 'blocos'
  useEffect(() => { if (!active) { setSelected(null); setSteps({ past: [], next: [] }) } }, [active])
  const blocks = custom?.blocks ?? []
  const put = (l: ProfileBlock[]): void => { if (custom) save({ ...custom, blocks: l }) }
  // escolher uma cor no seletor manda muitas mudanças seguidas: contam como um só passo
  const last = useRef({ what: '', at: 0 })
  const change = (next: ProfileBlock[], what = ''): void => {
    if (JSON.stringify(next) === JSON.stringify(blocks)) return
    const now = Date.now()
    const same = what !== '' && last.current.what === what && now - last.current.at < 1000
    last.current = { what, at: now }
    if (!same) setSteps((s) => ({ past: [...s.past, blocks].slice(-STEPS), next: [] }))
    put(next)
  }
  const go = (from: 'past' | 'next', to: 'past' | 'next') => (): void => {
    const l = steps[from].at(-1)
    if (!l) return
    setSteps((s) => ({ ...s, [from]: s[from].slice(0, -1), [to]: [...s[to], blocks] }) as typeof s)
    if (!l.some((b) => b.id === selected)) setSelected(null)
    put(l)
  }
  const show = (id: number): void => { setSelected(id); setReveal((n) => n + 1) }
  const undo = steps.past.length > 0 ? go('past', 'next') : null
  const redo = steps.next.length > 0 ? go('next', 'past') : null

  const keys = useRef({ undo, redo, selected })
  keys.current = { undo, redo, selected }
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent): void => {
      const typing = e.target instanceof HTMLElement && e.target.matches('input, textarea, select')
      const k = e.key.toLowerCase()
      if (e.key === 'Escape' && keys.current.selected !== null) { setSelected(null); e.preventDefault() }
      else if ((e.ctrlKey || e.metaKey) && !typing && (k === 'z' || k === 'y')) {
        e.preventDefault()
        ;(k === 'y' || e.shiftKey ? keys.current.redo : keys.current.undo)?.()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  if (!on || !custom) return null
  return {
    blocks, selected, reveal, undo, redo, change: (l) => change(l),
    select: setSelected,
    // da primeira vez começa com o perfil que já tinha; depois cada maneira guarda a sua
    setLayout: (layout) => save({ ...custom, layout, blocks: custom.blocks ?? (layout === 'blocos' ? blocksFromSections(custom.order, custom.hidden) : null) }),
    // outra forma pode precisar de mais espaço
    patch: (id, p) => { const l = blocks.map((b) => (b.id === id ? { ...b, ...p } : b)); change(p.form ? place(l, id, {}) : l, p.color?.startsWith('#') ? `cor ${id}` : '') },
    add: (kind) => { const r = addBlock(blocks, kind); change(r.blocks); show(r.id) },
    copy: (id) => { const r = copyBlock(blocks, id); change(r.blocks); show(r.id) },
    remove: (id) => { if (selected === id) setSelected(null); change(removeBlock(blocks, id)) }
  }
}

/** O que os meus blocos mostram. Só volta a pedir se mudar o conteúdo, e a música e os cinco veem-se antes de guardados. */
export function useBlockFacts(custom: ProfileCustom | null): Record<string, BlockFacts> | null {
  const blocks = custom?.layout === 'blocos' ? custom.blocks ?? [] : []
  const unique = [...new Map(blocks.map((b) => [factKey(b), b])).values()]
  const key = unique.map(factKey).sort().join('\n')
  const { data, error } = useData<Record<string, BlockFacts>>(async (a) => (unique.length > 0 ? a.getProfileBlocks(unique) : {}), [key], 'profileBlocks', GENERAL_ONLY)
  if (!custom || (!data && !error)) return null
  return Object.fromEntries(unique.flatMap((b) => {
    const f = data?.[factKey(b)]
    if (!f) return error ? [[factKey(b), {}]] : []
    if (b.kind === 'som') return [[factKey(b), { ...f, song: custom.song ?? undefined }]]
    return [[factKey(b), b.kind === 'cinco' ? { ...f, top: custom.topFive } : f]]
  }))
}
