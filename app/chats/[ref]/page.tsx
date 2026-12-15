import type { Metadata } from 'next'
import { PublicGroupShareScreen } from '@/components/share/public-group-share-screen'
import { loadPublicGroupShare } from '@/lib/public-group-share'

type Props = { params: Promise<{ ref: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { ref } = await params
  const group = await loadPublicGroupShare(ref)
  if (!group) return { title: 'Group chat · DripDrop' }
  const title = `${group.name} · DripDrop`
  return {
    title,
    description: group.description,
    openGraph: {
      title: group.name,
      description: group.description,
      url: group.shareUrl,
      siteName: 'DripDrop',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: group.name,
      description: group.description,
    },
  }
}

export default async function PublicGroupSharePage({ params }: Props) {
  const { ref } = await params
  return <PublicGroupShareScreen group={await loadPublicGroupShare(ref)} />
}
