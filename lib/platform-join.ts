/**
 * Joins the signed-in wallet to the DripDrop platform on chain (`platform::join_platform`), with
 * gas paid by the gas pool. Mirrors iOS `AuthenticationService.joinWaitlist`: a new account joins
 * the platform as it enters the waitlist, so admission later needs no transaction of its own.
 */

import gql from 'graphql-tag'

import { CLOCK_OBJECT_ID, executeAccountTransaction, SOCIAL_PACKAGE } from '@/lib/chain/account-tx'
import { dripdropPlatformAddress } from '@/lib/dripdrop-platform'
import { createMySoGraphQLClient } from '@/lib/myso-graphql-client'
import type { NetworkType } from '@/lib/network-utils'
import { postUserSession } from '@/lib/dripdrop-api'
import { fetchPlatformMembership } from '@/lib/platform-membership'
import { PhraseRequiredError } from '@/lib/account/unlock-requests'

export type PlatformJoinResult =
  /** Joined by this call; `digest` is the join transaction, which the backend verifies. */
  | { status: 'joined'; digest: string }
  /** Already a member (indexer, or the chain said `EAlreadyJoined`). */
  | { status: 'already_member' }
  /** Banned by the platform: `join_platform` would abort, so nothing was sent. */
  | { status: 'banned' }

type JoinObjects = { platformRegistry: string; blockListRegistry: string; platform: string }

const JOIN_OBJECTS = gql`
  query PlatformJoinObjects($registryType: String!, $blockListType: String!) {
    registry: objects(filter: { type: $registryType, ownerKind: SHARED }, first: 1) {
      nodes { address }
    }
    blockList: objects(filter: { type: $blockListType, ownerKind: SHARED }, first: 1) {
      nodes { address }
    }
  }
`

const objectsCache = new Map<NetworkType, Promise<JoinObjects>>()

/** Shared objects `join_platform` takes. Looked up per network, since localnet ids change on redeploy. */
function joinObjects(network: NetworkType): Promise<JoinObjects> {
  const hit = objectsCache.get(network)
  if (hit) return hit
  const platform = dripdropPlatformAddress(network)
  const run = createMySoGraphQLClient(network)
    .query({
      query: JOIN_OBJECTS,
      variables: {
        registryType: `${SOCIAL_PACKAGE}::platform::PlatformRegistry`,
        blockListType: `${SOCIAL_PACKAGE}::block_list::BlockListRegistry`,
      },
    })
    .then((result) => {
      const data = result.data as {
        registry?: { nodes?: { address: string }[] }
        blockList?: { nodes?: { address: string }[] }
      }
      const objects = {
        platform,
        platformRegistry: data.registry?.nodes?.[0]?.address ?? '',
        blockListRegistry: data.blockList?.nodes?.[0]?.address ?? '',
      }
      if (!objects.platformRegistry || !objects.blockListRegistry || platform === '0x0') {
        throw new Error('Could not find the DripDrop platform objects on this network.')
      }
      return objects
    })
  run.catch(() => objectsCache.delete(network))
  objectsCache.set(network, run)
  return run
}

/** `platform::EAlreadyJoined` (3): the wallet is a member already, which is what we wanted. */
function isAlreadyJoinedAbort(raw: string): boolean {
  return /MoveAbort/.test(raw) && (/EAlreadyJoined/.test(raw) || /"platform"[\s\S]*?\}\s*,\s*3\)/.test(raw))
}

function joinErrorMessage(raw: string): string {
  if (/MoveAbort/.test(raw) && /"platform"[\s\S]*?\}\s*,\s*0\)|EUnauthorized/.test(raw)) {
    return "This account can't join DripDrop right now."
  }
  if (/gas pool|reserve gas|sponsor/i.test(raw)) {
    return "We couldn't cover the network fee to join DripDrop. Please try again."
  }
  return raw
}

const inFlight = new Map<string, Promise<PlatformJoinResult>>()

/**
 * Joins `wallet` to DripDrop unless it already is a member. Safe to call on every sign-in:
 * concurrent callers share one attempt, and a member is never sent a transaction.
 */
export function ensurePlatformJoined(wallet: string, network: NetworkType): Promise<PlatformJoinResult> {
  const key = `${network}:${wallet.toLowerCase()}`
  const existing = inFlight.get(key)
  if (existing) return existing
  const run = joinIfNeeded(wallet, network).finally(() => inFlight.delete(key))
  inFlight.set(key, run)
  return run
}

async function joinIfNeeded(wallet: string, network: NetworkType): Promise<PlatformJoinResult> {
  // A failed read isn't proof of non-membership; the join itself settles it (EAlreadyJoined).
  const membership = await fetchPlatformMembership(wallet, network).catch(() => null)
  if (membership === 'member') return { status: 'already_member' }
  if (membership === 'banned') return { status: 'banned' }

  const objects = await joinObjects(network)
  try {
    const digest = await executeAccountTransaction({
      network,
      sender: wallet,
      forceSponsored: true,
      build: (tx) => {
        tx.moveCall({
          target: `${SOCIAL_PACKAGE}::platform::join_platform`,
          arguments: [
            tx.object(objects.platformRegistry),
            tx.object(objects.blockListRegistry),
            tx.object(objects.platform),
            tx.object(CLOCK_OBJECT_ID),
          ],
        })
      },
    })
    return { status: 'joined', digest }
  } catch (error) {
    if (error instanceof PhraseRequiredError) throw error
    const raw = error instanceof Error ? error.message : String(error)
    if (isAlreadyJoinedAbort(raw)) return { status: 'already_member' }
    throw new Error(joinErrorMessage(raw))
  }
}

/**
 * Joins `wallet` if needed, then tells the backend about a fresh join so membership counts at
 * once instead of after the indexer sees the transaction.
 */
export async function syncPlatformMembership(input: {
  wallet: string
  email: string | null
  network: NetworkType
}): Promise<PlatformJoinResult> {
  const result = await ensurePlatformJoined(input.wallet, input.network)
  if (result.status === 'joined') {
    await postUserSession(input.email, { platformJoinTxDigest: result.digest }).catch((error) => {
      // Not fatal: the backend still picks the join up from the indexer.
      console.warn('[DripDrop] Could not report the platform join to the backend.', error)
    })
  }
  return result
}
