'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Fingerprint, KeyRound, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import {
  accountHasPasskey,
  accountNeedingUnlock,
  unlockAccountWithPasskey,
  unlockAccountWithPhrase,
} from '@/lib/account/unlock'
import { subscribeAccountUnlockRequests } from '@/lib/account/unlock-requests'
import { MYSOCIAL_AUTH_CHANGED_EVENT } from '@/lib/mysocial-auth-events'

const SKIPPED_KEY = 'dripdrop_account_unlock_skipped'

function skipped(address: string): boolean {
  try {
    return sessionStorage.getItem(SKIPPED_KEY) === address
  } catch {
    return false
  }
}

function markSkipped(address: string) {
  try {
    sessionStorage.setItem(SKIPPED_KEY, address)
  } catch {
    /* storage unavailable: the dialog just asks again next page */
  }
}

/**
 * After a Google/Apple sign-in on a device that doesn't hold the account's recovery phrase: asks
 * for the MySocial passkey or the phrase, so the ML-DSA-65 key signs. Skipping keeps zkLogin
 * signing and is remembered for this browser session; a signature that needs the phrase reopens it.
 */
export function UnlockAccountPrompt() {
  const pathname = usePathname()
  const [address, setAddress] = useState<string | null>(null)
  const [hasPasskey, setHasPasskey] = useState(false)
  const [step, setStep] = useState<'choose' | 'phrase'>('choose')
  const [phrase, setPhrase] = useState('')
  const [busy, setBusy] = useState<'passkey' | 'phrase' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const checking = useRef(false)

  const open = useCallback(async (force: boolean) => {
    if (checking.current) return
    checking.current = true
    try {
      const account = await accountNeedingUnlock()
      if (!account) {
        setAddress(null)
        return
      }
      if (!force && skipped(account.address)) return
      const passkey = await accountHasPasskey().catch(() => false)
      setHasPasskey(passkey)
      setStep(passkey ? 'choose' : 'phrase')
      setPhrase('')
      setError(null)
      setAddress(account.address)
    } finally {
      checking.current = false
    }
  }, [])

  useEffect(() => {
    if (pathname === '/login') return
    const check = () => void open(false)
    check()
    window.addEventListener(MYSOCIAL_AUTH_CHANGED_EVENT, check)
    const unsubscribe = subscribeAccountUnlockRequests(() => void open(true))
    return () => {
      window.removeEventListener(MYSOCIAL_AUTH_CHANGED_EVENT, check)
      unsubscribe()
    }
  }, [open, pathname])

  const skip = () => {
    if (address) markSkipped(address)
    setAddress(null)
  }

  const run = async (kind: 'passkey' | 'phrase', action: () => Promise<void>) => {
    setBusy(kind)
    setError(null)
    try {
      await action()
      toast.success('Your account is unlocked on this device')
      setAddress(null)
      setPhrase('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unlock your account. Try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open={Boolean(address) && pathname !== '/login'} onOpenChange={(next) => !next && !busy && skip()}>
      <DialogContent className="max-w-[26rem] gap-0 p-0" onOpenAutoFocus={(event) => event.preventDefault()}>
        <DialogHeader className="space-y-2 px-6 pb-4 pt-6 text-left">
          <DialogTitle className="text-xl tracking-tight">Unlock your account on this device</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">
            {step === 'phrase'
              ? 'Enter the 12 or 24 words of your MySocial recovery phrase. They stay on this device and are never sent anywhere.'
              : "You're signed in. Unlock your account key with your MySocial passkey or recovery phrase so you can sign with it here."}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 px-6 pb-6">
          {step === 'choose' ? (
            <>
              <Button
                type="button"
                className="w-full"
                disabled={Boolean(busy)}
                onClick={() => void run('passkey', unlockAccountWithPasskey)}
              >
                {busy === 'passkey' ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Fingerprint className="mr-2 h-4 w-4" />
                )}
                {busy === 'passkey' ? 'Unlocking…' : 'Use passkey'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={Boolean(busy)}
                onClick={() => {
                  setError(null)
                  setStep('phrase')
                }}
              >
                <KeyRound className="mr-2 h-4 w-4" />
                Enter recovery phrase
              </Button>
            </>
          ) : (
            <>
              <Textarea
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
                placeholder="word1 word2 word3 …"
                rows={3}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={Boolean(busy)}
                className="font-mono text-sm"
              />
              <Button
                type="button"
                className="w-full"
                disabled={Boolean(busy) || !phrase.trim()}
                onClick={() => void run('phrase', () => unlockAccountWithPhrase(phrase))}
              >
                {busy === 'phrase' && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {busy === 'phrase' ? 'Unlocking…' : 'Unlock'}
              </Button>
              {hasPasskey ? (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setError(null)
                    setStep('choose')
                  }}
                >
                  <Fingerprint className="mr-2 h-4 w-4" />
                  Use passkey instead
                </Button>
              ) : null}
            </>
          )}
          {error ? <p className="text-xs text-red-500">{error}</p> : null}
          <Button
            type="button"
            variant="ghost"
            className="w-full text-muted-foreground"
            disabled={Boolean(busy)}
            onClick={skip}
          >
            Skip for now
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
