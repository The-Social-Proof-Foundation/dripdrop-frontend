'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Card that groups rows, like an iOS ListSection. */
export function SettingsCard({
  title,
  footer,
  children,
  className,
}: {
  title?: string
  footer?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('flex flex-col gap-2', className)}>
      {title && <h3 className="px-1 text-sm font-medium text-muted-foreground">{title}</h3>}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">{children}</div>
      {footer && <p className="px-1 text-xs leading-relaxed text-muted-foreground">{footer}</p>}
    </section>
  )
}

/** One row inside a SettingsCard: label (and optional description) with a trailing control. */
export function SettingsRow({
  title,
  description,
  trailing,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  trailing?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-h-12 items-center gap-3 border-b border-border px-4 py-3 last:border-b-0', className)}>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-foreground">{title}</span>
        {description && <span className="text-xs leading-snug text-muted-foreground">{description}</span>}
      </div>
      {trailing}
    </div>
  )
}

export function SettingsHeading({ title, description }: { title: string; description?: string }) {
  return (
    <header className="mb-6 flex flex-col gap-1">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </header>
  )
}

/** Shown when a section's backend data needs platform access (off the waitlist). */
export function SettingsNotice({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </div>
  )
}

/** iOS-style switch colours: system green when on, white thumb. Pass as a Switch className. */
export const IOS_SWITCH =
  'data-[state=checked]:bg-[#34C759] dark:data-[state=checked]:bg-[#30D158] data-[state=unchecked]:bg-black/15 dark:data-[state=unchecked]:bg-white/20 [&>span]:bg-white'
