import { useEffect } from 'react'
import { hatsOf, outfitsOf, pieceName, type PieceId } from '../../../shared/pet/outfits'
import { PET_IDS, PETS } from '../../../shared/pet/settings'
import { unlockText, type PetUnlock, type PieceUnlock } from '../../../shared/pet/unlocks'
import { PET_SPOTS, type ProfileCustom } from '../../../shared/profileCustom'
import { api } from '../data'
import { rad } from '../glass'
import { PET_ICON } from '../pet/art'
import { useTheme } from '../theme'
import { MAX_BLOCKS, only } from '../../../shared/profileBlocks'
import type { BlockEditing } from '../blocos/editing'
import { Block, Part } from './editor/Block'
import { Choices, selected } from './ProfileEditor'

/** O desenho de um pet; fechado, só a silhueta. */
export function PetPicture({ pet, open, size }: { pet: PetUnlock['pet']; open: boolean; size: number }): JSX.Element {
  const t = useTheme()
  return <img src={PET_ICON[pet]} alt="" width={size} height={size} style={{ objectFit: 'contain', ...(open ? {} : { filter: `brightness(0)${t.dark ? ' invert(1)' : ''}`, opacity: 0.28 }) }} />
}

/** Editor do perfil › Pet: o pet que os amigos veem no perfil e no cartão. */
export function PetPicker({ pets, pieces, custom, onCustom, blocks }: { pets: PetUnlock[]; pieces: PieceUnlock[]; custom: ProfileCustom; onCustom: (c: ProfileCustom) => void; blocks: BlockEditing }): JSX.Element {
  const t = useTheme()
  // os que se abriram com código noutro aparelho
  useEffect(() => { void api().refreshItems().catch(() => undefined) }, [])
  const closed = pets.filter((p) => !p.open)
  const grid = custom.layout === 'blocos', house = grid && only(blocks.blocks, 'casa'), full = !house && blocks.blocks.length >= MAX_BLOCKS
  const tile = (id: ProfileCustom['pet'], name: string, open: boolean, help?: string): JSX.Element => (
    <button key={id ?? 'nenhum'} type="button" role="radio" aria-checked={custom.pet === id} disabled={!open} title={help} aria-label={open ? name : `${name}: ${help}`} onClick={() => onCustom({ ...custom, pet: id, petWear: {} })}
      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 4, minHeight: 84, padding: 6, borderRadius: rad(12), ...selected(t, custom.pet === id), color: t.text, font: 'inherit', fontSize: 12, cursor: open ? 'pointer' : 'not-allowed' }}>
      {id && <PetPicture pet={id} open={open} size={48} />}
      {name}
    </button>
  )
  return (
    <>
    <Block id="pet" hint="Vive no teu perfil e os amigos podem agarrá-lo. Não tem de ser o do teu ecrã.">
      <div role="radiogroup" aria-label="Pet do perfil" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
        {tile(null, 'Nenhum', true)}
        {PET_IDS.map((id) => { const u = pets.find((p) => p.pet === id); return tile(id, PETS[id].name, !!u?.open, u && !u.open ? unlockText(u) : undefined) })}
      </div>
      {custom.pet && <Choices label="Onde vive o pet" caption="Onde" value={custom.petAt} options={PET_SPOTS} onPick={(petAt) => onCustom({ ...custom, petAt })} />}
      {custom.pet && ([['outfit', 'Roupa', 'Original', outfitsOf(custom.pet)], ['hat', 'Na cabeça', 'Nada', hatsOf(custom.pet)]] as const).map(([slot, caption, none, all]) => {
        const open = (all as PieceId[]).filter((id) => pieces.some((p) => p.piece === id && p.open))
        return open.length > 0 && (
          <Choices key={slot} label={`${caption} do pet`} caption={caption} value={custom.petWear[slot] ?? ''} options={[{ key: '', name: none }, ...open.map((id) => ({ key: id as string, name: pieceName(id) }))]}
            onPick={(k) => onCustom({ ...custom, petWear: { ...custom.petWear, [slot]: k || null } })} />
        )
      })}
      {closed.length > 0 && (
        <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, lineHeight: 1.45, color: t.sub }}>
          {closed.map((u) => <li key={u.pet}><b style={{ color: t.text }}>{PETS[u.pet].name}.</b> {unlockText(u)}</li>)}
        </ul>
      )}
    </Block>
    <Part title="Casa do pet" hint={`Um bloco do perfil em pixel art, onde ele dorme, come, toma banho e brinca.${grid ? '' : ' O perfil passa a montar-se por blocos. Podes anular.'}`}>
      <button type="button" disabled={full} onClick={() => blocks.add('casa')}
        style={{ alignSelf: 'flex-start', minHeight: 36, padding: '0 14px', borderRadius: rad(12), border: 0, background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: full ? 'default' : 'pointer', opacity: full ? 0.4 : 1 }}>
        {house ? 'Mudar a casa' : 'Pôr uma casa no perfil'}
      </button>
      {full && <span style={{ fontSize: 12, color: t.sub }}>Chegaste aos {MAX_BLOCKS} blocos. Tira um para a pores.</span>}
    </Part>
    </>
  )
}
