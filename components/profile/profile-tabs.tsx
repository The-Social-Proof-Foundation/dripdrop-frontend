'use client'

import { useEffect, useId, useState, type ComponentType } from 'react'
import { motion } from 'framer-motion'
import { Ban, Bookmark, Hourglass, LayoutGrid, Wallet } from 'lucide-react'

import { JoinPlatformButton } from '@/components/join-platform-button'
import { ProfileHoldings } from '@/components/profile/profile-holdings'
import { ProfilePostsGrid } from '@/components/profile/profile-posts-grid'
import type { ProfilePostList } from '@/lib/dripdrop-api'
import { useNetwork } from '@/lib/network-context'
import { fetchPlatformMembership, type PlatformMembership } from '@/lib/platform-membership'
import { cn } from '@/lib/utils'

type TabId = Extract<ProfilePostList, 'posts' | 'bookmarks'> | 'holdings'

const TABS: { id: TabId; label: string; icon: ComponentType<{ className?: string }>; ownOnly?: boolean }[] = [
  { id: 'posts', label: 'Posts', icon: LayoutGrid },
  { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, ownOnly: true },
  { id: 'holdings', label: 'Holdings', icon: Wallet },
]

/**
 * Profile content under the header: an iOS-style icon segment switcher over the post grids
 * (posts, reposts, replies, and bookmarks on your own profile) and the Holdings tables.
 */
export function ProfileTabs({ wallet, isOwn }: { wallet: string; isOwn: boolean }) {
  const [tab, setTab] = useState<TabId>('posts')
  // Unique per instance so two switchers on a page never share the sliding pill.
  const pillId = useId()
  const { currentNetwork } = useNetwork()
  const [membership, setMembership] = useState<PlatformMembership | null>(null)

  useEffect(() => {
    let cancelled = false
    setMembership(null)
    fetchPlatformMembership(wallet, currentNetwork)
      .then((m) => !cancelled && setMembership(m))
      // Unknown: fall back to the post grids and their own empty states.
      .catch(() => !cancelled && setMembership('member'))
    return () => {
      cancelled = true
    }
  }, [wallet, currentNetwork])
  const tabs = TABS.filter((t) => {
    if (!isOwn && t.ownOnly) return false
    // No bookmarks until they've joined. Hidden while membership is still loading so the tab doesn't flash.
    if (t.id === 'bookmarks' && membership !== 'member' && membership !== 'banned') return false
    return true
  })
  const baseActive: TabId = tabs.some((t) => t.id === tab) ? tab : 'posts'

  const active = baseActive

  return (
    <section className="mx-auto w-full max-w-2xl">
      <div className="px-4">
        <div role="tablist" aria-label="Profile sections" className="mx-auto flex max-w-sm rounded-full bg-muted p-0.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active === t.id}
              aria-label={t.label}
              title={t.label}
              onClick={() => setTab(t.id)}
              className={cn(
                'relative flex h-7 flex-1 items-center justify-center rounded-full transition-colors duration-200',
                active === t.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {/* The pill slides from the old tab to the new one (shared layout animation). */}
              {active === t.id && (
                <motion.span
                  layoutId={pillId}
                  className="absolute inset-0 rounded-full bg-background shadow-sm dark:bg-foreground/15"
                  transition={{ type: 'spring', stiffness: 500, damping: 38, mass: 0.8 }}
                />
              )}
              <t.icon className="relative h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        {active === 'holdings' ? (
          <ProfileHoldings wallet={wallet} />
        ) : active === 'posts' && membership === null ? (
          // Hold the grid until membership is known so it never flashes for non-members.
          <div className="grid grid-cols-3 gap-[3px]" aria-busy>
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="aspect-[2/3] animate-pulse bg-muted" />
            ))}
          </div>
        ) : active === 'posts' && (membership === 'not_member' || membership === 'banned') ? (
          <MembershipNotice membership={membership} isOwn={isOwn} onJoined={() => setMembership('member')} />
        ) : (
          <ProfilePostsGrid wallet={wallet} list={active} isOwn={isOwn} />
        )}
      </div>
    </section>
  )
}


/** The Posts tab for a profile that can't post on DripDrop: not joined yet, or banned. */
function MembershipNotice({
  membership,
  isOwn,
  onJoined,
}: {
  membership: 'not_member' | 'banned'
  isOwn: boolean
  onJoined: () => void
}) {
  if (membership === 'banned') {
    return (
      <div className="flex flex-col items-center px-8 py-16 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1 text-sm font-semibold text-red-500">
          <Ban className="h-4 w-4" />
          Banned
        </span>
        <p className="mt-3 max-w-xs text-sm text-muted-foreground">
          {isOwn ? "You've been banned from DripDrop." : 'This account has been banned from DripDrop.'}
        </p>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <Hourglass className="h-9 w-9 text-muted-foreground" strokeWidth={1.75} />
      <p className="mt-3 text-base font-semibold text-foreground">
        {isOwn ? "You haven't joined DripDrop yet" : "Hasn't joined DripDrop yet"}
      </p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        {isOwn
          ? "Once you're admitted from the waitlist and join, your posts will show up here."
          : 'Their posts will show up here once they join DripDrop.'}
      </p>
      {isOwn && <JoinPlatformButton membership="not_member" onJoined={onJoined} className="mt-5" />}
    </div>
  )
}
