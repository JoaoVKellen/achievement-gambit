import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Platform, ProfilePageView } from '../../../../shared/api'
import {
  BLOCKS, BLOCK_COLS, BLOCK_FRAMES, BLOCK_KINDS, BLOCK_PERIODS, BLOCK_TEMPLATES, MAX_BLOCKS, MAX_BLOCK_ROWS, PROFILE_LAYOUTS, blockMaterials, bottomOf, formOf, houseRooms, only, place, isThemed, sourceGame, sourceStore, themed,
  type BlockSource, type ProfileBlock
} from '../../../../shared/profileBlocks'
import { CHORE_TEXT, HOUSE_SCENES, cleanRooms, roomChores, type Chore } from '../../../../shared/pet/house'
import { ACCENT_SWATCHES, NAME_FONTS, petIn, type ProfileCustom } from '../../../../shared/profileCustom'
import { blockTheme } from '../../blocos/BlockBody'
import { move } from '../../blocos/BlockGrid'
import type { BlockEditing } from '../../blocos/editing'
import { scenePicture } from '../../pet/houseArt'
import { GENERAL_ONLY, useData } from '../../data'
import { rad } from '../../glass'
import { PLATFORM_SHORT, useTheme } from '../../theme'
import { Sample, Toggle } from '../ProfileArtEditor'
import { Choices, selected } from '../ProfileEditor'
import { Soundtrack, TopFiveList } from '../ProfileExtras'
import { NAME_STYLE } from '../ProfileHead'
import { Pills, Showcase } from '../ProfileSections'
import { Block, InnerScreen, Part } from './Block'

export interface LayoutMenuProps {
  custom: ProfileCustom
  onCustom: (c: ProfileCustom) => void
  page: ProfilePageView | null
  blocks: BlockEditing
  /** arte do jogo favorito, para a amostra do material "Arte do jogo" */
  gameArt: string | null
  /** a lista de secções de "Como agora" */
  sections: ReactNode
}

/** Editar perfil › Disposição: as secções de sempre ou a grelha de blocos. Cada maneira guarda as suas escolhas. */
export function LayoutMenu(p: LayoutMenuProps): JSX.Element {
  const { custom, blocks: edit } = p
  const [adding, setAdding] = useState(false)
  const block = custom.layout === 'blocos' ? edit.blocks.find((b) => b.id === edit.selected) : undefined
  useEffect(() => { if (block) setAdding(false) }, [block])
  if (block) return <BlockPanel key={block.id} {...p} b={block} />
  if (adding) return <AddPanel edit={edit} onBack={() => setAdding(false)} />
  return (
    <>
      <Block id="montagem" hint="Podes ir e voltar: cada maneira guarda as suas escolhas.">
        <Choices label="Disposição do perfil" value={custom.layout} options={PROFILE_LAYOUTS} onPick={edit.setLayout} />
      </Block>
      {custom.layout === 'agora' ? p.sections : <GridMenu edit={edit} onAdd={() => setAdding(true)} />}
    </>
  )
}

function Button({ children, strong, warn, onClick, disabled }: { children: ReactNode; strong?: boolean; warn?: boolean; onClick: () => void; disabled?: boolean }): JSX.Element {
  const t = useTheme()
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      style={{ minHeight: 36, padding: '0 14px', borderRadius: rad(12), border: strong ? 0 : `1px solid ${t.sep}`, background: strong ? t.accentBtn : 'transparent', color: strong ? t.onAccent : warn ? t.warn : t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.4 : 1 }}>
      {children}
    </button>
  )
}
const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 }
const cells = (n: number): CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 8 })

