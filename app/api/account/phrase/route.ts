import type { NextRequest } from 'next/server'
import { forwardSaltPost } from '@/lib/account/salt-proxy'

/** `POST /account/phrase`: register a phrase-only account (no Google/Apple) and sign in. */
export async function POST(request: NextRequest) {
  return forwardSaltPost('/account/phrase', await request.text())
}
