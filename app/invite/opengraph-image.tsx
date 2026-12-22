import { invitePreviewSize, renderInvitePreview } from '@/components/share/invite-preview-image'

export const size = invitePreviewSize
export const contentType = 'image/png'
export const alt = 'You’re invited to DripDrop'

export default function Image() {
  return renderInvitePreview(null)
}
