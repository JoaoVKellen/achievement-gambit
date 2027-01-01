import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { SceneItem, SecretListItem } from '../../../shared/api'
import {
  CARD_ENTRANCES, CARD_FRAMES, CARD_SCENES, CARD_SHINES, MAX_CARD_PHRASE, NAME_FX, NO_SCENE, OUTLINES, PARTICLES, SCENES, SCENE_GROUPS, SHAPES, TINTS,
  needsCode, openingOf, sceneOf, secretKey, secretSet, tintOf, type ArtColors, type ParticleKey, type SceneGroup, type SetLook, type TintKey
} from '../../../shared/cosmetics'
import type { FriendPage } from '../../../shared/friendPage'
import {
  DEFAULT_PROFILE_CUSTOM, ENTRANCES, PARTICLES_AT, PARTICLES_MAX, PARTICLES_MIN, PARTICLES_TINTS, petIn, themePatch, type Entrance, type ProfileCustom, cardFrameOf, withCardFrame
} from '../../../shared/profileCustom'
import { CARD_H, CARD_STYLES, KNIGHT_SCENE, cardFacts, usesKnight, type CardChoices, type CardFree, type CardStyle } from '../../../shared/cardFree'
import { CardStudio } from '../cartao/livre/CardStudio'
import { freeRoom } from '../cartao/livre/FreeCard'
import { fromClassic } from '../cartao/livre/modelos'
import { cardArt, forgetSecrets, outlineSrc, sceneSrc, softSrc, useSecret } from '../cosmeticArt'
import { api } from '../data'
import { frameRoom } from '../luz/molduras'
import { rad } from '../glass'
import { Avatar } from '../look'
import { amostra } from '../particulas/motor'
import { playOpening } from '../openings'
import { useTheme } from '../theme'
import { FrameSample } from './ArtFrame'
import { CodeField } from './CodeField'
import { IconLock } from './Icons'
import { NameText, colorVars, useArtColors, useBannerArt } from './Cosmetics'
import { CARD_WIDTH, ProfileCard } from './ProfileCard'
import { Block } from './editor/Block'
import { withPet } from './FriendCard'
import { StageCtx, stageZoom } from './editor/Stage'
import { Choices, Slider, selected, type EditorProps } from './ProfileEditor'
import { EntranceFx, NAME_STYLE } from './ProfileHead'

const THEME_FIELDS = ['scene', 'tint', 'accent', 'shape', 'nameFx', 'outline', 'particles', 'material', 'header', 'bannerEdge', 'cardScene'] as const
/** Sem tema: tudo o que ele muda volta ao de origem, menos uma cena do cartão que abriu com código. */
export const noTheme = (now: ProfileCustom): Partial<ProfileCustom> =>
  Object.fromEntries(THEME_FIELDS.filter((k) => k !== 'cardScene' || !needsCode(now.cardScene)).map((k) => [k, DEFAULT_PROFILE_CUSTOM[k]]))
/** O que muda ao escolher um tema. Os que abrem com código só trazem banner, cores, foto, nome e moldura; o resto do tema anterior sai. */
export function pickTheme(key: string, colors: ArtColors, l: SetLook, now: ProfileCustom): Partial<ProfileCustom> {
  const s = sceneOf(key)
  if (s) return themePatch(s, now)
  return { ...(sceneOf(now.scene) ? noTheme(now) : {}), scene: key, tint: 'original', accent: colors.acc.toUpperCase(), shape: l.shape, nameFx: l.nameFx, outline: l.outline }
}

/** Amostra quadrada ou larga, com nome por baixo. */
export function Sample({ name, on, locked = false, onClick, height = 54, children }: { name: string; on: boolean; locked?: boolean; onClick: () => void; height?: number; children: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <button type="button" role="radio" aria-checked={on} disabled={locked} aria-label={locked ? `${name}: só com código` : name} onClick={onClick}
      style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 5, minWidth: 0, borderRadius: rad(12), ...selected(t, on), color: t.text, font: 'inherit', cursor: locked ? 'not-allowed' : 'pointer' }}>
      <span aria-hidden="true" style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height, borderRadius: rad(8), overflow: 'hidden', background: t.dark ? 'rgba(0,0,0,.28)' : 'rgba(20,26,40,.10)' }}>{children}</span>
      <span style={{ fontSize: 12, padding: '0 2px 2px', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%', boxSizing: 'border-box' }}>{name}</span>
      {locked && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '0 2px 2px', fontSize: 11, color: t.sub }}><IconLock size={11} />Só com código</span>}
    </button>
  )
}
const fill: CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', display: 'block' }
const grid = (n: number): CSSProperties => ({ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 8 })

