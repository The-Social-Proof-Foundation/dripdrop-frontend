import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getLegalDocument, getLegalDocuments, LEGAL_SLUGS } from '@/lib/legal'
import { LEGAL_LINKS } from '@/lib/legal-links'
import { LegalInlineText, LegalStatusBadge } from '../legal-ui'

export const dynamicParams = false

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }))
}

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = getLegalDocument((await params).slug)
  if (!doc) return {}
  return {
    title: `${doc.title} — DripDrop`,
    description: doc.summary,
    openGraph: { title: `${doc.title} — DripDrop`, description: doc.summary, type: 'article' },
  }
}

export default async function LegalDocumentPage({ params }: Props) {
  const doc = getLegalDocument((await params).slug)
  if (!doc) notFound()
  const docs = getLegalDocuments()
  const sections = doc.blocks.filter((b) => b.kind === 'heading')

  return (
    <main className="mx-auto min-h-[100dvh] w-full max-w-6xl px-4 pb-32 pt-28 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-14">
        {/* Other documents */}
        <aside className="order-2 lg:order-1">
          <nav className="lg:sticky lg:top-28" aria-label="Legal documents">
            <Link
              href={LEGAL_LINKS.index}
              className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" /> All terms &amp; policies
            </Link>
            <ul className="mt-4 space-y-0.5 border-l border-border">
              {docs.map((d) => {
                const active = d.slug === doc.slug
                return (
                  <li key={d.slug}>
                    <Link
                      href={d.href}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        '-ml-px block border-l py-1.5 pl-4 text-sm leading-snug transition-colors',
                        active
                          ? 'border-foreground font-medium text-foreground'
                          : 'border-transparent text-muted-foreground hover:text-foreground',
                      )}
                    >
                      {d.title}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </aside>

        <article className="order-1 min-w-0 max-w-3xl lg:order-2">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Legal</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{doc.title}</h1>
          <div className="mt-4">
            <LegalStatusBadge doc={doc} />
          </div>

          {sections.length > 2 ? (
            <nav aria-label="On this page" className="mt-8 rounded-2xl border border-border bg-card px-5 py-4">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">On this page</p>
              <ol className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                {sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                      {s.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          ) : null}

          <div className="mt-10 text-[15px] leading-7 text-foreground/85">
            {doc.blocks.map((block, i) => {
              if (block.kind === 'heading') {
                return (
                  <h2
                    key={i}
                    id={block.id}
                    className="mb-3 mt-10 scroll-mt-28 text-xl font-semibold tracking-tight text-foreground first:mt-0"
                  >
                    {block.text}
                  </h2>
                )
              }
              if (block.kind === 'list') {
                return (
                  <ul key={i} className="mt-4 list-disc space-y-1.5 pl-5 marker:text-muted-foreground">
                    {block.items.map((item, j) => (
                      <li key={j}>
                        <LegalInlineText content={item} />
                      </li>
                    ))}
                  </ul>
                )
              }
              if (block.kind === 'table') {
                return (
                  <div key={i} className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
                    <table className="w-full min-w-[560px] text-left text-sm leading-6">
                      <thead className="border-b border-border text-muted-foreground">
                        <tr>
                          {block.head.map((cell, c) => (
                            <th key={c} scope="col" className="px-4 py-2.5 font-medium">{cell}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {block.rows.map((row, r) => (
                          <tr key={r} className="align-top">
                            {row.map((cell, c) => (
                              <td key={c} className={cn('px-4 py-2.5', c === 0 && 'text-foreground')}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }
              return (
                <p key={i} className="mt-4 first:mt-0">
                  <LegalInlineText content={block.content} />
                </p>
              )
            })}
          </div>

          <p className="mt-14 border-t border-border pt-6 text-sm text-muted-foreground">
            Provided by Social Proof Foundation LLC. See all{' '}
            <Link href={LEGAL_LINKS.index} className="font-medium text-foreground underline underline-offset-[3px]">
              terms &amp; policies
            </Link>
            .
          </p>
        </article>
      </div>
    </main>
  )
}
