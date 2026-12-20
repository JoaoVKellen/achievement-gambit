import type { AccountId } from '../../shared/api'
import { epicProvider } from './epic'
import { gogProvider } from './gog'
import { xboxProvider } from './xbox'
import { ubisoftProvider } from './ubisoft'
import { eaProvider } from './ea'
import { rockstarProvider } from './rockstar'
import { psnProvider } from './psn'
import { nintendoProvider } from './nintendo'
import type { AccountProvider } from './types'

export const PROVIDERS: Record<AccountId, AccountProvider> = {
  gog: gogProvider,
  epic: epicProvider,
  xbox: xboxProvider,
  ubisoft: ubisoftProvider,
  ea: eaProvider,
  rockstar: rockstarProvider,
  psn: psnProvider,
  nintendo: nintendoProvider
}
