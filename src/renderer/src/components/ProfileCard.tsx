import { useContext, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent } from 'react'
import type { FriendProfile, ReactionKind } from '../../../shared/api'
import { REACTIONS } from '../../../shared/api'
import type { FriendPage } from '../../../shared/friendPage'
import { NO_SCENE } from '../../../shared/cosmetics'
import { DEFAULT_PROFILE_CUSTOM, accentPalette, artFrameOf, petIn, type ProfileCustom } from '../../../shared/profileCustom'
import { CARD_SCENE_CSS, CardScene } from '../cartao/CardScene'
import { FREE_CARD_CSS, FreeCard } from '../cartao/livre/FreeCard'
import { CardImagesContext, type CardImages } from '../cartao/livre/imagens'
import { fxSrc, useSecret } from '../cosmeticArt'
import { fmtNum } from '../format'
import { CardPet } from '../pet/ProfilePet'
import { rad } from '../glass'
import { Avatar, Tag, TitleText } from '../look'
import { ThemeContext, themes, useTheme, withAccent, type Theme } from '../theme'
import { ArtOwner, COSMETICS_CSS, NameText, ParticleLayer, SceneArt, colorVars, followMouse, useArtColors, useBannerArt } from './Cosmetics'
import { calm } from './motion'
import { BANNER_GRADIENTS, EDITOR_CSS, frameLook } from './ProfileEditor'
import { CardFrame, PhotoFrame, photoShape } from './ArtFrame'
import { particlesOf } from './Particles'
import { NAME_STYLE, frameGlow } from './ProfileHead'

export const CARD_WIDTH = 320

export const PROFILE_CARD_CSS = `
.fc{position:relative;perspective:1100px}
.fc-tilt{transform-style:preserve-3d}
.fc[data-lively="1"] .fc-tilt{transform:rotateX(calc(var(--my,0)*-14deg)) rotateY(calc(var(--mx,0)*18deg));transition:transform .16s ease-out}
.fc-flip{position:relative;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.3,1.3,.5,1)}
.fc-flip[data-back="1"]{transform:rotateY(180deg)}
.fc-side{position:relative;overflow:hidden;box-sizing:border-box;backface-visibility:hidden;-webkit-backface-visibility:hidden}
.fc-side[aria-hidden=true]{visibility:hidden;transition:visibility 0s .3s}
.fc-back{position:absolute;inset:0;transform:rotateY(180deg);overflow-y:auto}
.fc-mold{position:absolute;inset:0;pointer-events:none;z-index:5;transform:translateZ(1px)}
.fc-flip[data-back="1"]>.fc-mold{transform:translateZ(-1px)}
.fc-shine{position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;opacity:.75;z-index:4}
.fc-luz{background:radial-gradient(220px at calc(50% + var(--mx,0)*100%) calc(50% + var(--my,0)*100%),rgba(255,255,255,.42),transparent)}
.fc-holo{mix-blend-mode:color-dodge;opacity:.26;background:repeating-linear-gradient(115deg,#ff5f8a55 0 28px,#ffd95f55 56px,#6bff9d55 84px,#5fd0ff55 112px,#b58aff55 140px,#ff5f8a55 168px) calc(var(--mx,0)*260px) calc(var(--my,0)*200px)/240% 240%}
.fc-metal{background:linear-gradient(110deg,transparent 38%,rgba(255,240,190,.7) 50%,transparent 62%) calc(50% - var(--mx,0)*240%) 0/260% 100%}
.fc-in-salto{animation:fcSalto .55s cubic-bezier(.3,1.5,.5,1) both}
@keyframes fcSalto{from{opacity:0;transform:translateY(46px) scale(.55)}}
.fc-in-carta{animation:fcCarta .75s cubic-bezier(.3,1.2,.5,1) both}
@keyframes fcCarta{from{opacity:0;transform:rotateY(-170deg) scale(.8)}40%{opacity:1}}
.fc-in-portal{animation:fcPortal .7s ease-out both}
@keyframes fcPortal{from{clip-path:circle(0 at 50% 45%);transform:rotate(-14deg) scale(.7)}to{clip-path:circle(110% at 50% 45%);transform:none}}
.fc-in-queda{animation:fcQueda .7s cubic-bezier(.3,0,.4,1) both}
@keyframes fcQueda{0%{opacity:0;transform:translateY(-240px) rotate(-13deg)}55%{opacity:1;transform:translateY(0) rotate(3deg)}75%{transform:translateY(-16px) rotate(-1deg)}100%{transform:none}}
.fc-bit{position:fixed;z-index:950;pointer-events:none}
.fc-react{width:34px;height:34px;padding:5px;border-radius:50%;cursor:pointer;transition:transform .15s}
.fc-react:hover:not(:disabled){transform:translateY(-3px) scale(1.15)}
.fc-react:disabled{opacity:.45;cursor:default}
@media (prefers-reduced-motion: reduce){.fc-tilt{transform:none!important}.fc-flip,.fc-react{transition:none}.fc [class*=fc-in-]{animation:none}}
`

