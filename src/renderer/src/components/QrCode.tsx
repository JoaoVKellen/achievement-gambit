import qrcode from 'qrcode-generator'
import { useMemo } from 'react'

/** Código QR desenhado aqui, sem pedir nada a ninguém. Fundo claro com margem, para qualquer câmara o ler. */
export function QrCode({ text, size, label }: { text: string; size: number; label: string }): JSX.Element {
  const { n, d } = useMemo(() => {
    const q = qrcode(0, 'M')
    q.addData(text)
    q.make()
    const n = q.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
    return { n, d }
  }, [text])
  const margin = 4
  return (
    <svg role="img" aria-label={label} width={size} height={size} viewBox={`${-margin} ${-margin} ${n + margin * 2} ${n + margin * 2}`} shapeRendering="crispEdges" style={{ display: 'block', background: '#FFFFFF', borderRadius: 12 }}>
      <path d={d} fill="#14110B" />
    </svg>
  )
}
