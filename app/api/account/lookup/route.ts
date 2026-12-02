import type { NextRequest } from 'next/server'
import { forwardSaltPost } from '@/lib/account/salt-proxy'

/** `POST /account/lookup`: a recovery phrase's signature signs in to the account it belongs to. */
export async function POST(request: NextRequest) {
  return forwardSaltPost('/account/lookup', await request.text())
}
