'use client'

import { useMemo, useRef, useEffect, useState, useId } from 'react'
import { Lock } from 'lucide-react'

// Hook to detect mobile screen size
function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768) // md breakpoint (standard mobile)
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  return isMobile
}

export interface ReservationProgressRingProps {
  percentage: number // 0-100 (can exceed 100)
  strokeWidth?: number // Width of the ring stroke
  padding?: number // Padding between image and ring (default: 8px)
  className?: string
  scale?: number // Scale factor for hover effects (default: 1)
  isOwnProfile?: boolean // Whether this is the logged-in user's own profile
  showLabel?: boolean // Whether to show the Reserve/X%/Launch SPT label (default: true)
  /** Opacity for the ring track when using a white stroke (0–1). When omitted, track uses a very light `--border` stroke. */
  backgroundOpacity?: number
  /** When set (e.g. trading off), shown instead of "Launch SPT" for own profile above 100% */
  launchSptUnavailableLabel?: string | null
  /**
   * `tokenBrand`: same greens as `GradientText` / SPT sentiment gauge — #DFFFA8 → var(--highlight), top-to-bottom.
   * `default`: var(--highlight) → var(--idle-highlight), diagonal.
   */
  progressGradientPreset?: 'default' | 'tokenBrand'
  /**
   * When both are set, overrides `progressGradientPreset` (e.g. from `gradientStopsFromAverageRgb` in `lib/image-average-color`).
   */
  ringGradientFrom?: string
  ringGradientTo?: string
  /**
   * When set (e.g. image average + `contrastTextForRgb`), pill uses this instead of `var(--highlight)` / black.
   */
  labelStyle?: { backgroundColor: string; color: string }
  /** Small lock before the percentage while the profile is still in reservation. */
  showLock?: boolean
  /**
   * When true with `imageGradientPending`, the progress arc stays hidden so the tokenBrand/yellow preset
   * does not flash before `ringGradientFrom` / `ringGradientTo` are sampled from the avatar.
   */
  holdProgressUntilImageGradient?: boolean
  /** From `useRingGradientFromImage`; when true and `holdProgressUntilImageGradient`, arc is not shown. */
  imageGradientPending?: boolean
  /** Inner avatar diameter (px). When set, skips parent measurement (avoids wrong default size in compact layouts). */
  imageDiameter?: number
  /**
   * When true, ring is positioned at the top-left of its shell (no negative inset).
   * Use when the parent is sized to the full ring (`shellSize`), e.g. compact nav avatars inside overflow-hidden menus.
   */
  containInParent?: boolean
}

/** Outer box size for an avatar + ring; matches `ReservationProgressRing` layout math. */
export function computeReservationRingShellLayout(
  imageDiameter: number,
  options: { padding?: number; strokeWidth?: number } = {},
): { shellSize: number; imageInset: number } {
  const padding = options.padding ?? 8
  const strokeWidth = options.strokeWidth ?? 7
  const shellSize = imageDiameter + padding * 2 + strokeWidth
  const imageInset = padding + strokeWidth / 2
  return { shellSize, imageInset }
}

/**
 * Circular progress ring component that starts from the bottom and goes clockwise
 * Used to show reservation pool progress around profile images
 * Size is dynamically calculated based on container width
 */
