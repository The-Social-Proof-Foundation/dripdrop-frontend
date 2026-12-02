import gql from 'graphql-tag'

import { dripdropPlatformAddress } from '@/lib/dripdrop-platform'
import { createMySoGraphQLClient } from '@/lib/myso-graphql-client'
import type { NetworkType } from '@/lib/network-utils'
import { isWalletBannedOnChain } from '@/lib/staff/platform-staff'

export type PlatformMembership = 'member' | 'not_member' | 'banned'

const ACCESS = gql`
  query PlatformMembership($platform: ID!, $user: MySoAddress!) {
    platformUserAccess(platform: $platform, user: $user) { isMember }
  }
`

/**
 * Has `wallet` been admitted to and joined DripDrop, or been banned. Membership comes from the
 * indexer; the ban from the on-chain block list (the indexer's ban flag misses current bans).
 */
export async function fetchPlatformMembership(wallet: string, network: NetworkType): Promise<PlatformMembership> {
  const [access, banned] = await Promise.all([
    createMySoGraphQLClient(network).query({
      query: ACCESS,
      variables: { platform: dripdropPlatformAddress(network), user: wallet },
    }),
    isWalletBannedOnChain(wallet, network).catch(() => false),
  ])
  if (banned) return 'banned'
  const isMember = (access.data as { platformUserAccess?: { isMember?: boolean } | null }).platformUserAccess?.isMember
  return isMember ? 'member' : 'not_member'
}
