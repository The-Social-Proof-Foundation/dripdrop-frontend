'use client'

import { useEffect, useState } from 'react'
import {
  EMPTY_PROFILE_BADGES,
  fetchProfileBadges,
  type ProfileBadgeDisplay,
} from '@/lib/profile-badges'

const CACHE_MS = 60_000
const cache = new Map<string, { at: number; value: Promise<ProfileBadgeDisplay> }>()

/** Shared by the profile header and the nav dropdown: one request per wallet per minute. */
function loadBadges(wallet: string): Promise<ProfileBadgeDisplay> {
  const key = wallet.trim().toLowerCase()
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
  const value = fetchProfileBadges(wallet)
  cache.set(key, { at: Date.now(), value })
  return value
}

/** The wallet's name badge and verified X handle, as the iOS profile shows them. */
export function useProfileBadges(wallet: string | null | undefined): ProfileBadgeDisplay {
  const [badges, setBadges] = useState<ProfileBadgeDisplay>(EMPTY_PROFILE_BADGES)
  useEffect(() => {
    setBadges(EMPTY_PROFILE_BADGES)
    if (!wallet) return
    let cancelled = false
    void loadBadges(wallet).then((next) => {
      if (!cancelled) setBadges(next)
    })
    return () => {
      cancelled = true
    }
  }, [wallet])
  return badges
}
