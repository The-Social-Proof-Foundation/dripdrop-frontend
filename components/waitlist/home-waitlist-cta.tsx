'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Ticket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import {
  DripdropApiError,
  fetchWaitlistProgram,
  fetchWaitlistStatus,
  postUserSession,
} from '@/lib/dripdrop-api'
import type { WaitlistUserStatus } from '@/lib/waitlist-types'
import { getValidSession } from '@/lib/mysocial-session'
import { useReferralHref } from '@/hooks/useReferralHref'
import { TESTFLIGHT_URL, TestFlightBadge } from '@/components/testflight-badge'

type CtaState = 'loading' | 'guest' | 'notJoined' | 'waiting' | 'approved' | 'unavailable'

function resolveCta(state: CtaState): { label: string; href: string } {
  switch (state) {
    case 'waiting':
      return { label: 'View your spot', href: '/waitlist' }
    case 'approved':
      return { label: 'Get Started', href: TESTFLIGHT_URL }
    case 'notJoined':
    case 'unavailable':
      return { label: 'Join the Waitlist', href: '/waitlist' }
    case 'guest':
    default:
      return { label: 'Join the Waitlist', href: '/login?next=/waitlist' }
  }
}

/**
 * Last known CTA state for the account on this browser, so a returning user sees their button
 * (e.g. TestFlight) straight away instead of "Join the Waitlist" flashing first. The live status
 * still loads in the background and replaces it.
 */
const CTA_CACHE_KEY = 'dripdrop_home_cta'
const CACHEABLE: CtaState[] = ['notJoined', 'waiting', 'approved']

function readCtaCache(): { wallet: string; state: CtaState } | null {
  try {
    const raw = localStorage.getItem(CTA_CACHE_KEY)
    const parsed = raw ? (JSON.parse(raw) as { wallet?: string; state?: CtaState }) : null
    if (parsed?.wallet && parsed.state && CACHEABLE.includes(parsed.state)) {
      return { wallet: parsed.wallet, state: parsed.state }
    }
  } catch {
    /* storage unavailable or bad JSON */
  }
  return null
}

function writeCtaCache(wallet: string | null, state: CtaState) {
  try {
    if (wallet && CACHEABLE.includes(state)) {
      localStorage.setItem(CTA_CACHE_KEY, JSON.stringify({ wallet: wallet.toLowerCase(), state }))
    } else if (state === 'guest') {
      localStorage.removeItem(CTA_CACHE_KEY)
    }
  } catch {
    /* ignore */
  }
}

// useLayoutEffect warns on the server; it only matters in the browser.
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export function HomeWaitlistCta() {
  const { isAuthenticated, isLoading: authLoading, session } = useMySocialAuth()
  const wallet = session?.user.address?.toLowerCase() ?? null
  const [state, setState] = useState<CtaState>('loading')

  // Before first paint: show the cached button (the session is usually still restoring here).
  useIsoLayoutEffect(() => {
    const cached = readCtaCache()
    if (cached) setState(cached.state)
  }, [])

  useEffect(() => {
    if (authLoading) return

    if (!isAuthenticated) {
      setState('guest')
      writeCtaCache(null, 'guest')
      return
    }

    // Cache belongs to another account: don't show their button while this one loads.
    const cached = readCtaCache()
    if (!cached || cached.wallet !== wallet) setState('loading')

    const settle = (next: CtaState) => {
      setState(next)
      writeCtaCache(wallet, next)
    }

    let cancelled = false

    async function load() {
      try {
        const program = await fetchWaitlistProgram()
        if (cancelled) return
        if (!program.enabled) {
          setState('unavailable')
          return
        }

        const session = await getValidSession()
        if (cancelled || !session) {
          setState('guest')
          return
        }

        await postUserSession(session.user.email)
        if (cancelled) return

        const status = await fetchWaitlistStatus()
        if (cancelled) return

        const map: Record<WaitlistUserStatus, CtaState> = {
          waiting: 'waiting',
          approved: 'approved',
          none: 'notJoined',
        }
        settle(map[status.status] ?? 'notJoined')
      } catch (err) {
        if (cancelled) return
        if (err instanceof DripdropApiError && (err.code === 'network_error' || err.status >= 500)) {
          setState('unavailable')
          return
        }
        setState(isAuthenticated ? 'notJoined' : 'guest')
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [authLoading, isAuthenticated, wallet])

  const { label, href: baseHref } = resolveCta(state)
  const href = useReferralHref(baseHref)
  const isLoading = authLoading || state === 'loading'
  const Icon = state === 'waiting' ? Ticket : ArrowRight

  // Approved: Get Started and TestFlight in one white capsule.
  if (state === 'approved') return <TestFlightBadge size="pill" />

  // Still finding out (and nothing cached): hold the space rather than guess "Join the Waitlist".
  if (isLoading && state === 'loading') return <div aria-hidden className="h-12 w-44" />

  return (
    <Button
      asChild
      size="lg"
      disabled={isLoading}
      className="h-12 gap-2 rounded-full px-5 text-base font-semibold font-sans bg-primary text-primary-foreground shadow-lg transition-[transform,background-color] duration-150 ease-out hover:scale-[1.04] hover:bg-primary/90 active:scale-[0.96] motion-reduce:transform-none disabled:opacity-70"
    >
      <Link href={href}>
        <Icon className="h-4 w-4" aria-hidden />
        {isLoading ? 'Join the Waitlist' : label}
      </Link>
    </Button>
  )
}
