import { describe, it, expect } from 'vitest'
import { createProfileServer, type ProfileFetch } from '../../src/main/discord/profileServer'

const ID = '222222222222'
const server = (status: number, body: unknown): ReturnType<typeof createProfileServer> =>
  createProfileServer('https://exemplo.test', (async () => new Response(JSON.stringify(body), { status })) as unknown as ProfileFetch)

describe('página do perfil de um amigo', () => {
  it('null só quando o servidor diz que não há página', async () => {
    expect(await server(200, { pagina: null }).getPage('t', ID)).toBeNull()
    expect((await server(200, { pagina: { name: 'Diogo' } }).getPage('t', ID))?.name).toBe('Diogo')
  })
  it('erro do servidor, resposta estranha ou falta de rede falham', async () => {
    await expect(server(500, {}).getPage('t', ID)).rejects.toThrow('500')
    await expect(server(200, {}).getPage('t', ID)).rejects.toThrow()
    await expect(server(200, null).getPage('t', ID)).rejects.toThrow()
    const off = createProfileServer('https://exemplo.test', (async () => { throw new Error('rede') }) as unknown as ProfileFetch)
    await expect(off.getPage('t', ID)).rejects.toThrow('rede')
  })
})
