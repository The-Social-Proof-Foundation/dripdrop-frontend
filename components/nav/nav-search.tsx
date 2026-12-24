'use client'

/**
 * Nav people search, after mysocial-frontend's `SearchFormCompact` (desktop) and its mobile
 * search mode (site-header): a field that grows when engaged with ⌘K / `/` to focus it, arrow-key
 * navigation and Enter to open, recent searches while empty; on mobile a search button swaps the
 * nav for a full-width field. Results come from the DripDrop backend.
 */

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, History, Loader2, Search, X } from 'lucide-react'
import { useProfileBadges } from '@/hooks/useProfileBadges'
import { useMySocialProfile } from '@/hooks/useMySocialProfile'
import { getProfileReservationRing } from '@/lib/profile-graphql'
import { RESERVATION_MEDIA_AVATAR_PRESETS } from '@/components/ui/profile-reservation-identity/presets'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { LiquidGlassMaterial } from '@/components/nav/liquid-glass-capsule'
import { ReservationMediaAvatar } from '@/components/ui/profile-reservation-identity/reservation-media-avatar'
import { ProfileBadgeIcon } from '@/components/profile/profile-badge-icon'
import { useNavSearch, type NavSearchNotice } from '@/hooks/useNavSearch'
import type { SearchUser, SearchUserBadge } from '@/lib/dripdrop-api'
import { abbreviateAddress, getProfilePath } from '@/lib/profile-slug'
import type { ProfileBadge } from '@/lib/profile-badges'
import { cn } from '@/lib/utils'

/** Icon ⇄ field morph timing, shared by desktop and mobile. */
const MORPH = 'duration-150 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none'
const MORPH_MS = 150

const INPUT_CLASSES =
  'h-9 w-full rounded-full border border-border bg-card/80 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-colors duration-200 hover:bg-accent focus:bg-accent'

function toProfileBadge(badge: SearchUserBadge | null | undefined): ProfileBadge | null {
  if (!badge?.badgeId || !badge.badgeName) return null
  return {
    badgeId: badge.badgeId,
    badgeName: badge.badgeName,
    badgeType: Number(badge.badgeType) || 0,
    badgeIconUrl: badge.badgeIconUrl ?? null,
    badgeDescription: null,
    badgeKind: null,
  }
}

const NOTICE_COPY: Record<Exclude<NavSearchNotice, null>, string> = {
  signin: 'Sign in to search DripDrop.',
  waitlist: 'Search opens once you have early access.',
  error: "Search isn't available right now. Try again shortly.",
}

/** Shared state + keyboard handling for both the desktop and the mobile field. */
function useSearchController(focused: boolean, onPicked: () => void) {
  const router = useRouter()
  const search = useNavSearch(focused)
  const [selected, setSelected] = useState(-1)
  const { items, query } = search

  useEffect(() => setSelected(-1), [items, query])

  // Focused with a short query: always the recents panel (loading, list or empty), as on iOS.
  const hasResultsBody = search.items.length > 0 || search.loading || search.searched || search.notice !== null
  const open = focused && (search.showingRecent || hasResultsBody)

  const pick = useCallback(
    (user: SearchUser) => {
      search.remember(user)
      search.setQuery('')
      onPicked()
      router.push(getProfilePath(user.walletAddress, user))
    },
    [search, onPicked, router],
  )

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open || items.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected((i) => (i < items.length - 1 ? i + 1 : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((i) => (i > 0 ? i - 1 : items.length - 1))
    } else if (e.key === 'Enter' && selected >= 0) {
      e.preventDefault()
      pick(items[selected])
    }
  }

  return { search, selected, open, pick, onKeyDown }
}

