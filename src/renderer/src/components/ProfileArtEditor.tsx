import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { CodeError, SecretListItem } from '../../../shared/api'
import {
  CARD_ENTRANCES, CARD_FX, CARD_OVER, CARD_SHINES, MAX_CARD_PHRASE, NAME_FX, NO_SCENE, OUTLINES, PLATES, SCENES, SCENE_GROUPS, SHAPES, TINTS,
  openingOf, sceneOf, secretKey, secretSet, tintOf, type ArtColors, type SceneGroup, type SetLook, type TintKey
} from '../../../shared/cosmetics'
import type { FriendPage } from '../../../shared/friendPage'
import { DEFAULT_PROFILE_CUSTOM, ENTRANCES, type Entrance, type ProfileCustom } from '../../../shared/profileCustom'
import { forgetSecrets, fxSrc, outlineSrc, overSrc, sceneSrc, useSecret } from '../cosmeticArt'
import { api } from '../data'
import { rad } from '../glass'
import { Avatar } from '../look'
import { playOpening } from '../openings'
import { useTheme } from '../theme'
import { IconLock } from './Icons'
import { COSMETICS_CSS, NameText, Plate, colorVars, useArtColors, useBannerArt } from './Cosmetics'
import { ProfileCard } from './ProfileCard'
import { Block, Choices, selected, type EditorProps } from './ProfileEditor'
import { EntranceFx, NAME_STYLE } from './ProfileHead'

const CODE_ERROR: Record<CodeError, string> = {
  invalido: 'Este código não existe. Vê se está bem escrito.',
  gasto: 'Este código já foi usado por todas as pessoas a que se destinava.',
  espera: 'Tentaste muitos códigos errados. Espera uma hora.',
  'sem-sessao': 'Liga o Discord primeiro: o conjunto fica guardado no teu perfil.',
  falhou: 'Não foi possível confirmar o código. Vê a ligação à internet.'
}

/** sem conjunto: tudo o que ele muda volta ao de origem */
export const NO_SET: Partial<ProfileCustom> = { scene: NO_SCENE, tint: 'original', accent: DEFAULT_PROFILE_CUSTOM.accent, shape: 'circulo', nameFx: 'simples', outline: 'nenhuma' }
export const lookPatch = (l: SetLook): Partial<ProfileCustom> => ({ shape: l.shape, nameFx: l.nameFx, outline: l.outline })

/** Amostra quadrada ou larga, com nome por baixo. */
function Sample({ name, on, locked = false, onClick, height = 54, children }: { name: string; on: boolean; locked?: boolean; onClick: () => void; height?: number; children: ReactNode }): JSX.Element {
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

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }): JSX.Element {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />{label}
    </label>
  )
}

/** Os conjuntos com código: os meus escolhem-se, os outros aparecem desfocados. */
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

function SecretSample({ item, custom, onPick }: { item: SecretListItem; custom: ProfileCustom; onPick: (colors: ArtColors, look: SetLook) => void }): JSX.Element {
  const info = useSecret(item.open ? secretKey(item.key) : NO_SCENE, null)
  const src = info?.art.mini ?? item.blur
  return (
    <Sample name={item.name} on={custom.scene === secretKey(item.key)} locked={!item.open} onClick={() => { if (info) onPick(info.set.colors, info.set.look) }}>
      {src && <img src={src} alt="" style={{ ...fill, filter: item.open ? undefined : 'blur(5px) brightness(.8)', transform: item.open ? undefined : 'scale(1.15)' }} />}
    </Sample>
  )
}