export const REACTION_NAME: Record<ReactionKind, string> = {
  coracao: 'Mandar um coração', raio: 'Mandar energia', moeda: 'Mandar uma moeda', fantasma: 'Pregar um susto', caveira: 'Lançar um desafio'
}

/** Pedaços de uma imagem a saltar de um ponto do ecrã. */
export function burst(src: string | undefined, x: number, y: number, count = 18): void {
  if (!src || calm() || typeof document.body.animate !== 'function') return
  for (let i = 0; i < count; i++) {
    const im = document.createElement('img')
    const size = 18 + ((i * 7) % 20)
    const a = (i / count) * Math.PI * 2 + (i % 3) * 0.2
    const d = 90 + ((i * 37) % 110)
    im.src = src
    im.alt = ''
    im.className = 'fc-bit'
    im.style.cssText = `position:fixed;z-index:950;pointer-events:none;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;object-fit:contain`
    document.body.append(im)
    const end = `translate(${Math.round(Math.cos(a) * d)}px,${Math.round(Math.sin(a) * d)}px)`
    im.animate(
      [{ transform: 'scale(.3)', opacity: 1 }, { transform: `${end} rotate(${(i % 2 ? 1 : -1) * 160}deg)`, opacity: 1, offset: 0.55 }, { transform: `${end} translateY(150px) rotate(${(i % 2 ? 1 : -1) * 300}deg)`, opacity: 0 }],
      { duration: 1100 + (i % 5) * 90, easing: 'cubic-bezier(.2,.7,.4,1)' }
    ).onfinish = () => im.remove()
  }
}

/** O cartão mexe-se com o rato só para quem escolheu alguma coisa: os outros ficam como sempre. */
export const isLively = (c: ProfileCustom): boolean =>
  c.scene !== NO_SCENE || c.tint !== 'original' || particlesOf(c, 'cartao') !== null || c.cardShine !== 'nenhum' || c.cardEntrance !== 'simples'

export interface CardPerson {
  name: string
  avatarUrl: string | null
  /** linha do estado e a cor da bolinha */
  status: string
  dot: 'online' | 'idle' | 'dnd' | 'offline'
  hasOurox: boolean
}

