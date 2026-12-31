/**
 * Cosmética do perfil (0.30): banners animados, temas, forma da foto, efeitos do nome, moldura do perfil, partículas,
 * cor da arte, cartão de mouseover e aberturas. Aqui só há chaves, nomes e cores; as imagens estão em
 * src/renderer/src/assets/cosmetica e só a chave segue para os amigos.
 *
 * Os conjuntos que só abrem com um código não vêm na app (o repositório é público): têm a chave "x:<conjunto>",
 * e o nome, as cores e as imagens chegam do servidor a quem os abriu ou a quem vê o perfil dessa pessoa.
 */

export interface Choice<K extends string = string> { key: K; name: string }

const SET_KEY = /^x:([a-z0-9][a-z0-9-]{0,29})$/
/** o conjunto de uma chave "x:<conjunto>", ou null se for uma escolha de todos */
export const secretSet = (key: string | null | undefined): string | null => SET_KEY.exec(key ?? '')?.[1] ?? null
export const secretKey = (set: string): string => `x:${set}`

/** acc: destaques; ac2: segunda cor; cd: cartões; fd: fundo */
export interface ArtColors { acc: string; ac2: string; cd: string; fd: string }

export type ShapeKey = 'circulo' | 'hexagono' | 'escudo' | 'explosao' | 'cartucho'
export const SHAPES: Choice<ShapeKey>[] = [
  { key: 'circulo', name: 'Círculo' },
  { key: 'hexagono', name: 'Hexágono' },
  { key: 'escudo', name: 'Escudo' },
  { key: 'explosao', name: 'Explosão' },
  { key: 'cartucho', name: 'Cartucho' }
]
/** recorte da foto em CSS; o círculo fica como sempre foi */
export const SHAPE_CLIP: Record<ShapeKey, string | null> = {
  circulo: null,
  hexagono: 'polygon(50% 0,94% 25%,94% 75%,50% 100%,6% 75%,6% 25%)',
  escudo: 'polygon(4% 4%,50% 0,96% 4%,96% 58%,84% 80%,50% 100%,16% 80%,4% 58%)',
  explosao: 'polygon(50% 0,59% 14%,72% 4%,75% 20%,91% 16%,87% 32%,100% 38%,89% 50%,100% 62%,87% 68%,91% 84%,75% 80%,72% 96%,59% 86%,50% 100%,41% 86%,28% 96%,25% 80%,9% 84%,13% 68%,0 62%,11% 50%,0 38%,13% 32%,9% 16%,25% 20%,28% 4%,41% 14%)',
  cartucho: 'polygon(8% 0,92% 0,92% 8%,97% 8%,97% 78%,86% 78%,86% 100%,14% 100%,14% 78%,3% 78%,3% 8%,8% 8%)'
}

export type NameFxKey = 'simples' | 'cromado' | 'contorno' | 'sombra' | 'lava' | 'cortado'
export const NAME_FX: Choice<NameFxKey>[] = [
  { key: 'simples', name: 'Simples' },
  { key: 'cromado', name: 'Cromado' },
  { key: 'contorno', name: 'Contorno' },
  { key: 'sombra', name: 'Sombra dura' },
  { key: 'lava', name: 'Lava' },
  { key: 'cortado', name: 'Cortado' }
]

