import { invitePreviewSize, renderInvitePreview } from '@/components/share/invite-preview-image'
import { loadInviter } from '@/lib/invite-share'

export const size = invitePreviewSize
export const contentType = 'image/png'
export const alt = 'You’re invited to DripDrop'

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  return renderInvitePreview(await loadInviter((await params).username))
}
