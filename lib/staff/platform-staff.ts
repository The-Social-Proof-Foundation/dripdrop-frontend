/**
 * DripDrop platform staff: who the signed-in wallet is on the platform (from chain state, read via
 * GraphQL), and the on-chain moderation calls staff sign themselves.
 *
 * - Developer: `platform.developerAddress`. Holds every permission.
 * - Moderators: members of the platform's moderators group with named permissions
 *   (`PlatformBlockAdmin` bans and unbans).
 *
 * The backend checks the same chain state before every staff route, so this only decides what to
 * show; it grants nothing.
 */

import gql from 'graphql-tag'
import { Transaction } from '@socialproof/myso/transactions'

import { executeAccountTransaction, rpcClient, SOCIAL_PACKAGE } from '@/lib/chain/account-tx'

import { dripdropPlatformAddress } from '@/lib/dripdrop-platform'
import { createMySoGraphQLClient } from '@/lib/myso-graphql-client'
import { getApiAccessToken } from '@/lib/mysocial-session'
import type { NetworkType } from '@/lib/network-utils'

export type PlatformPermission =
  | 'PlatformBlockAdmin'
  | 'PlatformContentModerator'
  | 'PlatformBadgeAdmin'
  | 'PlatformPromotionAdmin'
  | 'PlatformTreasuryAdmin'

export type PlatformStaffRole = {
  isDeveloper: boolean
  permissions: PlatformPermission[]
  /** Developer, or a moderator with `PlatformBlockAdmin`. */
  canBan: boolean
  /** Developer, or any platform moderator: can push announcements. */
  canAnnounce: boolean
}

export const NO_STAFF_ROLE: PlatformStaffRole = { isDeveloper: false, permissions: [], canBan: false, canAnnounce: false }

const sameAddress = (a?: string | null, b?: string | null) =>
  Boolean(a && b) && a!.trim().toLowerCase() === b!.trim().toLowerCase()

const STAFF_ROLE = gql`
  query PlatformStaffRole($platform: ID!, $user: MySoAddress!) {
    platform(id: $platform) {
      developerAddress
    }
    platformUserAccess(platform: $platform, user: $user) {
      moderatorPermissions
    }
  }
`

export async function fetchPlatformStaffRole(wallet: string, network: NetworkType): Promise<PlatformStaffRole> {
  const platform = dripdropPlatformAddress(network)
  if (!/^0x[0-9a-fA-F]{64}$/.test(wallet) || platform === '0x0') return NO_STAFF_ROLE
  const result = await createMySoGraphQLClient(network).query({
    query: STAFF_ROLE,
    variables: { platform, user: wallet },
  })
  const data = result.data as {
    platform?: { developerAddress?: string | null } | null
    platformUserAccess?: { moderatorPermissions?: string[] | null } | null
  }
  const isDeveloper = sameAddress(data.platform?.developerAddress, wallet)
  const permissions = (data.platformUserAccess?.moderatorPermissions ?? []) as PlatformPermission[]
  return {
    isDeveloper,
    permissions,
    canBan: isDeveloper || permissions.includes('PlatformBlockAdmin'),
    canAnnounce: isDeveloper || permissions.length > 0,
  }
}

// ── On-chain bans ──────────────────────────────────────────────────────────────────────────

type ModerationObjects = { blockList: string; socialGraph: string; moderatorsGroup: string; platform: string }

const MODERATION_OBJECTS = gql`
  query PlatformModerationObjects($platform: ID!, $blockListType: String!, $graphType: String!) {
    platform(id: $platform) {
      moderatorsGroupId
    }
    blockList: objects(filter: { type: $blockListType, ownerKind: SHARED }, first: 1) {
      nodes { address }
    }
    socialGraph: objects(filter: { type: $graphType, ownerKind: SHARED }, first: 1) {
      nodes { address }
    }
  }
`

const objectsCache = new Map<NetworkType, Promise<ModerationObjects>>()

