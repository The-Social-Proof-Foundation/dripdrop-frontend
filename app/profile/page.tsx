import type { Metadata } from 'next'
import { ProfilePageClient } from '@/components/profile/profile-page-client'
import { dripdropPlatformAddress } from '@/lib/dripdrop-platform'
import { fetchProfileShareMetric } from '@/lib/share-spt-metric'
import { SOCIAL_INDEX_API } from '@/lib/profile-utils'

const WALLET = /^0x[a-fA-F0-9]{64}$/

type SharePreview = {
  name: string | null
  username: string | null
  bio: string | null
  image: string | null
  sptMetric: string | null
}

function absoluteImage(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed
  return null
}

function fullName(data: Record<string, unknown>): string | null {
  const full = data.display_name ?? data.displayName ?? data.fullName
  if (typeof full === 'string' && full.trim()) return full.trim()
  return null
}

function handle(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const username = value.trim().replace(/^@/, '')
  return username ? `@${username}` : null
}

function previewTitle(preview: SharePreview | null): string {
  const name = preview?.name ?? ''
  const username = preview?.username ?? ''
  const metric = preview?.sptMetric ?? ''
  const identity = [name, username].filter(Boolean).join(metric ? ' ' : ' | ')
  return [identity, metric].filter(Boolean).join(' | ') || 'DripDrop'
}

async function indexerPreview(wallet: string): Promise<SharePreview | null> {
  const platform = encodeURIComponent(dripdropPlatformAddress('testnet'))
  const urls = [
    `${SOCIAL_INDEX_API}/profiles/address/${wallet}`,
    `${SOCIAL_INDEX_API}/profiles/address/${wallet}?platform_id=${platform}`,
  ]
  for (const url of urls) {
    try {
      const response = await fetch(url, { next: { revalidate: 60 } })
      if (!response.ok) continue
      const data = (await response.json()) as Record<string, unknown>
      if (!data || typeof data !== 'object' || data.error) continue
      const name = fullName(data)
      const username = handle(data.username)
      const image = absoluteImage(data.profile_photo ?? data.profilePhoto)
      if (!name && !username && !image) continue
      const bio = typeof data.bio === 'string' ? data.bio.trim() : ''
      return { name, username, bio: bio || null, image, sptMetric: null }
    } catch {
      continue
    }
  }
  return null
}

async function apiPreview(wallet: string): Promise<SharePreview | null> {
  const base = (process.env.DRIPDROP_API_URL || process.env.NEXT_PUBLIC_DRIPDROP_API_URL || '').replace(
    /\/$/,
    '',
  )
  if (!base) return null
  try {
    const response = await fetch(
      `${base}/profile?walletAddress=${encodeURIComponent(wallet)}&format=json`,
      { next: { revalidate: 60 } },
    )
    if (!response.ok) return null
    const data = (await response.json()) as Record<string, unknown>
    const name = fullName(data)
    const username = handle(data.username)
    const image = absoluteImage(data.previewImage)
    const bio = typeof data.bio === 'string' ? data.bio.trim() : ''
    const metric = typeof data.sptMetric === 'string' ? data.sptMetric.trim() : ''
    if (!name && !username && !image && !metric) return null
    return { name, username, bio: bio || null, image, sptMetric: metric || null }
  } catch {
    return null
  }
}

async function loadPreview(wallet: string): Promise<SharePreview | null> {
  const [fromIndexer, fromApi, sptMetric] = await Promise.all([
    indexerPreview(wallet),
    apiPreview(wallet),
    fetchProfileShareMetric(wallet),
  ])
  if (!fromIndexer && !fromApi) return null
  return {
    name: fromIndexer?.name ?? fromApi?.name ?? null,
    username: fromIndexer?.username ?? fromApi?.username ?? null,
    bio: fromIndexer?.bio ?? fromApi?.bio ?? null,
    image: fromIndexer?.image ?? fromApi?.image ?? null,
    sptMetric: sptMetric ?? fromApi?.sptMetric ?? null,
  }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ walletAddress?: string }>
}): Promise<Metadata> {
  const wallet = (await searchParams).walletAddress?.trim().toLowerCase() ?? ''
  if (!WALLET.test(wallet)) {
    return { title: 'Profile · DripDrop' }
  }
  const preview = await loadPreview(wallet)
  const title = previewTitle(preview)
  const description = preview?.bio || title
  const image = preview?.image
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `https://dripdrop.social/profile?walletAddress=${wallet}`,
      type: 'website',
      images: image ? [{ url: image, alt: title }] : undefined,
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: image ? [image] : undefined,
    },
  }
}

export default async function ProfileSharePage({
  searchParams,
}: {
  searchParams: Promise<{ walletAddress?: string }>
}) {
  const wallet = (await searchParams).walletAddress?.trim() ?? ''
  if (!WALLET.test(wallet)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <h1 className="text-xl font-semibold text-foreground">Profile not found</h1>
      </main>
    )
  }
  return <ProfilePageClient profileSlug={wallet} />
}
