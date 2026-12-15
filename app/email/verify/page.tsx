'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { LoadingSpinner } from '@/components/ui/loading-spinner'
import { SuccessCheck } from '@/components/ui/success-check'
import { TextSwap } from '@/components/ui/text-swap'
import { confirmEmailVerification, type EmailVerificationResult } from '@/lib/dripdrop-api'

const statusLabelClass = 'text-sm text-muted-foreground'

function shortWallet(wallet: string) {
  return wallet.length > 12 ? `${wallet.slice(0, 6)}…${wallet.slice(-4)}` : wallet
}

function ConfirmingEmail() {
  return (
    <div className="flex items-center justify-center gap-2">
      <LoadingSpinner tone="muted" size="sm" />
      <TextSwap text="Confirming email" className={statusLabelClass} />
    </div>
  )
}

function ContinueButton() {
  return (
    <Button asChild className="group mt-6 w-full md:w-auto">
      <Link href="/">
        Continue
        <ArrowRight className="transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
      </Link>
    </Button>
  )
}

function EmailConfirmed({ result }: { result: EmailVerificationResult }) {
  const username = result.username?.trim().replace(/^@/, '')
  const who = username ? `@${username}` : shortWallet(result.walletAddress)
  return (
    <div className="flex w-full max-w-md flex-col items-center">
      <SuccessCheck size={88} />
      <p className={`${statusLabelClass} mt-8 w-full text-balance text-center [overflow-wrap:anywhere]`}>
        {result.email} is now verified for {who}.
      </p>
      <ContinueButton />
    </div>
  )
}

function VerificationFailed({ message }: { message: string }) {
  return (
    <div className="flex w-full max-w-md flex-col items-center">
      <p className={`${statusLabelClass} w-full text-balance text-center`}>{message}</p>
      <ContinueButton />
    </div>
  )
}

function VerifyEmail() {
  const params = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const [status, setStatus] = useState<'missing' | 'working' | 'verified' | 'failed'>(
    token ? 'working' : 'missing',
  )
  const [result, setResult] = useState<EmailVerificationResult | null>(null)

  useEffect(() => {
    if (!token) return
    let cancelled = false
    void confirmEmailVerification(token).then((next) => {
      if (cancelled) return
      setResult(next)
      setStatus(next ? 'verified' : 'failed')
    })
    return () => {
      cancelled = true
    }
  }, [token])

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      {status === 'working' ? (
        <ConfirmingEmail />
      ) : status === 'verified' && result ? (
        <EmailConfirmed result={result} />
      ) : status === 'failed' ? (
        <VerificationFailed message="This link has expired or isn’t valid. Open DripDrop to send a new one." />
      ) : (
        <VerificationFailed message="This verification link is missing a token." />
      )}
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center px-6">
          <ConfirmingEmail />
        </div>
      }
    >
      <VerifyEmail />
    </Suspense>
  )
}
