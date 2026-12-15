import { notFound, permanentRedirect } from 'next/navigation'
import { normalizeGroupRef } from '@/lib/public-group-share'

export default async function LegacyGroupLink({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params
  const normalized = normalizeGroupRef(ref)
  if (!normalized) notFound()
  permanentRedirect(`/chats/${normalized.startsWith('0x') ? normalized : `@${normalized}`}`)
}
