'use client'

import { useEffect, useState, type ReactNode, type SelectHTMLAttributes } from 'react'
import { Check, ChevronDown, Loader2, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

/** Building blocks shared by the platform admin dialogs. */

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong.'
}

type HudState = {
  tone: 'pending' | 'success' | 'failure'
  title: string
  detail?: string
} | null

/** How long a success HUD stays up before fading away. */
export const HUD_SUCCESS_MS = 1600

/**
 * Result HUD shown over a dialog's content: a spinner while working, a check that fades away on
 * success, or an error that stays until dismissed. Rendered inside the dialog, since Radix makes everything outside it inert.
 */
export function useHud() {
  const [state, setState] = useState<HudState>(null)
  useEffect(() => {
    if (state?.tone !== 'success') return
    const id = window.setTimeout(() => setState(null), HUD_SUCCESS_MS)
    return () => window.clearTimeout(id)
  }, [state])
  return {
    pending: (title: string, detail?: string) => setState({ tone: 'pending', title, detail }),
    success: (title: string, detail?: string) => setState({ tone: 'success', title, detail }),
    failure: (title: string, detail?: string) => setState({ tone: 'failure', title, detail }),
    clear: () => setState(null),
    element: <Hud state={state} onDismiss={() => setState(null)} />,
  }
}

function Hud({ state, onDismiss }: { state: HudState; onDismiss: () => void }) {
  if (!state) return null
  const ok = state.tone === 'success'
  const pending = state.tone === 'pending'
  return (
    <div
      role={state.tone === 'failure' ? 'alert' : 'status'}
      aria-live="assertive"
      className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-background/60 p-6 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={ok ? onDismiss : undefined}
    >
      <div className="flex w-full max-w-[16rem] flex-col items-center gap-3 rounded-2xl border border-border bg-card px-5 py-6 text-center shadow-2xl animate-in zoom-in-90 duration-200">
        <span
          className={cn(
            'flex h-14 w-14 items-center justify-center rounded-full',
            pending
              ? 'bg-accent text-foreground'
              : ok
                ? 'bg-[#34C759]/15 text-[#34C759]'
                : 'bg-destructive/15 text-destructive',
          )}
        >
          {pending ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : ok ? (
            <Check className="h-7 w-7" strokeWidth={3} />
          ) : (
            <X className="h-7 w-7" strokeWidth={3} />
          )}
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold text-foreground">{state.title}</p>
          {state.detail && <p className="text-xs text-muted-foreground">{state.detail}</p>}
        </div>
        {state.tone === 'failure' && (
          <Button variant="outline" onClick={onDismiss} className="mt-1 h-9 w-full rounded-xl">
            OK
          </Button>
        )}
      </div>
    </div>
  )
}

export function AdminDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  hud,
  size = 'md',
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
  /** useHud().element */
  hud?: ReactNode
  /** `lg` for dashboards with lists and grids. */
  size?: 'md' | 'lg'
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn('gap-5 rounded-2xl', size === 'lg' ? 'max-w-3xl' : 'max-w-md')}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        {hud}
      </DialogContent>
    </Dialog>
  )
}

export function StatusLine({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'good' | 'bad' }) {
  return (
    <p
      className={cn(
        'px-1 text-xs',
        tone === 'good' && 'text-green-600 dark:text-green-400',
        tone === 'bad' && 'text-destructive',
        tone === 'muted' && 'text-muted-foreground',
      )}
    >
      {children}
    </p>
  )
}

export function formatWhen(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/**
 * An admin tool's frame: a dialog from the profile panel, or a full-width section on an admin page.
 * In `page` mode `open` is ignored and the HUD covers the section.
 */
export function AdminSurface({
  variant,
  open,
  onOpenChange,
  title,
  description,
  children,
  hud,
  size,
}: {
  variant: 'dialog' | 'page'
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
  hud?: ReactNode
  size?: 'md' | 'lg'
}) {
  if (variant === 'dialog') {
    return (
      <AdminDialog open={open} onOpenChange={onOpenChange} title={title} description={description} hud={hud} size={size}>
        {children}
      </AdminDialog>
    )
  }
  return (
    <section className="relative flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
      {hud}
    </section>
  )
}

/**
 * A native select with the admin's own chevron: browsers draw theirs at different insets, which
 * left the arrows misaligned from field to field.
 */
export function AdminSelect({
  className,
  wrapperClassName,
  size = 'md',
  children,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> & { wrapperClassName?: string; size?: 'sm' | 'md' }) {
  return (
    <div className={cn('relative min-w-0', wrapperClassName)}>
      <select
        {...props}
        className={cn(
          'w-full appearance-none truncate rounded-lg border border-input bg-background pl-3 pr-9 text-foreground',
          'transition-colors hover:bg-accent/50 focus:outline-none focus-visible:ring-1 focus-visible:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-50',
          size === 'sm' ? 'h-8 text-xs' : 'h-9 text-sm',
          className,
        )}
      >
        {children}
      </select>
      <ChevronDown
        className={cn(
          'pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground',
          size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4',
        )}
        aria-hidden
      />
    </div>
  )
}

export type PillTone = 'neutral' | 'info' | 'good' | 'warn' | 'bad'

const PILL_TONE: Record<PillTone, string> = {
  neutral: 'bg-muted text-muted-foreground',
  info: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  good: 'bg-[#34C759]/15 text-[#248A3D] dark:text-[#34C759]',
  warn: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  bad: 'bg-destructive/15 text-destructive',
}

/** A small filled status label, one color per meaning across the admin. */
export function StatePill({ tone, children, title }: { tone: PillTone; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium', PILL_TONE[tone])}
    >
      {children}
    </span>
  )
}
