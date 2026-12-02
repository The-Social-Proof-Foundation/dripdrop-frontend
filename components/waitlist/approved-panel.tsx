'use client'

import { Check } from 'lucide-react'
import { TestFlightBadge } from '@/components/testflight-badge'

/** Mark above the "You're in!" title: one check, not an emoji plus an icon. */
export function ApprovedMark() {
  return (
    <span className="relative flex h-16 w-16 items-center justify-center" aria-hidden>
      <span className="absolute inset-0 rounded-full bg-green-500/15 blur-md" />
      <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-green-500 text-white shadow-lg shadow-green-500/25">
        <Check className="h-7 w-7" strokeWidth={3} />
      </span>
    </span>
  )
}

export function ApprovedPanel({
  variant = 'inline',
}: {
  variant?: 'inline' | 'page'
}) {
  return (
    <div
      className={`flex w-full flex-col items-center gap-3 text-center ${
        variant === 'page' ? '' : 'mx-auto max-w-md'
      }`}
    >
      {variant === 'inline' && <ApprovedMark />}
      <TestFlightBadge size="lg" />
      <p className="text-xs text-muted-foreground">Open the link on your iPhone to install.</p>
    </div>
  )
}
