'use client'

import { useCallback, useEffect, useState } from 'react'
import { DripdropApiError, fetchWaitlistStatus, postUserSession } from '@/lib/dripdrop-api'
import { MYSOCIAL_AUTH_CHANGED_EVENT } from '@/lib/mysocial-auth-events'
import { getValidSession } from '@/lib/mysocial-session'
import type { WaitlistUserStatus } from '@/lib/waitlist-types'

type ReferralSnapshot = {
  wallet: string
  shareUrl: string | null
  positionEstimate: number | null
  waitlistStatus: WaitlistUserStatus | null
}

/**
 * The referral link barely changes, so it's kept for the tab (sessionStorage) and shown at once;
 * the backend is asked again in the background. Hook instances (profile header, nav dropdown)
 * share one request, and the user session is registered with the backend once per tab.
 */
const CACHE_KEY = 'dripdrop_referral_share'
let inflight: Promise<ReferralSnapshot | null> | null = null
let sessionPostedFor: string | null = null

function readCache(): ReferralSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(CACHE_KEY)
    return raw ? (JSON.parse(raw) as ReferralSnapshot) : null
  } catch {
    return null
  }
}

function writeCache(snapshot: ReferralSnapshot | null): void {
  try {
    if (snapshot) sessionStorage.setItem(CACHE_KEY, JSON.stringify(snapshot))
    else sessionStorage.removeItem(CACHE_KEY)
  } catch {
    // Storage full or blocked: the in-memory state still works.
  }
}

async function loadSnapshot(): Promise<ReferralSnapshot | null> {
  const session = await getValidSession()
  if (!session) return null
  const wallet = session.user.address.toLowerCase()
  if (sessionPostedFor !== wallet) {
    await postUserSession(session.user.email)
    sessionPostedFor = wallet
  }
  const status = await fetchWaitlistStatus()
  return {
    wallet,
    shareUrl: status.shareUrl,
    positionEstimate: status.positionEstimate,
    waitlistStatus: status.status,
  }
}

function sharedLoad(): Promise<ReferralSnapshot | null> {
  if (!inflight) {
    inflight = loadSnapshot().finally(() => {
      inflight = null
    })
  }
  return inflight
}

export function useReferralShare(enabled = true) {
  const [snapshot, setSnapshot] = useState<ReferralSnapshot | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!enabled) return
    const cached = readCache()
    if (cached) setSnapshot(cached)
    // Only show a loading state when there's nothing to show yet.
    if (!cached) setIsLoading(true)
    setError(null)

    try {
      const next = await sharedLoad()
      writeCache(next)
      setSnapshot(next)
    } catch (err) {
      setError(err instanceof DripdropApiError ? err.message : 'Failed to load referral link')
      if (!cached) setSnapshot(null)
    } finally {
      setIsLoading(false)
    }
  }, [enabled])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    // A different account (or sign-out) must not see the last one's link.
    const handleAuthChanged = () => {
      writeCache(null)
      sessionPostedFor = null
      setSnapshot(null)
      void refresh()
    }
    window.addEventListener(MYSOCIAL_AUTH_CHANGED_EVENT, handleAuthChanged)
    return () => window.removeEventListener(MYSOCIAL_AUTH_CHANGED_EVENT, handleAuthChanged)
  }, [refresh])

  return {
    shareUrl: snapshot?.shareUrl ?? null,
    positionEstimate: snapshot?.positionEstimate ?? null,
    waitlistStatus: snapshot?.waitlistStatus ?? null,
    isLoading,
    error,
    refresh,
  }
}
