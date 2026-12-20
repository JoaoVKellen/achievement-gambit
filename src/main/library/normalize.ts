/** Nome comparável entre plataformas: sem ™ ® © nem dois pontos, espaços únicos, minúsculas. */
export function normalizeName(name: string): string {
  return name
    .replace(/[™®©:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}
