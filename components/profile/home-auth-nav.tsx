'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { ProfileDropdown } from '@/components/profile/profile-dropdown'
import { useReferralHref } from '@/hooks/useReferralHref'
import { NavSearchButton, NavSearchField } from '@/components/nav/nav-search'

export function HomeAuthNav({ onOpenMobileSearch }: { onOpenMobileSearch: () => void }) {
  const loginHref = useReferralHref('/login?next=/waitlist')
  const {
    session,
    isAuthenticated,
    isLoading: authLoading,
    profile,
  } = useMySocialAuth()
  const address = session?.user.address ?? null

  if (authLoading) {
    return null
  }

  if (!isAuthenticated || !address) {
    return (
      <Button
        asChild
        size="sm"
        className="h-9 shrink-0 rounded-full px-4 text-xs font-semibold font-sans bg-primary hover:bg-primary/90 text-primary-foreground shadow-md"
      >
        <Link href={loginHref}>Early access</Link>
      </Button>
    )
  }

  return (
    <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
      {/* Search sits left of the avatar: a field on desktop, a button that opens search mode on mobile. */}
      <div className="hidden md:block">
        <NavSearchField />
      </div>
      <div className="md:hidden">
        <NavSearchButton onOpen={onOpenMobileSearch} />
      </div>
      <ProfileDropdown address={address} profile={profile} />
    </div>
  )
}
