import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import type { Inviter } from '@/lib/invite-share'

export const invitePreviewSize = { width: 1200, height: 630 }

const AVATAR_TIMEOUT_MS = 2500

/**
 * Inlined because the image renderer fails the whole card on formats it can't draw (WebP, AVIF)
 * or an avatar that doesn't load.
 */
async function avatarDataUrl(url: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const response = await fetch(url, {
      headers: { Accept: 'image/png,image/jpeg' },
      signal: AbortSignal.timeout(AVATAR_TIMEOUT_MS),
    })
    const type = response.headers.get('content-type')?.split(';')[0] ?? ''
    if (!response.ok || !['image/png', 'image/jpeg'].includes(type)) return null
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString('base64')}`
  } catch {
    return null
  }
}

async function logoDataUrl(): Promise<string> {
  const svg = await readFile(join(process.cwd(), 'public/dripdrop-silhouette-white-sm.svg'))
  return `data:image/svg+xml;base64,${svg.toString('base64')}`
}

/** Card shown by iMessage, WhatsApp, X, Discord and others for an invite link. */
export async function renderInvitePreview(inviter: Inviter | null) {
  const avatar = await avatarDataUrl(inviter?.avatarUrl ?? null)
  const logo = avatar ? null : await logoDataUrl()
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(180deg, #17181c 0%, #050506 100%)',
          color: '#fff',
          fontFamily: 'sans-serif',
        }}
      >
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatar}
            width={220}
            height={220}
            style={{ borderRadius: 110, objectFit: 'cover', border: '6px solid rgba(255,255,255,0.14)' }}
            alt=""
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo ?? ''} width={200} height={200} alt="" />
        )}
        <div
          style={{
            marginTop: 40,
            fontSize: 68,
            fontWeight: 700,
            maxWidth: 1040,
            textAlign: 'center',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {inviter ? inviter.name : "You're invited"}
        </div>
        <div style={{ marginTop: 16, fontSize: 36, color: 'rgba(255,255,255,0.62)' }}>
          {inviter ? 'invited you to DripDrop' : 'Join your friends on DripDrop'}
        </div>
        <div
          style={{
            marginTop: 44,
            display: 'flex',
            padding: '16px 34px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.92)',
            color: '#111',
            fontSize: 30,
            fontWeight: 600,
          }}
        >
          Join DripDrop
        </div>
      </div>
    ),
    invitePreviewSize,
  )
}
