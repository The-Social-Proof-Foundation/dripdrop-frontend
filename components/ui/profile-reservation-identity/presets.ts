import type { ReservationProgressRingProps } from '@/components/ui/reservation-progress-ring'

export type ReservationMediaRingDefaults = Pick<
  ReservationProgressRingProps,
  | 'padding'
  | 'strokeWidth'
  | 'showLabel'
  | 'backgroundOpacity'
  | 'progressGradientPreset'
>

export const RESERVATION_MEDIA_AVATAR_PRESETS = {
  xs: {
    size: 18,
    ring: {
      padding: 1,
      strokeWidth: 1,
      showLabel: false,
      backgroundOpacity: 0.15,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  /** Compact row (governance nominee list, ~h-7 avatar). */
  governanceNominee: {
    size: 28,
    ring: {
      padding: 2,
      strokeWidth: 1.85,
      showLabel: false,
      backgroundOpacity: 0.08,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  sm: {
    size: 30,
    ring: {
      padding: 3,
      strokeWidth: 2,
      showLabel: false,
      backgroundOpacity: 0.15,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  md: {
    size: 36,
    ring: {
      padding: 3.25,
      strokeWidth: 1.75,
      showLabel: false,
      backgroundOpacity: 0.15,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  mdMarquee: {
    size: 32,
    ring: {
      padding: 3.25,
      strokeWidth: 1.65,
      showLabel: false,
      backgroundOpacity: 0.15,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  mdMarqueeCorner: {
    size: 32,
    ring: {
      padding: 2,
      strokeWidth: 1.5,
      showLabel: false,
      backgroundOpacity: 0.15,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  lg: {
    size: 52,
    ring: {
      padding: 4,
      strokeWidth: 2.35,
      showLabel: false,
      backgroundOpacity: 0.08,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  /** Wallet profile hero avatar (175–200px `fillContainer` on /wallet). */
  walletProfile: {
    size: 185,
    ring: {
      padding: 4,
      strokeWidth: 3.35,
      showLabel: false,
      backgroundOpacity: 0.08,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  /** Main nav trigger (~38px) and profile dropdown trigger. */
  navTrigger: {
    size: 38,
    ring: {
      padding: 3.5,
      strokeWidth: 2,
      showLabel: false,
      backgroundOpacity: 0.08,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
  /** Main nav / profile dropdown header row (~48px). */
  navDropdown: {
    size: 48,
    ring: {
      padding: 4,
      strokeWidth: 2.35,
      showLabel: false,
      backgroundOpacity: 0.08,
      progressGradientPreset: 'tokenBrand',
    } satisfies ReservationMediaRingDefaults,
  },
} as const

export type ReservationMediaAvatarPreset = keyof typeof RESERVATION_MEDIA_AVATAR_PRESETS
