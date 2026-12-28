import { describe, expect, it } from 'vitest'
import { moveLoginItem } from '../../src/main/startup'

const EXE = 'C:\\Users\\joao\\AppData\\Local\\Programs\\Ourox\\Ourox.exe'
const FLAG = '--com-o-windows'
const OLD = '"C:\\Users\\joao\\AppData\\Local\\Programs\\Achievement Gambit\\Achievement Gambit.exe" --com-o-windows'

async function run(entries: Record<string, string>, approved: Record<string, string> = {}, exe = EXE) {
  const calls: string[] = []
  const reg = { subkeys: async () => [], values: async (p: string) => (p.includes('StartupApproved') ? approved : entries) }
  await moveLoginItem(reg, exe, FLAG, { remove: (n) => calls.push(`tira ${n}`), enable: () => calls.push('liga') })
  return calls
}

describe('Iniciar com o Windows depois da mudança de nome', () => {
  it('troca a entrada antiga pela nova', async () => {
    expect(await run({ 'electron.app.achievement-gambit': OLD, Steam: '"C:\\Steam\\steam.exe" -silent' })).toEqual(['tira electron.app.achievement-gambit', 'liga'])
  })
  it('desligada no Gestor de Tarefas, continua desligada', async () => {
    const name = 'electron.app.achievement-gambit'
    expect(await run({ [name]: OLD }, { [name]: '030000001122334455667788' })).toEqual([`tira ${name}`])
    expect(await run({ [name]: OLD }, { [name]: '020000000000000000000000' })).toEqual([`tira ${name}`, 'liga'])
  })
  it('na versão portátil o ficheiro é o mesmo: só muda o nome da entrada', async () => {
    const exe = 'D:\\Ourox Portatil 0.28.3.exe'
    expect(await run({ 'electron.app.achievement-gambit': `"${exe}" ${FLAG}` }, {}, exe)).toEqual(['tira electron.app.achievement-gambit', 'liga'])
  })
  it('sem entrada antiga não mexe em nada', async () => {
    expect(await run({ 'electron.app.Ourox': `"${EXE}" ${FLAG}` })).toEqual([])
  })
})