function SearchDropdown({
  anchor,
  controller,
}: {
  anchor: ReactNode
  controller: ReturnType<typeof useSearchController>
}) {
  const { search, selected, open, pick } = controller
  return (
    <Popover open={open}>
      <PopoverAnchor asChild>{anchor}</PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={8}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        // Clicks land on rows; keep focus in the field so the list stays open.
        onMouseDown={(e) => e.preventDefault()}
        asChild
        className="z-50 w-[max(var(--radix-popover-trigger-width),18rem)] rounded-2xl border-0 bg-transparent p-0 font-space-grotesk shadow-none"
      >
        {/* Same glass as the profile dropdown. */}
        <LiquidGlassMaterial shape="card" radius="rounded-2xl" tintStrength="strong" className="rounded-2xl">
        {search.showingRecent ? (
          <RecentsPanel controller={controller} />
        ) : search.loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : search.notice ? (
          <p className="px-4 py-5 text-center text-xs text-muted-foreground">{NOTICE_COPY[search.notice]}</p>
        ) : search.items.length === 0 ? (
          <EmptyState
            icon={<Search className="h-4 w-4 text-muted-foreground" />}
            title="No results found"
            description="Try a name, @username or wallet address."
          />
        ) : (
          <div className="max-h-[400px] overflow-y-auto">
            <SectionHeader icon={<Search className="h-3 w-3 text-muted-foreground" />} title="People" />
            {search.items.map((user, i) => (
              <SearchRow key={user.walletAddress} user={user} selected={i === selected} onPick={() => pick(user)} />
            ))}
          </div>
        )}
        </LiquidGlassMaterial>
      </PopoverContent>
    </Popover>
  )
}

function SectionHeader({ icon, title, action }: { icon: ReactNode; title: string; action?: ReactNode }) {
  return (
    <div className="sticky top-0 z-10 flex min-h-6 items-center gap-1.5 border-b border-black/10 bg-white/40 px-3 py-0.5 backdrop-blur-md dark:border-white/10 dark:bg-black/20">
      {icon}
      <p className="text-[11px] leading-none tracking-wide text-muted-foreground">{title}</p>
      {action}
    </div>
  )
}

function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-6 text-center">
      {icon}
      <p className="text-sm text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  )
}

/** iOS `DiscoverFocusedSearchView`: Recents with a two-tap Clear, placeholders, empty state. */
function RecentsPanel({ controller }: { controller: ReturnType<typeof useSearchController> }) {
  const { search, selected, pick } = controller
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return
    const id = window.setTimeout(() => setConfirming(false), 3000)
    return () => window.clearTimeout(id)
  }, [confirming])

  if (search.recentLoading) {
    return (
      <div aria-busy>
        <SectionHeader icon={<History className="h-3 w-3 text-muted-foreground" />} title="Recents" />
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-2.5 border-b border-black/10 px-3 py-1.5 last:border-b-0 dark:border-white/10">
            <span className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-muted" />
            <span className="flex flex-1 flex-col gap-1.5">
              <span className="h-3 w-28 animate-pulse rounded bg-muted" />
              <span className="h-2.5 w-16 animate-pulse rounded bg-muted" />
            </span>
          </div>
        ))}
      </div>
    )
  }

  if (search.recentEmpty) {
    return (
      <EmptyState
        icon={<History className="h-4 w-4 text-muted-foreground" />}
        title="No Recent Searches"
        description="People you search for will show up here."
      />
    )
  }

  return (
    <div className="max-h-[400px] overflow-y-auto">
      <SectionHeader
        icon={<History className="h-3 w-3 text-muted-foreground" />}
        title="Recents"
        action={
          <button
            type="button"
            onClick={() => {
              if (!confirming) {
                setConfirming(true)
                return
              }
              setConfirming(false)
              search.clearRecent()
            }}
            className={cn(
              'ml-auto text-[11px] leading-none tracking-wide transition-colors',
              confirming ? 'text-red-500 hover:text-red-400' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {confirming ? 'Confirm clear' : 'Clear'}
          </button>
        }
      />
      {search.items.map((user, i) => (
        <SearchRow key={user.walletAddress} user={user} selected={i === selected} compact onPick={() => pick(user)} />
      ))}
      {search.recentHasMore && (
        <button
          type="button"
          onClick={search.loadMoreRecent}
          className="w-full border-t border-black/10 px-3 py-1.5 text-center text-[11px] leading-none text-muted-foreground transition-colors hover:bg-black/[0.05] hover:text-foreground dark:border-white/10 dark:hover:bg-white/10"
        >
          {search.recentLoadingMore ? 'Loading…' : 'View more'}
        </button>
      )}
    </div>
  )
}

function SearchRow({
  user,
  selected,
  compact = false,
  onPick,
}: {
  user: SearchUser
  selected: boolean
  compact?: boolean
  onPick: () => void
}) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  const name = user.fullName?.trim() || user.username?.trim() || abbreviateAddress(user.walletAddress, 6, 4)
  const secondary = user.username?.trim() ? `@${user.username.trim()}` : abbreviateAddress(user.walletAddress, 6, 4)
  // Search rows carry the badge; recent rows don't, so look it up on chain (cached per wallet).
  const resolved = useProfileBadges(user.selectedBadge === undefined ? user.walletAddress : null)
  const badge = user.selectedBadge === undefined ? resolved.nameBadge : toProfileBadge(user.selectedBadge)
  // SPT reservation ring, as on the profile page (cached per wallet by the GraphQL query).
  const { profile } = useMySocialProfile(user.walletAddress)
  const { showRing, ringPercent } = getProfileReservationRing(profile)

  return (
    <button
      ref={ref}
      type="button"
      onClick={onPick}
      className={cn(
        'group flex w-full items-center gap-2.5 border-b border-black/10 px-3 text-left transition-colors last:border-b-0 dark:border-white/10',
        compact ? 'py-1.5' : 'py-2',
        selected ? 'bg-black/[0.05] dark:bg-white/10' : 'hover:bg-black/[0.05] dark:hover:bg-white/10',
      )}
    >
      <ReservationMediaAvatar
        preset="mdMarquee"
        imageSrc={user.profileImage}
        imageAlt={name}
        ringColorMode={user.profileImage ? 'syncFromImage' : 'preset'}
        showRing={showRing}
        ringPercent={ringPercent}
        ringProps={{
          ...RESERVATION_MEDIA_AVATAR_PRESETS.mdMarquee.ring,
          showLabel: false,
          holdProgressUntilImageGradient: Boolean(user.profileImage),
        }}
        innerClassName="border border-border bg-card"
        className="shrink-0"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 items-center gap-1">
          <span className="truncate text-sm leading-none text-foreground">{name}</span>
          {badge && <ProfileBadgeIcon badge={badge} className="h-3.5 w-3.5" />}
        </span>
        <span className="truncate text-xs leading-none text-muted-foreground">{secondary}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
    </button>
  )
}

