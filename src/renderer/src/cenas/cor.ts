/** #RRGGBB → "r,g,b", para juntar a transparência no desenho */
export const rgb = (hex: string): string => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}` }
/** número entre 0 e 1, sempre o mesmo para o mesmo par */
export const rnd = (a: number, b = 0): number => { const v = Math.abs(Math.sin(a * 12.9898 + b * 78.233) * 43758.5453); return v - Math.floor(v) }
