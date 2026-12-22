import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { InviteScreen } from '@/components/share/invite-screen'
import { inviteMetadata, loadInviter, normalizeInviteUsername } from '@/lib/invite-share'

type Props = { params: Promise<{ username: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  return inviteMetadata(await loadInviter(username), `/invite/${username}`)
}

/** Where app invite links land when DripDrop isn't installed (`/invite/{username}`). */
export default async function UserInvitePage({ params }: Props) {
  const username = normalizeInviteUsername((await params).username)
  if (!username) notFound()
  return <InviteScreen deepLink={`dripdrop://invite/${username}`} referral={`@${username}`} />
}
