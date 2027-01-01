import { useEffect, useRef, useState } from 'react'
import { addBlock, blocksFromSections, copyBlock, factKey, place, removeBlock, type BlockFacts, type BlockKind, type ProfileBlock, type ProfileLayout } from '../../../shared/profileBlocks'
import type { ProfileCustom } from '../../../shared/profileCustom'
import { GENERAL_ONLY, useData } from '../data'

/**
 * Junta a casa do pet, que é só uma: o perfil passa a blocos, se ainda não era, e há um pet na página para lá viver.
 * O Kitsu é livre para todos, por isso serve a quem ainda não tem nenhum.
 */
export function withHouse(c: ProfileCustom): { custom: ProfileCustom; id: number } {
  const { blocks, id } = addBlock(c.blocks ?? blocksFromSections(c.order, c.hidden), 'casa')
  return { id, custom: { ...c, layout: 'blocos', blocks, pet: c.pet ?? 'kitsu', petAt: c.pet && c.petAt === 'cartao' ? 'ambos' : c.petAt === 'cartao' ? 'pagina' : c.petAt } }
}

/** A montagem da grelha: o bloco escolhido e as mudanças. Anulam-se no painel, com as do resto do perfil. */
export interface BlockEditing {
  blocks: ProfileBlock[]
  selected: number | null
  /** muda quando o bloco escolhido, ou a grelha se não houver nenhum, tem de ficar à vista */
  reveal: number
  select(id: number | null): void
  setLayout(l: ProfileLayout): void
  /** troca a montagem toda por um modelo */
  start(blocks: readonly ProfileBlock[]): void
  change(next: ProfileBlock[]): void
  patch(id: number, p: Partial<ProfileBlock>): void
  add(kind: BlockKind): void
  copy(id: number): void
  remove(id: number): void
}

const equal = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
/** O bloco a que se está a escolher a cor: o seletor manda muitas mudanças seguidas, que valem por uma. */
export function coloring(a: readonly ProfileBlock[] | null, b: readonly ProfileBlock[] | null): number | null {
  if (!a || !b || a.length !== b.length) return null
  const moved = b.filter((x, i) => !equal(x, a[i]))
  if (moved.length !== 1 || !moved[0].color.startsWith('#')) return null
  const was = a.find((x) => x.id === moved[0].id)
  return was && equal({ ...was, color: moved[0].color }, moved[0]) ? moved[0].id : null
}

export function useBlockEditing(custom: ProfileCustom | null, save: (c: ProfileCustom) => void, on: boolean): BlockEditing | null {
  const [chosen, setSelected] = useState<number | null>(null)
  const [reveal, setReveal] = useState(0)
  const active = on && custom?.layout === 'blocos'
  useEffect(() => { if (!active) setSelected(null) }, [active])
  const blocks = custom?.blocks ?? []
  // anular pode levar o bloco escolhido
  const selected = blocks.some((b) => b.id === chosen) ? chosen : null
  const change = (next: ProfileBlock[]): void => { if (custom && !equal(next, blocks)) save({ ...custom, blocks: next }) }
  const look = (): void => setReveal((n) => n + 1)
  const show = (id: number): void => { setSelected(id); look() }

  const now = useRef(selected)
  now.current = selected
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || now.current === null) return
      setSelected(null)
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  if (!on || !custom) return null
  return {
    blocks, selected, reveal, change,
    select: setSelected,
    // da primeira vez começa com o perfil que já tinha; depois cada maneira guarda a sua
    start: (l) => { setSelected(null); change([...l]); look() },
    setLayout: (layout) => save({ ...custom, layout, blocks: custom.blocks ?? (layout === 'blocos' ? blocksFromSections(custom.order, custom.hidden) : null) }),
    // outra forma pode precisar de mais espaço
    patch: (id, p) => { const l = blocks.map((b) => (b.id === id ? { ...b, ...p } : b)); change(p.form ? place(l, id, {}) : l) },
    add: (kind) => {
      if (kind === 'casa') { const r = withHouse(custom); if (!equal(r.custom, custom)) save(r.custom); show(r.id); return }
      const r = addBlock(blocks, kind); change(r.blocks); show(r.id)
    },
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
