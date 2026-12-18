'use client'

import { useEffect, type ComponentType } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowUpRight, Bell, ChevronLeft, ChevronRight, FileText, Globe, LifeBuoy, Loader2, Palette, Send, ShieldOff, UserRound } from 'lucide-react'

import { AppearanceSection } from '@/components/settings/appearance-section'
import { BlockedSection } from '@/components/settings/blocked-section'
import { EditProfileSection } from '@/components/settings/edit-profile-section'
import { NetworkSection } from '@/components/settings/network-section'
import { NotificationsSection } from '@/components/settings/notifications-section'
import { ProfileBadgeIcon } from '@/components/profile/profile-badge-icon'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { useProfileBadges } from '@/hooks/useProfileBadges'
import { LEGAL_LINKS, PRIVACY_URL, TERMS_URL } from '@/lib/legal-links'
import { getProfilePath } from '@/lib/profile-slug'
import { cn } from '@/lib/utils'

type SectionId = 'appearance' | 'network' | 'profile' | 'notifications' | 'blocked'

const SECTIONS: {
  id: SectionId
  title: string
  group: string
  icon: ComponentType<{ className?: string }>
  tint: string
  render: () => React.ReactNode
}[] = [
  { id: 'appearance', title: 'Appearance', group: 'General', icon: Palette, tint: 'bg-pink-500/[0.15] text-pink-500', render: () => <AppearanceSection /> },
  { id: 'network', title: 'Network', group: 'General', icon: Globe, tint: 'bg-sky-500/[0.15] text-sky-500', render: () => <NetworkSection /> },
  { id: 'profile', title: 'Edit profile', group: 'Your Account', icon: UserRound, tint: 'bg-violet-500/[0.15] text-violet-500', render: () => <EditProfileSection /> },
  { id: 'notifications', title: 'Notifications', group: 'Your Account', icon: Bell, tint: 'bg-amber-500/[0.15] text-amber-500', render: () => <NotificationsSection /> },
  { id: 'blocked', title: 'Blocked accounts', group: 'Privacy', icon: ShieldOff, tint: 'bg-rose-500/[0.15] text-rose-500', render: () => <BlockedSection /> },
]


/**
 * Settings: a simpler take on Instagram's web settings, with the iOS app's options that make
 * sense in a browser. Desktop shows the list beside the open section; mobile shows the list, then
 * the section full width (`?section=`).
 */
export function SettingsPage() {
  const { isAuthenticated, isLoading, session, profile, hasProfile, isLoadingProfile } = useMySocialAuth()
  const router = useRouter()
  const params = useSearchParams()
  const requested = params.get('section') as SectionId | null
  // No on-chain profile yet: nothing to edit.
  const sections = SECTIONS.filter((s) => s.id !== 'profile' || hasProfile || isLoadingProfile)
  const groups = Array.from(new Set(sections.map((s) => s.group)))
  const active = sections.find((s) => s.id === requested) ?? null
  const badges = useProfileBadges(session?.user.address ?? null)

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace('/login?next=/settings')
  }, [isLoading, isAuthenticated, router])

  if (isLoading || !isAuthenticated) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const open = (id: SectionId) => router.replace(`/settings?section=${id}`, { scroll: false })
  // Desktop always shows a section; the first one when none is picked.
  const desktopSection = active ?? sections[0]
  const name = profile?.display_name?.trim() || profile?.username || 'Your profile'

  const nav = (
    <nav className="flex flex-col gap-6">
      {/* Identity card, as at the top of iOS Settings. */}
      {profile && (
        <Link
          href={getProfilePath(profile.owner_address, profile)}
          className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 transition-colors hover:bg-accent"
        >
          {profile.profile_photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- user image on any host
            <img src={profile.profile_photo} alt="" className="h-11 w-11 rounded-full border border-border object-cover" />
          ) : (
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-base font-semibold text-muted-foreground">
              {name.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex min-w-0 items-center gap-1">
              <span className="truncate text-sm font-semibold leading-none text-foreground">{name}</span>
              {badges.nameBadge && <ProfileBadgeIcon badge={badges.nameBadge} className="h-4 w-4" />}
            </span>
            {profile.username && <span className="truncate text-xs leading-none text-muted-foreground">@{profile.username}</span>}
          </span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}

      {groups.map((group) => (
        <div key={group} className="flex flex-col gap-2">
          <h3 className="px-1 text-sm font-medium text-muted-foreground">{group}</h3>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {sections.filter((s) => s.group === group).map((section) => {
              const selected = desktopSection.id === section.id
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => open(section.id)}
                  className={cn(
                    'flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-accent',
                    selected && 'md:bg-accent',
                  )}
                >
                  <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', section.tint)}>
                    <section.icon className="h-4 w-4" />
                  </span>
                  <span className="flex-1 text-sm text-foreground">{section.title}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </button>
              )
            })}
          </div>
        </div>
      ))}

      <HelpCard />
    </nav>
  )

  return (
    <main className="mx-auto min-h-[100dvh] w-full max-w-5xl px-4 pb-32 pt-28 font-space-grotesk sm:px-6">
      <header className={cn('mb-10 text-center', active && 'max-md:hidden')}>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Settings</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          Manage your profile, notifications and privacy on DripDrop.
        </p>
      </header>

      <div className="md:grid md:grid-cols-[280px_minmax(0,1fr)] md:items-start md:gap-10">
        <aside className={cn('md:sticky md:top-28 md:self-start', active && 'max-md:hidden')}>{nav}</aside>

        <div className={cn('min-w-0', !active && 'max-md:hidden', !profile && 'md:pt-6', 'md:pb-8')}>
          {active && (
            <button
              type="button"
              onClick={() => router.replace('/settings', { scroll: false })}
              className="mb-4 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground md:hidden"
            >
              <ChevronLeft className="h-4 w-4" /> Settings
            </button>
          )}
          <div className="max-w-xl">
            {/* Remount per section so each one loads fresh. */}
            <div key={desktopSection.id}>{desktopSection.render()}</div>
          </div>
        </div>
      </div>
    </main>
  )
}

const HELP_LINKS = [
  { label: 'Join our Telegram', href: 'https://t.me/dripdrop_chat', icon: Send },
  { label: 'Follow @dripdrop_social', href: 'https://x.com/dripdrop_social', icon: LifeBuoy },
  { label: 'Terms of Service', href: TERMS_URL, icon: FileText },
  { label: 'Privacy Policy', href: PRIVACY_URL, icon: FileText },
  { label: 'All terms & policies', href: LEGAL_LINKS.index, icon: FileText },
]

/** "Looking for help?" card under the menu: support on X, plus the legal docs. */
function HelpCard() {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-sky-500/[0.12] via-card to-violet-500/[0.12] p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/[0.15] text-sky-500">
          <LifeBuoy className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">Looking for help?</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Questions, bugs or account trouble, we&apos;re a message away.</p>
        </div>
      </div>
      <div className="mt-3 flex flex-col">
        {HELP_LINKS.map(({ label, href, icon: Icon }) => (
          <a
            key={label}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground"
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="flex-1">{label}</span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-50 transition-opacity group-hover:opacity-100" />
          </a>
        ))}
      </div>
    </div>
  )
}
