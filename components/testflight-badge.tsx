'use client'

import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

/** Public TestFlight invite (https://testflight.apple.com/join/…). */
export const TESTFLIGHT_URL =
  process.env.NEXT_PUBLIC_TESTFLIGHT_URL || 'https://testflight.apple.com/'

/** False while only TestFlight's generic home page is configured, which installs nothing. */
export const HAS_TESTFLIGHT_INVITE = /\/join\/\w+/.test(TESTFLIGHT_URL)

/** App Store page; empty until the app is published. */
export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || ''

const SIZES = {
  md: { box: 'h-10 gap-2 pl-1.5 pr-3.5 rounded-[10px]', icon: 26, top: 'text-[10px]', main: 'text-sm' },
  lg: { box: 'h-11 gap-2.5 pl-2 pr-4 rounded-[11px]', icon: 30, top: 'text-[11px]', main: 'text-[15px]' },
  /** Capsule sized like a regular button (white in light mode, black in dark): icon inset evenly, two-line label. */
  pill: { box: 'h-12 gap-2 pl-4 pr-8 rounded-full', icon: 36, top: 'text-[15px]', main: 'text-[15px]' },
} as const

/**
 * "Early access on TestFlight" badge, drawn like Apple's store badges with the TestFlight icon.
 * Follows the theme: white in light mode, black in dark mode.
 */
export function TestFlightBadge({
  size = 'md',
  className,
}: {
  size?: keyof typeof SIZES
  className?: string
}) {
  const s = SIZES[size]
  return (
    <Link
      href={TESTFLIGHT_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Get early access on TestFlight"
      className={cn(
        'inline-flex shrink-0 select-none items-center',
        // Hover grows a touch, press shrinks: same feel on every size.
        'transition-[transform,opacity,background-color] duration-150 ease-out hover:scale-[1.04] active:scale-[0.96] motion-reduce:transform-none',
        size === 'pill'
          ? 'bg-white text-black shadow-lg hover:bg-white/95 dark:border dark:border-white/15 dark:bg-black dark:text-white dark:hover:bg-black/90'
          : 'border border-foreground/20 bg-white text-black shadow-sm hover:opacity-90 dark:bg-black dark:text-white',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        s.box,
        className,
      )}
    >
      <Image
        src="/testflight-icon.webp"
        alt=""
        width={s.icon}
        height={s.icon}
        className={cn('shrink-0', size === 'pill' && 'rounded-[12px]')}
        style={{ width: s.icon, height: s.icon }}
      />
      {size === 'pill' ? (
        <span className="flex flex-col items-start whitespace-nowrap leading-none">
          <span className="text-[11px] font-medium text-black/60 dark:text-white/60">Early Access on</span>
          <span className="text-base font-semibold tracking-tight">TestFlight</span>
        </span>
      ) : (
        <span className="flex flex-col items-start leading-none">
          <span className={cn('font-medium opacity-70', s.top)}>Early Access on</span>
          <span className={cn('mt-px font-semibold tracking-tight', s.main)}>TestFlight</span>
        </span>
      )}
    </Link>
  )
}
