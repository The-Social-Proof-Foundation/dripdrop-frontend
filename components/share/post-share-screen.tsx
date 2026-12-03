import type { PostSharePreview } from '@/lib/post-share'

export function PostShareScreen({ preview }: { preview: PostSharePreview | null }) {
  if (!preview) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4">
        <h1 className="text-xl font-semibold text-foreground">Post not found</h1>
      </main>
    )
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center gap-4 bg-background px-5 py-10">
      <h1 className="text-center text-xl font-semibold text-foreground">{preview.title}</h1>
      <p className="text-center text-sm text-muted-foreground">{preview.description}</p>
      {preview.image ? (
        <img
          src={preview.image}
          alt=""
          className="aspect-[9/16] w-full rounded-2xl object-cover"
        />
      ) : null}
      <a
        href={preview.deepLink}
        className="mt-2 inline-flex rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-background"
      >
        Open in DripDrop
      </a>
    </main>
  )
}
