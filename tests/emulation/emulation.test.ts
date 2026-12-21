import { describe, it, expect } from 'vitest'
import { treeFs } from '../platform/drivesFake'
import { cleanRomName, isBlockedFolder, parseSfoTitle, rpcs3Games, scanRoms } from '../../src/main/emulation/roms'
import { emulatorArgs, emulatorOfExe, findEmulators, pickEmulator, systemsOf, type FoundEmulator } from '../../src/main/emulation/emulators'
import { libretroCandidates, findLibretroCover } from '../../src/main/emulation/covers'
import { emuLinkId, parseEmuLinkId } from '../../src/shared/emulation'
import type { RegistryReader } from '../../src/main/platform/types'
import type { Fetch } from '../../src/main/accounts/types'

/** PARAM.SFO com CATEGORY e TITLE, como o RPCS3 os lê (texto latin1 byte a byte). */
function sfo(title: string): string {
  const keys = Buffer.from('CATEGORY\0TITLE\0\0', 'latin1')
  const t = Buffer.concat([Buffer.from(title, 'utf8'), Buffer.from([0])])
  const data = Buffer.concat([Buffer.from('DG\0\0', 'latin1'), t])
  const head = Buffer.alloc(20 + 32)
  head.write('\0PSF', 0, 'latin1')
  head.writeUInt32LE(0x101, 4)
  head.writeUInt32LE(52, 8)
  head.writeUInt32LE(52 + keys.length, 12)
  head.writeUInt32LE(2, 16)
  // CATEGORY
  head.writeUInt16LE(0, 20); head.writeUInt16LE(0x0204, 22); head.writeUInt32LE(3, 24); head.writeUInt32LE(4, 28); head.writeUInt32LE(0, 32)
  // TITLE
  head.writeUInt16LE(9, 36); head.writeUInt16LE(0x0204, 38); head.writeUInt32LE(t.length, 40); head.writeUInt32LE(128, 44); head.writeUInt32LE(4, 48)
  return Buffer.concat([head, keys, data]).toString('latin1')
}

const noReg: RegistryReader = { subkeys: async () => [], values: async () => ({}) }

describe('nomes dos jogos', () => {
  it('tira regiões, versões e etiquetas, e põe o artigo à frente', () => {
    expect(cleanRomName('Super Mario World (USA)')).toBe('Super Mario World')
    expect(cleanRomName('Legend of Zelda, The - Ocarina of Time (USA) (Rev 2) [!]')).toBe('The Legend of Zelda - Ocarina of Time')
    expect(cleanRomName('Final_Fantasy_X (Europe) (En,Fr,De)')).toBe('Final Fantasy X')
    expect(cleanRomName('SLUS_203.12.Okami')).toBe('Okami')
  })

  it('lê o título do PARAM.SFO da PS3', () => {
    expect(parseSfoTitle(sfo('Demon’s Souls'))).toBe('Demon’s Souls')
    expect(parseSfoTitle('lixo')).toBeNull()
  })
})

