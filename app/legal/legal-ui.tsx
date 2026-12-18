import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { LegalDocument, LegalInline } from '@/lib/legal'

export function LegalStatusBadge({ doc, className }: { doc: LegalDocument; className?: string }) {
  if (!doc.version && !doc.status) return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5',
        doc.inEffect ? 'border-emerald-500/40 text-emerald-500' : 'border-amber-500/40 text-amber-500',
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', doc.inEffect ? 'bg-emerald-500' : 'bg-amber-500')} />
      {[doc.version, doc.status].filter(Boolean).join(' · ')}
    </span>
  )
}

/** Drafts that are published for review say so plainly. */
export function LegalDraftNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-3 text-sm text-amber-600 dark:text-amber-400">
      {children}
    </p>
  )
}

const linkClass = 'font-medium text-foreground underline underline-offset-[3px] decoration-foreground/30 transition-colors hover:decoration-foreground'

export function LegalInlineText({ content }: { content: LegalInline[] }) {
  return (
    <>
      {content.map((run, i) => {
        if (run.kind === 'text') return <span key={i}>{run.text}</span>
        if (run.href.startsWith('/')) {
          return (
            <Link key={i} href={run.href} className={linkClass}>
              {run.text}
            </Link>
          )
        }
        const external = run.href.startsWith('http')
        return (
          <a
            key={i}
            href={run.href}
            className={linkClass}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {run.text}
          </a>
        )
      })}
    </>
  )
}
