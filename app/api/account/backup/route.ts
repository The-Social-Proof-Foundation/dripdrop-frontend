import { NextRequest, NextResponse } from 'next/server'
import { getSaltServiceUrl } from '@/lib/mysocial-auth-config'

const SALT_API = (process.env.MYSOCIAL_SALT_API_URL || getSaltServiceUrl()).replace(/\/$/, '')

/** `POST /account/backup`: the phrase key records that this account's backup was verified. */
export async function POST(request: NextRequest) {
  const authorization = request.headers.get('authorization')
  if (!authorization) {
    return NextResponse.json({ error: 'Bearer token required' }, { status: 401 })
  }
  const response = await fetch(`${SALT_API}/account/backup`, {
    method: 'POST',
    headers: { authorization, 'content-type': 'application/json' },
    body: await request.text(),
    cache: 'no-store',
  })
  return new NextResponse(await response.text(), {
    status: response.status,
    headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' },
  })
}
