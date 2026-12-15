import { ImageResponse } from 'next/og'
import { largeGroupImage, loadPublicGroupShare, memberLabel } from '@/lib/public-group-share'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'DripDrop group chat'

export default async function Image({ params }: { params: Promise<{ ref: string }> }) {
  const { ref } = await params
  const group = await loadPublicGroupShare(ref)
  const name = group?.name ?? 'Group chat'
  const avatar = largeGroupImage(group?.avatarUrl ?? null)
  const subtitle = group
    ? [group.handle ? `@${group.handle}` : null, memberLabel(group.memberCount)].filter(Boolean).join('  ·  ')
    : 'DripDrop'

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
          <div
            style={{
              width: 220,
              height: 220,
              borderRadius: 110,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'linear-gradient(135deg, #f7b500, #f76b1c)',
              fontSize: 110,
              fontWeight: 700,
            }}
          >
            {name.slice(0, 1).toUpperCase()}
          </div>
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
          {name}
        </div>
        <div style={{ marginTop: 16, fontSize: 34, color: 'rgba(255,255,255,0.62)' }}>{subtitle}</div>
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
          Join the chat on DripDrop
        </div>
      </div>
    ),
    size,
  )
}
