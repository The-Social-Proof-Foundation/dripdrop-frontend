const GROUP_ID = /^0x[a-fA-F0-9]{1,64}$/
const HANDLE = /^[A-Za-z0-9_.-]{1,64}$/

export type PublicGroupShare = {
  groupId: string
  name: string
  handle: string | null
  avatarUrl: string | null
  rules: string | null
  memberCount: number
  joinOpen: boolean
  shareUrl: string
  deepLink: string
  description: string
}

function relayerBase(): string | null {
  const raw = process.env.MESSAGING_RELAYER_URL || process.env.NEXT_PUBLIC_MESSAGING_RELAYER_URL || ''
  const base = raw.trim().replace(/\/$/, '')
  if (!base) return null
  return base.startsWith('http') ? base : `https://${base}`
}

/** `@handle`, `handle` or a group id, as it appears after `/chats/`. */
export function normalizeGroupRef(raw: string): string | null {
  let ref = raw.trim()
  try {
    ref = decodeURIComponent(ref)
  } catch {
    return null
  }
  if (ref.startsWith('@')) ref = ref.slice(1)
  if (GROUP_ID.test(ref)) return ref.toLowerCase()
  return HANDLE.test(ref) ? ref : null
}

/** Cloudflare Images: swap the small avatar variant for the full-size one. */
export function largeGroupImage(url: string | null): string | null {
  if (!url) return null
  return url.replace(/\/(avataricon|thumbnail)$/, '/public')
}

export function memberLabel(count: number): string {
  return count === 1 ? '1 member' : `${count.toLocaleString('en-US')} members`
}

export async function loadPublicGroupShare(rawRef: string): Promise<PublicGroupShare | null> {
  const ref = normalizeGroupRef(rawRef)
  const base = relayerBase()
  if (!ref || !base) return null
  const path = ref.startsWith('0x')
    ? `/v1/public-groups/${ref}`
    : `/v1/public-groups/by-handle/${encodeURIComponent(ref)}`
  try {
    const response = await fetch(`${base}${path}`, { next: { revalidate: 60 } })
    if (!response.ok) return null
    const data = (await response.json()) as Record<string, unknown>
    if (data.taken_down === true) return null
    const groupId = typeof data.group_id === 'string' ? data.group_id : ''
    const name = typeof data.name === 'string' ? data.name.trim() : ''
    if (!groupId || !name) return null
    const handle = typeof data.handle === 'string' && data.handle.trim() ? data.handle.trim() : null
    const avatar = typeof data.avatar_url === 'string' && data.avatar_url.startsWith('https://') ? data.avatar_url : null
    const rules = typeof data.rules === 'string' && data.rules.trim() ? data.rules.trim() : null
    const memberCount = Number(data.member_count)
    const count = Number.isFinite(memberCount) ? memberCount : 0
    const slug = handle ? `@${handle}` : groupId
    return {
      groupId,
      name,
      handle,
      avatarUrl: avatar,
      rules,
      memberCount: count,
      joinOpen: data.join_open !== false,
      shareUrl: `https://dripdrop.social/chats/${slug}`,
      deepLink: `dripdrop://chats/${slug}`,
      description: [handle ? `@${handle}` : null, memberLabel(count), 'Public group chat on DripDrop']
        .filter(Boolean)
        .join(' · '),
    }
  } catch {
    return null
  }
}
