import { getLegalMarkdown, LEGAL_SLUGS } from '@/lib/legal'

/** Raw Markdown of a legal document, for the DripDrop app's native reader. Read once, at build time. */
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return LEGAL_SLUGS.map((slug) => ({ slug }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const markdown = getLegalMarkdown((await params).slug)
  if (!markdown) return new Response('Not found', { status: 404 })
  return new Response(markdown, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } })
}
