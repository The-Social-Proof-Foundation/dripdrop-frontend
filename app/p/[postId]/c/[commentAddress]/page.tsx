import type { Metadata } from 'next'
import { PostShareScreen } from '@/components/share/post-share-screen'
import { loadPostShare } from '@/lib/post-share'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ postId: string; commentAddress: string }>
}): Promise<Metadata> {
  const { postId, commentAddress } = await params
  const preview = await loadPostShare(postId, commentAddress)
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

export default async function CommentSharePage({
  params,
}: {
  params: Promise<{ postId: string; commentAddress: string }>
}) {
  const { postId, commentAddress } = await params
  return <PostShareScreen preview={await loadPostShare(postId, commentAddress)} />
}