describe('pastas dos jogos', () => {
  it('encontra os jogos, junta os discos e ignora BIOS e atualizações', async () => {
    const fs = treeFs({
      'D:\\ROMs\\PS1\\Final Fantasy VII (USA) (Disc 1).cue': '',
      'D:\\ROMs\\PS1\\Final Fantasy VII (USA) (Disc 1).bin': '',
      'D:\\ROMs\\PS1\\Final Fantasy VII (USA) (Disc 2).cue': '',
      'D:\\ROMs\\PS1\\Metal Gear Solid\\Metal Gear Solid.m3u': '',
      'D:\\ROMs\\PS1\\Metal Gear Solid\\Metal Gear Solid (Disc 1).cue': '',
      'D:\\ROMs\\PS1\\Metal Gear Solid\\Metal Gear Solid (Disc 2).cue': '',
      'D:\\ROMs\\PS1\\bios\\scph1001.bin': '',
      'D:\\ROMs\\PS1\\bios\\Jogo Escondido.cue': '',
      'D:\\ROMs\\PS1\\leia-me.txt': ''
    })
    const games = await scanRoms(fs, 'ps1', 'D:\\ROMs\\PS1')
    expect(games?.map((g) => g.name).sort()).toEqual(['Final Fantasy VII', 'Metal Gear Solid'])
    expect(games?.find((g) => g.name === 'Metal Gear Solid')?.path).toMatch(/\.m3u$/)
    expect(games?.find((g) => g.name === 'Final Fantasy VII')?.path).toMatch(/Disc 1\)\.cue$/)
  })

  it('Switch sem atualizações nem DLC; Wii U pelo nome da pasta; PS3 pelo PARAM.SFO', async () => {
    const fs = treeFs({
      'E:\\Switch\\Celeste [01002B30028F6000][v0].nsp': '',
      'E:\\Switch\\Celeste [01002B30028F6800][v65536].nsp': '',
      'E:\\Switch\\Celeste [DLC].nsp': '',
      'E:\\WiiU\\Mario Kart 8\\code\\Turbo.rpx': '',
      'E:\\WiiU\\Mario Kart 8\\content\\x.bin': '',
      'E:\\PS3\\BLES00932\\PS3_GAME\\USRDIR\\EBOOT.BIN': '',
      'E:\\PS3\\BLES00932\\PS3_GAME\\PARAM.SFO': sfo('Demon’s Souls')
    })
    expect((await scanRoms(fs, 'switch', 'E:\\Switch'))?.map((g) => g.name)).toEqual(['Celeste'])
    expect((await scanRoms(fs, 'wiiu', 'E:\\WiiU'))?.map((g) => g.name)).toEqual(['Mario Kart 8'])
    const ps3 = await scanRoms(fs, 'ps3', 'E:\\PS3')
    expect(ps3).toEqual([{ system: 'ps3', path: 'E:\\PS3\\BLES00932\\PS3_GAME\\USRDIR\\EBOOT.BIN', name: 'Demon’s Souls', root: 'E:\\PS3' }])
  })

  it('pasta inacessível devolve null; pastas de BIOS, firmware e chaves nunca se leem', async () => {
    const fs = treeFs({ 'C:\\RetroArch\\system\\Jogo.cue': '' })
    expect(await scanRoms(fs, 'ps1', 'F:\\ROMs')).toBeNull()
    expect(await scanRoms(fs, 'ps1', 'C:\\RetroArch\\system')).toEqual([])
    expect(isBlockedFolder('C:\\Users\\Eu\\AppData\\Roaming\\Ryujinx\\system')).toBe(true)
    expect(isBlockedFolder('D:\\RPCS3\\dev_flash')).toBe(true)
    expect(isBlockedFolder('D:\\Jogos\\PS2')).toBe(false)
  })

  it('lê a lista de jogos do RPCS3, sem a pasta dev_flash', async () => {
    const fs = treeFs({
      'D:\\Emuladores\\RPCS3\\rpcs3.exe': '',
      'D:\\Emuladores\\RPCS3\\config\\games.yml': 'BLES00932: D:/Jogos PS3/Demons/\nNPUB30001: $(EmulatorDir)dev_flash/x/\n',
      'D:\\Jogos PS3\\Demons\\PS3_GAME\\USRDIR\\EBOOT.BIN': '',
      'D:\\Jogos PS3\\Demons\\PS3_GAME\\PARAM.SFO': sfo('Demon’s Souls')
    })
    const games = await rpcs3Games(fs, 'D:\\Emuladores\\RPCS3\\rpcs3.exe')
    expect(games.map((g) => g.name)).toEqual(['Demon’s Souls'])
  })
})

