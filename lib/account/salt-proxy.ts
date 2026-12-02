import { NextResponse } from 'next/server'
import { getSaltServiceUrl } from '@/lib/mysocial-auth-config'

const SALT_API = (process.env.MYSOCIAL_SALT_API_URL || getSaltServiceUrl()).replace(/\/$/, '')

/** Forwards an unauthenticated JSON POST to the salt service and relays its answer as is. */
export async function forwardSaltPost(path: string, body: string): Promise<NextResponse> {
  const response = await fetch(`${SALT_API}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
    cache: 'no-store',
  })
  return new NextResponse(await response.text(), {
    status: response.status,
    headers: { 'content-type': response.headers.get('content-type') ?? 'application/json' },
  })
}
