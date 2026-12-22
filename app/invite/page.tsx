import { InviteScreen } from '@/components/share/invite-screen'
import { inviteMetadata } from '@/lib/invite-share'

type Props = { searchParams: Promise<{ ref?: string | string[] }> }

export const metadata = inviteMetadata(null, '/invite')

/** Invite links without a username: `/invite?ref={wallet or referral code}`. */
export default async function InvitePage({ searchParams }: Props) {
  const { ref } = await searchParams
  const code = typeof ref === 'string' && /^\w{1,66}$/.test(ref) ? ref : null
  return (
    <InviteScreen deepLink={code ? `dripdrop://invite?ref=${code}` : 'dripdrop://invite'} referral={code} />
  )
}