describe('emuladores', () => {
  it('reconhece os executáveis pelo nome', () => {
    expect(emulatorOfExe('C:\\PCSX2\\pcsx2-qt.exe')).toBe('pcsx2')
    expect(emulatorOfExe('C:\\PCSX2\\pcsx2-qtx64-avx2.exe')).toBe('pcsx2')
    expect(emulatorOfExe('C:\\D\\duckstation-qt-x64-ReleaseLTCG.exe')).toBe('duckstation')
    expect(emulatorOfExe('C:\\P\\PPSSPPWindows64.exe')).toBe('ppsspp')
    expect(emulatorOfExe('C:\\Jogos\\jogo.exe')).toBeNull()
  })

  it('encontra os instalados, os portáteis e os juntados à mão, com os núcleos do RetroArch', async () => {
    const fs = treeFs({
      'C:\\Program Files\\PCSX2\\pcsx2-qt.exe': '',
      'D:\\Emuladores\\RetroArch-Win64\\retroarch.exe': '',
      'D:\\Emuladores\\RetroArch-Win64\\cores\\snes9x_libretro.dll': '',
      'D:\\Emuladores\\RetroArch-Win64\\cores\\swanstation_libretro.dll': '',
      'C:\\Users\\Eu\\AppData\\Local\\Programs\\DuckStation\\duckstation-qt-x64-ReleaseLTCG.exe': '',
      'E:\\Coisas\\Dolphin.exe': ''
    })
    const reg: RegistryReader = {
      subkeys: async (k) => (k.startsWith('HKCU') ? ['DuckStation'] : []),
      values: async () => ({ DisplayName: 'DuckStation', DisplayIcon: 'C:\\Users\\Eu\\AppData\\Local\\Programs\\DuckStation\\duckstation-qt-x64-ReleaseLTCG.exe,0' })
    }
    const list = await findEmulators({ fs, reg, env: { ProgramFiles: 'C:\\Program Files' }, manual: ['E:\\Coisas\\Dolphin.exe'] })
    expect(list.map((e) => e.id)).toEqual(['retroarch', 'dolphin', 'pcsx2', 'duckstation'])
    const ra = list[0]
    expect(ra.cores).toEqual(['snes9x', 'swanstation'])
    expect(systemsOf(ra)).toEqual(['snes', 'ps1'])
    expect(list.find((e) => e.id === 'dolphin')?.manual).toBe(true)
  })

  it('argumentos de ecrã inteiro de cada emulador', () => {
    const e = (id: FoundEmulator['id'], exe: string, cores?: string[]): FoundEmulator => ({ id, exePath: exe, manual: false, cores })
    expect(emulatorArgs(e('pcsx2', 'C:\\P\\pcsx2-qt.exe'), 'ps2', 'D:\\a.iso')).toEqual(['-batch', '-fullscreen', '--', 'D:\\a.iso'])
    expect(emulatorArgs(e('pcsx2', 'C:\\P\\pcsx2.exe'), 'ps2', 'D:\\a.iso')).toEqual(['--fullscreen', '--nogui', 'D:\\a.iso'])
    expect(emulatorArgs(e('retroarch', 'C:\\RA\\retroarch.exe', ['snes9x']), 'snes', 'D:\\m.sfc')).toEqual(['-f', '-L', 'C:\\RA\\cores\\snes9x_libretro.dll', 'D:\\m.sfc'])
    expect(emulatorArgs(e('retroarch', 'C:\\RA\\retroarch.exe', []), 'snes', 'D:\\m.sfc')).toBeNull()
    expect(emulatorArgs(e('dolphin', 'C:\\D\\Dolphin.exe'), 'gc', 'D:\\z.rvz')).toEqual(['-b', '-C', 'Dolphin.Display.Fullscreen=True', '-e', 'D:\\z.rvz'])
    expect(emulatorArgs(e('dolphin', 'C:\\D\\Dolphin.exe'), 'ps2', 'D:\\z.iso')).toBeNull()
  })

  it('escolhe o emulador: o escolhido, o único, ou pergunta', () => {
    const pcsx2: FoundEmulator = { id: 'pcsx2', exePath: 'C:\\P\\pcsx2-qt.exe', manual: false }
    const ra: FoundEmulator = { id: 'retroarch', exePath: 'C:\\RA\\retroarch.exe', manual: false, cores: ['swanstation'] }
    const duck: FoundEmulator = { id: 'duckstation', exePath: 'C:\\D\\duckstation-qt.exe', manual: false }
    expect(pickEmulator([pcsx2, ra], 'ps2', undefined)).toBe(pcsx2)
    expect(pickEmulator([pcsx2, ra, duck], 'ps1', undefined)).toBe('perguntar')
    expect(pickEmulator([pcsx2, ra, duck], 'ps1', 'duckstation')).toBe(duck)
    expect(pickEmulator([pcsx2], 'gc', undefined)).toBeNull()
  })
})

describe('capas (libretro-thumbnails)', () => {
  it('experimenta o nome do ficheiro e o nome com as regiões', () => {
    const urls = libretroCandidates('snes', 'D:\\ROMs\\Super Mario World (USA) [!].sfc', 'Super Mario World')
    expect(urls[0]).toBe('https://thumbnails.libretro.com/Nintendo%20-%20Super%20Nintendo%20Entertainment%20System/Named_Boxarts/Super%20Mario%20World%20(USA).png')
    const zelda = libretroCandidates('n64', 'D:\\z.z64', 'The Legend of Zelda - Ocarina of Time')
    expect(zelda).toContain('https://thumbnails.libretro.com/Nintendo%20-%20Nintendo%2064/Named_Boxarts/Legend%20of%20Zelda%2C%20The%20-%20Ocarina%20of%20Time%20(USA).png')
    expect(libretroCandidates('switch', 'D:\\a.nsp', 'Celeste')).toEqual([])
  })

  it('devolve a primeira que existe', async () => {
    const asked: string[] = []
    const http: Fetch = async (url, init) => {
      asked.push(`${init?.method} ${url}`)
      return { ok: url.includes('(Europe)'), status: url.includes('(Europe)') ? 200 : 404, json: async () => null }
    }
    const url = await findLibretroCover(http, 'ps2', 'D:\\Okami.iso', 'Okami')
    expect(url).toContain('Okami%20(Europe).png')
    expect(asked.every((a) => a.startsWith('HEAD '))).toBe(true)
  })
})

describe('ligações', () => {
  it('sistema e caminho na ligação', () => {
    const id = emuLinkId('ps2', 'D:\\Jogos|PS2\\a.iso')
    expect(parseEmuLinkId(id)).toEqual({ system: 'ps2', path: 'D:\\Jogos|PS2\\a.iso' })
    expect(parseEmuLinkId('xx|D:\\a')).toBeNull()
  })
})

describe('procura sem nada', () => {
  it('sem emuladores devolve lista vazia', async () => {
    expect(await findEmulators({ fs: treeFs({ 'C:\\x.txt': '' }), reg: noReg, env: {}, manual: [] })).toEqual([])
  })
})