/** Shared objects the ban calls take. Looked up per network, since localnet ids change on redeploy. */
function moderationObjects(network: NetworkType): Promise<ModerationObjects> {
  const hit = objectsCache.get(network)
  if (hit) return hit
  const platform = dripdropPlatformAddress(network)
  const run = createMySoGraphQLClient(network)
    .query({
      query: MODERATION_OBJECTS,
      variables: {
        platform,
        blockListType: `${SOCIAL_PACKAGE}::block_list::BlockListRegistry`,
        graphType: `${SOCIAL_PACKAGE}::social_graph::SocialGraph`,
      },
    })
    .then((result) => {
      const data = result.data as {
        platform?: { moderatorsGroupId?: string | null } | null
        blockList?: { nodes?: { address: string }[] }
        socialGraph?: { nodes?: { address: string }[] }
      }
      const objects = {
        platform,
        moderatorsGroup: data.platform?.moderatorsGroupId ?? '',
        blockList: data.blockList?.nodes?.[0]?.address ?? '',
        socialGraph: data.socialGraph?.nodes?.[0]?.address ?? '',
      }
      if (!objects.moderatorsGroup || !objects.blockList || !objects.socialGraph) {
        throw new Error('Could not find the platform moderation objects on this network.')
      }
      return objects
    })
  run.catch(() => objectsCache.delete(network))
  objectsCache.set(network, run)
  return run
}

/** Turns a Move abort into something a person can act on. */
function chainErrorMessage(raw: string): string {
  // block_list aborts: EAlreadyBlocked = 1, ENotBlocked = 2, ECannotBlockSelf = 3.
  const blockList = /"block_list"[\s\S]*?\}\s*,\s*(\d+)\)/.exec(raw)
  if (blockList) {
    if (blockList[1] === '1') return 'This wallet is already banned.'
    if (blockList[1] === '2') return "This wallet isn't banned."
    if (blockList[1] === '3') return "The platform can't ban itself."
  }
  if (/"platform"|EUnauthorized/.test(raw) && /MoveAbort/.test(raw)) {
    return "Your account doesn't have ban permission on this platform."
  }
  if (/InsufficientGas|GasBalanceTooLow|No valid gas coins|InsufficientCoinBalance/i.test(raw)) {
    return 'Your wallet needs MYSO to pay the network fee.'
  }
  return raw
}

/** Longest a ban may take to sign and land before the dialog gives up waiting. */
const MODERATION_TIMEOUT_MS = 90_000

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let id: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    id = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(id))
}

async function executeModeration(
  network: NetworkType,
  sender: string,
  build: (tx: Transaction, objects: ModerationObjects) => void,
): Promise<string> {
  console.info('[Staff] moderation: resolving platform objects', { network })
  const objects = await moderationObjects(network)
  console.info('[Staff] moderation: signing and submitting', objects)
  try {
    const digest = await withTimeout(
      executeAccountTransaction({ network, sender, build: (tx) => build(tx, objects) }),
      MODERATION_TIMEOUT_MS,
      "The network didn't confirm in time. Check whether it went through before trying again.",
    )
    console.info('[Staff] moderation: confirmed', digest)
    return digest
  } catch (err) {
    console.error('[Staff] moderation failed', err)
    throw new Error(chainErrorMessage(err instanceof Error ? err.message : String(err)))
  }
}

const BAN_REASON_CODES = new Set([
  'spam',
  'harassment',
  'nsfw',
  'violence',
  'hate',
  'ip',
  'self_harm',
  'other',
])

/**
 * Stores the category and note before the chain call. `block_platform_wallet` has no reason
 * argument, so the backend is the only place the banned person can read what they did.
 */
