'use client'

import { useEffect, useState } from 'react'
import { useNetwork } from '@/lib/network-context'
import { fetchPlatformStaffRole, NO_STAFF_ROLE, type PlatformStaffRole } from '@/lib/staff/platform-staff'

/** The wallet's DripDrop staff role on the current network, from chain state. */
export function usePlatformStaff(wallet: string | null | undefined): { role: PlatformStaffRole; loading: boolean } {
  const { currentNetwork, isNetworkHydrated } = useNetwork()
  const [role, setRole] = useState<PlatformStaffRole>(NO_STAFF_ROLE)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setRole(NO_STAFF_ROLE)
    if (!wallet || !isNetworkHydrated) return
    let cancelled = false
    setLoading(true)
    fetchPlatformStaffRole(wallet, currentNetwork)
      .then((next) => {
        if (!cancelled) setRole(next)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [wallet, currentNetwork, isNetworkHydrated])

  return { role, loading }
}
