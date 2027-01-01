import { useRef, useState } from 'react'
import { PLATES, PLATE_SIZE, type PlateKey } from '../../../shared/cosmetics'
import { MAX_MEDIA_BYTES } from '../../../shared/profileLook'
import { Block } from '../components/editor/Block'
import { selected, type EditorProps } from '../components/ProfileEditor'
import { rad } from '../glass'
import { Avatar } from '../look'
import { useTheme } from '../theme'
import { CropDialog } from './CropDialog'
import { PLATE_CSS, Plate, ownPlate } from './Plate'

const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']

/** Editor do perfil: o fundo da minha linha na lista de amigos dos outros. */
export function PlateBlock({ data, custom, onCustom, upload, removeMedia }: Pick<EditorProps, 'data' | 'custom' | 'onCustom' | 'upload' | 'removeMedia'>): JSX.Element {
  const t = useTheme()
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const open = (f: File | undefined): void => {
    if (!f) return
    if (!TYPES.includes(f.type)) { setError('Só dá para usar PNG, JPG, WebP ou GIF.'); return }
    if (f.size > MAX_MEDIA_BYTES) { setError('O ficheiro tem mais de 8 MB.'); return }
    setError(null)
    setFile(f)
  }
  const pick = (plate: PlateKey): void => {
    setError(null)
    // sem imagem ainda, escolhê-la é o primeiro passo; fica escolhida quando estiver guardada
    if (plate === 'minha' && !data.plateUrl) input.current?.click()
    else onCustom({ ...custom, plate })
  }
  const small = { height: 32, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as const
  return (
    <Block id="lista" hint="O fundo da tua linha na lista de Amigos deles.">
      <style>{PLATE_CSS}</style>
      <div role="radiogroup" aria-label="Fundo na lista de amigos" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {PLATES.map((x) => (
          <button key={x.key} type="button" role="radio" aria-checked={custom.plate === x.key} aria-label={x.name} onClick={() => pick(x.key)}
            style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, height: 46, padding: '0 10px', overflow: 'hidden', borderRadius: rad(12), ...selected(t, custom.plate === x.key), color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer' }}>
            <Plate look={{ plate: x.key, scene: custom.scene, tint: custom.tint }} owner={null} own={ownPlate(data, custom)} />
            <span style={{ position: 'relative', display: 'flex' }}><Avatar url={data.customAvatarUrl ?? data.avatarUrl} name={data.name ?? 'Jogador'} emblem={null} size={28} shape={custom.shape} /></span>
            <span style={{ position: 'relative', fontSize: 13, fontWeight: 600 }}>
              {x.name.split(' (')[0]}
              {/* a medida vai por baixo, para não ficar em cima do desenho */}
              {x.key === 'minha' && <span style={{ display: 'block', fontSize: 11, fontWeight: 500, color: t.sub }}>({PLATE_SIZE.width} × {PLATE_SIZE.height} px)</span>}
            </span>
          </button>
        ))}
      </div>
      <input ref={input} type="file" hidden accept={TYPES.join(',')} aria-label="Escolher imagem ou GIF para a lista de amigos" onChange={(e) => { open(e.target.files?.[0]); e.target.value = '' }} />
      {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{error}</p>}
      {data.plateUrl && (
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" style={small} onClick={() => input.current?.click()}>Trocar a imagem</button>
          <button type="button" style={small} onClick={() => removeMedia('placa')}>Tirar a imagem</button>
        </div>
      )}
      {file && (
        <CropDialog file={file} onClose={() => setFile(null)} onUse={(cut) => { setFile(null); upload('placa', new File([cut], 'banner.webp', { type: cut.type })) }} />
      )}
    </Block>
  )
}