function CodeField({ onOpen }: { onOpen: () => void }): JSX.Element {
  const t = useTheme()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const submit = async (): Promise<void> => {
    if (busy || !code.trim()) return
    setBusy(true)
    setNote(null)
    const r = await api().useCode(code).catch(() => ({ ok: false as const, error: 'falhou' as const }))
    setBusy(false)
    if (!r.ok) { setNote({ ok: false, text: CODE_ERROR[r.error] }); return }
    setCode('')
    setNote({ ok: true, text: `Abriste ${r.name}. Já o podes escolher.` })
    onOpen()
  }
  return (
    <Block title="Tens um código?" hint="Abre um conjunto que não está à vista de todos. Fica no teu perfil, em todos os teus aparelhos.">
      <form onSubmit={(e) => { e.preventDefault(); void submit() }} style={{ display: 'flex', gap: 8 }}>
        <input type="text" aria-label="Código" value={code} maxLength={40} spellCheck={false} autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase())}
          style={{ flex: 1, minWidth: 0, height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, letterSpacing: '0.06em' }} />
        <button type="submit" disabled={busy || !code.trim()} style={{ height: 38, padding: '0 16px', borderRadius: rad(12), border: 0, background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: busy || !code.trim() ? 0.6 : 1 }}>{busy ? 'A ver…' : 'Abrir'}</button>
      </form>
      {note && <p role={note.ok ? 'status' : 'alert'} style={{ margin: 0, fontSize: 12, color: note.ok ? t.green : t.warn }}>{note.text}</p>}
    </Block>
  )
}

/* ───────────── Arte: conjuntos, cor, foto, nome, moldura e placa ───────────── */

