import Link from 'next/link'
import { cn } from '@/lib/utils'
import type { LegalDocument, LegalInline } from '@/lib/legal'

export function LegalStatusBadge({ doc, className }: { doc: LegalDocument; className?: string }) {
  if (!doc.version && !doc.status) return null
  return (
    <span className={cn('text-xs text-muted-foreground', className)}>
      {[doc.version.replace(/^Version /, 'v'), doc.status.replace(/^Effective/, 'effective')].filter(Boolean).join(' ')}
    </span>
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
