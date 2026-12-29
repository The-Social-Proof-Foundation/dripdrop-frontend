/**
 * Public Proof of Creativity reads for the curated admin: the beneficiary vaults holding earnings
 * for creators who haven't joined yet. Nothing here signs.
 */

import { getGraphQLEndpointForNetwork } from '@/lib/myso-graphql-client'
import type { NetworkType } from '@/lib/network-utils'

export type VaultStatus = 'active' | 'claimed' | 'ended'

const STATUS: Record<number, VaultStatus> = {
  1: 'active',
  2: 'claimed',
  3: 'ended',
}

export type BeneficiaryVault = {
  beneficiaryId: string
  username: string
  handle: string
  status: VaultStatus
  vaultId: string | null
  provisionedAtMs: number | null
  claimedAtMs: number | null
  claimedBy: string | null
  joinReferrer: string | null
  /** MYSO waiting in the vault, in MIST. */
  pendingMist: bigint
  /** MYSO ever paid in, in MIST, across the deposits read. */
  depositedMist: bigint
  deposits: number
  sourcePosts: number
  lastDepositMs: number | null
}

type RawVault = {
  beneficiaryId: string
  username: string
  requiredXHandle: string | null
  status: number
  vaultId: string | null
  provisionedAtMs: string | number | null
  claimedAtMs: string | number | null
  claimedBy: string | null
  joinReferrer: string | null
  pocBeneficiaryVault: {
    coinBalances: Array<{ coinType: string; balance: string | number }> | null
    deposits: Array<{
      coinType: string
      amount: string | number
      sourcePostId: string | null
      occurredAtMs: string | number | null
    }> | null
  } | null
}

const isMyso = (coinType: string) => /::myso::MYSO$/i.test(coinType)
const toNumber = (v: string | number | null) => (v == null || v === '' ? null : Number(v))

const VAULTS_QUERY = `
  query CuratedAdminVaults($limit: Int, $offset: Int) {
    pocUsernameBeneficiaries(limit: $limit, offset: $offset) {
      beneficiaryId
      username
      requiredXHandle
      status
      vaultId
      provisionedAtMs
      claimedAtMs
      claimedBy
      joinReferrer
      pocBeneficiaryVault {
        coinBalances { coinType balance }
        deposits(limit: 200) { coinType amount sourcePostId occurredAtMs }
      }
    }
  }
`

function toVault(raw: RawVault): BeneficiaryVault {
  const balances = raw.pocBeneficiaryVault?.coinBalances ?? []
  const deposits = (raw.pocBeneficiaryVault?.deposits ?? []).filter((d) => isMyso(d.coinType))
  const handle = (raw.requiredXHandle || raw.username).replace(/^@/, '').replace(/^x_/, '')
  return {
    beneficiaryId: raw.beneficiaryId,
    username: raw.username,
    handle,
    status: STATUS[raw.status] ?? 'active',
    vaultId: raw.vaultId,
    provisionedAtMs: toNumber(raw.provisionedAtMs),
    claimedAtMs: toNumber(raw.claimedAtMs),
    claimedBy: raw.claimedBy,
    joinReferrer: raw.joinReferrer,
    pendingMist: balances.filter((b) => isMyso(b.coinType)).reduce((sum, b) => sum + BigInt(b.balance), BigInt(0)),
    depositedMist: deposits.reduce((sum, d) => sum + BigInt(d.amount), BigInt(0)),
    deposits: deposits.length,
    sourcePosts: new Set(deposits.map((d) => d.sourcePostId).filter(Boolean)).size,
    lastDepositMs: deposits.reduce<number | null>((latest, d) => {
      const at = toNumber(d.occurredAtMs)
      return at != null && (latest == null || at > latest) ? at : latest
    }, null),
  }
}

const PAGE = 200
const MAX_PAGES = 10

/** Every beneficiary vault on `network`, newest first. The indexer pages by offset. */
export async function fetchBeneficiaryVaults(network: NetworkType): Promise<BeneficiaryVault[]> {
  const vaults: BeneficiaryVault[] = []
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const response = await fetch(getGraphQLEndpointForNetwork(network), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: VAULTS_QUERY,
        variables: { limit: PAGE, offset: page * PAGE },
      }),
    })
    if (!response.ok) throw new Error(`GraphQL returned ${response.status}`)
    const body = (await response.json()) as {
      data?: { pocUsernameBeneficiaries?: RawVault[] | null }
      errors?: Array<{ message: string }>
    }
    if (body.errors?.length) throw new Error(body.errors[0].message)
    const rows = body.data?.pocUsernameBeneficiaries ?? []
    vaults.push(...rows.map(toVault))
    if (rows.length < PAGE) break
  }
  return vaults.sort((a, b) => (b.provisionedAtMs ?? 0) - (a.provisionedAtMs ?? 0))
}