/** Moldura à volta do cabeçalho do perfil. soft: cresce dos cantos e desfaz-se no perfil; as outras são retângulos (Clássicas). */
export const OUTLINES: (Choice & { soft?: boolean })[] = [
  { key: 'nenhuma', name: 'Nenhuma' },
  { key: 'cerejeira', name: 'Cerejeira', soft: true },
  { key: 'chamas', name: 'Chamas', soft: true },
  { key: 'fumo', name: 'Fumo', soft: true },
  { key: 'ouro', name: 'Ouro líquido', soft: true },
  { key: 'geada', name: 'Geada', soft: true },
  { key: 'arcos', name: 'Descarga', soft: true },
  { key: 'selva', name: 'Selva à noite', soft: true },
  { key: 'galaxia', name: 'Galáxia', soft: true },
  { key: 'hera', name: 'Hera' },
  { key: 'corrente', name: 'Corrente' },
  { key: 'talha', name: 'Talha dourada' },
  { key: 'lava', name: 'Lava' },
  { key: 'neon', name: 'Néon' },
  { key: 'gelo', name: 'Gelo' },
  { key: 'ossos', name: 'Ossos' },
  { key: 'pixel', name: 'Píxeis' },
  { key: 'eclipse', name: 'Eclipses' },
  { key: 'caveiras', name: 'Caveiras' },
  { key: 'gotica', name: 'Gótica' }
]

/** Banners da lista de amigos que se mexem, com a cor de cada um (desenhados em renderer/src/placas). */
export const LIVE_PLATES = [
  { key: 'tempestade', name: 'Tempestade', color: '#8F6CFF' },
  { key: 'vorago', name: 'Vorago', color: '#35C2C0' },
  { key: 'singularidade', name: 'Singularidade', color: '#FF8A4C' },
  { key: 'totalidade', name: 'Totalidade', color: '#FF9A6A' },
  { key: 'selo', name: 'Invocação', color: '#F0B94A' },
  { key: 'geada', name: 'Geada', color: '#8FD6F5' },
  { key: 'aurora', name: 'Aurora', color: '#4FE39A' },
  { key: 'brasas', name: 'Brasas', color: '#FF7A2E' },
  { key: 'cidade', name: 'Cidade à chuva', color: '#FF5FC0' },
  { key: 'mare', name: 'Maré de lua', color: '#9FC3F5' },
  { key: 'petalas', name: 'Cerejeira', color: '#FF9DB8' },
  { key: 'pista', name: 'Pista', color: '#FF5FAE' },
  { key: 'ouro', name: 'Ouro líquido', color: '#FFCF63' },
  { key: 'riscas', name: 'Riscas', color: '#9AA4C8' }
] as const
export type LivePlateKey = (typeof LIVE_PLATES)[number]['key']
export type PlateKey = 'nenhuma' | 'cena' | 'minha' | LivePlateKey
/** medida certa da imagem própria na lista de amigos, em píxeis */
export const PLATE_SIZE = { width: 960, height: 120 } as const
export const PLATES: Choice<PlateKey>[] = [
  { key: 'nenhuma', name: 'Nenhuma' },
  { key: 'cena', name: 'O teu banner' },
  { key: 'minha', name: `A tua imagem ou GIF (${PLATE_SIZE.width} × ${PLATE_SIZE.height} px)` },
  ...LIVE_PLATES.map(({ key, name }) => ({ key, name }))
]
export const livePlate = (k: PlateKey): (typeof LIVE_PLATES)[number] | null => LIVE_PLATES.find((p) => p.key === k) ?? null

export type TintKey = 'original' | 'vermelho' | 'roxo' | 'azul' | 'verde' | 'ouro' | 'osso'
export const TINTS: (Choice<TintKey> & { filter: string | null; colors: ArtColors | null })[] = [
  { key: 'original', name: 'Original', filter: null, colors: null },
  { key: 'vermelho', name: 'Vermelho', filter: 'sepia(1) hue-rotate(-48deg) saturate(4.2) contrast(1.05)', colors: { acc: '#FF5A5A', ac2: '#7A1016', cd: '#231317', fd: '#12090C' } },
  { key: 'roxo', name: 'Roxo', filter: 'sepia(1) hue-rotate(222deg) saturate(2.6)', colors: { acc: '#C79BFF', ac2: '#4F2391', cd: '#1D172B', fd: '#0F0B18' } },
  { key: 'azul', name: 'Azul', filter: 'sepia(1) hue-rotate(168deg) saturate(2.6)', colors: { acc: '#86BCFF', ac2: '#1C4488', cd: '#141C2C', fd: '#0A0F19' } },
  { key: 'verde', name: 'Verde', filter: 'sepia(1) hue-rotate(75deg) saturate(2.4)', colors: { acc: '#86E39A', ac2: '#1D6236', cd: '#14231A', fd: '#0A130E' } },
  { key: 'ouro', name: 'Ouro', filter: 'sepia(1) saturate(2.4)', colors: { acc: '#F2C665', ac2: '#74500F', cd: '#241D12', fd: '#130F08' } },
  { key: 'osso', name: 'Osso', filter: 'grayscale(1) contrast(1.08)', colors: { acc: '#E6E1D6', ac2: '#5B574F', cd: '#1F1F21', fd: '#101011' } }
]
export const tintOf = (key: TintKey): (typeof TINTS)[number] => TINTS.find((x) => x.key === key) ?? TINTS[0]

