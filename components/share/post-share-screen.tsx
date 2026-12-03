import type { ReactNode } from 'react'
import type { PostSharePreview } from '@/lib/post-share'
import { OpenInDripDrop } from '@/components/share/open-in-dripdrop'

function countLabel(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return ''
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`
  if (count >= 10_000) return `${(count / 1_000).toFixed(1)}k`
  return String(Math.floor(count))
}

function RailItem({ href, icon, label }: { href: string; icon: ReactNode; label?: string }) {
  return (
    <a href={href} className="flex flex-col items-center gap-0.5 text-white no-underline drop-shadow">
      {icon}
      {label ? <b className="text-[13px] font-semibold">{label}</b> : null}
    </a>
  )
}

const stroke = { fill: 'none', stroke: '#fff', strokeWidth: 1.8 } as const

export function PostShareScreen({ preview }: { preview: PostSharePreview | null }) {
  if (!preview) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-black px-4">
        <h1 className="text-xl font-semibold text-white">Post not found</h1>
      </main>
    )
  }

  const href = preview.deepLink
  return (
    <main className="relative min-h-dvh bg-black">
      {preview.image ? (
        <img src={preview.image} alt="" className="h-dvh w-full object-cover" />
      ) : null}
      <a
        href={href}
        aria-label="Play"
        className="absolute left-1/2 top-[46%] flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-white/30 backdrop-blur-lg"
      >
        <span className="ml-1 block h-0 w-0 border-y-[13px] border-l-[22px] border-y-transparent border-l-white" />
      </a>
      <nav className="absolute bottom-24 right-2.5 flex w-[52px] flex-col items-center gap-4 text-white">
        {preview.metric ? (
          <RailItem href={href} label={preview.metric} icon={<TrendIcon />} />
        ) : null}
        <RailItem href={href} label={countLabel(preview.likeCount)} icon={<HeartIcon />} />
        <RailItem href={href} label={countLabel(preview.commentCount)} icon={<ChatIcon />} />
        <RailItem href={href} icon={<RepostIcon />} />
        <RailItem href={href} label={countLabel(preview.shareCount)} icon={<SendIcon />} />
        <RailItem href={href} icon={<MoreIcon />} />
      </nav>
      <a href={href} className="absolute bottom-24 left-4 right-20 text-white no-underline drop-shadow">
        <div className="flex gap-2 text-sm">
          {preview.handle ? <span className="font-semibold">{preview.handle}</span> : null}
          {preview.postedLabel ? <span>{preview.postedLabel}</span> : null}
        </div>
        {preview.caption ? <p className="mt-1 text-[15px] leading-snug">{preview.caption}</p> : null}
      </a>
      <OpenInDripDrop href={href} />
    </main>
  )
}

function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <path {...stroke} d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" />
    </svg>
  )
}
function ChatIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <path {...stroke} d="M7 18.5 4.5 21V7.5A2.5 2.5 0 0 1 7 5h10a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 17 18H7z" />
    </svg>
  )
}
function RepostIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <path {...stroke} strokeLinecap="round" strokeLinejoin="round" d="M7 7h8.5L13 4.5M17 17H8.5L11 19.5" />
    </svg>
  )
}
function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <path {...stroke} strokeLinejoin="round" d="M4 11.5 20 4l-6.2 16-2.3-6.5z" />
    </svg>
  )
}
function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <circle cx="6" cy="12" r="1.5" fill="#fff" />
      <circle cx="12" cy="12" r="1.5" fill="#fff" />
      <circle cx="18" cy="12" r="1.5" fill="#fff" />
    </svg>
  )
}
function TrendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
      <path {...stroke} strokeLinecap="round" strokeLinejoin="round" d="M4 16l6-6 4 4 6-8M14 6h6v6" />
    </svg>
  )
}