/** O cartão de alguém: ao parar o rato num amigo, e no editor com o meu. */
export function ProfileCard({ who, page, profile, statsKnown, entering = false, onReact, images }: {
  who: CardPerson
  page: FriendPage | null
  profile: Pick<FriendProfile, 'level' | 'title' | 'titleEffect' | 'stats' | 'discordAvatarUrl'> | null
  /** já se sabe o que a pessoa escondeu (sem isso os números não aparecem) */
  statsKnown: boolean
  /** passa a entrada escolhida */
  entering?: boolean
  /** manda uma reação; sem isto, os botões não aparecem */
  onReact?: (kind: ReactionKind) => Promise<string | null>
  /** imagens próprias ainda por guardar, no editor do cartão Novo */
  images?: CardImages
}): JSX.Element {
  const base = useTheme()
  const c = page?.custom ?? DEFAULT_PROFILE_CUSTOM
  const colors = useArtColors(c)
  const art = useBannerArt(page?.banner ?? null, c)
  const owner = useContext(ArtOwner)
  const secretFx = useSecret(particlesOf(c, 'cartao') ?? NO_SCENE, owner)
  const painted = c.scene !== NO_SCENE || c.tint !== 'original'
  const accent = page ? accentPalette(c.accent) : null
  // com banner desenhado ou cor da arte, o cartão tem as cores deles e o texto é sempre claro
  const t: Theme = painted
    ? { ...themes.escuro, text: '#FFFFFF', sub: '#DAD6DE', accentText: colors.acc, ring: colors.acc, surface: colors.cd, edge: `${colors.acc}66`, sep: 'rgba(255,255,255,0.18)', fill: 'rgba(255,255,255,0.12)' }
    : accent ? withAccent(base, accent) : base
  const [back, setBack] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  /** quantas vezes se tocou na foto: cada uma repete a salva das partículas */
  const [taps, setTaps] = useState(0)
  const photo = useRef<HTMLSpanElement>(null)
  const lively = isLively(c)
  const pet = page ? petIn(c, 'cartao') : null
  const level = profile?.level ?? 0
  const frame = frameLook(c.frame, t, level)
  const shape = photoShape(c)
  // a moldura entra um pouco pelo cartão dentro
  const edge = c.cardFrame === 'nenhuma' ? 16 : 26
  const name = page?.name ?? who.name
  const preset = page?.banner.kind === 'preset' ? BANNER_GRADIENTS[page.banner.key] : undefined
  const dot = who.dot === 'online' ? t.green : who.dot === 'idle' ? t.gold : who.dot === 'dnd' ? t.warn : t.sub
  const stats = profile && statsKnown && !c.hidden.includes('numeros') ? profile.stats : null
  const showcase = page && !c.hidden.includes('vitrine') ? page.page.showcase : []
  const rarest = page && !c.hidden.includes('rara') ? page.page.rarest : null
  const hasBack = showcase.length > 0 || rarest !== null
  // vinha virado da versão Nova, ou o verso ficou vazio: sem verso está sempre de frente
  const turned = back && hasBack

  const side: CSSProperties = {
    borderRadius: rad(16), border: `1px solid ${t.edge}`, color: t.text, boxShadow: '0 18px 44px rgba(8,10,20,.42)',
    background: painted ? `linear-gradient(165deg, ${colors.cd} 30%, ${colors.ac2})` : t.surface
  }
  const small: CSSProperties = { height: 30, padding: '0 12px', borderRadius: rad(999), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }
  /** os botões do cartão não abrem o perfil */
  const own = (f: (e: ReactMouseEvent<HTMLElement>) => void) => (e: ReactMouseEvent<HTMLElement>): void => { e.stopPropagation(); f(e) }
  const middle = (el: Element): [number, number] => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }
  const spin = own((e) => {
    if (!calm()) photo.current?.animate?.([{ transform: 'none' }, { transform: 'translateY(-14px) rotateY(200deg)' }, { transform: 'rotateY(360deg)' }], { duration: 700, easing: 'ease-out' })
    setTaps((n) => n + 1)
    burst(secretFx?.art.efeito, ...middle(e.currentTarget))
  })
  const react = (kind: ReactionKind) => own((e) => {
    burst(fxSrc(kind), ...middle(e.currentTarget))
    setSending(true)
    setNote(null)
    void onReact?.(kind).then(setNote).finally(() => setSending(false))
  })

  const reactions = onReact && REACTIONS.map((k) => (
    <button key={k} type="button" className="fc-react" disabled={sending} aria-label={`${REACTION_NAME[k]} a ${name}`} title={REACTION_NAME[k]} onClick={react(k)}
      style={{ border: `1px solid ${t.sep}`, background: t.fill }}>
      <img src={fxSrc(k)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
    </button>
  ))

  if (page && c.cardStyle === 'nova' && c.cardFree) {
    const free = c.cardFree
    // por cima de arte de qualquer cor: as letras são sempre claras
    const light: Theme = { ...themes.escuro, accentText: colors.acc, ring: colors.acc }
    return (
      <ThemeContext.Provider value={light}>
        <style>{EDITOR_CSS + COSMETICS_CSS + PROFILE_CARD_CSS + CARD_SCENE_CSS + FREE_CARD_CSS}</style>
        <CardImagesContext.Provider value={images ?? { versions: page.images ?? {} }}>
          <div className={entering && c.cardEntrance !== 'simples' ? `fc fc-in-${c.cardEntrance}` : 'fc'} data-entrance={c.cardEntrance} style={{ width: CARD_WIDTH, ...colorVars(colors, '#FFFFFF') }}>
            {pet && <CardPet pet={pet} wear={c.petWear} width={CARD_WIDTH} />}
            <FreeCard free={free} banner={art} side={back ? 'back' : 'front'}
              data={{
                name, title: profile?.title ?? null, titleEffect: page.titleEffect ?? profile?.titleEffect ?? '', level: profile ? level : null, status: who.status, dot,
                avatarUrl: page.avatarUrl ?? profile?.discordAvatarUrl ?? who.avatarUrl, emblem: page.emblem, tags: page.tags, stats, facts: page.card ?? null, custom: c
              }}
              bar={
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', padding: '8px 10px', borderRadius: 999, background: 'rgba(16,15,20,.88)', border: '1px solid rgba(255,255,255,.14)', color: '#FFFFFF' }}>
                  {reactions}
                  <button type="button" onClick={own(() => setBack((b) => !b))} style={{ ...small, marginLeft: 'auto', color: '#FFFFFF', border: '1px solid rgba(255,255,255,.22)', background: 'rgba(255,255,255,.1)' }}>{back ? 'Voltar à frente' : 'Virar'}</button>
                  {note && <span role="status" style={{ flex: '1 0 100%', fontSize: 12, padding: '0 6px' }}>{note}</span>}
                </div>
              } />
          </div>
        </CardImagesContext.Provider>
      </ThemeContext.Provider>
    )
  }

  return (
    <ThemeContext.Provider value={t}>
      <style>{EDITOR_CSS + COSMETICS_CSS + PROFILE_CARD_CSS + CARD_SCENE_CSS}</style>
      <div className="fc" data-lively={lively ? '1' : undefined} {...(lively ? followMouse : {})} style={{ width: CARD_WIDTH, ...colorVars(colors, t.text, t.dark) }}>
        {pet && <CardPet pet={pet} wear={c.petWear} width={CARD_WIDTH} />}
        <div className={entering && c.cardEntrance !== 'simples' ? `fc-in-${c.cardEntrance}` : undefined} data-entrance={c.cardEntrance}>
          <div className="fc-tilt">
            <div className="fc-flip" data-back={turned ? '1' : undefined}>
              <div className="fc-side" aria-hidden={turned} style={side}>
                {who.hasOurox && (
                  <div data-testid="friend-card-banner" style={{ position: 'relative', height: c.scene === NO_SCENE ? 104 : 138, overflow: 'hidden', background: preset ?? BANNER_GRADIENTS.ardosia }}>
                    {c.scene !== NO_SCENE
                      ? <SceneArt custom={c} />
                      : art && <img src={art} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `center ${c.bannerY}%` }} />}
                    {c.bannerDark > 0 && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${c.bannerDark / 100})` }} />}
                  </div>
                )}
                <ParticleLayer custom={c} where="cartao" replay={taps} />
                <div style={{ position: 'relative', zIndex: 3, padding: `0 ${edge}px ${edge === 16 ? 16 : 32}px`, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginTop: who.hasOurox ? -34 : 16 }}>
                    <span ref={photo} onClick={lively ? spin : undefined} title={lively ? 'Toca na foto' : undefined}
                      style={{ position: 'relative', display: 'block', width: 72, height: 72, flex: '0 0 72px', padding: 3, boxSizing: 'border-box', ...(artFrameOf(c.frame) ? { margin: '0 12px 12px 8px' } : {}), ...(shape === 'circulo' ? { background: t.surface } : {}), ...(page ? frameGlow(shape, frame.glow) : { borderRadius: '50%' }) }}>
                      {page && <PhotoFrame frame={c.frame} look={frame} size={72} shape={shape} />}
                      <span style={{ position: 'relative', display: 'block' }}><Avatar url={page?.avatarUrl ?? profile?.discordAvatarUrl ?? who.avatarUrl} name={name} emblem={page?.emblem ?? null} size={66} shape={shape} /></span>
                    </span>
                    {profile && <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 700, color: t.accentText }}>Nível {level}</span>}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <strong style={{ fontSize: 20, lineHeight: 1.15, overflowWrap: 'anywhere', fontSynthesis: 'none', ...NAME_STYLE[c.nameFont] }}><NameText fx={c.nameFx}>{name}</NameText></strong>
                    {profile?.title && <TitleText text={profile.title} effect={page?.titleEffect ?? profile.titleEffect ?? ''} size={14} />}
                    {c.cardPhrase && <span style={{ fontSize: 13, fontStyle: 'italic', overflowWrap: 'anywhere' }}>“{c.cardPhrase}”</span>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13, color: t.sub }}>
                    <span aria-hidden="true" style={{ width: 8, height: 8, flex: '0 0 8px', borderRadius: '50%', background: dot }} />
                    <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{who.status}</span>
                  </div>
                  {page && page.tags.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{page.tags.map((k) => <Tag key={k} k={k} fx={c.tagFx[k]} />)}</div>}
                  {stats && (
                    <div style={{ display: 'flex', gap: 16, paddingTop: 10, borderTop: `1px solid ${t.sep}`, fontSize: 12, color: t.sub }}>
                      {([['jogos', stats.games], ['horas', Math.round(stats.hours)], ['conquistas', stats.achievements]] as const).map(([label, n]) => (
                        <span key={label}><strong style={{ fontSize: 14, color: t.text, fontVariantNumeric: 'tabular-nums' }}>{fmtNum(n)}</strong> {label}</span>
                      ))}
                    </div>
                  )}
                  {(onReact || hasBack) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {reactions}
                      {hasBack && <button type="button" onClick={own(() => setBack(true))} style={{ ...small, marginLeft: 'auto' }}>Virar</button>}
                    </div>
                  )}
                  {note && <span role="status" style={{ fontSize: 12, color: t.sub }}>{note}</span>}
                </div>
                <CardScene scene={c.cardScene} />
                {c.cardShine !== 'nenhum' && <span aria-hidden="true" className={`fc-shine fc-${c.cardShine}`} />}
              </div>
              {hasBack && (
                <div className="fc-side fc-back ag-scroll" data-testid="friend-card-back" aria-hidden={!back} style={side}>
                  <div style={{ padding: edge, display: 'flex', flexDirection: 'column', gap: 10, minHeight: '100%', boxSizing: 'border-box' }}>
                    <strong style={{ fontSize: 14 }}>A vitrine de {name}</strong>
                    {rarest && (
                      <BackRow icon={rarest.iconUrl} title={rarest.name} sub={`A mais rara${rarest.rarityPct !== null ? `, só ${rarest.rarityPct.toLocaleString('pt-PT', { maximumFractionDigits: 1 })}% a têm` : ''}`} />
                    )}
                    {showcase.slice(0, 4).map((e, i) => (e.kind === 'game'
                      ? <BackRow key={i} icon={e.game.coverUrl} title={e.game.name} sub={`${fmtNum(Math.round(e.game.hoursPlayed))} horas`} />
                      : <BackRow key={i} icon={e.achievement.iconUrl} title={e.achievement.name} sub={e.achievement.gameName} />))}
                    <button type="button" tabIndex={back ? 0 : -1} onClick={own(() => setBack(false))} style={{ ...small, marginTop: 'auto', alignSelf: 'flex-end' }}>Voltar à frente</button>
                  </div>
                </div>
              )}
              <CardFrame frame={c.cardFrame} />
            </div>
          </div>
        </div>
      </div>
    </ThemeContext.Provider>
  )
}

function BackRow({ icon, title, sub }: { icon: string | null; title: string; sub: string }): JSX.Element {
  const t = useTheme()
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span aria-hidden="true" style={{ width: 36, height: 36, flex: '0 0 36px', borderRadius: rad(8), background: icon ? `center / cover no-repeat url(${JSON.stringify(icon)})` : t.fill }} />
      <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</strong>
        <span style={{ fontSize: 12, color: t.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</span>
      </span>
    </span>
  )
}