export function ReservationProgressRing({
  percentage,
  strokeWidth,
  padding = 8,
  className = '',
  scale = 1,
  isOwnProfile = false,
  showLabel = true,
  backgroundOpacity,
  launchSptUnavailableLabel = null,
  progressGradientPreset = 'default',
  ringGradientFrom,
  ringGradientTo,
  labelStyle,
  showLock = false,
  holdProgressUntilImageGradient = false,
  imageGradientPending = false,
  imageDiameter,
  containInParent: containInParentProp,
}: ReservationProgressRingProps) {
  const containInParent = containInParentProp ?? imageDiameter != null
  const containerRef = useRef<HTMLDivElement>(null)
  const [measuredSize, setMeasuredSize] = useState(() => imageDiameter ?? 175)
  const imageSize = imageDiameter ?? measuredSize
  const isMobile = useIsMobile()
  const progressGradientId = useId().replace(/:/g, '')

  const useCustomRingGradient = Boolean(ringGradientFrom && ringGradientTo)
  const progressGradientFrom = useCustomRingGradient
    ? ringGradientFrom!
    : progressGradientPreset === 'tokenBrand'
      ? '#DFFFA8'
      : 'hsl(var(--highlight))'
  const progressGradientTo = useCustomRingGradient
    ? ringGradientTo!
    : progressGradientPreset === 'tokenBrand'
      ? 'hsl(var(--highlight))'
      : '#759242'
  /** Horizontal for tokenBrand & image-derived gradients (reads well on the ring after SVG rotation). */
  const progressGradientCoords =
    useCustomRingGradient || progressGradientPreset === 'tokenBrand'
      ? { x1: '0%', y1: '50%', x2: '100%', y2: '50%' }
      : { x1: '0%', y1: '0%', x2: '100%', y2: '100%' }
  
  // Use responsive stroke width: 6px for mobile, 7px for desktop
  const responsiveStrokeWidth = strokeWidth ?? (isMobile ? 6 : 7)

  // Measure the image container width dynamically (skipped when diameter is explicit).
  useEffect(() => {
    if (imageDiameter != null) {
      setMeasuredSize(imageDiameter)
      return
    }

    const updateSize = () => {
      if (containerRef.current) {
        // Find the parent container (the image wrapper)
        const parent = containerRef.current.parentElement
        if (parent) {
          const width = parent.offsetWidth
          if (width > 0) {
            setMeasuredSize(width)
          }
        }
      }
    }

    updateSize()

    // Use ResizeObserver for better performance
    const resizeObserver = new ResizeObserver(() => {
      updateSize()
    })

    if (containerRef.current?.parentElement) {
      resizeObserver.observe(containerRef.current.parentElement)
    }

    return () => {
      resizeObserver.disconnect()
    }
  }, [imageDiameter])

  // Ring size includes image size + padding on both sides + stroke width
  const ringSize = imageSize + (padding * 2) + responsiveStrokeWidth
  
  // Calculate radius and circumference
  const radius = useMemo(() => {
    return (ringSize - responsiveStrokeWidth) / 2
  }, [ringSize, responsiveStrokeWidth])

  const circumference = useMemo(() => {
    return 2 * Math.PI * radius
  }, [radius])

  // Calculate stroke dash offset
  // SVG circles start drawing at 3 o'clock (right) by default
  // We rotate the entire SVG 90deg, so it now starts at 6 o'clock (bottom)
  // To reveal progress clockwise from bottom:
  // - Start with full circumference (0% visible, everything hidden)
  // - Subtract progress to reveal clockwise
  // - When progress = 0%, offset = circumference (nothing visible)
  // - When progress = 100%, offset = circumference - circumference = 0 (full circle visible)
  const targetOffset = useMemo(() => {
    const progress = Math.max(0, Math.min(100, percentage))
    // Start with full offset (0% visible)
    const startOffset = circumference
    // Subtract progress to reveal clockwise
    const progressAmount = (progress / 100) * circumference
    return startOffset - progressAmount
  }, [percentage, circumference])

  const revealProgressArc =
    percentage > 0 &&
    (!holdProgressUntilImageGradient || !imageGradientPending)

  // Animation state - start at 0% (full offset, nothing visible)
  const [animatedOffset, setAnimatedOffset] = useState(() => circumference)

  useEffect(() => {
    if (!revealProgressArc) {
      setAnimatedOffset(circumference)
      return
    }

    // Full (or over) reservation / SPT progress: show a complete ring immediately, no ease-in animation.
    if (Number.isFinite(percentage) && percentage >= 100) {
      setAnimatedOffset(targetOffset)
      return
    }

    const duration = 800
    const startTime = Date.now()
    const startOffset = circumference

    const animate = () => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      const easeOutCubic = 1 - Math.pow(1 - progress, 3)
      const currentOffset = startOffset + (targetOffset - startOffset) * easeOutCubic
      setAnimatedOffset(currentOffset)

      if (progress < 1) {
        requestAnimationFrame(animate)
      } else {
        setAnimatedOffset(targetOffset)
      }
    }

    requestAnimationFrame(animate)
  }, [targetOffset, circumference, revealProgressArc, percentage])

  // Center point (centered on the ring, which is larger than the image)
  const center = ringSize / 2
  
  // Negative inset centers ring around a sizePx×sizePx parent; contained layout uses a pre-sized shell instead.
  const offsetPosition = containInParent
    ? 0
    : -padding - responsiveStrokeWidth / 2

  // Label: always show real fill %; own profile over 100% shows launch CTA
  const labelText = useMemo(() => {
    if (isOwnProfile && percentage > 100) {
      return launchSptUnavailableLabel?.trim() ? launchSptUnavailableLabel : 'Launch SPT'
    }
    const safe = Number.isFinite(percentage) ? percentage : 0
    const rounded = Math.max(0, Math.min(999, Math.round(safe)))
    return `${rounded}%`
  }, [percentage, isOwnProfile, launchSptUnavailableLabel])

  // Calculate label position
  // Position label at the bottom of the ring, overlaying the ring itself
  // The ring center is at (center, center), radius is `radius`
  // Bottom of ring is at center + radius
  // Position label so it overlays the bottom portion of the ring
  const labelTop = center + radius
  const labelLeft = center // Center horizontally

  return (
    <div
      ref={containerRef}
      className="absolute pointer-events-none"
      style={{
        top: offsetPosition,
        left: offsetPosition,
        width: ringSize,
        height: ringSize,
      }}
    >
      <svg
        width={ringSize}
        height={ringSize}
        className={`${className} transition-transform duration-300 ease-out origin-center`}
        style={{
          transform: `rotate(90deg) scale(var(--ring-scale, ${scale}))`, // Rotate entire SVG 90deg so it starts at bottom, then scale
          transformOrigin: 'center',
        }}
      >
        <defs>
          <linearGradient
            id={progressGradientId}
            {...progressGradientCoords}
          >
            <stop offset="0%" stopColor={progressGradientFrom} />
            <stop offset="100%" stopColor={progressGradientTo} />
          </linearGradient>
        </defs>
        
        {/* Background track: explicit white alpha, or faint border token so it stays visible but unobtrusive in any theme */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={
            backgroundOpacity !== undefined
              ? `rgba(255,255,255,${backgroundOpacity})`
              : 'hsl(var(--border))'
          }
          strokeWidth={responsiveStrokeWidth}
          className={backgroundOpacity === undefined ? 'opacity-[0.14]' : ''}
        />
        
        {/* Progress circle — omitted while waiting for image-derived gradient so tokenBrand does not flash */}
        {revealProgressArc && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={`url(#${progressGradientId})`}
            strokeWidth={responsiveStrokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={animatedOffset}
            strokeLinecap="round"
          />
        )}
      </svg>
      
      {/* Label box at the bottom, overlaying the ring */}
      {showLabel && (
        <div
          className="absolute pointer-events-none z-10 pb-2"
          style={{
            top: labelTop,
            left: labelLeft,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <div
            className={
              labelStyle
                ? 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium whitespace-nowrap'
                : 'inline-flex items-center gap-1 bg-[hsl(var(--highlight))] text-black px-1.5 py-0.5 rounded text-xs font-medium whitespace-nowrap'
            }
            style={{
              boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
              ...(labelStyle
                ? {
                    backgroundColor: labelStyle.backgroundColor,
                    color: labelStyle.color,
                  }
                : {}),
            }}
          >
            {showLock && labelText.endsWith('%') ? (
              <Lock className="h-3 w-3 pr-0.5 shrink-0" strokeWidth={3} aria-hidden />
            ) : null}
            {labelText}
          </div>
        </div>
      )}
    </div>
  )
}
