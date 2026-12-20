import type { AccountId } from '../../shared/api'
import { epicProvider } from './epic'
import { gogProvider } from './gog'
import { xboxProvider } from './xbox'
import type { AccountProvider } from './types'

export const PROVIDERS: Record<AccountId, AccountProvider> = {
  gog: gogProvider,
  epic: epicProvider,
  xbox: xboxProvider
}
