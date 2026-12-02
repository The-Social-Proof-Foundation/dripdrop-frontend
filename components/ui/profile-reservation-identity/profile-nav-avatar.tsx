'use client'

import { ReservationMediaAvatar } from './reservation-media-avatar'
import { RESERVATION_MEDIA_AVATAR_PRESETS } from './presets'
import { getProfileReservationRing } from '@/lib/profile-graphql'
import type { MySocialProfile } from '@/lib/profile-utils'
import { cn } from '@/lib/utils'

/**
 * Signed-in nav avatar (trigger and dropdown header), as mysocial-frontend's
 * `ProfileNavReservationAvatar`: the SPT reservation ring, coloured from the photo, shows while
 * the profile has a reservation pool or a launched SPT.
 */
export function ProfileNavAvatar({
  profile,
  preset,
  className,
}: {
  profile: MySocialProfile | null
  preset: 'navTrigger' | 'navDropdown'
  className?: string
}) {
  const { showRing, ringPercent } = getProfileReservationRing(profile)
  const profilePhoto = profile?.profile_photo?.trim() || undefined

  return (
    <ReservationMediaAvatar
      preset={preset}
      ringColorMode={profilePhoto ? 'syncFromImage' : 'preset'}
      imageSrc={profilePhoto}
      imageAlt="Profile avatar"
      showRing={showRing}
      ringPercent={ringPercent}
      priority
      ringProps={{
        ...RESERVATION_MEDIA_AVATAR_PRESETS[preset].ring,
        showLabel: false,
        isOwnProfile: true,
        // The ring's inline transform reads --ring-scale, so a scale utility would be ignored.
        className: '!duration-150 group-hover:[--ring-scale:1.015]',
        holdProgressUntilImageGradient: Boolean(profilePhoto),
      }}
      innerClassName={cn(
        'border border-border bg-muted',
        showRing && 'transition-transform duration-150 ease-out group-hover:scale-105',
      )}
      className={cn('group shrink-0', className)}
    />
  )
}
