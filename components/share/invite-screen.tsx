'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { APP_STORE_URL, HAS_TESTFLIGHT_INVITE, TestFlightBadge } from '@/components/testflight-badge'
import { captureReferralParamsFromSearch } from '@/lib/referral-storage'

const pill =
  'rounded-full bg-primary px-6 py-3 text-base font-semibold text-primary-foreground no-underline shadow-lg'

const canInstall = Boolean(APP_STORE_URL) || HAS_TESTFLIGHT_INVITE

/** App Store once published, then the TestFlight invite, then the waitlist. */
function GetDripDrop({ referralQuery }: { referralQuery: string }) {
  if (APP_STORE_URL) {
    return (
      <a href={APP_STORE_URL} className={pill}>
        Download on the App Store
      </a>
    )
  }
  if (HAS_TESTFLIGHT_INVITE) return <TestFlightBadge size="pill" />
  return (
    <Link href={`/login?next=/waitlist${referralQuery ? `&${referralQuery}` : ''}`} className={pill}>
      Join the Waitlist
    </Link>
  )
}

/**
 * The app is not opened automatically: an installed app already takes over the link, and Safari
 * shows an "address is invalid" alert to everyone else.
 */
export function InviteScreen({ deepLink, referral }: { deepLink: string; referral: string | null }) {
  const referralQuery = referral ? `ref=${encodeURIComponent(referral)}` : ''

  // `/invite/{username}` has no `ref` param for the site-wide capture to pick up.
  useEffect(() => captureReferralParamsFromSearch(referralQuery), [referralQuery])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 py-28 text-center text-foreground">
      <img src="/dripdrop-silhouette-black-sm.svg" alt="" className="h-20 w-20 dark:hidden" />
      <img src="/dripdrop-silhouette-white-sm.svg" alt="" className="hidden h-20 w-20 dark:block" />
      <h1 className="mt-6 text-2xl font-semibold">You&apos;re invited to DripDrop</h1>
      <p className="mb-8 mt-2 max-w-sm text-[15px] text-muted-foreground">
        {canInstall
          ? 'Get the app, then open this link again to find your friend.'
          : 'Reserve your spot for early access and join your friend.'}
      </p>
      <GetDripDrop referralQuery={referralQuery} />
      <a href={deepLink} className="mt-6 text-[15px] text-muted-foreground underline-offset-4 hover:underline">
        Already have the app? Open DripDrop
      </a>
    </main>
  )
}
