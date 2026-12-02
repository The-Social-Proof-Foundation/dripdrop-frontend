import gql from 'graphql-tag'
import { SOCIAL_PACKAGE } from '@/lib/chain/account-tx'
import { createMySoGraphQLClient } from '@/lib/myso-graphql-client'
import type { NetworkType } from '@/lib/network-utils'

const SHARED_OBJECT = gql`
  query SharedObject($type: String!) {
    objects(filter: { type: $type, ownerKind: SHARED }, first: 1) {
      nodes { address }
    }
  }
`

const cache = new Map<string, Promise<string>>()

/**
 * Address of a MySocial shared singleton (e.g. `block_list::BlockListRegistry`) on `network`.
 * Looked up per network, since localnet ids change on every redeploy.
 */
export function socialSharedObject(network: NetworkType, moduleAndType: string): Promise<string> {
  const key = `${network}:${moduleAndType}`
  const hit = cache.get(key)
  if (hit) return hit
  const run = createMySoGraphQLClient(network)
    .query({ query: SHARED_OBJECT, variables: { type: `${SOCIAL_PACKAGE}::${moduleAndType}` } })
    .then((result) => {
      const address = (result.data as { objects?: { nodes?: { address: string }[] } }).objects?.nodes?.[0]?.address
      if (!address) throw new Error(`Could not find ${moduleAndType} on this network.`)
      return address
    })
  run.catch(() => cache.delete(key))
  cache.set(key, run)
  return run
}