export type SceneGroup = 'natureza' | 'futuro' | 'retro' | 'aventura' | 'sombrio' | 'divertido'
export const SCENE_GROUPS: Choice<SceneGroup>[] = [
  { key: 'natureza', name: 'Natureza' },
  { key: 'futuro', name: 'Futuro' },
  { key: 'retro', name: 'Retro' },
  { key: 'aventura', name: 'Aventura' },
  { key: 'sombrio', name: 'Sombrio' },
  { key: 'divertido', name: 'Divertido' }
]

/** O que um tema muda de uma vez, além do banner; os que vêm do servidor só trazem isto. */
export interface SetLook { shape: ShapeKey; nameFx: NameFxKey; outline: string }
/** Os da app mudam também o efeito do cartão, as partículas, os cartões e o cabeçalho. */
export interface ThemeLook extends SetLook {
  cardScene: CardSceneKey; particles: ParticleKey; material: CardMaterial; header: HeaderLayout; bannerEdge: BannerEdge
}
export interface Scene extends Choice { groups: SceneGroup[]; colors: ArtColors; look: ThemeLook }

/** Disposição do cabeçalho do perfil. */
export type HeaderLayout = 'classico' | 'cartaz' | 'dividido' | 'centrado' | 'cinema' | 'faixa' | 'ficha'
/** Como o banner acaba em baixo. */
export type BannerEdge = 'reto' | 'dissolve' | 'diagonal' | 'onda' | 'rasgado'
/** Material dos cartões do perfil. */
export type CardMaterial = 'atual' | 'metal' | 'papel' | 'holo' | 'vidro' | 'neon' | 'carbono' | 'obsidiana' | 'marmore' | 'madeira' | 'circuito' | 'aurora'

/** Partículas do cartão e do cabeçalho, desenhadas em renderer/src/particulas. */
export type ParticleKey =
  | 'nenhuma' | 'petalas' | 'folhas' | 'neve' | 'brasas' | 'tempestade' | 'pirilampos' | 'bolhas' | 'codigo' | 'confetis' | 'cometas' | 'morcegos' | 'arcos' | 'nevoa' | 'desfazer' | 'poeira'
export const PARTICLES: (Choice<ParticleKey> & { how?: string })[] = [
  { key: 'nenhuma', name: 'Nenhuma' },
  { key: 'petalas', name: 'Cerejeira ao vento' },
  { key: 'folhas', name: 'Folhas de outono' },
  { key: 'neve', name: 'Nevão' },
  { key: 'brasas', name: 'Brasas' },
  { key: 'tempestade', name: 'Tempestade' },
  { key: 'pirilampos', name: 'Pirilampos' },
  { key: 'bolhas', name: 'Bolhas', how: 'Rebentam com o rato' },
  { key: 'codigo', name: 'Código a cair' },
  { key: 'confetis', name: 'Confetis' },
  { key: 'cometas', name: 'Chuva de estrelas' },
  { key: 'morcegos', name: 'Bando de morcegos' },
  { key: 'arcos', name: 'Descarga elétrica', how: 'Procura o rato' },
  { key: 'nevoa', name: 'Névoa' },
  { key: 'desfazer', name: 'Desfazer em píxeis' },
  { key: 'poeira', name: 'Pó de ouro' }
]

