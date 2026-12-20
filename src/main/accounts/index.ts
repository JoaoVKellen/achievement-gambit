import type { AccountId } from '../../shared/api'
import { gogProvider } from './gog'
import type { AccountProvider } from './types'

export const PROVIDERS: Record<AccountId, AccountProvider> = {
  gog: gogProvider
}