/** Same look as the nav theme toggle (`NavThemeToggle`): a bare icon with a soft round hover. */
const NAV_ICON_BUTTON =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-foreground/80 transition-colors hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10'

/**
 * Desktop (md+): one element that morphs between the search icon and the field. Its width
 * animates, and since the nav's right side is right-aligned the left edge (and the icon with it)
 * slides out to open and back to close. Opens on click, ⌘K or `/`; folds back to the icon when
 * left empty (click away, Esc or ×).
 */
export function NavSearchField() {
  const inputRef = useRef<HTMLInputElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  /** Width animation finished: the dropdown opens only then, so it doesn't chase a moving edge. */
  const [settled, setSettled] = useState(false)
  const [focused, setFocused] = useState(false)

  const collapse = useCallback(() => {
    setFocused(false)
    setExpanded(false)
    setSettled(false)
    inputRef.current?.blur()
  }, [])
  const controller = useSearchController(focused && settled, collapse)
  const { search } = controller

  const expand = useCallback(() => {
    setExpanded(true)
    // The input is always mounted, so it can take focus inside the same click / key press.
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!expanded) return
    const shell = shellRef.current
    if (!shell || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setSettled(true)
      return
    }
    const done = (e: TransitionEvent) => {
      if (e.target === shell && e.propertyName === 'width') setSettled(true)
    }
    shell.addEventListener('transitionend', done)
    const fallback = window.setTimeout(() => setSettled(true), MORPH_MS + 50)
    return () => {
      shell.removeEventListener('transitionend', done)
      window.clearTimeout(fallback)
    }
  }, [expanded])

  // ⌘K / Ctrl+K toggles; `/` opens when not typing elsewhere (as mysocial-frontend).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const target = e.target as HTMLElement
      const typing = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable
      const ours = target === inputRef.current
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && (ours || !typing)) {
        e.preventDefault()
        if (document.activeElement === inputRef.current) inputRef.current?.blur()
        else expand()
      } else if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing) {
        e.preventDefault()
        expand()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expand])


  return (
    <SearchDropdown
      controller={controller}
      anchor={
        <div
          ref={shellRef}
          className={cn(
            'group relative overflow-hidden rounded-full border transition-[width,height,background-color,border-color]',
            MORPH,
            expanded
              ? 'h-9 w-64 border-border bg-card/80'
              : // Idle: the theme toggle's look (`NavThemeToggle`).
                'h-8 w-8 border-transparent bg-transparent hover:bg-black/5 dark:hover:bg-white/10',
          )}
        >
          <Search
            className={cn(
              'pointer-events-none absolute top-1/2 z-[1] h-4 w-4 -translate-y-1/2 transition-[left,color]',
              MORPH,
              expanded ? 'left-3 text-foreground/80' : 'left-[7px] text-foreground/80 group-hover:text-foreground',
            )}
          />
          <input
            ref={inputRef}
            type="text"
            tabIndex={expanded ? 0 : -1}
            aria-hidden={!expanded}
            value={search.query}
            onChange={(e) => search.setQuery(e.target.value)}
            onFocus={() => {
              setExpanded(true)
              setFocused(true)
            }}
            onBlur={(e) => {
              setFocused(false)
              // Nothing typed: fold back to the icon.
              if (!e.currentTarget.value.trim()) {
                setExpanded(false)
                setSettled(false)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                inputRef.current?.blur()
                return
              }
              controller.onKeyDown(e)
            }}
            placeholder="Search DripDrop..."
            aria-label="Search DripDrop"
            autoComplete="off"
            spellCheck={false}
            className={cn(
              'h-full w-64 bg-transparent pl-9 pr-9 text-sm text-foreground outline-none transition-opacity placeholder:text-muted-foreground',
              MORPH,
              expanded ? 'opacity-100' : 'pointer-events-none opacity-0',
            )}
          />
          {expanded ? (
            <button
              type="button"
              aria-label={search.query ? 'Clear search' : 'Close search'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                search.setQuery('')
                collapse()
              }}
              className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-muted-foreground transition-colors animate-in fade-in-0 hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Search"
              title="Search (⌘K)"
              onClick={expand}
              className="absolute inset-0 rounded-full"
            />
          )}
        </div>
      }
    />
  )
}

