'use client'

import Image from 'next/image'
import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { getDefaultAvatarFromDocument } from '@/lib/default-avatar'
import {
  ReservationProgressRing,
  computeReservationRingShellLayout,
  type ReservationProgressRingProps,
} from '@/components/ui/reservation-progress-ring'
import { useRingGradientFromImage } from '@/hooks/useRingGradientFromImage'
import { isNextImageCompatibleSrc } from '@/lib/profile-graphql'
import { cn } from '@/lib/utils'
import {
  RESERVATION_MEDIA_AVATAR_PRESETS,
  type ReservationMediaAvatarPreset,
} from './presets'

export type ReservationMediaAvatarProps = {
  preset?: ReservationMediaAvatarPreset
  size?: number
  fillContainer?: boolean
  imageSrc?: string | null
  imageAlt?: string
  walletAddress?: `0x${string}`
  fallback?: ReactNode
  ringColorMode: 'syncFromImage' | 'preset'
  /** When true, only the photo / avatar / fallback is shown (no ring, no image-gradient sync). */
  imageOnly?: boolean
  showRing?: boolean
  /** Keep the photo at `size` and let the ring grow the footprint outward (legacy sizing). */
  ringOutside?: boolean
  ringPercent?: number
  ringProps?: Partial<ReservationProgressRingProps>
  shape?: 'circle' | 'square'
  className?: string
  innerClassName?: string
  showLockBadge?: boolean
  /** `sm` draws a smaller lock chip (dense lists such as the wallet SPT table). */
  lockBadgeSize?: 'md' | 'sm'
  crossOrigin?: 'anonymous'
  priority?: boolean
  loading?: 'lazy' | 'eager'
  /**
   * Replaces default image / avatar / fallback. Ring renders after this node when `showRing`.
   * With custom media, use `ringColorMode="preset"` and pass gradients via `ringProps`, or rely on
   * parent wiring `onLoad` on inner images when using `ringProps` from `useRingGradientFromImage`.
   */
  children?: ReactNode
}

function resolveSizePx(
  preset: ReservationMediaAvatarPreset | undefined,
  size: number | undefined,
): number | undefined {
  if (size != null) return size
  if (preset) return RESERVATION_MEDIA_AVATAR_PRESETS[preset].size
  return undefined
}

function buildRingProps(
  ringPercent: number,
  presetRing: Partial<ReservationProgressRingProps>,
  ringProps: Partial<ReservationProgressRingProps> | undefined,
  ringColorMode: 'syncFromImage' | 'preset',
  syncExtras: {
    ringGradient: { from: string; to: string } | null
    imageGradientPending: boolean
  },
): ReservationProgressRingProps {
  const base: ReservationProgressRingProps = {
    padding: 8,
    strokeWidth: 7,
    ...presetRing,
    ...ringProps,
    percentage: ringPercent,
  }

  if (ringColorMode !== 'syncFromImage') {
    return base
  }

  const showLabel = ringProps?.showLabel ?? presetRing.showLabel ?? true

  return {
    ...base,
    ringGradientFrom:
      ringProps?.ringGradientFrom ?? syncExtras.ringGradient?.from,
    ringGradientTo: ringProps?.ringGradientTo ?? syncExtras.ringGradient?.to,
    // Labelled rings wait for image-derived gradient; compact rings use preset immediately.
    holdProgressUntilImageGradient:
      ringProps?.holdProgressUntilImageGradient ??
      (showLabel ? true : false),
    imageGradientPending:
      ringProps?.imageGradientPending ?? syncExtras.imageGradientPending,
  }
}

