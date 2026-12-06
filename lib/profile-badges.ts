/**
 * Profile badges, as the DripDrop iOS client shows them (Models/SelectedProfileBadge.swift,
 * Services/Profile/ProfileBadgeService.swift):
 * - beside the name: the profile's selected on-chain badge. DripDrop badges (Creator Partner,
 *   Founding Contributor) are drawn as a gradient seal; others use their HTTPS icon.
 * - in the links row: the verified X handle, unless the owner hid it on DripDrop
 *   (`GET /user/:wallet/profile-display`).
 */

import gql from 'graphql-tag'
import { createMySoGraphQLClient } from '@/lib/myso-graphql-client'
import { getCurrentNetwork, type NetworkType } from '@/lib/network-utils'

export type ProfileBadge = {
  badgeId: string
  badgeName: string
  badgeType: number
  badgeIconUrl: string | null
  badgeDescription: string | null
  badgeKind: string | null
}

/** DripDrop-issued badges the client draws itself. Values are the on-chain badge names. */
export type DripDropBadge = 'creator_partner' | 'founding_contributor'

type SealColors = { from: string; to: string }

export const DRIPDROP_BADGES: Record<
  DripDropBadge,
  { title: string; priority: number; light: SealColors; dark: SealColors }
> = {
  // Colour sets: ios Assets.xcassets badgeCreatorPartner / badgeCreatorPartnerEnd.
  creator_partner: {
    title: 'Creator Partner',
    priority: 0,
    light: { from: '#FACC15', to: '#EA7600' },
    dark: { from: '#FFEA55', to: '#FF9500' },
  },
  // badgeFoundingContributor / badgeFoundingContributorEnd.
  founding_contributor: {
    title: 'Founding Contributor',
    priority: 1,
    light: { from: '#9835EB', to: '#2938DC' },
    dark: { from: '#B052FF', to: '#3945F5' },
  },
}

const VERIFIED_X_BADGE_NAME = 'verified_x_account'
const VERIFIED_TIKTOK_BADGE_NAME = 'verified_tiktok_account'
const ECOSYSTEM_PREFIX = 'ecosystem_badge_'

export function dripDropBadgeOf(badge: Pick<ProfileBadge, 'badgeId' | 'badgeName'>): DripDropBadge | null {
  const name = badge.badgeName.trim().toLowerCase()
  const id = badge.badgeId.toLowerCase()
  for (const key of Object.keys(DRIPDROP_BADGES) as DripDropBadge[]) {
    if (name === key || id.endsWith(`_${key}`)) return key
  }
  return null
}

export function isVerifiedXBadge(badge: Pick<ProfileBadge, 'badgeId' | 'badgeName'>): boolean {
  return (
    badge.badgeName.toLowerCase() === VERIFIED_X_BADGE_NAME ||
    badge.badgeId.toLowerCase().endsWith(VERIFIED_X_BADGE_NAME)
  )
}

export function isVerifiedTikTokBadge(badge: Pick<ProfileBadge, 'badgeId' | 'badgeName'>): boolean {
  return (
    badge.badgeName.toLowerCase() === VERIFIED_TIKTOK_BADGE_NAME ||
    badge.badgeId.toLowerCase().endsWith(VERIFIED_TIKTOK_BADGE_NAME)
  )
}

/** Only HTTPS icons are drawn; never fall back to the media URL. */
export function badgeIconHref(badge: ProfileBadge): string | null {
  const raw = badge.badgeIconUrl?.trim() ?? ''
  if (!raw) return null
  if (raw.startsWith('//')) return `https:${raw}`
  return raw.toLowerCase().startsWith('https://') ? raw : null
}

export function badgeTitle(badge: ProfileBadge): string {
  const dripDrop = dripDropBadgeOf(badge)
  if (dripDrop) return DRIPDROP_BADGES[dripDrop].title
  if (isVerifiedXBadge(badge)) return 'Verified on X'
  if (isVerifiedTikTokBadge(badge)) return 'Verified on TikTok'
  return badge.badgeName
}

function isRenderable(badge: ProfileBadge): boolean {
  if (dripDropBadgeOf(badge)) return true
  return Boolean(badgeIconHref(badge)) && Boolean(badge.badgeName.trim())
}