/** Mobile (< md): opens the full-width search mode. Styled like the theme toggle. */
export function NavSearchButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" aria-label="Search" onClick={onOpen} className={NAV_ICON_BUTTON}>
      <Search className="h-4 w-4" />
    </button>
  )
}

/**
 * Mobile search mode: replaces the nav row. The input mounts with `autoFocus` inside the tap's
 * `flushSync`, so iOS Safari opens the keyboard. 16px text avoids Safari's zoom on focus.
 */
export function MobileNavSearch({ onClose }: { onClose: () => void }) {
  const [focused, setFocused] = useState(true)
  /** Grows from the search icon's size at the right edge to full width; shrinks back to close. */
  const [open, setOpen] = useState(false)
  const [settled, setSettled] = useState(false)
  const closing = useRef(false)

  const requestClose = useCallback(() => {
    if (closing.current) return
    closing.current = true
    setSettled(false)
    setOpen(false)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(onClose, reduce ? 0 : MORPH_MS)
  }, [onClose])

  const controller = useSearchController(focused && settled, requestClose)
  const { search } = controller

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setOpen(true))
    const id = window.setTimeout(() => setSettled(true), MORPH_MS)
    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(id)
    }
  }, [])

  return (
    <SearchDropdown
      controller={controller}
      anchor={
        <div
          className={cn(
            'relative ml-auto h-9 min-w-0 overflow-hidden rounded-full transition-[width,opacity]',
            MORPH,
            open ? 'w-full opacity-100' : 'w-9 opacity-60',
          )}
        >
          <Search
            className={cn(
              'pointer-events-none absolute left-3 top-1/2 z-[1] h-4 w-4 -translate-y-1/2',
              search.query ? 'text-foreground' : 'text-foreground/80',
            )}
          />
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus -- opened by an explicit tap on Search
            autoFocus
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={search.query}
            onChange={(e) => search.setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                requestClose()
                return
              }
              controller.onKeyDown(e)
            }}
            placeholder="Search..."
            aria-label="Search DripDrop"
            className={cn(INPUT_CLASSES, 'pl-9 pr-10 text-base')}
          />
          <button
            type="button"
            aria-label="Close search"
            onMouseDown={(e) => e.preventDefault()}
            onClick={requestClose}
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      }
    />
  )
}
