'use client'

import { useId, type CSSProperties } from 'react'
import {
  DRIPDROP_BADGES,
  badgeIconHref,
  badgeTitle,
  dripDropBadgeOf,
  type ProfileBadge,
} from '@/lib/profile-badges'
import { cn } from '@/lib/utils'

/** Scalloped seal outline (same shape as SF Symbols `checkmark.seal.fill`, used on iOS). */
const SEAL_PATH =
  'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z'

/**
 * The badge beside a profile name. DripDrop badges draw the gradient seal with the check cut out,
 * light/dark stops from the iOS colour assets; other badges show their on-chain icon.
 */
export function ProfileBadgeIcon({ badge, className }: { badge: ProfileBadge; className?: string }) {
  const id = useId()
  const title = badgeTitle(badge)
  const seal = dripDropBadgeOf(badge)

  if (!seal) {
    const href = badgeIconHref(badge)
    if (!href) return null
    return (
      // eslint-disable-next-line @next/next/no-img-element -- remote on-chain icon of any host
      <img src={href} alt={title} title={title} className={cn('h-5 w-5 shrink-0 object-contain', className)} />
    )
  }

  const { light, dark } = DRIPDROP_BADGES[seal]
  const gradientId = `${id}-seal`
  const maskId = `${id}-check`
  const colors = {
    '--seal-from-light': light.from,
    '--seal-to-light': light.to,
    '--seal-from-dark': dark.from,
    '--seal-to-dark': dark.to,
  } as CSSProperties

  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={title}
      style={colors}
      className={cn(
        'h-5 w-5 shrink-0',
        '[--seal-from:var(--seal-from-light)] [--seal-to:var(--seal-to-light)]',
        'dark:[--seal-from:var(--seal-from-dark)] dark:[--seal-to:var(--seal-to-dark)]',
        className,
      )}
    >
      <title>{title}</title>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: 'var(--seal-from)' }} />
          <stop offset="1" style={{ stopColor: 'var(--seal-to)' }} />
        </linearGradient>
        <mask id={maskId}>
          <rect width="24" height="24" fill="white" />
          <path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="black" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </mask>
      </defs>
      <path d={SEAL_PATH} fill={`url(#${gradientId})`} mask={`url(#${maskId})`} />
    </svg>
  )
}

/** X wordmark, from the iOS `x-logo` asset. */
export function XLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 271" aria-hidden className={className} fill="currentColor">
      <path d="m236 0h46l-101 115 118 156h-92.6l-72.5-94.8-83 94.8h-46l107-123-113-148h94.9l65.5 86.6zm-16.1 244h25.5l-165-218h-27.4z" />
    </svg>
  )
}
