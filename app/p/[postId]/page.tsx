import type { Metadata } from 'next'
import { PostShareScreen } from '@/components/share/post-share-screen'
import { loadPostShare } from '@/lib/post-share'

function shareMetadata(preview: Awaited<ReturnType<typeof loadPostShare>>): Metadata {
  if (!preview) return { title: 'Post · DripDrop' }
  const image = preview.image
  return {
    title: preview.title,
    description: preview.description,
    openGraph: {
      title: preview.title,
      description: preview.description,
      url: preview.shareUrl,
      siteName: 'DripDrop',
      type: 'website',
      images: image ? [{ url: image, alt: preview.title }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: preview.title,
      description: preview.description,
      images: image ? [image] : undefined,
    },
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ postId: string }>
}): Promise<Metadata> {
  const { postId } = await params
  return shareMetadata(await loadPostShare(postId))
}

export default async function PostSharePage({
  params,
}: {
  params: Promise<{ postId: string }>
}) {
  const { postId } = await params
  return <PostShareScreen preview={await loadPostShare(postId)} />
}
