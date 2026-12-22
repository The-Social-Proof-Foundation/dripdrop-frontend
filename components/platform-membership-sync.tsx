'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { ACCOUNT_UNLOCKED_EVENT } from '@/lib/account/unlock-requests'
import { fetchWaitlistStatus } from '@/lib/dripdrop-api'
import { getValidSession } from '@/lib/mysocial-session'
import { useNetwork } from '@/lib/network-context'
import { syncPlatformMembership } from '@/lib/platform-join'

const CHECKED_KEY = 'dripdrop_platform_join_checked'

function alreadyChecked(key: string): boolean {
  try {
    return sessionStorage.getItem(CHECKED_KEY) === key
  } catch {
    return false
  }
}

function markChecked(key: string) {
  try {
    sessionStorage.setItem(CHECKED_KEY, key)
  } catch {
    /* storage unavailable: the check just runs again next page */
  }
}

/**
 * Once per browser session, after sign-in: if the account is on the waitlist (waiting or
 * approved) but its wallet hasn't joined the DripDrop platform on chain, joins it with sponsored
 * gas. Accounts not on the waitlist yet join as they enroll (`useWaitlist`), so nothing runs
 * for them here. Renders nothing.
 */
export function PlatformMembershipSync() {
  const pathname = usePathname()
  const { isAuthenticated, isLoading } = useMySocialAuth()
  const { currentNetwork, isNetworkHydrated } = useNetwork()
  // Retry once the phrase is unlocked on this device, in case the join needed it.
  const [unlocks, setUnlocks] = useState(0)
  useEffect(() => {
    const onUnlocked = () => setUnlocks((n) => n + 1)
    window.addEventListener(ACCOUNT_UNLOCKED_EVENT, onUnlocked)
    return () => window.removeEventListener(ACCOUNT_UNLOCKED_EVENT, onUnlocked)
  }, [])

  useEffect(() => {
    // The waitlist page runs the same check as part of its own load.
    if (!isAuthenticated || isLoading || !isNetworkHydrated) return
    if (pathname === '/login' || pathname === '/waitlist') return

    let cancelled = false
    ;(async () => {
      const session = await getValidSession()
      if (!session || cancelled) return
      const key = `${currentNetwork}:${session.user.address.toLowerCase()}`
      if (alreadyChecked(key)) return

      const status = await fetchWaitlistStatus().catch(() => null)
      if (!status || cancelled) return
      if (status.status !== 'waiting' && status.status !== 'approved') return

      await syncPlatformMembership({
        wallet: session.user.address,
        email: session.user.email,
        network: currentNetwork,
      })
      markChecked(key)
    })().catch((error) => {
      // Not marked as checked, so the next page load tries again.
      console.warn('[DripDrop] Platform join check failed.', error)
    })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isLoading, isNetworkHydrated, currentNetwork, pathname, unlocks])

  return null
}
