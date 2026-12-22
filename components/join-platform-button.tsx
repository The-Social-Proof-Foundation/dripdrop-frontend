'use client'

import { useEffect, useState } from 'react'
import { Loader2, LogIn } from 'lucide-react'

import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { PhraseRequiredError } from '@/lib/account/unlock-requests'
import { getValidSession } from '@/lib/mysocial-session'
import { useNetwork } from '@/lib/network-context'
import { fetchPlatformMembership, type PlatformMembership } from '@/lib/platform-membership'
import { syncPlatformMembership } from '@/lib/platform-join'
import { cn } from '@/lib/utils'

/**
 * Fallback for the automatic join after sign-in: a small blue capsule that joins the signed-in
 * wallet to the DripDrop platform on chain (sponsored gas). Renders nothing unless the wallet is
 * known not to be a member. Pass `membership` when the parent already fetched it.
 */
export function JoinPlatformButton({
  membership: knownMembership,
  onJoined,
  className,
}: {
  membership?: PlatformMembership | null
  onJoined?: () => void
  className?: string
}) {
  const { isAuthenticated, session } = useMySocialAuth()
  const { currentNetwork, isNetworkHydrated } = useNetwork()
  const wallet = session?.user.address ?? null
  const [fetched, setFetched] = useState<PlatformMembership | null>(null)
  const [joining, setJoining] = useState(false)
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parentKnows = knownMembership !== undefined
  useEffect(() => {
    if (parentKnows || !isAuthenticated || !wallet || !isNetworkHydrated) return
    let cancelled = false
    setFetched(null)
    fetchPlatformMembership(wallet, currentNetwork)
      .then((m) => !cancelled && setFetched(m))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [parentKnows, isAuthenticated, wallet, isNetworkHydrated, currentNetwork])

  const membership = parentKnows ? knownMembership : fetched
  // The indexer lags the join, so once it succeeds here the button stays hidden regardless.
  if (joined || membership !== 'not_member' || !isAuthenticated) return null

  const join = async () => {
    setJoining(true)
    setError(null)
    try {
      const current = await getValidSession()
      if (!current) throw new Error('Sign in again to join DripDrop.')
      const result = await syncPlatformMembership({
        wallet: current.user.address,
        email: current.user.email,
        network: currentNetwork,
      })
      if (result.status === 'banned') throw new Error("This account can't join DripDrop.")
      setJoined(true)
      onJoined?.()
    } catch (err) {
      setError(
        err instanceof PhraseRequiredError
          ? 'Unlock your account with your passkey or recovery phrase, then try again.'
          : err instanceof Error
            ? err.message
            : 'Could not join DripDrop. Please try again.',
      )
    } finally {
      setJoining(false)
    }
  }

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <button
        type="button"
        onClick={join}
        disabled={joining}
        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-blue-500 px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-600 disabled:opacity-70"
      >
        {joining ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
        {joining ? 'Joining…' : 'Join DripDrop'}
      </button>
      {error && <p className="max-w-xs text-center text-xs text-red-500">{error}</p>}
    </div>
  )
}
