'use client'

import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  createPhraseAccount,
  normalizePhrase,
  PhraseHasNoAccountError,
  phraseProblem,
  signInWithPhrase,
} from '@/lib/account/phrase-sign-in'
import { cn } from '@/lib/utils'

/**
 * Sign in with a 12 or 24 word recovery phrase: a phrase-only account, or the backup phrase of a
 * Google/Apple account. When no account uses the phrase, offers to create one with it.
 * On success the session is stored and the auth provider picks it up (the login page redirects).
 */
export function PhraseSignInDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [phrase, setPhrase] = useState('')
  const [hidden, setHidden] = useState(true)
  const [busy, setBusy] = useState<'signin' | 'create' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [noAccount, setNoAccount] = useState(false)

  // Never keep a phrase around after the dialog closes.
  useEffect(() => {
    if (open || busy) return
    setPhrase('')
    setHidden(true)
    setError(null)
    setNoAccount(false)
  }, [open, busy])

  const words = normalizePhrase(phrase) ? normalizePhrase(phrase).split(' ').length : 0
  const problem = phraseProblem(phrase)
  // Only call out the problem once a full-length phrase has been entered.
  const showProblem = problem && (words === 12 || words >= 24)

  const run = async (mode: 'signin' | 'create') => {
    if (problem) {
      setError(problem)
      return
    }
    setBusy(mode)
    setError(null)
    try {
      await (mode === 'signin' ? signInWithPhrase(phrase) : createPhraseAccount(phrase))
      setPhrase('')
      onOpenChange(false)
    } catch (err) {
      if (err instanceof PhraseHasNoAccountError) {
        setNoAccount(true)
      } else {
        setError(err instanceof Error ? err.message : 'Sign-in failed. Try again.')
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      {/* Don't jump focus (and the ring) onto the phrase box when the dialog opens. */}
      <DialogContent className="max-w-md gap-5 rounded-2xl" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader className="text-left">
          <span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-foreground">
            <KeyRound className="h-5 w-5" />
          </span>
          <DialogTitle>Sign in with recovery phrase</DialogTitle>
          <DialogDescription>
            Enter your 12 or 24 word phrase, with a space between each word. It stays on this device and is never sent
            anywhere.
          </DialogDescription>
        </DialogHeader>

        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void run('signin')
          }}
        >
          <div className="relative">
            <textarea
              value={phrase}
              onChange={(e) => {
                setPhrase(e.target.value)
                setError(null)
                setNoAccount(false)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void run('signin')
                }
              }}
              rows={4}
              placeholder="word word word …"
              spellCheck={false}
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              aria-label="Recovery phrase"
              className={cn(
                'w-full resize-none rounded-xl border border-border bg-card px-3 py-2.5 pr-10 font-mono text-sm leading-relaxed outline-none',
                'transition-colors placeholder:text-muted-foreground focus:border-foreground/30',
                // Mask the words without type="password" (textareas have none).
                hidden && phrase && '[-webkit-text-security:disc]',
              )}
            />
            <button
              type="button"
              onClick={() => setHidden((v) => !v)}
              className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
              aria-label={hidden ? 'Show phrase' : 'Hide phrase'}
            >
              {hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center justify-between px-1 text-xs">
            <span className={cn(showProblem || error ? 'text-destructive' : 'text-muted-foreground')}>
              {error ?? (showProblem ? problem : 'Only enter it on a device you trust.')}
            </span>
            <span className="tabular-nums text-muted-foreground">{words} words</span>
          </div>

          {noAccount ? (
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
              <p className="text-sm text-foreground">No account uses this phrase yet.</p>
              <p className="text-xs text-muted-foreground">
                Create a new account with it? You&apos;ll sign in with this phrase from now on, so keep it somewhere safe.
              </p>
              <Button type="button" onClick={() => void run('create')} disabled={busy !== null} className="h-10 rounded-xl">
                {busy === 'create' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create account'}
              </Button>
            </div>
          ) : (
            <Button type="submit" disabled={busy !== null || !phrase.trim()} className="h-10 rounded-xl">
              {busy === 'signin' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