const scene = (
  key: string, name: string, groups: string, [acc, ac2, cd, fd]: [string, string, string, string], [shape, nameFx, outline]: [ShapeKey, NameFxKey, string],
  cardScene: CardSceneKey, particles: ParticleKey, material: CardMaterial, header: HeaderLayout, bannerEdge: BannerEdge
): Scene => ({ key, name, groups: groups.split(' ') as SceneGroup[], colors: { acc, ac2, cd, fd }, look: { shape, nameFx, outline, cardScene, particles, material, header, bannerEdge } })

/** Os banners desenhados; cada um é também um tema: um toque muda o perfil todo. */
export const SCENES: Scene[] = [
  scene('floresta', 'Floresta', 'natureza', ['#B4E86A', '#2B5C22', '#16302A', '#0C1D19'], ['escudo', 'sombra', 'selva'], 'nenhuma', 'pirilampos', 'vidro', 'classico', 'dissolve'),
  scene('mar', 'Fundo do mar', 'natureza', ['#FF9C7A', '#A93E2B', '#0D3552', '#071F33'], ['circulo', 'cortado', 'fumo'], 'abismo', 'bolhas', 'vidro', 'cartaz', 'onda'),
  scene('vulcao', 'Vulcão', 'natureza', ['#FFB03A', '#8E1D12', '#2B1518', '#170B0E'], ['explosao', 'lava', 'chamas'], 'dragao', 'brasas', 'obsidiana', 'classico', 'rasgado'),
  scene('templo', 'Templo', 'natureza', ['#FFB59C', '#8C3B46', '#3A2530', '#1F141C'], ['circulo', 'sombra', 'cerejeira'], 'nenhuma', 'petalas', 'papel', 'centrado', 'dissolve'),
  scene('aurora', 'Aurora', 'natureza', ['#A5F3DC', '#1F5E74', '#14304A', '#0A1A2B'], ['hexagono', 'cromado', 'geada'], 'vapor', 'neve', 'aurora', 'cinema', 'dissolve'),
  scene('praia', 'Praia', 'natureza divertido', ['#FFD08A', '#1F7F92', '#12384A', '#0A2430'], ['circulo', 'sombra', 'nenhuma'], 'nenhuma', 'bolhas', 'vidro', 'faixa', 'onda'),
  scene('cidade', 'Cidade à noite', 'futuro', ['#FF8FC8', '#7A1F78', '#1D1B38', '#110F24'], ['hexagono', 'cromado', 'nenhuma'], 'vapor', 'tempestade', 'neon', 'cartaz', 'reto'),
  scene('espaco', 'Espaço', 'futuro', ['#8FE3E0', '#1E5A6B', '#10212F', '#08121C'], ['circulo', 'contorno', 'galaxia'], 'buraco', 'cometas', 'vidro', 'cinema', 'dissolve'),
  scene('golem', 'Golem', 'futuro', ['#FFB64D', '#48603A', '#1F2A20', '#121912'], ['cartucho', 'cortado', 'selva'], 'nenhuma', 'folhas', 'circuito', 'ficha', 'reto'),
  scene('arcada', 'Arcada', 'retro', ['#6FE9F2', '#B4461F', '#1B1C2E', '#0F101B'], ['cartucho', 'contorno', 'nenhuma'], 'cofre', 'desfazer', 'neon', 'ficha', 'reto'),
  scene('synth', 'Synthwave', 'retro', ['#FF7FB0', '#5A2AA0', '#1A1440', '#0E0B28'], ['hexagono', 'cromado', 'arcos'], 'nenhuma', 'codigo', 'neon', 'dividido', 'diagonal'),
  scene('aldeia', 'Aldeia em píxeis', 'retro', ['#FFC46B', '#8A4030', '#2B2638', '#191623'], ['cartucho', 'sombra', 'pixel'], 'nenhuma', 'desfazer', 'carbono', 'classico', 'reto'),
  scene('dragao', 'Dragão de ouro', 'aventura', ['#F4C452', '#7A4F0E', '#2C2010', '#171007'], ['escudo', 'lava', 'ouro'], 'dragao', 'poeira', 'obsidiana', 'cartaz', 'dissolve'),
  scene('piratas', 'Piratas', 'aventura', ['#F2C063', '#1B5660', '#12282F', '#0A181D'], ['circulo', 'sombra', 'corrente'], 'cofre', 'tempestade', 'madeira', 'dividido', 'rasgado'),
  scene('samurai', 'Samurai a tinta', 'aventura', ['#FF8574', '#8E1B1B', '#26211E', '#151210'], ['circulo', 'contorno', 'cerejeira'], 'tinta', 'petalas', 'papel', 'faixa', 'dissolve'),
  scene('faroeste', 'Faroeste', 'aventura', ['#F6B45E', '#7A3B1C', '#2E1D14', '#1A100B'], ['escudo', 'sombra', 'nenhuma'], 'nenhuma', 'poeira', 'madeira', 'classico', 'rasgado'),
  scene('egito', 'Egito', 'aventura', ['#F0CB6A', '#1F5A78', '#152236', '#0C1524'], ['hexagono', 'lava', 'ouro'], 'selo', 'poeira', 'marmore', 'centrado', 'dissolve'),
  scene('steampunk', 'Steampunk', 'aventura', ['#E9B774', '#6B4520', '#2A2119', '#17120E'], ['circulo', 'cromado', 'fumo'], 'nenhuma', 'brasas', 'metal', 'ficha', 'reto'),
  scene('veu', 'O véu', 'sombrio', ['#FF5148', '#5E0D12', '#1A1114', '#0C0709'], ['escudo', 'cortado', 'gotica'], 'asas', 'nevoa', 'obsidiana', 'cartaz', 'dissolve'),
  scene('catedral', 'Catedral', 'sombrio', ['#FF7A6B', '#6E1A1C', '#221A1B', '#110C0D'], ['circulo', 'sombra', 'ossos'], 'asas', 'nevoa', 'marmore', 'centrado', 'dissolve'),
  scene('trono', 'Trono de ossos', 'sombrio', ['#F0D9B0', '#6A1B17', '#211A18', '#100C0B'], ['hexagono', 'cromado', 'chamas'], 'selo', 'brasas', 'obsidiana', 'ficha', 'rasgado'),
  scene('eclipse', 'Eclipse', 'sombrio', ['#FF4B45', '#5E0D10', '#161013', '#0A0709'], ['circulo', 'contorno', 'eclipse'], 'eclipse', 'morcegos', 'obsidiana', 'cinema', 'dissolve'),
  scene('mansao', 'Mansão assombrada', 'sombrio', ['#FFA24A', '#4B2C6B', '#221B33', '#130F1F'], ['escudo', 'cortado', 'fumo'], 'vapor', 'morcegos', 'vidro', 'dividido', 'rasgado'),
  scene('doces', 'Reino dos doces', 'divertido', ['#FFC1D9', '#8A3F6B', '#3A2034', '#22121F'], ['explosao', 'sombra', 'cerejeira'], 'nenhuma', 'confetis', 'holo', 'centrado', 'onda'),
  scene('estadio', 'Estádio', 'divertido', ['#8CE08A', '#8E2230', '#17251C', '#0D1610'], ['escudo', 'contorno', 'arcos'], 'nenhuma', 'confetis', 'carbono', 'cartaz', 'diagonal')
]
export const NO_SCENE = 'nenhum'
export const sceneOf = (key: string): Scene | null => SCENES.find((x) => x.key === key) ?? null

