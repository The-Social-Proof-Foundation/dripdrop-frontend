'use client'

import { useState, type MouseEvent } from 'react'
import Link from 'next/link'
import { Check, ChevronRight, Copy, Globe, Link2, LogOut, Settings } from 'lucide-react'
import { toast } from 'sonner'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LiquidGlassMaterial } from '@/components/nav/liquid-glass-capsule'
import { HoldSignOutButton } from '@/components/profile/hold-sign-out-button'
import { NetworkSwitcherList } from '@/components/network/network-switcher-list'
import { ProfileNavAvatar } from '@/components/ui/profile-reservation-identity/profile-nav-avatar'
import { ProfileBadgeIcon } from '@/components/profile/profile-badge-icon'
import { useProfileBadges } from '@/hooks/useProfileBadges'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { useReferralShare } from '@/hooks/useReferralShare'
import { getProfilePath, truncateAddress } from '@/lib/profile-slug'
import type { MySocialProfile } from '@/lib/profile-utils'

interface ProfileDropdownProps {
  address: string
  profile: MySocialProfile | null
}

export function ProfileDropdown({ address, profile }: ProfileDropdownProps) {
  const { signOut } = useMySocialAuth()
  const { shareUrl, isLoading: referralLoading, refresh: refreshReferral } = useReferralShare(true)
  const [open, setOpen] = useState(false)
  const [addressCopied, setAddressCopied] = useState(false)
  const [referralCopied, setReferralCopied] = useState(false)

  const displayName = profile?.display_name?.trim() || 'Anonymous User'
  const username = profile?.username?.trim() || null
  const profilePath = getProfilePath(address, profile)
  const truncated = truncateAddress(address)
  const { nameBadge } = useProfileBadges(address)

  const handleCopyWalletAddress = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    void navigator.clipboard.writeText(address).then(() => {
      setAddressCopied(true)
      window.setTimeout(() => setAddressCopied(false), 2000)
    })
  }

  const handleCopyReferral = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!shareUrl) return
    void navigator.clipboard.writeText(shareUrl).then(() => {
      setReferralCopied(true)
      toast.success('Referral link copied!')
      window.setTimeout(() => setReferralCopied(false), 2000)
    })
  }

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      void refreshReferral()
    }
  }

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Open profile menu"
          className="inline-flex shrink-0 items-center justify-center overflow-visible rounded-full border-0 bg-transparent p-0 outline-none ring-0 transition-transform duration-150 ease-out active:scale-[0.97] focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]"
        >
          <ProfileNavAvatar profile={profile} preset="navTrigger" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        asChild
        align="end"
        sideOffset={8}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <LiquidGlassMaterial
          shape="card"
          radius="rounded-2xl"
          tintStrength="strong"
          lightEdge="hairline"
          className="z-50 w-[min(100vw-1.5rem,330px)] rounded-2xl p-0"
        >
        <DropdownMenuItem asChild className="rounded-none p-0 focus:bg-transparent data-[highlighted]:bg-transparent">
          <Link
            href={profilePath}
            onClick={() => setOpen(false)}
            className="flex w-full cursor-pointer select-none items-center gap-3 rounded-t-2xl px-3 py-2.5 outline-none hover:bg-black/[0.06] focus:bg-black/[0.06] dark:hover:bg-white/10 dark:focus:bg-white/10"
          >
            <ProfileNavAvatar profile={profile} preset="navDropdown" />
            {/* leading-none on every line so the flex gap is the only space between them. */}
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="-mb-0.5 flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1">
                  <span className="truncate text-base font-medium leading-none text-foreground">
                    {displayName}
                  </span>
                  {nameBadge && <ProfileBadgeIcon badge={nameBadge} className="h-4 w-4" />}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              {username && (
                <span className="truncate text-sm leading-none text-muted-foreground">
                  @{username}
                </span>
              )}
              <div className="flex min-w-0 items-center gap-1.5 leading-none">
                <button
                  type="button"
                  onClick={handleCopyWalletAddress}
                  className="inline-flex shrink-0 items-center justify-center border-0 bg-transparent p-0 outline-none"
                  aria-label="Copy wallet address"
                >
                  {addressCopied ? (
                    <Check className="h-2.5 w-2.5 text-green-500" />
                  ) : (
                    <Copy className="h-2.5 w-2.5 text-muted-foreground" />
                  )}
                </button>
                <span className="truncate text-xs leading-none text-muted-foreground">
                  {truncated}
                </span>
              </div>
            </div>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="my-0 bg-black/10 dark:bg-white/10" />

        <DropdownMenuItem
          disabled={!shareUrl || referralLoading}
          onSelect={(e) => e.preventDefault()}
          onClick={handleCopyReferral}
          className="group cursor-pointer rounded-none p-0 text-sm text-muted-foreground hover:bg-black/[0.06] focus:bg-black/[0.06] focus:text-foreground data-[highlighted]:bg-black/[0.06] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 dark:hover:bg-white/10 dark:focus:bg-white/10 dark:data-[highlighted]:bg-white/10"
        >
          <div className="flex w-full items-center gap-2.5 px-3 py-2.5">
            <Link2 className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">
              {shareUrl || referralLoading ? (
                'Copy referral link'
              ) : (
                <span className="block truncate leading-tight">
                  <span className="block">Copy referral link</span>
                  <span className="block text-xs text-muted-foreground/80">
                    Join the waitlist to get your link
                  </span>
                </span>
              )}
            </span>
            {referralCopied ? (
              <Check className="h-4 w-4 shrink-0 text-green-500" />
            ) : (
              <Copy className="h-4 w-4 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus:opacity-100" />
            )}
          </div>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="my-0 bg-black/10 dark:bg-white/10" />

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="group cursor-pointer rounded-none p-0 text-sm text-muted-foreground hover:bg-black/[0.06] focus:bg-black/[0.06] focus:text-foreground data-[highlighted]:bg-black/[0.06] data-[state=open]:bg-black/[0.06] data-[state=open]:text-foreground dark:hover:bg-white/10 dark:focus:bg-white/10 dark:data-[highlighted]:bg-white/10 dark:data-[state=open]:bg-white/10 [&>svg:last-child]:hidden">
            <div className="flex w-full items-center gap-2.5 px-3 py-2.5">
              <Globe className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">Switch Network</span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-60 group-data-[state=open]:opacity-100" />
            </div>
          </DropdownMenuSubTrigger>
          {/* Portal: the glass panel clips (overflow-hidden + backdrop-filter) anything rendered inside it. */}
          <DropdownMenuPortal>
            <DropdownMenuSubContent
              sideOffset={8}
              collisionPadding={12}
              className="min-w-[240px] rounded-xl border border-border bg-card p-1 font-space-grotesk"
            >
              <NetworkSwitcherList onNetworkSelected={() => setOpen(false)} />
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>

        <DropdownMenuSeparator className="my-0 bg-black/10 dark:bg-white/10" />

        <DropdownMenuItem
          asChild
          className="group cursor-pointer rounded-none p-0 text-sm text-muted-foreground hover:bg-black/[0.06] focus:bg-black/[0.06] focus:text-foreground data-[highlighted]:bg-black/[0.06] dark:hover:bg-white/10 dark:focus:bg-white/10 dark:data-[highlighted]:bg-white/10"
        >
          <Link href="/settings" onClick={() => setOpen(false)}>
            <div className="flex w-full items-center gap-2.5 px-3 py-2.5">
              <Settings className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1 truncate">Settings</span>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-60" />
            </div>
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator className="my-0 bg-black/10 dark:bg-white/10" />

        <div className="overflow-hidden rounded-b-2xl">
          <HoldSignOutButton
            className="flex cursor-pointer select-none items-center gap-2.5 border-none px-3 py-2.5 text-sm text-red-500/75 outline-none hover:bg-red-500/[0.08] dark:text-red-400/80 dark:hover:bg-red-400/[0.1]"
            icon={<LogOut className="h-4 w-4 shrink-0" />}
            onConfirm={() => {
              setOpen(false)
              void signOut()
            }}
          />
        </div>
        </LiquidGlassMaterial>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
