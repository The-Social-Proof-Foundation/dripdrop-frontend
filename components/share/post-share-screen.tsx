import type { PostSharePreview } from '@/lib/post-share'
import { OpenInDripDrop } from '@/components/share/open-in-dripdrop'

export function PostShareScreen({ preview }: { preview: PostSharePreview | null }) {
  if (!preview) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black px-4">
        <h1 className="text-xl font-semibold text-white">Post not found</h1>
      </main>
    )
  }

  return (
    <main className="relative min-h-dvh bg-black">
      {preview.image ? (
        <img src={preview.image} alt="" className="h-dvh w-full object-cover" />
      ) : null}
      <OpenInDripDrop href={preview.deepLink} />
    </main>
  )
}
