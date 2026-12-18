import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { getLegalDocuments } from '@/lib/legal'
import { LegalDraftNotice, LegalStatusBadge } from './legal-ui'

export const metadata: Metadata = {
  title: 'Terms & Policies — DripDrop',
  description: 'The terms, policies and agreements for DripDrop, operated by Social Proof Foundation LLC.',
}

export default function LegalIndexPage() {
  const docs = getLegalDocuments()
  const anyDraft = docs.some((d) => !d.inEffect)

  return (
    <main className="mx-auto min-h-[100dvh] w-full max-w-3xl px-4 pb-32 pt-28 sm:px-6">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Legal</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">Terms &amp; Policies</h1>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
        The agreements that cover DripDrop, operated by Social Proof Foundation LLC. A specific agreement controls its
        own subject matter.
      </p>
      {anyDraft ? (
        <div className="mt-5">
          <LegalDraftNotice>
            Documents marked “Not in effect” are drafts published for review. They do not yet govern your use of
            DripDrop.
          </LegalDraftNotice>
        </div>
      ) : null}

      <ul className="mt-8 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {docs.map((doc) => (
          <li key={doc.slug}>
            <Link
              href={doc.href}
              className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-foreground/[0.03]"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold leading-snug text-foreground">{doc.title}</span>
                  <LegalStatusBadge doc={doc} />
                </span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{doc.summary}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
