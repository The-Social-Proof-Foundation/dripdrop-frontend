import type { Metadata } from 'next'
import { InviteScreen } from '@/components/share/invite-screen'

type Props = { searchParams: Promise<{ ref?: string | string[] }> }

const title = 'Join me on DripDrop'
const description = 'You were invited to DripDrop. Get the app to join.'
const image = 'https://dripdrop.social/dripdrop-cover.jpg'

export const metadata: Metadata = {
  title: 'You’re invited · DripDrop',
  description,
  openGraph: {
    title,
    description,
    url: 'https://dripdrop.social/invite',
    siteName: 'DripDrop',
    type: 'website',
    images: [{ url: image, alt: 'DripDrop' }],
  },
  twitter: { card: 'summary_large_image', title, description, images: [image] },
}

/** Where app invite links land when DripDrop isn't installed (`/invite?ref={wallet or referral code}`). */
export default async function InvitePage({ searchParams }: Props) {
  const { ref } = await searchParams
  const code = typeof ref === 'string' && /^\w{1,66}$/.test(ref) ? ref : null
  return <InviteScreen deepLink={code ? `dripdrop://invite?ref=${code}` : 'dripdrop://invite'} />
}
