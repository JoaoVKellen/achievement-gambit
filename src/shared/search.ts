/**
 * Nomes de jogos comparáveis entre lojas e na pesquisa: sem ™ ® ©, sem acentos, sem apóstrofos
 * (o ’ da Ubisoft e o ' da Steam), & = and, pontuação e traços (- – — :) como espaço, minúsculas.
 * Letras de outros alfabetos (japonês, cirílico…) ficam; um nome só de símbolos fica como estava.
 */
export function foldName(name: string): string {
  const folded = name
    .replace(/[™®©]/g, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/['’‘`´]/g, '')
    .replace(/&/g, ' and ')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
  return folded || name.trim().toLowerCase()
}

const ROMAN: Record<string, string> = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' }

/** Chave de pesquisa: como foldName, e os números romanos soltos (II a X) passam a algarismos ("dark souls 3"). */
export function searchKey(s: string): string {
  return foldName(s)
    .split(' ')
    .map((w) => ROMAN[w] ?? w)
    .join(' ')
}

/** O texto procurado aparece no nome (ou em qualquer um dos textos dados)? */
export function matchesSearch(query: string, ...texts: string[]): boolean {
  const q = searchKey(query)
  if (!q) return true
  // também sem converter: quem escreve "v" ou "vi" a meio de "Valheim" ou "Vikings" não quer "5" nem "6"
  const plain = foldName(query)
  return texts.some((t) => searchKey(t).includes(q) || foldName(t).includes(plain))
}
