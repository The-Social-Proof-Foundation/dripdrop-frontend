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

const fill = { fill: '#fff' } as const

function HeartIcon() {
  return (
    <svg viewBox="0 0 256 256" width="30" height="30" aria-hidden="true">
      <path {...fill} d="M178,40c-20.65,0-38.73,8.88-50,23.89C116.73,48.88,98.65,40,78,40a62.07,62.07,0,0,0-62,62c0,70,103.79,126.66,108.21,129a8,8,0,0,0,7.58,0C136.21,228.66,240,172,240,102A62.07,62.07,0,0,0,178,40ZM128,214.8C109.74,204.16,32,155.69,32,102A46.06,46.06,0,0,1,78,56c19.45,0,35.78,10.36,42.6,27a8,8,0,0,0,14.8,0c6.82-16.67,23.15-27,42.6-27a46.06,46.06,0,0,1,46,46C224,155.61,146.24,204.15,128,214.8Z" />
    </svg>
  )
}
function ChatIcon() {
  return (
    <svg viewBox="0 0 256 256" width="30" height="30" aria-hidden="true">
      <path {...fill} d="M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6.54-.67L40,215.79,51.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Z" />
    </svg>
  )
}
function RepostIcon() {
  return (
    <svg viewBox="0 0 256 256" width="30" height="30" aria-hidden="true">
      <path {...fill} d="M224,48V96a8,8,0,0,1-8,8H168a8,8,0,0,1,0-16h28.69L182.06,73.37a79.56,79.56,0,0,0-56.13-23.43h-.45A79.52,79.52,0,0,0,69.59,72.71,8,8,0,0,1,58.41,61.27a96,96,0,0,1,135,.79L208,76.69V48a8,8,0,0,1,16,0ZM186.41,183.29a8,8,0,0,1,0,11.31A96,96,0,0,1,51.29,194L32,179.31V208a8,8,0,0,1-16,0V160a8,8,0,0,1,8-8H72a8,8,0,0,1,0,16H43.31l14.63,14.63A79.56,79.56,0,0,0,114.07,206h.45a79.52,79.52,0,0,0,55.9-22.94A8,8,0,0,1,186.41,183.29Z" />
    </svg>
  )
}
function SendIcon() {
  return (
    <svg viewBox="0 0 256 256" width="30" height="30" aria-hidden="true">
      <path {...fill} d="M227.32,28.68a16,16,0,0,0-15.66-4.08l-.15,0L19.57,82.84a16,16,0,0,0-2.49,29.8L102,154l41.3,84.87a15.86,15.86,0,0,0,14.44,9.13h0a15.85,15.85,0,0,0,14.6-9.72l0-.12,58.21-191.94,0-.15A16,16,0,0,0,227.32,28.68ZM157.27,212.27l-35.8-73.55,45.14-45.13a8,8,0,0,0-11.32-11.32L110.15,127.4,36.73,91.73,210.14,45.86Z" />
    </svg>
  )
}
function MoreIcon() {
  return (
    <svg viewBox="0 0 256 256" width="30" height="30" aria-hidden="true">
      <path {...fill} d="M140,128a12,12,0,1,1-12-12A12,12,0,0,1,140,128Zm88-12a12,12,0,1,0,12,12A12,12,0,0,0,228,116ZM28,116a12,12,0,1,0,12,12A12,12,0,0,0,28,116Z" />
    </svg>
  )
}
function TrendIcon() {
  return (
    <svg viewBox="0 0 256 256" width="28" height="28" aria-hidden="true">
      <path {...fill} d="M240,56v64a8,8,0,0,1-16,0V75.31l-82.34,82.35a8,8,0,0,1-11.32,0L96,123.31,29.66,189.66a8,8,0,0,1-11.32-11.32l72-72a8,8,0,0,1,11.32,0L136,140.69,212.69,64H168a8,8,0,0,1,0-16h64A8,8,0,0,1,240,56Z" />
    </svg>
  )
}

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
    <main className="relative min-h-[100dvh] bg-black">
      {preview.image ? (
        <img src={preview.image} alt="" className="h-[100dvh] w-full object-cover" />
      ) : null}
      <a
        href={href}
        aria-label="Play"
        className="absolute left-1/2 top-[42%] flex h-[84px] w-[84px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-white/20 shadow-lg backdrop-blur-xl"
      >
        <span className="ml-1 block h-0 w-0 border-y-[14px] border-l-[22px] border-y-transparent border-l-white drop-shadow" />
      </a>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-gradient-to-t from-black/55 via-black/20 to-transparent" />
      <OpenInDripDrop href={href} className="top-[calc(42%+58px)] bottom-auto" />
      <nav className="absolute bottom-6 right-1.5 z-10 flex w-14 flex-col items-center gap-3.5 text-white">
        {preview.metric ? (
          <RailItem href={href} label={preview.metric} icon={<TrendIcon />} />
        ) : null}
        <RailItem href={href} label={countLabel(preview.likeCount)} icon={<HeartIcon />} />
        <RailItem href={href} label={countLabel(preview.commentCount)} icon={<ChatIcon />} />
        <RailItem href={href} icon={<RepostIcon />} />
        <RailItem href={href} label={countLabel(preview.shareCount)} icon={<SendIcon />} />
        <RailItem href={href} icon={<MoreIcon />} />
      </nav>
      <a href={href} className="absolute bottom-6 left-3.5 right-[72px] z-10 text-[15px] font-normal text-white no-underline [text-shadow:0_1px_2px_rgba(0,0,0,0.75)]">
        <div className="flex gap-2 text-sm">
          {preview.handle ? <span>{preview.handle}</span> : null}
          {preview.postedLabel ? <span>{preview.postedLabel}</span> : null}
        </div>
        {preview.caption ? <p className="mt-1 text-[15px] leading-snug">{preview.caption}</p> : null}
      </a>
    </main>
  )
}
