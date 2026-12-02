'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Bookmark, Heart, LayoutGrid, Play, Repeat2, Reply } from 'lucide-react'

import { fetchProfilePosts, type ProfileGridPost, type ProfilePostList } from '@/lib/dripdrop-api'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 24

const EMPTY_COPY: Record<ProfilePostList, { icon: typeof LayoutGrid; title: string; own: string; other: string }> = {
  posts: { icon: LayoutGrid, title: 'No posts yet', own: 'Posts you share will show up here.', other: 'Posts they share will show up here.' },
  reposts: { icon: Repeat2, title: 'No reposts yet', own: 'Posts you repost will show up here.', other: 'Posts they repost will show up here.' },
  replies: { icon: Reply, title: 'No replies yet', own: 'Video replies you post will show up here.', other: 'Video replies they post will show up here.' },
  bookmarks: { icon: Bookmark, title: 'No bookmarks yet', own: 'Posts you save will show up here.', other: '' },
}

/** 1.2K-style counts, as the iOS tiles show loops. */
function compactCount(n: number): string {
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}

/**
 * A profile's DripDrop posts as a 3-column grid of 2:3 preview stills with the loop count, like the
 * iOS profile. Loads the next page as the end of the grid scrolls into view.
 */
export function ProfilePostsGrid({ wallet, list, isOwn }: { wallet: string; list: ProfilePostList; isOwn: boolean }) {
  const [posts, setPosts] = useState<ProfileGridPost[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const inFlight = useRef<AbortController | null>(null)

  const load = useCallback(
    async (next: number) => {
      inFlight.current?.abort()
      const controller = new AbortController()
      inFlight.current = controller
      setLoading(true)
      setError(null)
      try {
        const res = await fetchProfilePosts(list, wallet, next, PAGE_SIZE, controller.signal)
        if (controller.signal.aborted) return
        const incoming = res.posts ?? []
        setPosts((prev) => (next === 1 ? incoming : [...prev, ...incoming]))
        setPage(next)
        setHasMore(Boolean(res.pagination?.hasNextPage))
      } catch (err) {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Could not load posts.')
        setHasMore(false)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    },
    [list, wallet],
  )

  // New profile or tab: start over.
  useEffect(() => {
    setPosts([])
    setPage(0)
    setHasMore(true)
    void load(1)
    return () => inFlight.current?.abort()
  }, [load])

  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore || loading || page === 0) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void load(page + 1)
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loading, page, load])

  if (page === 0 && loading) {
    return (
      <div className="grid grid-cols-3 gap-[3px]" aria-busy>
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="aspect-[2/3] animate-pulse bg-muted" />
        ))}
      </div>
    )
  }

  if (posts.length === 0) {
    const copy = EMPTY_COPY[list]
    return (
      <div className="flex flex-col items-center px-8 py-16 text-center">
        <copy.icon className="h-9 w-9 text-muted-foreground" strokeWidth={1.75} />
        <p className="mt-3 text-base font-semibold text-foreground">{error ? "Couldn't load posts" : copy.title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{error ?? (isOwn ? copy.own : copy.other)}</p>
      </div>
    )
  }

  return (
    <div>
      <div className="grid grid-cols-3 gap-[3px]">
        {posts.map((post) => (
          <PostTile key={post.postAddress} post={post} />
        ))}
      </div>
      {hasMore && (
        <div ref={sentinel} className="grid grid-cols-3 gap-[3px] pt-[3px]">
          {loading && Array.from({ length: 3 }, (_, i) => <div key={i} className="aspect-[2/3] animate-pulse bg-muted" />)}
        </div>
      )}
    </div>
  )
}

function PostTile({ post }: { post: ProfileGridPost }) {
  const [failed, setFailed] = useState(false)
  const image = !failed ? post.previewImage?.trim() || null : null
  const isRepost = post.postType === 'repost'
  const isReply = post.postType === 'quote_repost' || post.postType === 'reply'
  const body = (
    <>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote CDN stills of any host
        <img
          src={image}
          alt={post.description?.trim() || ''}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="h-full w-full bg-gradient-to-br from-muted to-muted/40" />
      )}
      {/* Bottom fade so the loop count stays readable on bright stills. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/5 bg-gradient-to-t from-black/45 to-transparent" />
      <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-xs font-semibold text-white drop-shadow">
        <Play className="h-3 w-3 fill-white" />
        {compactCount(post.loopCount ?? 0)}
      </span>
      <span className="absolute bottom-1.5 right-1.5 flex flex-col items-end gap-1 text-white drop-shadow">
        {post.hasLiked && <Heart className="h-3.5 w-3.5 fill-red-500 text-red-500" />}
        {post.hasBookmarked && <Bookmark className="h-3.5 w-3.5 fill-white" />}
        {isRepost && <Repeat2 className="h-3.5 w-3.5" />}
        {isReply && <Reply className="h-3.5 w-3.5" />}
      </span>
    </>
  )
  const tile = cn('group relative block aspect-[2/3] overflow-hidden bg-muted')
  return post.shareUrl ? (
    <a href={post.shareUrl} target="_blank" rel="noopener noreferrer" className={tile}>
      {body}
    </a>
  ) : (
    <div className={tile}>{body}</div>
  )
}