/** O perfil da montagem em pequenino. */
function Mini({ blocks }: { blocks: readonly ProfileBlock[] }): JSX.Element {
  const t = useTheme()
  const rows = Math.max(6, bottomOf(blocks))
  return (
    <svg viewBox={`0 0 60 ${rows * 8}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
      {blocks.map((b) => <rect key={b.id} x={b.x * 10 + 0.6} y={b.y * 8 + 0.6} width={b.w * 10 - 1.2} height={b.h * 8 - 1.2} rx="1.8" fill={blockTheme(t, b).accentText} fillOpacity={b.kind === 'jogo' || b.kind === 'vitrine' ? 0.95 : 0.45} />)}
    </svg>
  )
}

/** a ordem dos blocos e dos campos muda ao guardar */
const plain = (l: readonly ProfileBlock[]): string => l.map((b) => JSON.stringify(Object.entries(b).sort(([x], [y]) => x.localeCompare(y)))).sort().join()
const same = (a: readonly ProfileBlock[], b: readonly ProfileBlock[]): boolean => plain(a) === plain(b)

function GridMenu({ edit, onAdd }: { edit: BlockEditing; onAdd: () => void }): JSX.Element {
  const t = useTheme()
  const full = edit.blocks.length >= MAX_BLOCKS
  return (
    <>
      <Part title="Blocos" hint="Toca num bloco do perfil para o mudares. Arrasta-o para outro sítio, ou puxa o canto para o esticar.">
        <div style={row}>
          <Button strong onClick={onAdd} disabled={full}>Juntar um bloco</Button>
          {edit.blocks.some((b) => !isThemed(b)) && <Button onClick={() => edit.change(edit.blocks.map(themed))}>Usar as cores do tema</Button>}
        </div>
        <span style={{ fontSize: 12, color: t.sub }}>{full ? `Chegaste aos ${MAX_BLOCKS} blocos. Tira um para juntares outro.` : `${edit.blocks.length} de ${MAX_BLOCKS} blocos.`}</span>
        {edit.blocks.length > 0 && (
          <ul aria-label="Blocos do perfil" style={{ listStyle: 'none', margin: 0, padding: 0, ...row, gap: 6 }}>
            {[...edit.blocks].sort((a, b) => a.y - b.y || a.x - b.x).map((b) => (
              <li key={b.id}><button type="button" onClick={() => edit.select(b.id)} style={{ minHeight: 30, padding: '0 10px', borderRadius: rad(8), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 12, cursor: 'pointer' }}>{BLOCKS[b.kind].name}</button></li>
            ))}
          </ul>
        )}
      </Part>
      <Part title="Começar de um modelo" hint="Troca os blocos que tens agora, com as cores do teu tema. Podes anular.">
        <div style={cells(3)}>
          {BLOCK_TEMPLATES.map((m) => (
            <button key={m.key} type="button" aria-label={`Modelo ${m.name}`} aria-pressed={same(m.blocks, edit.blocks)} onClick={() => edit.start(m.blocks)}
              style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 6, borderRadius: rad(12), ...selected(t, same(m.blocks, edit.blocks)), color: t.text, font: 'inherit', fontSize: 12, cursor: 'pointer' }}>
              <span aria-hidden="true" style={{ display: 'block', width: '100%', height: 84, padding: 4, boxSizing: 'border-box', borderRadius: rad(8), background: t.dark ? 'rgba(0,0,0,.28)' : 'rgba(20,26,40,.10)' }}><Mini blocks={m.blocks} /></span>
              {m.name}
            </button>
          ))}
        </div>
      </Part>
    </>
  )
}

function AddPanel({ edit, onBack }: { edit: BlockEditing; onBack: () => void }): JSX.Element {
  return (
    <InnerScreen name="Juntar um bloco" onBack={onBack}>
      <Part title="O que queres mostrar?">
        <Choices label="Blocos" value={'' as string} onPick={(k) => edit.add(k as ProfileBlock['kind'])}
          options={BLOCK_KINDS.filter((key) => !only(edit.blocks, key)).map((key) => ({ key, name: BLOCKS[key].name, how: key === 'casa' ? 'Onde o pet dorme, come, toma banho e brinca' : BLOCKS[key].forms.map((f, i) => (i ? f.name.toLowerCase() : f.name)).join(', ') }))} />
      </Part>
    </InnerScreen>
  )
}

type Tab = 'conteudo' | 'tamanho' | 'estilo'
/** fica no separador em que se estava ao passar de um bloco para outro */
let lastTab: Tab = 'conteudo'

function BlockPanel(p: LayoutMenuProps & { b: ProfileBlock }): JSX.Element {
  const { b, blocks: edit } = p
  const [part, setPart] = useState<Tab>(lastTab)
  const top = useRef<HTMLDivElement>(null)
  // só anda o painel: a página fica no bloco
  useEffect(() => { if (lastTab !== part) { lastTab = part; top.current?.closest('.ag-scroll')?.scrollTo?.({ top: 0 }) } }, [part])
  return (
    <InnerScreen name={BLOCKS[b.kind].name} onBack={() => edit.select(null)}>
      <div ref={top} style={{ alignSelf: 'flex-start' }}>
        <Pills label="O que mudar no bloco" value={part} onChange={setPart} options={[{ value: 'conteudo', label: 'Conteúdo' }, { value: 'tamanho', label: 'Tamanho' }, { value: 'estilo', label: 'Estilo' }]} />
      </div>
      {part === 'conteudo' ? <Content {...p} /> : part === 'tamanho' ? <Size {...p} /> : <Style {...p} />}
      <div style={row}>
        {!BLOCKS[b.kind].one && <Button onClick={() => edit.copy(b.id)} disabled={edit.blocks.length >= MAX_BLOCKS}>Duplicar</Button>}
        <Button warn onClick={() => edit.remove(b.id)}>Tirar do perfil</Button>
      </div>
    </InnerScreen>
  )
}

/* ───────────── conteúdo ───────────── */

function Content({ b, blocks: edit, custom, onCustom, page }: LayoutMenuProps & { b: ProfileBlock }): JSX.Element {
  const info = BLOCKS[b.kind]
  const set = (q: Partial<ProfileBlock>): void => edit.patch(b.id, q)
  return (
    <>
      {info.forms.length > 1 && <Part title="Como se mostra"><Choices label="Como se mostra" value={b.form} options={info.forms} onPick={(form) => set({ form })} /></Part>}
      {(info.game || info.source) && <Games b={b} set={set} favorite={page?.favorite?.name ?? null} />}
      {info.period && b.form !== 'calendario' && (
        <Part title="Período" hint="As lojas dão as horas sem datas: um período só conta o que jogaste com o Ourox a medir.">
          <Choices label="Período" value={b.period} options={BLOCK_PERIODS} onPick={(period) => set({ period })} />
        </Part>
      )}
      {b.kind === 'som' && <Soundtrack song={custom.song} onChange={(song) => onCustom({ ...custom, song })} />}
      {b.kind === 'cinco' && <TopFiveList value={custom.topFive} onChange={(topFive) => onCustom({ ...custom, topFive })} />}
      {b.kind === 'vitrine' && page && <Showcase page={page} editing />}
      {b.kind === 'casa' && <Rooms b={b} set={set} empty={petIn(custom, 'pagina') === null} />}
      <Toggle label={b.kind === 'casa' ? 'Mostrar o nome do pet e o que está a fazer' : 'Mostrar o nome do bloco'} on={b.title} onChange={(title) => set({ title })} />
    </>
  )
}

const listed = (l: string[]): string => l.map((x, i) => (i === 0 ? x : i === l.length - 1 ? ` e ${x}` : `, ${x}`)).join('')

/** O cenário de cada divisão da casa do pet. Só as que o tamanho de agora mostra; as outras ficam guardadas. */
function Rooms({ b, set, empty }: { b: ProfileBlock; set: (q: Partial<ProfileBlock>) => void; empty: boolean }): JSX.Element {
  const t = useTheme()
  const [room, setRoom] = useState<Chore>('dormir')
  const rooms = cleanRooms(b.rooms), all = roomChores(houseRooms(b))
  const here = all.find((r) => r[0] === room) ?? all[0]
  return (
    <Part title="Cenário" hint={all.length === 1 ? 'Uma casa mais larga tem mais divisões, cada uma com o seu cenário.' : 'Cada divisão tem o seu.'}>
      {empty && <span role="note" style={{ fontSize: 12, color: t.warn }}>Ainda não mora cá ninguém: escolhe um pet para a página no menu Pet.</span>}
      {all.length > 1 && <Pills label="Divisão" value={here[0]} onChange={setRoom} options={all.map((r) => ({ value: r[0], label: listed(r.map((c, i) => (i ? CHORE_TEXT[c].name.toLowerCase() : CHORE_TEXT[c].name))) }))} />}
      <div role="radiogroup" aria-label="Cenário da divisão" style={cells(3)}>
        {HOUSE_SCENES.map((s) => (
          <Sample key={s.key} name={s.name} on={rooms[here[0]] === s.key} height={62} onClick={() => set({ rooms: { ...rooms, [here[0]]: s.key } })}>
            <img src={scenePicture(s.key, 175)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 80%', display: 'block' }} />
          </Sample>
        ))}
      </div>
    </Part>
  )
}

/** Que jogo se mostra, ou de onde vêm os números. */
function Games({ b, set, favorite }: { b: ProfileBlock; set: (q: Partial<ProfileBlock>) => void; favorite: string | null }): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getLibrary({}), [], undefined, GENERAL_ONLY)
  const games = [...(data ?? [])].sort((x, y) => y.hoursPlayed - x.hoursPlayed || x.name.localeCompare(y.name))
  const info = BLOCKS[b.kind]
  const box: CSSProperties = { width: '100%', minHeight: 40, padding: '0 10px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.surface, color: t.text, font: 'inherit', fontSize: 13 }
  const option = (id: number, value: string): JSX.Element | null => (id > 0 && data && !games.some((g) => g.id === id) ? <option value={value}>Jogo que já não está na biblioteca</option> : null)
  if (info.game) {
    return (
      <Part title="Jogo">
        <select aria-label="Jogo do bloco" value={String(b.game)} onChange={(e) => set({ game: Number(e.target.value) })} style={box}>
          <option value="0">{favorite ? `O favorito (${favorite})` : 'O favorito'}</option>
          {option(b.game, String(b.game))}
          {games.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
        </select>
      </Part>
    )
  }
  const mine = sourceStore(b.source)
  const stores = [...new Set<Platform>([...games.flatMap((g) => g.platforms), ...(mine ? [mine] : [])])].sort((x, y) => PLATFORM_SHORT[x].localeCompare(PLATFORM_SHORT[y]))
  return (
    <Part title="De onde">
      <select aria-label="De onde vêm os dados" value={b.source} onChange={(e) => set({ source: e.target.value as BlockSource })} style={box}>
        <option value="tudo">Tudo</option>
        <optgroup label="Só uma loja">{stores.map((s) => <option key={s} value={`l:${s}`}>{PLATFORM_SHORT[s]}</option>)}</optgroup>
        {info.source === 'jogo' && (
          <optgroup label="Só um jogo">
            {option(sourceGame(b.source) ?? 0, b.source)}
            {games.map((g) => <option key={g.id} value={`j:${g.id}`}>{g.name}</option>)}
          </optgroup>
        )}
      </select>
    </Part>
  )
}

/* ───────────── tamanho ───────────── */

const SIZES: [name: string, w: number, h: number][] = [['Faixa', 6, 1], ['Pequeno', 2, 2], ['Médio', 3, 2], ['Largo', 6, 2], ['Alto', 2, 4], ['Grande', 4, 4]]
const STEPS: [name: string, dx: number, dy: number][] = [['Esquerda', -1, 0], ['Direita', 1, 0], ['Cima', 0, -1], ['Baixo', 0, 1]]

function Size({ b, blocks: edit }: LayoutMenuProps & { b: ProfileBlock }): JSX.Element {
  const t = useTheme()
  const [minW, minH] = formOf(b).min
  const go = (dx: number, dy: number): void => edit.change(move(edit.blocks, b.id, [dx, dy], document.querySelector('.bk-grid[data-narrow]') !== null))
  return (
    <>
      <Part title="Tamanho" hint="Ou puxa o canto do bloco para outro tamanho qualquer.">
        <div role="radiogroup" aria-label="Tamanho do bloco" style={cells(3)}>
          {SIZES.map(([name, w, h]) => {
            const on = b.w === w && b.h === h
            const small = w < minW || h < minH || h > (BLOCKS[b.kind].max ?? MAX_BLOCK_ROWS)
            return (
              <button key={name} type="button" role="radio" aria-checked={on} disabled={small} title={small ? 'Não dá para esta forma' : undefined} onClick={() => edit.change(place(edit.blocks, b.id, { w, h, x: Math.min(b.x, BLOCK_COLS - w) }))}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '8px 6px', borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', fontSize: 12, cursor: small ? 'default' : 'pointer', opacity: small ? 0.4 : 1 }}>
                <svg width="50" height="34" viewBox="0 0 50 34" aria-hidden="true"><rect x=".5" y=".5" width="49" height="33" rx="4" fill="none" stroke={t.sep} /><rect x="3" y="3" width={w * 7.33} height={h * 7} rx="2" fill={t.accentText} /></svg>
                {name}
              </button>
            )
          })}
        </div>
      </Part>
      <Part title="Mudar de sítio">
        <div style={cells(2)}>{STEPS.map(([name, dx, dy]) => <Button key={name} onClick={() => go(dx, dy)}>{name}</Button>)}</div>
      </Part>
    </>
  )
}

/* ───────────── estilo ───────────── */

function Style({ b, blocks: edit, gameArt }: LayoutMenuProps & { b: ProfileBlock }): JSX.Element {
  const t = useTheme()
  const set = (q: Partial<ProfileBlock>): void => edit.patch(b.id, q)
  const hex = b.color.startsWith('#')
  // a casa enche o bloco: do estilo só tem a moldura e a cor dela
  const house = b.kind === 'casa'
  const dot = (on: boolean): CSSProperties => ({ position: 'relative', width: 34, height: 34, padding: 0, border: 0, borderRadius: '50%', cursor: 'pointer', boxShadow: on ? `0 0 0 2px ${t.bg}, 0 0 0 4px ${t.ring}` : `inset 0 0 0 1px ${t.edge}` })
  return (
    <>
      <Part title="Cor">
        <div role="radiogroup" aria-label="Cor do bloco" style={{ ...row, gap: 10 }}>
          <button type="button" role="radio" aria-checked={b.color === ''} onClick={() => set({ color: '' })} style={{ ...dot(b.color === ''), width: 'auto', padding: '0 12px', borderRadius: rad(999), background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 12, fontWeight: 700 }}>A do perfil</button>
          {ACCENT_SWATCHES.map((s) => (
            <button key={s.key} type="button" role="radio" aria-checked={b.color === s.key} aria-label={s.name} title={s.name} onClick={() => set({ color: s.key })} style={{ ...dot(b.color === s.key), background: s.text }} />
          ))}
          <label title="Outra cor" style={{ ...dot(hex), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: hex ? b.color : 'transparent', color: t.sub, fontSize: 20 }}>
            {!hex && <span aria-hidden="true">+</span>}
            <input type="color" aria-label="Outra cor para o bloco" value={hex ? b.color.toLowerCase() : '#8ca9ff'} onChange={(e) => set({ color: e.target.value.toUpperCase() })} style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }} />
          </label>
        </div>
      </Part>
      {!house && <Part title="Material">
        <div role="radiogroup" aria-label="Material do bloco" style={cells(3)}>
          {blockMaterials().map((m) => {
            const look = blockTheme(t, { material: m.key, color: b.color })
            const background = m.key === 'arte' ? (gameArt ? `center / cover no-repeat url(${JSON.stringify(gameArt)})` : look.glass) : m.key === 'nu' ? 'transparent' : look.glass
            return (
              <Sample key={m.key} name={m.name} on={b.material === m.key} height={44} onClick={() => set({ material: m.key })}>
                <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 'inherit', background, border: m.key === 'nu' ? `1px dashed ${t.sep}` : `1px solid ${look.edge}`, boxSizing: 'border-box', color: look.text, fontSize: 15, fontWeight: 700, textShadow: m.key === 'arte' ? '0 1px 4px #000' : undefined }}>Aa</span>
              </Sample>
            )
          })}
        </div>
      </Part>}
      {!house && <Part title="Letra"><Choices label="Letra do bloco" value={b.font} options={NAME_FONTS.map((f) => ({ ...f, style: NAME_STYLE[f.key] }))} onPick={(font) => set({ font })} /></Part>}
      <Part title="Moldura"><Choices label="Moldura do bloco" value={b.frame} options={BLOCK_FRAMES} onPick={(frame) => set({ frame })} /></Part>
      {!house && <div style={row}>
        <Button onClick={() => edit.change(edit.blocks.map((x) => ({ ...x, material: b.material, color: b.color, font: b.font, frame: b.frame })))}>Usar este estilo em todos</Button>
      </div>}
    </>
  )
}
