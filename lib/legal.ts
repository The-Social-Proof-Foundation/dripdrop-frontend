import fs from 'node:fs'
import path from 'node:path'
import { LEGAL_LINKS, MYSOCIAL_LEGAL_LINKS, legalHref, type LegalSlug } from '@/lib/legal-links'

/**
 * Server only: reads the Markdown in /legal at the repo root. Each file starts with a status
 * line ("DripDrop / 01   Version 1.0"), then "# Title", an optional
 * "> Review before publication — …" note for reviewers, then "## Section" blocks made of
 * paragraphs, "- " lists and tables. Inline [label](href) links are kept.
 *
 * The reviewer note is internal and never rendered on the site.
 */

/** A phrase that links to another legal document. `within` narrows the match to one sentence
 * when the phrase is a common word. Only the first match in the document links. */
type CrossLink = { match: string; href: string; within?: string }

type LegalEntry = {
  slug: LegalSlug
  file: string
  summary: string
  crossLinks?: CrossLink[]
}

const APPLE_MEDIA_SERVICES_TERMS = 'https://www.apple.com/legal/internet-services/itunes/'

const LEGAL_ENTRIES: LegalEntry[] = [
  {
    slug: 'terms-of-service',
    file: '01-dripdrop-terms-of-service.md',
    summary: 'The agreement for using DripDrop video, profiles, discovery and messaging.',
    crossLinks: [
      { match: 'MySocial wallet terms', href: MYSOCIAL_LEGAL_LINKS.walletAgreement },
      { match: 'Music Terms', href: LEGAL_LINKS.musicTerms },
      { match: 'Community Guidelines', href: LEGAL_LINKS.communityGuidelines },
      { match: 'Copyright and Intellectual Property Policy', href: LEGAL_LINKS.copyrightPolicy },
      { match: 'Privacy Policy', href: LEGAL_LINKS.privacyPolicy },
      { match: 'Creator Agreement', href: LEGAL_LINKS.creatorAgreement },
      { match: 'Payments Policy', href: LEGAL_LINKS.paymentsPolicy },
      { match: 'End User License Agreement', href: LEGAL_LINKS.eula },
      { match: 'MyData', href: MYSOCIAL_LEGAL_LINKS.mydataAgreement, within: 'does not enroll you in MyData' },
    ],
  },
  {
    slug: 'community-guidelines',
    file: '02-community-guidelines.md',
    summary: 'What is and is not allowed in posts, profiles, groups and messages.',
    crossLinks: [
      { match: 'DripDrop Terms of Service', href: LEGAL_LINKS.termsOfService },
      { match: 'Child Safety and Protection Policy', href: LEGAL_LINKS.childSafety },
      { match: 'Branded Content Policy', href: LEGAL_LINKS.brandedContentPolicy },
      { match: 'Copyright and Intellectual Property Policy', href: LEGAL_LINKS.copyrightPolicy },
      { match: 'Music Terms', href: LEGAL_LINKS.musicTerms },
    ],
  },
  {
    slug: 'music-terms',
    file: '03-music-terms.md',
    summary: 'Clearing rights for sounds, original audio, reuse and commercial posts.',
    crossLinks: [
      { match: 'DripDrop Terms of Service', href: LEGAL_LINKS.termsOfService },
      { match: 'Copyright and Intellectual Property Policy', href: LEGAL_LINKS.copyrightPolicy },
    ],
  },
  {
    slug: 'copyright-policy',
    file: '04-copyright-and-intellectual-property-policy.md',
    summary: 'Copyright notices, counter notices and other intellectual property claims.',
  },
  {
    slug: 'creator-agreement',
    file: '05-creator-and-monetization-agreement.md',
    summary: 'Enrollment, eligible work, earnings and disputes in creator programs.',
    crossLinks: [
      { match: 'DripDrop Terms of Service', href: LEGAL_LINKS.termsOfService },
      { match: 'Community Guidelines', href: LEGAL_LINKS.communityGuidelines },
      { match: 'Branded Content Policy', href: LEGAL_LINKS.brandedContentPolicy },
      { match: 'Music Terms', href: LEGAL_LINKS.musicTerms },
    ],
  },
  {
    slug: 'branded-content-policy',
    file: '06-branded-content-policy.md',
    summary: 'When and how to disclose paid promotions, gifts and financial interests.',
    crossLinks: [
      { match: 'Community Guidelines', href: LEGAL_LINKS.communityGuidelines },
      { match: 'Music Terms', href: LEGAL_LINKS.musicTerms },
    ],
  },
  {
    slug: 'payments-policy',
    file: '07-payments-and-refund-policy.md',
    summary: 'Purchases, subscriptions, refunds and blockchain transfers.',
    crossLinks: [
      { match: 'DripDrop Terms of Service', href: LEGAL_LINKS.termsOfService },
    ],
  },
  {
    slug: 'eula',
    file: '08-end-user-license-agreement.md',
    summary: 'Your license to use the DripDrop app on your devices.',
    crossLinks: [
      { match: 'DripDrop Terms of Service', href: LEGAL_LINKS.termsOfService },
      { match: 'Privacy Policy', href: LEGAL_LINKS.privacyPolicy },
      { match: 'Apple Media Services Terms and Conditions', href: APPLE_MEDIA_SERVICES_TERMS },
    ],
  },
  {
    slug: 'child-safety',
    file: '09-child-safety-and-protection-policy.md',
    summary: 'How we protect minors and how to report exploitation or intimate imagery.',
    crossLinks: [
      { match: 'Privacy Policy', href: LEGAL_LINKS.privacyPolicy },
    ],
  },
  {
    slug: 'privacy-policy',
    file: '19-privacy-policy.md',
    summary: 'What we collect, why, who we share it with and your rights. Shared with MySocial.',
    crossLinks: [
      { match: 'MyData Marketplace Agreement', href: MYSOCIAL_LEGAL_LINKS.mydataAgreement },
      { match: 'Cookie and Tracking Policy', href: LEGAL_LINKS.cookiePolicy },
    ],
  },
  {
    slug: 'cookie-policy',
    file: '20-cookie-and-tracking-policy.md',
    summary: 'The cookies, storage and tracking our sites and apps use. Shared with MySocial.',
    crossLinks: [{ match: 'separate data license', href: MYSOCIAL_LEGAL_LINKS.mydataAgreement }],
  },
]