export function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }): JSX.Element {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />{label}
    </label>
  )
}

/** Os temas com código: os meus escolhem-se, os outros aparecem desfocados. */
function useSecretSets(): { sets: SecretListItem[]; reload: () => void } {
  const [sets, setSets] = useState<SecretListItem[]>([])
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    api().listSecretSets().then((x) => { if (live) setSets(x) }).catch(() => undefined)
    return () => { live = false }
  }, [n])
  return { sets, reload: () => { forgetSecrets(); setN((x) => x + 1) } }
}

/** As cenas do cartão que já abri com código; as outras não se mostram em lado nenhum. */
function useCardScenes(): SceneItem[] {
  const [scenes, setScenes] = useState<SceneItem[]>([])
  useEffect(() => {
    let live = true
    api().listCardScenes().then((x) => { if (live) setScenes(x) }).catch(() => undefined)
    return () => { live = false }
  }, [])
  return scenes
}

function SecretSample({ item, custom, onPick }: { item: SecretListItem; custom: ProfileCustom; onPick: (colors: ArtColors, look: SetLook) => void }): JSX.Element {
  const info = useSecret(item.open ? secretKey(item.key) : NO_SCENE, null)
  const src = info?.art.mini ?? item.blur
  return (
    <Sample name={item.name} on={custom.scene === secretKey(item.key)} locked={!item.open} onClick={() => { if (info) onPick(info.set.colors, info.set.look) }}>
      {src && <img src={src} alt="" style={{ ...fill, filter: item.open ? undefined : 'blur(5px) brightness(.8)', transform: item.open ? undefined : 'scale(1.15)' }} />}
    </Sample>
  )
}

/* ───────────── Temas ───────────── */