async function saveBanReason(wallet: string, reasonCode: string, detail: string): Promise<void> {
  const token = await getApiAccessToken()
  if (!token) throw new Error('Not authenticated')
  const res = await fetch(`/api/backend/staff/bans/${encodeURIComponent(wallet.trim().toLowerCase())}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ reasonCode, detail }),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string }
  if (!res.ok) {
    throw new Error(data.error || data.message || `Could not save the ban reason (${res.status})`)
  }
}

/** Push and email go out here. The indexer often never classifies the block event as a platform ban. */
async function sendBanNotice(wallet: string, txDigest: string): Promise<void> {
  const token = await getApiAccessToken()
  if (!token) throw new Error('Not authenticated')
  const res = await fetch(`/api/backend/staff/bans/${encodeURIComponent(wallet.trim().toLowerCase())}/notify`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ txDigest }),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string }
  if (!res.ok) {
    throw new Error(data.error || data.message || 'The ban landed, but the notice did not send.')
  }
}

/**
 * Bans `target` from DripDrop: `social_graph::block_platform_wallet`, which blocks the wallet as
 * the platform and drops its follows with the platform. Signed by the staff member.
 * `reasonCode` is one of the report categories; `detail` is the optional note they will see.
 */
export async function banWalletOnChain(input: {
  network: NetworkType
  sender: string
  target: string
  reasonCode: string
  detail?: string
}): Promise<string> {
  const reasonCode = input.reasonCode.trim()
  if (!BAN_REASON_CODES.has(reasonCode)) {
    throw new Error('Choose what this account did wrong.')
  }
  await saveBanReason(input.target, reasonCode, (input.detail ?? '').trim())
  const digest = await executeModeration(input.network, input.sender, (tx, o) => {
    tx.moveCall({
      target: `${SOCIAL_PACKAGE}::social_graph::block_platform_wallet`,
      arguments: [
        tx.object(o.blockList),
        tx.object(o.socialGraph),
        tx.object(o.platform),
        tx.object(o.moderatorsGroup),
        tx.pure.address(input.target),
      ],
    })
  })
  await sendBanNotice(input.target, digest)
  return digest
}

/** Lifts a DripDrop ban: `platform::unblock_wallet`, then sends the unban push. */
export async function unbanWalletOnChain(input: { network: NetworkType; sender: string; target: string }): Promise<string> {
  const digest = await executeModeration(input.network, input.sender, (tx, o) => {
    tx.moveCall({
      target: `${SOCIAL_PACKAGE}::platform::unblock_wallet`,
      arguments: [
        tx.object(o.blockList),
        tx.object(o.platform),
        tx.object(o.moderatorsGroup),
        tx.pure.address(input.target),
      ],
    })
  })
  await sendUnbanNotice(input.target, digest)
  return digest
}

async function sendUnbanNotice(wallet: string, txDigest: string): Promise<void> {
  const token = await getApiAccessToken()
  if (!token) throw new Error('Not authenticated')
  const res = await fetch(`/api/backend/staff/bans/${encodeURIComponent(wallet.trim().toLowerCase())}/unnotify`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ txDigest }),
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string }
  if (!res.ok) {
    throw new Error(data.error || data.message || 'The ban was lifted, but the notice did not send.')
  }
}

/**
 * Is `wallet` currently banned on DripDrop. Reads the block list itself (`block_list::is_blocked`
 * with the platform as blocker) through a dry run, so it is right the moment the ban lands. The
 * GraphQL `platformUserAccess.isBlocked` flag is not used: the indexer only fills it from the old
 * platform block event, not the `UserBlockEvent` that bans emit now, so it stays false.
 */
export async function isWalletBannedOnChain(wallet: string, network: NetworkType): Promise<boolean> {
  const { blockList, platform } = await moderationObjects(network)
  const tx = new Transaction()
  tx.moveCall({
    target: `${SOCIAL_PACKAGE}::block_list::is_blocked`,
    arguments: [tx.object(blockList), tx.pure.address(platform), tx.pure.address(wallet)],
  })
  const result = await rpcClient(network).devInspectTransactionBlock({ sender: wallet, transactionBlock: tx })
  if (result.error) throw new Error(result.error)
  const bytes = result.results?.[0]?.returnValues?.[0]?.[0]
  return Array.isArray(bytes) && bytes[0] === 1
}