export type CardShineKey = 'nenhum' | 'luz' | 'holo' | 'metal'
export const CARD_SHINES: Choice<CardShineKey>[] = [
  { key: 'nenhum', name: 'Nenhum' },
  { key: 'luz', name: 'Luz' },
  { key: 'holo', name: 'Holograma' },
  { key: 'metal', name: 'Metal' }
]

export type CardEntranceKey = 'simples' | 'salto' | 'carta' | 'portal' | 'queda'
export const CARD_ENTRANCES: Choice<CardEntranceKey>[] = [
  { key: 'simples', name: 'Simples' },
  { key: 'salto', name: 'Salto' },
  { key: 'carta', name: 'Carta a virar' },
  { key: 'portal', name: 'Portal' },
  { key: 'queda', name: 'Queda' }
]
export const MAX_CARD_PHRASE = 60

/** os ficheiros de uma cena do cartão, que vêm do servidor */
export type ScenePart = 'video' | 'canto'
export type CardSceneKey = 'nenhuma' | 'buraco' | 'eclipse' | 'selo' | 'abismo' | 'dragao' | 'asas' | 'cofre' | 'vapor' | 'tinta' | 'tempestade' | 'pesca'
interface CardSceneInfo extends Choice<CardSceneKey> {
  /** só abre com um código: os ficheiros e o nome vêm do servidor */
  code?: ScenePart[]
}
/** Efeitos do cartão: uma cena que passa quando ele abre e depois acalma. */
export const CARD_SCENES: CardSceneInfo[] = [
  { key: 'nenhuma', name: 'Nenhum' },
  { key: 'buraco', name: 'Singularidade' },
  { key: 'eclipse', name: 'Totalidade' },
  { key: 'selo', name: 'Invocação' },
  { key: 'abismo', name: 'Abismo' },
  { key: 'dragao', name: 'Sopro de dragão' },
  { key: 'asas', name: 'Asas' },
  { key: 'cofre', name: 'Cofre lendário' },
  { key: 'vapor', name: 'Vidro embaciado' },
  { key: 'tinta', name: 'Corte' },
  { key: 'tempestade', name: 'Tempestade', code: ['video'] },
  { key: 'pesca', name: 'Dia de pesca', code: ['video', 'canto'] }
]
export const needsCode = (scene: CardSceneKey): boolean => CARD_SCENES.some((s) => s.key === scene && s.code)