/** Temas e códigos: um código novo aparece logo na lista. */
export function ThemesGroups({ custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const [group, setGroup] = useState<SceneGroup>(sceneOf(custom.scene)?.groups[0] ?? 'sombrio')
  const { sets, reload } = useSecretSets()
  const pick = (scene: string, k: ArtColors, look: SetLook): void => set(pickTheme(scene, k, look, custom))
  return (
    <>
      <Block id="temas" hint="Um toque muda o perfil todo: banner, cores, foto, nome, moldura, cabeçalho, painéis, partículas e efeito do cartão. Depois mudas cada coisa à parte.">
        <div role="group" aria-label="Tipo de tema" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SCENE_GROUPS.map((g) => (
            <button key={g.key} type="button" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}
              style={{ height: 28, padding: '0 12px', borderRadius: rad(999), ...selected(t, group === g.key), color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{g.name}</button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Tema" style={grid(2)}>
          {SCENES.filter((s) => s.groups.includes(group)).map((s) => (
            <Sample key={s.key} name={s.name} on={custom.scene === s.key} onClick={() => pick(s.key, s.colors, s.look)}><img src={sceneSrc(s.key, 't')} alt="" loading="lazy" style={fill} /></Sample>
          ))}
          {group === 'sombrio' && sets.map((s) => <SecretSample key={s.key} item={s} custom={custom} onPick={(k, look) => pick(secretKey(s.key), k, look)} />)}
        </div>
        {custom.scene !== NO_SCENE && (
          <>
            <Toggle label="Banner a mexer" on={custom.sceneMoves} onChange={(sceneMoves) => set({ sceneMoves })} />
            <button type="button" onClick={() => set(noTheme(custom))}
              style={{ alignSelf: 'flex-start', height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>Tirar o tema</button>
          </>
        )}
      </Block>

      <Block id="codigo" hint="Abre coisas que não estão à vista de todos. Ficam no teu perfil, em todos os teus aparelhos.">
        <CodeField onOpen={(r) => { if (!r.scene && !r.theme) setGroup('sombrio'); reload() }}
          opened={(r) => (r.theme ? `Abriste ${r.name}, um tema para a app. Está em Definições, Aparência.` : r.scene ? `Abriste ${r.name}. Está em Cartão, Efeito.` : `Abriste ${r.name}. Já o podes escolher.`)} />
      </Block>
    </>
  )
}

/* ───────────── Cor da arte, foto, nome e moldura ───────────── */

export function TintGroup({ custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const own = useSecret(custom.scene, null)
  const colorsOf = (key: TintKey): ArtColors | undefined => tintOf(key).colors ?? own?.set.colors ?? sceneOf(custom.scene)?.colors
  const pick = (key: TintKey): void => {
    const k = colorsOf(key)
    onCustom({ ...custom, tint: key, ...(k ? { accent: k.acc.toUpperCase() } : {}) })
  }
  return (
    <Block id="cor-arte" hint="Pinta o banner, a moldura e o cartão de uma só cor.">
      <div role="radiogroup" aria-label="Cor da arte" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {TINTS.map((x) => {
          const k = colorsOf(x.key)
          return (
            <button key={x.key} type="button" role="radio" aria-checked={custom.tint === x.key} aria-label={x.name} title={x.name} onClick={() => pick(x.key)}
              style={{ width: 34, height: 34, padding: 0, borderRadius: '50%', border: 0, cursor: 'pointer', background: k ? `linear-gradient(135deg, ${k.acc} 50%, ${k.ac2} 50%)` : 'conic-gradient(#FF5A5A,#F2C665,#86E39A,#86BCFF,#C79BFF,#FF5A5A)', boxShadow: custom.tint === x.key ? `0 0 0 2px ${t.bg}, 0 0 0 4px ${t.ring}` : `inset 0 0 0 1px ${t.edge}` }} />
          )
        })}
      </div>
    </Block>
  )
}

export function ShapeGroup({ data, custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  return (
    <Block id="forma-foto">
      <div role="radiogroup" aria-label="Forma da foto" style={grid(5)}>
        {SHAPES.map((s) => (
          <button key={s.key} type="button" role="radio" aria-checked={custom.shape === s.key} aria-label={s.name} title={s.name} onClick={() => onCustom({ ...custom, shape: s.key })}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 58, padding: 0, borderRadius: rad(12), ...selected(t, custom.shape === s.key), cursor: 'pointer' }}>
            <Avatar url={data.customAvatarUrl ?? data.avatarUrl} name={data.name ?? 'Jogador'} emblem={null} size={42} shape={s.key} />
          </button>
        ))}
      </div>
    </Block>
  )
}

export function NameFxGroup({ data, custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const colors = useArtColors(custom)
  return (
    <Block id="efeito-nome">
      <div role="radiogroup" aria-label="Efeito do nome" style={{ ...grid(2), ...colorVars(colors, t.text, t.dark) }}>
        {NAME_FX.map((f) => (
          <button key={f.key} type="button" role="radio" aria-checked={custom.nameFx === f.key} aria-label={f.name} onClick={() => onCustom({ ...custom, nameFx: f.key })}
            style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, padding: '8px 12px', borderRadius: rad(12), ...selected(t, custom.nameFx === f.key), color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
            <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: '100%', fontSynthesis: 'none', ...NAME_STYLE[custom.nameFont] }}><NameText fx={f.key}>{data.name ?? 'Jogador'}</NameText></span>
            <span style={{ fontSize: 11, color: t.sub }}>{f.name}</span>
          </button>
        ))}
      </div>
    </Block>
  )
}

export function OutlineGroup({ custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const { sets } = useSecretSets()
  const openSets = sets.filter((s) => s.open)
  const own = useSecret(custom.scene, null)
  const ownFrames = useSecret(custom.outline, null)
  const bones = secretSet(custom.outline) ?? own?.set.key ?? null
  const outline = (o: (typeof OUTLINES)[number]): JSX.Element => {
    const src = softSrc(o.key) ?? outlineSrc(o.key)
    return (
      <Sample key={o.key} name={o.name} on={custom.outline === o.key} height={62} onClick={() => set({ outline: o.key })}>
        {src && <img src={src} alt="" loading="lazy" style={{ ...fill, objectFit: 'fill', filter: tintOf(custom.tint).filter ?? undefined }} />}
      </Sample>
    )
  }
  return (
    <Block id="moldura" hint="As primeiras crescem dos cantos e desfazem-se no perfil.">
      <div role="radiogroup" aria-label="Moldura do perfil" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={grid(3)}>{OUTLINES.filter((o) => o.soft || o.key === 'nenhuma').map(outline)}</div>
        <span style={{ fontSize: 12, fontWeight: 600, color: t.sub }}>Clássicas</span>
        <div style={grid(3)}>
          {OUTLINES.filter((o) => !o.soft && o.key !== 'nenhuma').map(outline)}
          {openSets.map((s) => <SecretOutline key={s.key} item={s} on={custom.outline === secretKey(s.key)} onClick={() => set({ outline: secretKey(s.key) })} />)}
          {/* a moldura de um tema que já não está aberto continua a ver-se até se escolher outra */}
          {bones && !openSets.some((s) => s.key === bones) && custom.outline === secretKey(bones) && ownFrames && <Sample name={ownFrames.set.name} on height={62} onClick={() => undefined}>{null}</Sample>}
        </div>
      </div>
      {softSrc(custom.outline) && <Slider label="Força" value={custom.outlineForce} min={20} max={100} unit="%" onChange={(outlineForce) => set({ outlineForce })} />}
    </Block>
  )
}

function SecretOutline({ item, on, onClick }: { item: SecretListItem; on: boolean; onClick: () => void }): JSX.Element | null {
  const info = useSecret(secretKey(item.key), null)
  if (!info?.set.frame || !info.art.moldura) return null
  return <Sample name={item.name} on={on} height={62} onClick={onClick}><img src={info.art.moldura} alt="" style={{ ...fill, objectFit: 'fill' }} /></Sample>
}

/* ───────────── Cartão ───────────── */

/** O menu Cartão: as opções na lista e o cartão em grande no palco. */
export function CardGroups({ data, custom, onCustom, emblem, tags, page, saveCard }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const stage = useContext(StageCtx)
  const art = useBannerArt(data.banner, custom)
  const scenes = useCardScenes()
  const [turn, setTurn] = useState(0)
  /** a moldura sai para fora do cartão, e o pet senta-se em cima dele; no Novo, a barra por baixo já deixa o espaço da moldura */
  const room = withPet(petIn(custom, 'cartao'), custom.cardStyle === 'nova' && custom.cardFree ? { ...freeRoom(custom.cardFree), bottom: 0 } : custom.cardFrame === 'nenhuma' ? { x: 0, top: 0, bottom: 0 } : frameRoom(custom.cardFrame, CARD_WIDTH, 400))
  const card = useRef<HTMLDivElement>(null)
  const [tall, setTall] = useState(CARD_H)
  useLayoutEffect(() => {
    const h = card.current?.offsetHeight ?? 0
    if (h > 0 && Math.abs(h - tall) > 1) setTall(h)
  })
  const [phrase, setPhrase] = useState(custom.cardPhrase)
  useEffect(() => setPhrase(custom.cardPhrase), [custom.cardPhrase])
  const savePhrase = (): void => { if (phrase.trim() !== custom.cardPhrase) set({ cardPhrase: phrase.trim() }) }
  const avatarUrl = data.customAvatarUrl ?? data.avatarUrl
  const nova = custom.cardStyle === 'nova'
  const [choices, setChoices] = useState<CardChoices | null>(null)
  /** com o que o editor abre: o cartão que já há, ou os pontos de partida */
  const [studio, setStudio] = useState<{ draft: CardFree; tab: 'pecas' | 'modelos' } | null>(null)
  useEffect(() => {
    let live = true
    api().getCardChoices().then((x) => { if (live) setChoices(x) }).catch(() => undefined)
    return () => { live = false }
  }, [])
  const pickStyle = (cardStyle: CardStyle): void => {
    if (cardStyle === 'nova' && !custom.cardFree) setStudio({ draft: fromClassic(custom), tab: 'modelos' })
    else set({ cardStyle })
  }
  const knight = scenes.some((s) => s.key === KNIGHT_SCENE) || usesKnight(custom.cardFree)
  const mine: FriendPage | null = page && {
    name: data.name, avatarUrl, emblem, tags, titleEffect: data.titleEffect, xpIntoLevel: data.xpIntoLevel, xpForNext: data.xpForNext,
    banner: data.banner, backgroundUrl: null, custom, linked: [], page, images: data.cardImages,
    ...(choices && custom.cardFree ? { card: cardFacts(choices, custom.cardFree) } : {})
  }
  const play = (cardScene: ProfileCustom['cardScene']): void => { set({ cardScene }); setTurn((n) => n + 1) }
  const edit = nova && custom.cardFree
  const zoom = stage ? stageZoom({ width: stage.width, height: stage.height - (edit ? 56 : 0) }, { width: CARD_WIDTH + 2 * room.x, height: tall + room.top + room.bottom }) : 1
  return (
    <>
      {studio && (
        <CardStudio start={studio.draft} startTab={studio.tab} choices={choices} banner={art} versions={data.cardImages} knight={knight}
          data={{
            name: data.name ?? 'Jogador', title: data.title, titleEffect: data.titleEffect, level: data.level, status: 'Online', dot: t.green, avatarUrl, emblem, tags, custom,
            stats: { games: data.stats.games, hours: data.stats.hoursPlayed, achievements: data.stats.achievements }
          }}
          onSave={(d, images) => saveCard(images, { ...custom, cardStyle: 'nova', cardFree: d })} onClose={() => setStudio(null)} />
      )}
      {stage && createPortal(
        <>
          <div style={{ zoom, flex: '0 0 auto', padding: `${room.top}px ${room.x}px ${room.bottom}px` }}>
            <div ref={card}>
              <ProfileCard key={turn} entering={turn > 0} statsKnown page={mine}
                who={{ name: data.name ?? 'Jogador', avatarUrl, status: 'Online', dot: 'online', hasOurox: true }}
                profile={{ level: data.level, title: data.title, titleEffect: data.titleEffect, discordAvatarUrl: null, stats: { games: data.stats.games, hours: data.stats.hoursPlayed, achievements: data.stats.achievements, legendary: data.stats.legendary } }} />
            </div>
          </div>
          {edit && (
            <button type="button" onClick={() => setStudio({ draft: custom.cardFree as CardFree, tab: 'pecas' })}
              style={{ flex: '0 0 40px', height: 40, padding: '0 28px', border: 0, borderRadius: rad(12), background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>Editar o cartão</button>
          )}
        </>, stage.el
      )}
      <Block id="cartao-versao" hint="Cada uma guarda as suas escolhas: podes trocar sem perder nada.">
        <Choices label="Versão do cartão" value={custom.cardStyle} options={CARD_STYLES} onPick={pickStyle} />
      </Block>

      <Block id="cartao-frase" hint={nova ? undefined : `Até ${MAX_CARD_PHRASE} caracteres, por baixo do nome.`}>
        {nova ? <span style={{ fontSize: 12, color: t.sub }}>No cartão Novo, os textos escrevem-se no editor dele.</span> : (
          <input type="text" aria-label="Frase do cartão" maxLength={MAX_CARD_PHRASE} value={phrase} placeholder="A noite ainda é uma criança" onChange={(e) => setPhrase(e.target.value)} onBlur={savePhrase}
            onKeyDown={(e) => { if (e.key === 'Enter') savePhrase() }}
            style={{ height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }} />
        )}
      </Block>

      <Block id="cartao-efeito" hint="Passa uma vez quando o cartão abre e depois acalma. Carrega outra vez para repetir.">
        <div role="radiogroup" aria-label="Efeitos do cartão" style={grid(3)}>
          {CARD_SCENES.filter((s) => !s.code || s.key === custom.cardScene || scenes.some((x) => x.key === s.key)).map((s) => (
            <Sample key={s.key} name={s.name} on={custom.cardScene === s.key} height={92} onClick={() => play(s.key)}>
              {cardArt(`mini-${s.key}`) ? <img src={cardArt(`mini-${s.key}`)} alt="" loading="lazy" style={fill} /> : s.code && <span style={{ fontSize: 11, color: t.sub }}>Com código</span>}
            </Sample>
          ))}
        </div>
      </Block>

      <Block id="cartao-moldura" hint="Mexe-se e sai um pouco para fora do cartão. Cada versão tem a sua.">
        <div role="radiogroup" aria-label="Moldura do cartão" style={grid(3)}>
          {CARD_FRAMES.map((f) => (
            <Sample key={f.key} name={f.name} on={cardFrameOf(custom) === f.key} height={92} onClick={() => set(withCardFrame(custom, f.key))}>
              {f.key !== 'nenhuma' && <FrameSample kind="cartao" frame={f.key} height={84} />}
            </Sample>
          ))}
        </div>
      </Block>

      <Block id="cartao-brilho" hint="Segue o rato.">
        <Choices label="Brilho do cartão" value={custom.cardShine} options={CARD_SHINES} onPick={(cardShine) => set({ cardShine })} />
      </Block>

      <Block id="cartao-entrada">
        <Choices label="Entrada do cartão" value={custom.cardEntrance} options={CARD_ENTRANCES} onPick={(cardEntrance) => { set({ cardEntrance }); setTurn((n) => n + 1) }} />
      </Block>
    </>
  )
}

/* ───────────── Partículas e abertura do perfil ───────────── */

export function ParticlesGroup({ custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const { sets } = useSecretSets()
  const how = PARTICLES.find((x) => x.key === custom.particles)?.how
  return (
    <Block id="particulas" hint={custom.cardStyle === 'nova' ? 'Vivem no cabeçalho do perfil. As do cartão Novo escolhem-se no editor dele, em Fundo.' : 'Vivem no cartão e no cabeçalho do perfil, e fogem do rato.'}>
      <div role="radiogroup" aria-label="Partículas" style={grid(3)}>
        {PARTICLES.map((f, i) => (
          <Sample key={f.key} name={f.name} on={custom.particles === f.key} height={66} onClick={() => set({ particles: f.key })}>
            {f.key !== 'nenhuma' && <ParticleSample kind={f.key} wait={i * 15} />}
          </Sample>
        ))}
        {sets.filter((s) => s.open).map((s) => <SecretParticles key={s.key} item={s} on={custom.particles === secretKey(s.key)} onClick={() => set({ particles: secretKey(s.key) })} />)}
      </div>
      {custom.particles !== 'nenhuma' && (
        <>
          {how && <span style={{ fontSize: 12, color: t.sub }}>{how}.</span>}
          <Choices label="Onde aparecem as partículas" caption="Onde" value={custom.particlesAt} options={PARTICLES_AT} onPick={(particlesAt) => set({ particlesAt })} />
          {/* as de um tema com código têm a cor, a quantidade e a velocidade delas */}
          {!secretSet(custom.particles) && (
            <>
              <Choices label="Cor das partículas" caption="Cor" value={custom.particlesTint} options={PARTICLES_TINTS} onPick={(particlesTint) => set({ particlesTint })} />
              <Slider label="Quantidade" value={custom.particlesAmount} min={PARTICLES_MIN} max={PARTICLES_MAX} unit="%" onChange={(particlesAmount) => set({ particlesAmount })} />
              <Slider label="Velocidade" value={custom.particlesSpeed} min={PARTICLES_MIN} max={PARTICLES_MAX} unit="%" onChange={(particlesSpeed) => set({ particlesSpeed })} />
            </>
          )}
        </>
      )}
    </Block>
  )
}

export function OpeningGroup({ data, custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const art = useBannerArt(data.banner, custom)
  const [legacy, setLegacy] = useState<{ kind: Entrance; n: number }>({ kind: 'nenhuma', n: 0 })
  const open = (kind: Entrance, reverse = false): void => {
    if (openingOf(kind)) playOpening({ kind, banner: art, reverse })
    else setLegacy((p) => ({ kind, n: p.n + 1 }))
  }
  return (
    <Block id="abertura" hint="O que os amigos veem ao abrir o teu perfil. Carrega outra vez para repetir; um clique salta-a.">
      <Choices label="Abertura do perfil" value={custom.entrance} options={ENTRANCES.map((e) => ({ ...e, how: openingOf(e.key)?.how }))} onPick={(entrance) => { onCustom({ ...custom, entrance }); open(entrance) }} />
      {openingOf(custom.entrance) && (
        <button type="button" onClick={() => open(custom.entrance, true)}
          style={{ alignSelf: 'flex-start', height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>Ver a fechar</button>
      )}
      <EntranceFx key={legacy.n} kind={legacy.kind} />
    </Block>
  )
}

const NIGHT: CSSProperties = { position: 'absolute', inset: 0, background: 'linear-gradient(160deg,#1C2233,#0E111B)' }
const samples = new Map<string, string | null>()
/** Um instante das partículas; desenha-se uma vez, um pouco depois de abrir o separador. */
function ParticleSample({ kind, wait }: { kind: Exclude<ParticleKey, 'nenhuma'>; wait: number }): JSX.Element {
  const [src, setSrc] = useState(samples.get(kind))
  useEffect(() => {
    if (samples.has(kind)) return
    const id = window.setTimeout(() => { const made = amostra(kind); samples.set(kind, made); setSrc(made) }, wait)
    return () => window.clearTimeout(id)
  }, [kind, wait])
  return <span style={NIGHT}>{src && <img src={src} alt="" style={fill} />}</span>
}
function SecretParticles({ item, on, onClick }: { item: SecretListItem; on: boolean; onClick: () => void }): JSX.Element | null {
  const info = useSecret(secretKey(item.key), null)
  if (!info?.art.efeito) return null
  return <Sample name={info.set.fx ?? item.name} on={on} height={66} onClick={onClick}><span style={NIGHT}><img src={info.art.efeito} alt="" style={{ ...fill, objectFit: 'contain', padding: 10, boxSizing: 'border-box' }} /></span></Sample>
}