export type LegalInline =
  | { kind: 'text'; text: string }
  | { kind: 'link'; text: string; href: string }

export type LegalBlock =
  | { kind: 'heading'; id: string; text: string }
  | { kind: 'paragraph'; content: LegalInline[] }
  | { kind: 'list'; items: LegalInline[][] }
  | { kind: 'table'; head: string[]; rows: string[][] }

export type LegalDocument = {
  slug: LegalSlug
  href: string
  title: string
  summary: string
  /** e.g. "Version 1.0" */
  version: string
  /** Optional text after " · " on the status line. */
  status: string
  blocks: LegalBlock[]
}

const LEGAL_DIR = path.join(process.cwd(), 'legal')

function headingId(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Splits text on Markdown links: [label](href). */
function parseMarkdownLinks(text: string): LegalInline[] {
  const out: LegalInline[] = []
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const at = m.index
    if (at > last) out.push({ kind: 'text', text: text.slice(last, at) })
    out.push({ kind: 'link', text: m[1] ?? '', href: m[2] ?? '' })
    last = at + m[0].length
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

/** Turns the first whole-word match of `link.match` in a text run into a link. */
function applyCrossLink(content: LegalInline[], link: CrossLink): { content: LegalInline[]; done: boolean } {
  const escaped = link.match.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const word = new RegExp(`\\b${escaped}\\b`)
  for (let i = 0; i < content.length; i += 1) {
    const run = content[i]
    if (!run || run.kind !== 'text') continue
    let from = 0
    let to = run.text.length
    if (link.within) {
      const at = run.text.indexOf(link.within)
      if (at === -1) continue
      from = at
      to = at + link.within.length
    }
    const m = word.exec(run.text.slice(from, to))
    if (!m) continue
    const start = from + (m.index ?? 0)
    const end = start + m[0].length
    const pieces: LegalInline[] = []
    if (start > 0) pieces.push({ kind: 'text', text: run.text.slice(0, start) })
    pieces.push({ kind: 'link', text: m[0], href: link.href })
    if (end < run.text.length) pieces.push({ kind: 'text', text: run.text.slice(end) })
    return { content: [...content.slice(0, i), ...pieces, ...content.slice(i + 1)], done: true }
  }
  return { content, done: false }
}

function parseDocument(entry: LegalEntry, source: string): LegalDocument {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  let version = ''
  let status = ''
  let title = ''
  const blocks: LegalBlock[] = []
  const pending = [...(entry.crossLinks ?? [])]
  let paragraph: string[] = []
  let listItems: string[] = []

  const linkify = (text: string) => {
    let content = parseMarkdownLinks(text)
    for (let i = 0; i < pending.length; ) {
      const result = applyCrossLink(content, pending[i]!)
      content = result.content
      if (result.done) pending.splice(i, 1)
      else i += 1
    }
    return content
  }

  const flush = () => {
    // Markdown table: header row, "| --- |" divider, then data rows. Cells are plain text.
    if (paragraph[0]?.startsWith('|')) {
      const [head = [], , ...rows] = paragraph.map((row) =>
        row.replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim()),
      )
      blocks.push({ kind: 'table', head, rows })
      paragraph = []
    }
    if (paragraph.length) {
      blocks.push({ kind: 'paragraph', content: linkify(paragraph.join(' ')) })
      paragraph = []
    }
    if (listItems.length) {
      blocks.push({ kind: 'list', items: listItems.map(linkify) })
      listItems = []
    }
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = (lines[index] ?? '').trim()
    if (index === 0 && !line.startsWith('#')) {
      // "DripDrop / 01   Version 1.0"
      const right = line.split(/\s{2,}/)[1] ?? ''
      const [v = '', s = ''] = right.split('·').map((part: string) => part.trim())
      version = v
      status = s
      continue
    }
    if (!line) {
      flush()
      continue
    }
    if (line.startsWith('# ')) {
      flush()
      title = line.slice(2).trim()
      continue
    }
    if (line.startsWith('## ')) {
      flush()
      const text = line.slice(3).trim()
      blocks.push({ kind: 'heading', id: headingId(text), text })
      continue
    }
    if (line.startsWith('>')) {
      // Reviewer note: internal only.
      flush()
      continue
    }
    if (/^[-*]\s+/.test(line)) {
      if (paragraph.length) {
        blocks.push({ kind: 'paragraph', content: linkify(paragraph.join(' ')) })
        paragraph = []
      }
      listItems.push(line.replace(/^[-*]\s+/, ''))
      continue
    }
    if (listItems.length) flush()
    paragraph.push(line)
  }
  flush()

  return {
    slug: entry.slug,
    href: legalHref(entry.slug),
    title: title || entry.slug,
    summary: entry.summary,
    version,
    status,
    blocks,
  }
}

const cache = new Map<LegalSlug, LegalDocument>()

export function getLegalDocument(slug: string): LegalDocument | null {
  const entry = LEGAL_ENTRIES.find((e) => e.slug === slug)
  if (!entry) return null
  const cached = cache.get(entry.slug)
  if (cached) return cached
  let source: string
  try {
    source = fs.readFileSync(path.join(LEGAL_DIR, entry.file), 'utf8')
  } catch {
    return null
  }
  const doc = parseDocument(entry, source)
  if (process.env.NODE_ENV === 'production') cache.set(entry.slug, doc)
  return doc
}

/** A document's Markdown file as written, or null for an unknown slug. */
export function getLegalMarkdown(slug: string): string | null {
  const entry = LEGAL_ENTRIES.find((e) => e.slug === slug)
  return entry ? fs.readFileSync(path.join(LEGAL_DIR, entry.file), 'utf8') : null
}

export function getLegalDocuments(): LegalDocument[] {
  return LEGAL_ENTRIES.map((e) => getLegalDocument(e.slug)).filter((d): d is LegalDocument => !!d)
}

export const LEGAL_SLUGS: LegalSlug[] = LEGAL_ENTRIES.map((e) => e.slug)
