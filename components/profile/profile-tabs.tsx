'use client'

import { useEffect, useId, useState, type ComponentType } from 'react'
import { motion } from 'framer-motion'
import { Bookmark, LayoutGrid, Repeat2, Reply, Wallet } from 'lucide-react'

import { ProfileHoldings } from '@/components/profile/profile-holdings'
import { ProfilePostsGrid } from '@/components/profile/profile-posts-grid'
import type { ProfilePostList } from '@/lib/dripdrop-api'
import { useNetwork } from '@/lib/network-context'
import { fetchPlatformMembership, type PlatformMembership } from '@/lib/platform-membership'
import { cn } from '@/lib/utils'

type TabId = ProfilePostList | 'holdings'

const TABS: { id: TabId; label: string; icon: ComponentType<{ className?: string }>; ownOnly?: boolean }[] = [
  { id: 'posts', label: 'Posts', icon: LayoutGrid },
  { id: 'reposts', label: 'Reposts', icon: Repeat2 },
  { id: 'replies', label: 'Replies', icon: Reply },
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
  const tabs = TABS.filter((t) => isOwn || !t.ownOnly)
  const baseActive: TabId = tabs.some((t) => t.id === tab) ? tab : 'posts'

  // Not joined (or banned): no DripDrop posts exist, so the post tabs are disabled and Holdings
  // is the one open tab. While membership loads, everything stays enabled.
  const joined = membership !== 'not_member' && membership !== 'banned'
  const isDisabled = (id: TabId) => !joined && id !== 'holdings'
  const active = isDisabled(baseActive) ? 'holdings' : baseActive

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
              disabled={isDisabled(t.id)}
              onClick={() => setTab(t.id)}
              className={cn(
                'relative flex h-7 flex-1 items-center justify-center rounded-full transition-colors duration-200',
                active === t.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                'disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:text-muted-foreground',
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
        ) : membership === null ? (
          // Hold the grid until membership is known so it never flashes for non-members.
          <div className="grid grid-cols-3 gap-[3px]" aria-busy>
            {Array.from({ length: 9 }, (_, i) => (
              <div key={i} className="aspect-[2/3] animate-pulse bg-muted" />
            ))}
          </div>
        ) : (
          <ProfilePostsGrid wallet={wallet} list={active} isOwn={isOwn} />
        )}
      </div>
    </section>
  )
}