const WALLET_BADGES = gql`
  query WalletBadges($address: MySoAddress!) {
    wallet(address: $address) {
      xUsername
      selectedBadge {
        badgeId
        badgeName
        badgeType
        badgeIconUrl
      }
      selectedEcosystemBadge {
        badgeId
        badgeName
        badgeType
        badgeIconUrl
      }
      badges(limit: 50) {
        badgeId
        badgeName
        badgeType
        badgeIconUrl
        badgeDescription
        badgeKind
      }
    }
  }
`

type RawBadge = Partial<Record<keyof ProfileBadge, unknown>> | null | undefined

function toBadge(raw: RawBadge): ProfileBadge | null {
  if (!raw || typeof raw.badgeId !== 'string' || typeof raw.badgeName !== 'string') return null
  const type = Number(raw.badgeType)
  return {
    badgeId: raw.badgeId,
    badgeName: raw.badgeName,
    badgeType: Number.isFinite(type) ? type : 0,
    badgeIconUrl: typeof raw.badgeIconUrl === 'string' ? raw.badgeIconUrl : null,
    badgeDescription: typeof raw.badgeDescription === 'string' ? raw.badgeDescription : null,
    badgeKind: typeof raw.badgeKind === 'string' ? raw.badgeKind : null,
  }
}

export type ProfileBadgeDisplay = {
  /** Badge beside the name. */
  nameBadge: ProfileBadge | null
  /** Verified X handle without `@`, for the links row. */
  xHandle: string | null
}

export const EMPTY_PROFILE_BADGES: ProfileBadgeDisplay = { nameBadge: null, xHandle: null }

async function fetchHiddenBadgeIds(wallet: string): Promise<string[]> {
  try {
    const res = await fetch(`/api/backend/user/${encodeURIComponent(wallet)}/profile-display`, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return []
    const body = (await res.json()) as { hiddenBadgeIds?: unknown }
    return Array.isArray(body.hiddenBadgeIds)
      ? body.hiddenBadgeIds.filter((id): id is string => typeof id === 'string')
      : []
  } catch {
    return []
  }
}

function sameId(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase()
}

/**
 * The badge beside the name and the X handle for `wallet`. The name badge is the selected badge
 * (platform ledger, then ecosystem). With nothing selected, a DripDrop badge the wallet holds on
 * chain is shown (Creator Partner before Founding Contributor, as iOS picks a default).
 */
export async function fetchProfileBadges(
  wallet: string,
  network: NetworkType = getCurrentNetwork(),
): Promise<ProfileBadgeDisplay> {
  const address = wallet.trim()
  if (!/^0x[0-9a-fA-F]{64}$/.test(address)) return EMPTY_PROFILE_BADGES

  const [result, hidden] = await Promise.all([
    createMySoGraphQLClient(network)
      .query({ query: WALLET_BADGES, variables: { address } })
      .catch(() => null),
    fetchHiddenBadgeIds(address),
  ])
  const data = (result?.data as { wallet?: Record<string, unknown> | null } | undefined)?.wallet
  if (!data) return EMPTY_PROFILE_BADGES

  const owned = (Array.isArray(data.badges) ? data.badges : []).map((b) => toBadge(b as RawBadge)).filter(
    (b): b is ProfileBadge => b !== null,
  )
  const selected = [toBadge(data.selectedBadge as RawBadge), toBadge(data.selectedEcosystemBadge as RawBadge)]
    .filter((b): b is ProfileBadge => b !== null && isRenderable(b) && !isVerifiedXBadge(b))

  const heldDripDrop = owned
    .filter((b) => dripDropBadgeOf(b) !== null)
    .sort((a, b) => DRIPDROP_BADGES[dripDropBadgeOf(a)!].priority - DRIPDROP_BADGES[dripDropBadgeOf(b)!].priority)

  // The X badge is shown as the X link; its visibility is the owner's DripDrop display choice.
  const rawHandle = typeof data.xUsername === 'string' ? data.xUsername.trim().replace(/^@+/, '') : ''
  const xHidden = hidden.some((id) => sameId(id, `${ECOSYSTEM_PREFIX}${VERIFIED_X_BADGE_NAME}`)) ||
    owned.some((b) => isVerifiedXBadge(b) && hidden.some((id) => sameId(id, b.badgeId)))

  return {
    nameBadge: selected[0] ?? heldDripDrop[0] ?? null,
    xHandle: rawHandle && !xHidden ? rawHandle : null,
  }
}