/** Molduras desenhadas que mexem: na foto (moldura "arte-<chave>") e à volta do cartão. */
export type ArtFrameKey = 'chifres' | 'dragao' | 'tentaculos' | 'chamas' | 'gelo' | 'ramos'
export const ART_FRAMES: Choice<ArtFrameKey>[] = [
  { key: 'chifres', name: 'Chifres de ouro' },
  { key: 'dragao', name: 'Dragão enrolado' },
  { key: 'tentaculos', name: 'Tentáculos' },
  { key: 'chamas', name: 'Chamas' },
  { key: 'gelo', name: 'Gelo eterno' },
  { key: 'ramos', name: 'Ramos' }
]
export type CardFrameKey = 'nenhuma' | ArtFrameKey
export const CARD_FRAMES: Choice<CardFrameKey>[] = [{ key: 'nenhuma', name: 'Nenhuma' }, ...ART_FRAMES]

export type OpeningKey =
  | 'trevas' | 'maos' | 'buraco' | 'portao' | 'invocacao' | 'morcegos' | 'gelo' | 'fogo' | 'corte' | 'televisao' | 'pixeis' | 'interferencia'
/** Aberturas desenhadas por cima do perfil; `ms` é o tempo a abrir (a fechar é mais curto). */
export const OPENINGS: (Choice<OpeningKey> & { how: string; ms: number })[] = [
  { key: 'trevas', name: 'Sair das trevas', how: 'Olhos no escuro', ms: 2600 },
  { key: 'maos', name: 'Mãos no vidro', how: 'Batem e deixam ver', ms: 2400 },
  { key: 'buraco', name: 'Buraco negro', how: 'Em tons de vermelho', ms: 2600 },
  { key: 'portao', name: 'Portão do inferno', how: 'Treme, racha e abre', ms: 2400 },
  { key: 'invocacao', name: 'Invocação', how: 'Um círculo que gira', ms: 2400 },
  { key: 'morcegos', name: 'Revoada de morcegos', how: 'Saem da lua cheia', ms: 2100 },
  { key: 'gelo', name: 'Quebrar o gelo', how: 'Estala e cai', ms: 2000 },
  { key: 'fogo', name: 'Papel a arder', how: 'O teu banner arde', ms: 2300 },
  { key: 'corte', name: 'Golpe de katana', how: 'Parte o ecrã em dois', ms: 1500 },
  { key: 'televisao', name: 'Televisão antiga', how: 'Ponto de luz e estática', ms: 1500 },
  { key: 'pixeis', name: 'Desfazer em píxeis', how: 'Salta bloco a bloco', ms: 1500 },
  { key: 'interferencia', name: 'Interferência', how: 'Sinal pirata', ms: 1300 }
]
export const openingOf = (key: string): (typeof OPENINGS)[number] | null => OPENINGS.find((x) => x.key === key) ?? null