export function ArtTab({ data, custom, onCustom }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const [group, setGroup] = useState<SceneGroup>(sceneOf(custom.scene)?.groups[0] ?? 'sombrio')
  const { sets, reload } = useSecretSets()
  const colors = useArtColors(custom)
  const own = useSecret(custom.scene, null)
  const ownFrames = useSecret(custom.outline, null)
  const avatar = data.customAvatarUrl ?? data.avatarUrl
  const name = data.name ?? 'Jogador'
  const pick = (scene: string, k: ArtColors, look: SetLook): void => set({ scene, tint: 'original', accent: k.acc.toUpperCase(), ...lookPatch(look) })
  const tint = (key: TintKey): void => {
    const k = tintOf(key).colors ?? own?.set.colors ?? sceneOf(custom.scene)?.colors
    set({ tint: key, ...(k ? { accent: k.acc.toUpperCase() } : {}) })
  }
  const openSets = sets.filter((s) => s.open)
  const bones = secretSet(custom.outline) ?? own?.set.key ?? null
  return (
    <>
      <style>{COSMETICS_CSS}</style>
      <Block title="Conjuntos" hint="Um toque muda o banner, as cores, a forma da foto, o nome e a moldura. Depois mudas cada coisa à parte.">
        <div role="group" aria-label="Tema dos conjuntos" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {SCENE_GROUPS.map((g) => (
            <button key={g.key} type="button" aria-pressed={group === g.key} onClick={() => setGroup(g.key)}
              style={{ height: 28, padding: '0 12px', borderRadius: rad(999), ...selected(t, group === g.key), color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{g.name}</button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Conjunto" style={grid(2)}>
          {SCENES.filter((s) => s.groups.includes(group)).map((s) => (
            <Sample key={s.key} name={s.name} on={custom.scene === s.key} onClick={() => pick(s.key, s.colors, s.look)}><img src={sceneSrc(s.key, 't')} alt="" loading="lazy" style={fill} /></Sample>
          ))}
          {group === 'sombrio' && sets.map((s) => <SecretSample key={s.key} item={s} custom={custom} onPick={(k, look) => pick(secretKey(s.key), k, look)} />)}
        </div>
        {custom.scene !== NO_SCENE && (
          <>
            <Toggle label="Banner a mexer" on={custom.sceneMoves} onChange={(sceneMoves) => set({ sceneMoves })} />
            <button type="button" onClick={() => set(NO_SET)}
              style={{ alignSelf: 'flex-start', height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>Tirar o conjunto</button>
          </>
        )}
      </Block>

      <CodeField onOpen={() => { setGroup('sombrio'); reload() }} />

      <Block title="Cor da arte" hint="Pinta o banner, a moldura e o cartão de uma só cor.">
        <div role="radiogroup" aria-label="Cor da arte" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {TINTS.map((x) => {
            const k = x.colors ?? own?.set.colors ?? sceneOf(custom.scene)?.colors
            return (
              <button key={x.key} type="button" role="radio" aria-checked={custom.tint === x.key} aria-label={x.name} title={x.name} onClick={() => tint(x.key)}
                style={{ width: 34, height: 34, padding: 0, borderRadius: '50%', border: 0, cursor: 'pointer', background: k ? `linear-gradient(135deg, ${k.acc} 50%, ${k.ac2} 50%)` : 'conic-gradient(#FF5A5A,#F2C665,#86E39A,#86BCFF,#C79BFF,#FF5A5A)', boxShadow: custom.tint === x.key ? `0 0 0 2px ${t.bg}, 0 0 0 4px ${t.ring}` : `inset 0 0 0 1px ${t.edge}` }} />
            )
          })}
        </div>
      </Block>

      <Block title="Forma da foto">
        <div role="radiogroup" aria-label="Forma da foto" style={grid(5)}>
          {SHAPES.map((s) => (
            <button key={s.key} type="button" role="radio" aria-checked={custom.shape === s.key} aria-label={s.name} title={s.name} onClick={() => set({ shape: s.key })}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 58, padding: 0, borderRadius: rad(12), ...selected(t, custom.shape === s.key), cursor: 'pointer' }}>
              <Avatar url={avatar} name={name} emblem={null} size={42} shape={s.key} />
            </button>
          ))}
        </div>
      </Block>

      <Block title="Efeito do nome">
        <div role="radiogroup" aria-label="Efeito do nome" style={{ ...grid(2), ...colorVars(colors, t.text, t.dark) }}>
          {NAME_FX.map((f) => (
            <button key={f.key} type="button" role="radio" aria-checked={custom.nameFx === f.key} aria-label={f.name} onClick={() => set({ nameFx: f.key })}
              style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, padding: '8px 12px', borderRadius: rad(12), ...selected(t, custom.nameFx === f.key), color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
              <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', maxWidth: '100%', fontSynthesis: 'none', ...NAME_STYLE[custom.nameFont] }}><NameText fx={f.key}>{name}</NameText></span>
              <span style={{ fontSize: 11, color: t.sub }}>{f.name}</span>
            </button>
          ))}
        </div>
      </Block>

      <Block title="Moldura do perfil" hint="À volta do cabeçalho do perfil.">
        <div role="radiogroup" aria-label="Moldura do perfil" style={grid(3)}>
          {OUTLINES.map((o) => (
            <Sample key={o.key} name={o.name} on={custom.outline === o.key} height={62} onClick={() => set({ outline: o.key })}>
              {outlineSrc(o.key) && <img src={outlineSrc(o.key)} alt="" loading="lazy" style={{ ...fill, objectFit: 'fill', filter: tintOf(custom.tint).filter ?? undefined }} />}
            </Sample>
          ))}
          {openSets.map((s) => <SecretOutline key={s.key} item={s} on={custom.outline === secretKey(s.key)} onClick={() => set({ outline: secretKey(s.key) })} />)}
          {/* a moldura de um conjunto que já não está aberto continua a ver-se até se escolher outra */}
          {bones && !openSets.some((s) => s.key === bones) && custom.outline === secretKey(bones) && ownFrames && <Sample name={ownFrames.set.name} on height={62} onClick={() => undefined}>{null}</Sample>}
        </div>
      </Block>

      <Block title="Na lista de amigos" hint="O fundo da tua linha na lista de Amigos deles.">
        <div role="radiogroup" aria-label="Fundo na lista de amigos" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {PLATES.map((x) => {
            const off = x.key === 'cena' && custom.scene === NO_SCENE
            return (
              <button key={x.key} type="button" role="radio" aria-checked={custom.plate === x.key} aria-label={x.name} disabled={off} onClick={() => set({ plate: x.key })}
                style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, height: 46, padding: '0 10px', overflow: 'hidden', borderRadius: rad(12), ...selected(t, custom.plate === x.key), color: t.text, font: 'inherit', cursor: off ? 'not-allowed' : 'pointer', opacity: off ? 0.55 : 1 }}>
                <Plate look={{ plate: x.key, scene: custom.scene, tint: custom.tint }} owner={null} />
                <span style={{ position: 'relative', display: 'flex' }}><Avatar url={avatar} name={name} emblem={null} size={28} shape={custom.shape} /></span>
                <span style={{ position: 'relative', fontSize: 13, fontWeight: 600 }}>{x.name}</span>
                {off && <span style={{ position: 'relative', marginLeft: 'auto', fontSize: 11, color: t.sub }}>Escolhe um conjunto</span>}
              </button>
            )
          })}
        </div>
      </Block>
    </>
  )
}

function SecretOutline({ item, on, onClick }: { item: SecretListItem; on: boolean; onClick: () => void }): JSX.Element | null {
  const info = useSecret(secretKey(item.key), null)
  if (!info?.set.frame || !info.art.moldura) return null
  return <Sample name={item.name} on={on} height={62} onClick={onClick}><img src={info.art.moldura} alt="" style={{ ...fill, objectFit: 'fill' }} /></Sample>
}

/* ───────────── Cartão e abertura ───────────── */

export function CardTab({ data, custom, onCustom, emblem, tags, page }: EditorProps): JSX.Element {
  const t = useTheme()
  const set = (patch: Partial<ProfileCustom>): void => onCustom({ ...custom, ...patch })
  const art = useBannerArt(data.banner, custom)
  const { sets } = useSecretSets()
  const [turn, setTurn] = useState(0)
  const [legacy, setLegacy] = useState<{ kind: Entrance; n: number }>({ kind: 'nenhuma', n: 0 })
  const [phrase, setPhrase] = useState(custom.cardPhrase)
  useEffect(() => setPhrase(custom.cardPhrase), [custom.cardPhrase])
  const savePhrase = (): void => { if (phrase.trim() !== custom.cardPhrase) set({ cardPhrase: phrase.trim() }) }
  const avatarUrl = data.customAvatarUrl ?? data.avatarUrl
  const mine: FriendPage | null = page && {
    name: data.name, avatarUrl, emblem, tags, titleEffect: data.titleEffect, xpIntoLevel: data.xpIntoLevel, xpForNext: data.xpForNext,
    banner: data.banner, backgroundUrl: null, custom, linked: [], page
  }
  const open = (kind: Entrance, reverse = false): void => {
    if (openingOf(kind)) playOpening({ kind, banner: art, reverse })
    else setLegacy((p) => ({ kind, n: p.n + 1 }))
  }
  return (
    <>
      <style>{COSMETICS_CSS}</style>
      <Block title="O teu cartão" hint="É o que os amigos veem ao parar o rato no teu nome. Passa o rato por cima.">
        <div style={{ zoom: 0.98, display: 'flex', justifyContent: 'center' }}>
          <ProfileCard key={turn} entering={turn > 0} statsKnown page={mine}
            who={{ name: data.name ?? 'Jogador', avatarUrl, status: 'Online', dot: 'online', hasOurox: true }}
            profile={{ level: data.level, title: data.title, titleEffect: data.titleEffect, discordAvatarUrl: null, stats: { games: data.stats.games, hours: data.stats.hoursPlayed, achievements: data.stats.achievements, legendary: data.stats.legendary } }} />
        </div>
      </Block>

      <Block title="Frase" hint={`Até ${MAX_CARD_PHRASE} caracteres, por baixo do nome.`}>
        <input type="text" aria-label="Frase do cartão" maxLength={MAX_CARD_PHRASE} value={phrase} placeholder="A noite ainda é uma criança" onChange={(e) => setPhrase(e.target.value)} onBlur={savePhrase}
          onKeyDown={(e) => { if (e.key === 'Enter') savePhrase() }}
          style={{ height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }} />
      </Block>

      <Block title="Por cima do cartão" hint="Um desenho em pontos, encostado ao vidro. A cor da arte também o pinta.">
        <div role="radiogroup" aria-label="Por cima do cartão" style={grid(3)}>
          {CARD_OVER.map((o) => (
            <Sample key={o.key} name={o.name} on={custom.cardOver === o.key} height={84} onClick={() => set({ cardOver: o.key })}>
              {o.key !== 'nenhum' && <span style={{ position: 'absolute', inset: 0, background: '#17151B' }}>
                {(o.key === 'maos' ? ['maos-cav', 'maos-esq', 'maos-dir'] : [o.key]).map((k) => <img key={k} src={overSrc(k)} alt="" loading="lazy" style={{ ...fill, position: 'absolute', inset: 0, objectPosition: 'center 75%' }} />)}
              </span>}
            </Sample>
          ))}
        </div>
      </Block>

      <Block title="O que cai">
        <div role="radiogroup" aria-label="O que cai no cartão" style={grid(5)}>
          {CARD_FX.map((f) => <FxButton key={f.key} name={f.name} src={fxSrc(f.key)} on={custom.cardFx === f.key} onClick={() => set({ cardFx: f.key })} />)}
          {sets.filter((s) => s.open).map((s) => <SecretFx key={s.key} item={s} on={custom.cardFx === secretKey(s.key)} onClick={() => set({ cardFx: secretKey(s.key) })} />)}
        </div>
      </Block>

      <Block title="Brilho" hint="Segue o rato.">
        <Choices label="Brilho do cartão" value={custom.cardShine} options={CARD_SHINES} onPick={(cardShine) => set({ cardShine })} />
      </Block>

      <Block title="Como o cartão aparece">
        <Choices label="Entrada do cartão" value={custom.cardEntrance} options={CARD_ENTRANCES} onPick={(cardEntrance) => { set({ cardEntrance }); setTurn((n) => n + 1) }} />
      </Block>

      <Block title="Abertura do perfil" hint="O que os amigos veem ao abrir o teu perfil. Carrega outra vez para repetir; um clique salta-a.">
        <Choices label="Abertura do perfil" value={custom.entrance} options={ENTRANCES.map((e) => ({ ...e, how: openingOf(e.key)?.how }))} onPick={(entrance) => { set({ entrance }); open(entrance) }} />
        {openingOf(custom.entrance) && (
          <button type="button" onClick={() => open(custom.entrance, true)}
            style={{ alignSelf: 'flex-start', height: 34, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>Ver a fechar</button>
        )}
        <EntranceFx key={legacy.n} kind={legacy.kind} />
      </Block>
    </>
  )
}

function FxButton({ name, src, on, onClick }: { name: string; src: string | undefined; on: boolean; onClick: () => void }): JSX.Element {
  const t = useTheme()
  return (
    <button type="button" role="radio" aria-checked={on} aria-label={name} title={name} onClick={onClick}
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', aspectRatio: '1', padding: 6, borderRadius: rad(12), ...selected(t, on), color: t.sub, font: 'inherit', fontSize: 18, cursor: 'pointer' }}>
      {src ? <img src={src} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : '–'}
    </button>
  )
}
function SecretFx({ item, on, onClick }: { item: SecretListItem; on: boolean; onClick: () => void }): JSX.Element | null {
  const info = useSecret(secretKey(item.key), null)
  return info?.art.efeito ? <FxButton name={info.set.fx ?? item.name} src={info.art.efeito} on={on} onClick={onClick} /> : null
}