export function ReservationMediaAvatar({
  preset,
  size: sizeProp,
  fillContainer = false,
  imageSrc,
  imageAlt = '',
  walletAddress,
  fallback,
  ringColorMode,
  imageOnly = false,
  showRing = false,
  ringOutside = false,
  ringPercent = 0,
  ringProps,
  shape = 'circle',
  className,
  innerClassName,
  showLockBadge = false,
  lockBadgeSize: lockBadgeSizeVariant = 'md',
  crossOrigin,
  priority = false,
  loading = 'lazy',
  children,
}: ReservationMediaAvatarProps) {
  const sizePx = resolveSizePx(preset, sizeProp)
  const presetRing = preset
    ? RESERVATION_MEDIA_AVATAR_PRESETS[preset].ring
    : {}

  const effectiveShowRing = imageOnly ? false : showRing

  const imageLoadProps = priority
    ? ({ priority: true as const } as const)
    : ({ loading } as const)

  const resolvedImageSrc =
    imageSrc?.trim() && isNextImageCompatibleSrc(imageSrc)
      ? imageSrc.trim()
      : null

  const imageKeyForHook =
    !imageOnly &&
    ringColorMode === 'syncFromImage' &&
    !children &&
    resolvedImageSrc
      ? resolvedImageSrc
      : null

  const { ringGradient, onAvatarImageLoad, onAvatarImageError, imageGradientPending } =
    useRingGradientFromImage(imageKeyForHook)

  const mergedRing = buildRingProps(
    ringPercent,
    presetRing,
    ringProps,
    ringColorMode,
    {
      ringGradient: ringGradient ?? null,
      imageGradientPending,
    },
  )

  const useContainedRingShell =
    effectiveShowRing &&
    shape === 'circle' &&
    sizePx != null &&
    !fillContainer

  // `size` is the outer footprint: with a ring the photo shrinks to fit inside it,
  // so an avatar never grows when a ring is added.
  const ringInset =
    useContainedRingShell && sizePx != null && !ringOutside
      ? (mergedRing.padding ?? 8) * 2 + (mergedRing.strokeWidth ?? 7)
      : 0
  const imageSizePx =
    sizePx != null && useContainedRingShell ? Math.max(8, sizePx - ringInset) : sizePx

  const ringShell =
    useContainedRingShell && sizePx != null && imageSizePx != null
      ? computeReservationRingShellLayout(imageSizePx, {
          padding: mergedRing.padding,
          strokeWidth: mergedRing.strokeWidth,
        })
      : null

  const ringEl = effectiveShowRing ? (
    shape === 'square' ? (
      <div className="pointer-events-none absolute bottom-0.5 right-0.5 z-[1] h-[18px] w-[18px]">
        <ReservationProgressRing {...mergedRing} />
      </div>
    ) : (
      <ReservationProgressRing
        {...mergedRing}
        className={cn('z-[1]', ringProps?.className)}
        imageDiameter={imageSizePx != null && !fillContainer ? imageSizePx : undefined}
        containInParent={useContainedRingShell}
      />
    )
  ) : null

  const innerDefault = (() => {
    if (resolvedImageSrc) {
      return (
        <Image
          src={resolvedImageSrc}
          alt={imageAlt}
          width={imageSizePx ?? 64}
          height={imageSizePx ?? 64}
          className="h-full w-full object-cover"
          {...imageLoadProps}
          crossOrigin={
            ringColorMode === 'syncFromImage' ? crossOrigin ?? 'anonymous' : crossOrigin
          }
          onLoad={(e) => onAvatarImageLoad(e.currentTarget)}
          onError={(e) => {
            onAvatarImageError()
            const target = e.target as HTMLImageElement
            target.src = getDefaultAvatarFromDocument()
          }}
        />
      )
    }

    if (fallback != null) return fallback

    return (
      <Image
        src={getDefaultAvatarFromDocument()}
        alt={imageAlt || 'Avatar'}
        width={sizePx ?? 32}
        height={sizePx ?? 32}
        className="h-full w-full object-cover"
        {...imageLoadProps}
      />
    )
  })()

  const innerWrapClass =
    shape === 'circle'
      ? cn(
          'overflow-hidden rounded-full border border-border bg-muted',
          ringShell ? 'absolute z-0' : 'relative h-full w-full',
          innerClassName,
        )
      : cn('relative h-full w-full', innerClassName)

  const smallLock = lockBadgeSizeVariant === 'sm'
  const lockBadgeSize = smallLock ? 14 : 18
  const lockBadgeOverlap = smallLock ? 4 : 6
  const lockBadgeStyle =
    showLockBadge && ringShell != null && sizePx != null
      ? {
          left: ringShell.imageInset - lockBadgeOverlap,
          top: ringShell.imageInset + (imageSizePx ?? sizePx) - lockBadgeSize + lockBadgeOverlap,
        }
      : undefined

  const lockBadge = showLockBadge ? (
    <span
      className={cn(
        'pointer-events-none absolute z-[2] flex items-center justify-center rounded-full bg-black/75',
        smallLock ? 'h-[16px] w-[16px] p-[3px]' : 'h-[20px] w-[20px] p-[4px]',
        ringShell == null && (smallLock ? 'bottom-[-4px] left-[-4px]' : 'bottom-[-6px] left-[-6px]'),
      )}
      style={lockBadgeStyle}
      aria-hidden
    >
      <Lock className={cn('text-white', smallLock ? 'h-[10px] w-[10px]' : 'h-[14px] w-[14px]')} />
    </span>
  ) : null

  const outerClass = cn(
    'relative shrink-0',
    shape === 'circle' && 'rounded-full',
    shape === 'square' && 'overflow-hidden rounded-md',
    shape === 'circle' && !effectiveShowRing && !showLockBadge && 'overflow-hidden',
    className,
  )

  const outerStyle =
    !fillContainer && sizePx != null
      ? ringShell
        ? { width: ringShell.shellSize, height: ringShell.shellSize }
        : { width: sizePx, height: sizePx }
      : undefined

  const innerPositionStyle =
    ringShell != null
      ? {
          position: 'absolute' as const,
          top: ringShell.imageInset,
          left: ringShell.imageInset,
          width: imageSizePx,
          height: imageSizePx,
        }
      : undefined

  if (children != null) {
    return (
      <div className={outerClass} style={outerStyle}>
        {children}
        {lockBadge}
        {ringEl}
      </div>
    )
  }

  return (
    <div className={outerClass} style={outerStyle}>
      <div className={innerWrapClass} style={innerPositionStyle}>
        {innerDefault}
      </div>
      {lockBadge}
      {ringEl}
    </div>
  )
}