/** Um conjunto que só abre com código, como vem do servidor. */
export interface SecretSet { key: string; name: string; colors: ArtColors; look: SetLook; fx: string | null; frame: SecretFrame | null }
/** border-image da moldura do conjunto (cortes da imagem e larguras em px) e o enfeite do topo */
export interface SecretFrame { slice: string; width: string; inset: number; repeat: 'round' | 'stretch'; crest: number | null }
/** as imagens de um conjunto com código; as que faltarem não aparecem */
export const SECRET_ART = ['cena', 'parado', 'mini', 'moldura', 'enfeite', 'efeito'] as const
export type SecretArtKind = (typeof SECRET_ART)[number]

const HEX = /^#[0-9A-Fa-f]{6}$/
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '')
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** O conjunto limpo (vem do servidor e as cores e larguras vão para o CSS), ou null se não prestar. */
export function cleanSecretSet(v: unknown): SecretSet | null {
  const o = obj(v)
  const key = text(o.key, 30)
  const name = text(o.name, 40)
  const c = obj(o.colors)
  const colors = [c.acc, c.ac2, c.cd, c.fd]
  if (!secretSet(secretKey(key)) || !name || !colors.every((x) => typeof x === 'string' && HEX.test(x))) return null
  const l = obj(o.look)
  const f = obj(o.frame)
  const numbers = (x: unknown, unit: string): string | null => (typeof x === 'string' && new RegExp(`^\\d{1,3}${unit}( \\d{1,3}${unit}){0,3}$`).test(x) ? x : null)
  const slice = numbers(f.slice, '')
  const width = numbers(f.width, 'px')
  return {
    key, name,
    colors: { acc: c.acc as string, ac2: c.ac2 as string, cd: c.cd as string, fd: c.fd as string },
    look: {
      shape: SHAPES.find((x) => x.key === l.shape)?.key ?? 'circulo',
      nameFx: NAME_FX.find((x) => x.key === l.nameFx)?.key ?? 'simples',
      outline: l.outline === secretKey(key) || OUTLINES.some((x) => x.key === l.outline) ? (l.outline as string) : 'nenhuma'
    },
    fx: text(o.fx, 40) || null,
    frame: slice && width
      ? { slice, width, inset: Math.max(0, Math.min(60, Math.round(Number(f.inset) || 0))), repeat: f.repeat === 'round' ? 'round' : 'stretch', crest: typeof f.crest === 'number' && f.crest > 0 ? Math.min(300, Math.round(f.crest)) : null }
      : null
  }
}
