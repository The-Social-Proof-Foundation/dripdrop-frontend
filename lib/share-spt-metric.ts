import { getGraphQLEndpointForNetwork } from '@/lib/myso-graphql-client'

type SptFields = {
  tokenAddress?: unknown
  isActive?: unknown
  reservationPercentage?: unknown
  totalReserved?: unknown
  requiredThreshold?: unknown
  reservationStatus?: unknown
  circulatingSupplyChange24H?: unknown
}

function finite(value: unknown): number | null {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function reservationPercent(spt: SptFields): number | null {
  const reserved = finite(spt.totalReserved)
  const threshold = finite(spt.requiredThreshold)
  if (reserved != null && threshold != null && threshold > 0) {
    return Math.max(0, (reserved / threshold) * 100)
  }
  const pct = finite(spt.reservationPercentage)
  return pct == null ? null : Math.max(0, pct)
}

function reservationLabel(pct: number): string {
  if (pct > 9.99) {
    const text = pct.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
    return `${text}%`
  }
  return `${Math.round(pct)}%`
}

function mintedLabel(pct: number): string {
  if (Math.abs(pct) < 0.005) return '0.00%'
  return `${pct > 0 ? '+' : ''}${pct.toFixed(2)}%`
}

/** Reservation fill while the pool is open, otherwise the minted 24h change. */
export function shareSptMetricLabel(profile: Record<string, unknown> | null): string | null {
  if (!profile) return null
  const spt = (profile.socialProofToken ?? null) as SptFields | null
  const tokenAddress = typeof spt?.tokenAddress === 'string' ? spt.tokenAddress.trim() : ''
  const socialProof =
    typeof profile.socialProofTokenAddress === 'string' ? profile.socialProofTokenAddress.trim() : ''
  const reservationPool =
    typeof profile.reservationPoolAddress === 'string' ? profile.reservationPoolAddress.trim() : ''
  const status = String(spt?.reservationStatus ?? '').trim().toLowerCase()
  const isActive = spt?.isActive === true
  const hasMintedToken = Boolean(tokenAddress) || isActive
  const reservationLive = status === 'active' || status === 'threshold_met'
  const inReservation = !hasMintedToken && (Boolean(reservationPool) || reservationLive)

  if (hasMintedToken || (socialProof && !inReservation && status !== 'none' && status !== 'inactive')) {
    const change = finite(spt?.circulatingSupplyChange24H) ?? 0
    return mintedLabel(change)
  }
  if (!inReservation) return null
  return reservationLabel(reservationPercent(spt ?? {}) ?? 0)
}

export async function fetchProfileShareMetric(wallet: string): Promise<string | null> {
  const endpoint = getGraphQLEndpointForNetwork('testnet')
  const query = `query ProfileShareSpt($address: MySoAddress!) {
    profile(address: $address) {
      socialProofTokenAddress
      reservationPoolAddress
      socialProofToken {
        tokenAddress
        isActive
        reservationPercentage
        totalReserved
        requiredThreshold
        reservationStatus
        circulatingSupplyChange24H
      }
    }
  }`
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { address: wallet } }),
      next: { revalidate: 60 },
    })
    if (!response.ok) return null
    const body = (await response.json()) as { data?: { profile?: Record<string, unknown> | null } }
    return shareSptMetricLabel(body.data?.profile ?? null)
  } catch {
    return null
  }
}
