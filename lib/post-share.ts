const POST_ID = /^0x[a-fA-F0-9]{64}$/

export type PostSharePreview = {
  title: string
  description: string
  image: string | null
  deepLink: string
  shareUrl: string
}

function apiBase(): string | null {
  const raw = process.env.DRIPDROP_API_URL || process.env.NEXT_PUBLIC_DRIPDROP_API_URL || ''
  const base = raw.replace(/\/$/, '')
  return base || null
}

function absoluteImage(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed
  return null
}

function authorName(user: Record<string, unknown> | null): string {
  const full = user?.fullName
  if (typeof full === 'string' && full.trim()) return full.trim()
  const username = user?.username
  if (typeof username === 'string' && username.trim()) {
    return `@${username.trim().replace(/^@/, '')}`
  }
  return 'DripDrop'
}

export function isSharePostId(value: string): boolean {
  return POST_ID.test(value.trim())
}

export async function loadPostShare(
  postIdRaw: string,
  commentAddress?: string | null,
): Promise<PostSharePreview | null> {
  const postId = postIdRaw.trim().toLowerCase()
  if (!isSharePostId(postId)) return null
  const base = apiBase()
  if (!base) return null

  const comment = commentAddress?.trim() || ''
  const path = comment
    ? `/p/${postId}/c/${encodeURIComponent(comment)}`
    : `/p/${postId}`
  try {
    const response = await fetch(`${base}${path}?format=json`, { next: { revalidate: 60 } })
    if (!response.ok) return null
    const data = (await response.json()) as Record<string, unknown>
    const user =
      data.user && typeof data.user === 'object' ? (data.user as Record<string, unknown>) : null
    const name = authorName(user)
    const caption = typeof data.description === 'string' ? data.description.trim() : ''
    const metric = typeof data.sptMetric === 'string' ? data.sptMetric.trim() : ''
    const baseTitle = comment ? `Comment on ${name}'s post · DripDrop` : `${name} on DripDrop`
    const title = metric ? `${baseTitle} | ${metric}` : baseTitle
    const description =
      caption || (comment ? `Comment on ${name}'s post on DripDrop` : `Watch ${name} on DripDrop`)
    const shareUrl = `https://dripdrop.social${path}`
    const deepLink = comment
      ? `dripdrop://p/${postId}/c/${encodeURIComponent(comment)}`
      : `dripdrop://p/${postId}`
    return {
      title,
      description,
      image: absoluteImage(data.previewImage),
      deepLink,
      shareUrl,
    }
  } catch {
    return null
  }
}
