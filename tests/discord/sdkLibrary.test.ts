import { describe, expect, it } from 'vitest'
import { sdkFile } from '../../src/main/discord/config'
import { sdkLibraryPath } from '../../src/main/discord/nativeSocial'

describe('biblioteca do Discord', () => {
  it('no Windows é a .dll do instalador', () => {
    expect(sdkLibraryPath('C:\\Ourox\\resources', 'C:\\x', sdkFile('win32'))).toBe('C:\\Ourox\\resources\\discord\\discord_partner_sdk.dll')
  })
  it('na Steam Deck é a .so do AppImage, com caminhos de Linux', () => {
    expect(sdkLibraryPath('/tmp/.mount_Ourox/resources', '/x', sdkFile('linux'))).toBe('/tmp/.mount_Ourox/resources/discord/libdiscord_partner_sdk.so')
    expect(sdkLibraryPath(undefined, '/home/deck/app', sdkFile('linux'))).toBe('/home/deck/app/build/discord/libdiscord_partner_sdk.so')
  })
})
