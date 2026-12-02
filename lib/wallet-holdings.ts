import gql from 'graphql-tag'

import { createMySoGraphQLClient } from '@/lib/myso-graphql-client'
import type { NetworkType } from '@/lib/network-utils'

/*
 * A wallet's public holdings, read the way mysocial-frontend's wallet sidebar reads them:
 * native coin balances (`address.balances`) and Social Proof Tokens (`profile.sptHoldings` and
 * `profile.reservationHoldings`). Private (encrypted) and orderbook balances are left out.
 */

const HOLDINGS_QUERY = gql`
  query ProfileHoldings($address: MySoAddress!) {
    address(address: $address) {
      balances(first: 50) {
        nodes {
          coinType { repr }
          totalBalance
        }
      }
    }
    profile(address: $address) {
      sptHoldings(limit: 200, offset: 0) {
        amount
        tokenType
        post { content mediaUrls }
        metrics { poolId windowReturnPct }
        profile {
          address
          username
          displayName
          profilePhoto
          socialProofToken { poolId currentPrice reservationPercentage totalReserved requiredThreshold }
        }
      }
      reservationHoldings(limit: 200, offset: 0) {
        poolId
        tokenType
        post { content mediaUrls }
        amount
        requiredThreshold
        totalReserved
        profile { address username displayName profilePhoto }
      }
    }
  }
`

export type NativeTokenId = 'mysocial' | 'myusd' | 'bitcoin' | 'ethereum'

/** The native tokens, in the wallet sidebar's order, with the indexer's base-unit decimals. */
export const NATIVE_TOKENS: {
  id: NativeTokenId
  name: string
  symbol: string
  icon: string
  coinTypeSuffix: string
  decimals: number
}[] = [
  { id: 'mysocial', name: 'MySocial', symbol: 'MySo', icon: '/tokens/myso-icon-green.webp', coinTypeSuffix: '::myso::MYSO', decimals: 9 },
  { id: 'myusd', name: 'MyUSD', symbol: 'myUSD', icon: '/tokens/myUSD_icon.webp', coinTypeSuffix: '::myusd::MYUSD', decimals: 6 },
  { id: 'bitcoin', name: 'Bitcoin', symbol: 'BTC', icon: '/tokens/btc-icon.webp', coinTypeSuffix: '::btc::BTC', decimals: 8 },
  { id: 'ethereum', name: 'Ethereum', symbol: 'ETH', icon: '/tokens/eth-icon.webp', coinTypeSuffix: '::eth::ETH', decimals: 8 },
]

/** SPT token type for a post's token (1 is a profile's). */
const SPT_TOKEN_TYPE_POST = 2

export type SptHolding = {
  kind: 'holding' | 'reservation'
  poolId: string
  label: string
  username: string | null
  profileAddress: string
  /** Avatar for profile tokens, preview still for post tokens. */
  image: string | null
  isPost: boolean
  /** Whole tokens (holding) or whole MySo reserved (reservation). */
  amount: number
  /** Current price in MySo per token (holdings only), for the USD value. */
  priceMyso: number
  /** Pool fill for the ring, 0–100. */
  poolPercent: number | null
  windowReturnPct: number | null
}

export type WalletHoldings = {
  native: Record<NativeTokenId, number>
  spt: SptHolding[]
}

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj | null => (v && typeof v === 'object' ? (v as Obj) : null)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

const VIDEO_EXT = /\.(mp4|mov|m4v|webm|m3u8)(\?|$)/i

/** First still image in a post's `mediaUrls` (a JSON array or a single URL), skipping videos. */
function postPreview(mediaUrls: unknown): string | null {
  let list: unknown = mediaUrls
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list)
    } catch {
      list = [list]
    }
  }
  if (!Array.isArray(list)) return null
  for (const entry of list) {
    const url = typeof entry === 'string' ? entry.trim() : str(obj(entry)?.url ?? obj(entry)?.uri) ?? ''
    if (/^https?:\/\//i.test(url) && !VIDEO_EXT.test(url)) return url
  }
  return null
}

function postTitle(content: unknown): string {
  const line = (str(content) ?? '').split('\n')[0].trim()
  return line.length > 60 ? `${line.slice(0, 57)}…` : line || 'Post'
}

function poolPercent(total: number, threshold: number): number | null {
  return threshold > 0 ? Math.min(100, (total / threshold) * 100) : null
}

export async function fetchWalletHoldings(address: string, network: NetworkType): Promise<WalletHoldings> {
  const result = await createMySoGraphQLClient(network).query({
    query: HOLDINGS_QUERY,
    variables: { address },
  })
  const data = obj(result.data)

  const nodes = (obj(obj(obj(data?.address)?.balances))?.nodes as unknown[]) ?? []
  const native = { mysocial: 0, myusd: 0, bitcoin: 0, ethereum: 0 } as Record<NativeTokenId, number>
  for (const token of NATIVE_TOKENS) {
    const node = nodes.map(obj).find((n) => str(obj(n?.coinType)?.repr)?.endsWith(token.coinTypeSuffix))
    native[token.id] = num(node?.totalBalance) / 10 ** token.decimals
  }

  const profile = obj(data?.profile)
  const spt: SptHolding[] = []

  for (const row of (profile?.sptHoldings as unknown[]) ?? []) {
    const h = obj(row)
    if (!h) continue
    const prof = obj(h.profile)
    const token = obj(prof?.socialProofToken)
    const isPost = num(h.tokenType) === SPT_TOKEN_TYPE_POST
    const poolId = str(obj(h.metrics)?.poolId) ?? (isPost ? null : str(token?.poolId))
    if (!poolId) continue
    const post = obj(h.post)
    spt.push({
      kind: 'holding',
      poolId,
      label: isPost ? postTitle(post?.content) : str(prof?.displayName) ?? str(prof?.username) ?? poolId,
      username: isPost ? null : str(prof?.username),
      profileAddress: str(prof?.address) ?? '',
      image: isPost ? postPreview(post?.mediaUrls) ?? str(prof?.profilePhoto) : str(prof?.profilePhoto),
      isPost,
      amount: num(h.amount) / 1e9,
      priceMyso: num(token?.currentPrice) / 1e9,
      // Minted post tokens read as a full ring, as on iOS.
      poolPercent: isPost ? 100 : poolPercent(num(token?.totalReserved), num(token?.requiredThreshold)) ?? num(token?.reservationPercentage),
      windowReturnPct: typeof obj(h.metrics)?.windowReturnPct === 'number' ? (obj(h.metrics)!.windowReturnPct as number) : null,
    })
  }

  for (const row of (profile?.reservationHoldings as unknown[]) ?? []) {
    const h = obj(row)
    const poolId = str(h?.poolId)
    if (!h || !poolId) continue
    const prof = obj(h.profile)
    const isPost = num(h.tokenType) === SPT_TOKEN_TYPE_POST
    const post = obj(h.post)
    spt.push({
      kind: 'reservation',
      poolId,
      label: isPost ? postTitle(post?.content) : str(prof?.displayName) ?? str(prof?.username) ?? poolId,
      username: isPost ? null : str(prof?.username),
      profileAddress: str(prof?.address) ?? '',
      image: isPost ? postPreview(post?.mediaUrls) ?? str(prof?.profilePhoto) : str(prof?.profilePhoto),
      isPost,
      amount: num(h.amount) / 1e9,
      priceMyso: 1,
      poolPercent: poolPercent(num(h.totalReserved), num(h.requiredThreshold)),
      windowReturnPct: null,
    })
  }

  return { native, spt }
}
