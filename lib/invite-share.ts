import type { Metadata } from 'next'
import { resolveProfileFromSlug } from '@/lib/profile-utils'
import { largeGroupImage } from '@/lib/public-group-share'

export type Inviter = { username: string; name: string; avatarUrl: string | null }

/** Preview crawlers give up after a few seconds, so a slow lookup falls back to the generic card. */
const LOOKUP_TIMEOUT_MS = 2500

/** Username from the `/invite/{username}` segment, without `@`; null when malformed. */
export function normalizeInviteUsername(raw: string): string | null {
  try {
    const username = decodeURIComponent(raw).trim().replace(/^@/, '')
    return /^[A-Za-z0-9_.]{1,50}$/.test(username) ? username : null
  } catch {
    return null
  }
}

export async function loadInviter(rawUsername: string): Promise<Inviter | null> {
  const username = normalizeInviteUsername(rawUsername)
  if (!username) return null
  const lookup = resolveProfileFromSlug(username).catch(() => null)
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), LOOKUP_TIMEOUT_MS))
  const profile = await Promise.race([lookup, timeout])
  if (!profile) return null
  return {
    username,
    name: profile.display_name?.trim() || `@${username}`,
    avatarUrl: profile.profile_photo?.startsWith('https://') ? largeGroupImage(profile.profile_photo) : null,
  }
}

/** The preview image comes from the `opengraph-image` file next to each invite page. */
export function inviteMetadata(inviter: Inviter | null, path: string): Metadata {
  const title = inviter ? `${inviter.name} invited you to DripDrop` : 'You’re invited to DripDrop'
  const description = inviter
    ? `Join @${inviter.username} on DripDrop. Tap to get the app.`
    : 'Tap to get the app and join your friends.'
  return {
    title,
    description,
    openGraph: { title, description, url: path, siteName: 'DripDrop', type: 'website' },
    twitter: { card: 'summary_large_image', title, description },
  }
}
