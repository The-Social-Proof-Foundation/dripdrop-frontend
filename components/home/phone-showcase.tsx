'use client'

import Image from 'next/image'
import { cn } from '@/lib/utils'

/** A light and dark capture of the same screen; each shows in its theme. */
type Screen = { light: string; dark: string }

/**
 * Screenshot slots, left to right. Drop app screenshots (iPhone portrait, ~1179×2556)
 * into /public and put their paths here; `null` draws an empty screen.
 */
const SCREENS: (Screen | null)[] = [
  null,
  { light: '/screens/swap-light.webp', dark: '/screens/swap-dark.webp' },
  null,
  null,
  null,
]

/** Stacked fan: offset from centre (% of phone width), scale, and turn. */
const FAN = [
  { x: -104, spread: '-7vw', scale: 0.78, z: 10, rotate: -6, y: '8vh' },
  { x: -56, spread: '-3.5vw', scale: 0.89, z: 20, rotate: -3, y: '4vh' },
  { x: 0, spread: '0vw', scale: 1, z: 30, rotate: 0, y: '0vh' },
  { x: 56, spread: '3.5vw', scale: 0.89, z: 20, rotate: 3, y: '4vh' },
  { x: 104, spread: '7vw', scale: 0.78, z: 10, rotate: 6, y: '8vh' },
]

/** Five phones stacked on the center, fading out through a gradient. */
export function PhoneFan({ className }: { className?: string }) {
  return (
    <div
      className={cn('relative mx-auto mt-[var(--hero-gap)] h-[min(54vh,600px)] w-full', className)}
      style={{
        maskImage: 'linear-gradient(to bottom, black 46%, transparent 78%)',
        WebkitMaskImage: 'linear-gradient(to bottom, black 46%, transparent 78%)',
      }}
    >
      {SCREENS.map((src, i) => {
        const fan = FAN[i]
        return (
          <div
            key={i}
            className="absolute left-1/2 top-0 aspect-[9/19.5] h-full"
            style={{
              zIndex: fan.z,
              transformOrigin: '50% 18%',
              transform: `translateX(calc(-50% + ${fan.x}% + ${fan.spread})) translateY(${fan.y}) scale(${fan.scale}) rotate(${fan.rotate}deg)`,
              filter: 'drop-shadow(0 28px 22px rgba(0,0,0,0.45))',
            }}
          >
            <PhoneSilhouette src={src} index={i} scale={fan.scale} dimmed={i !== 2} />
          </div>
        )
      })}
    </div>
  )
}

/**
 * iPhone 16 Pro glass is 62pt on a 402pt screen. The stack scales the back phones,
 * so the radius is divided by that scale and stays the same size on every phone.
 */
function PhoneSilhouette({
  src,
  index,
  dimmed,
  scale,
}: {
  src: Screen | null
  index: number
  dimmed: boolean
  scale: number
}) {
  const outer = `calc(18cqw / ${scale})`
  const bezel = `calc(2.6cqw / ${scale})`
  const screen = `calc(15.4cqw / ${scale})`
  return (
    <div className="h-full w-full [container-type:size]">
      <div
        className="relative h-full w-full bg-neutral-900 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] ring-1 ring-black/15 dark:bg-neutral-700 dark:ring-white/25"
        style={{ borderRadius: outer, padding: bezel }}
      >
      {/* Side buttons */}
      <span aria-hidden className="absolute -left-[3px] top-[18%] h-[6%] w-[3px] rounded-l bg-neutral-800 dark:bg-neutral-600" />
      <span aria-hidden className="absolute -left-[3px] top-[27%] h-[9%] w-[3px] rounded-l bg-neutral-800 dark:bg-neutral-600" />
      <span aria-hidden className="absolute -right-[3px] top-[24%] h-[13%] w-[3px] rounded-r bg-neutral-800 dark:bg-neutral-600" />

      <div
        className="relative h-full w-full overflow-hidden bg-neutral-100 dark:bg-black"
        style={{ borderRadius: screen }}
      >
        {src ? (
          <>
            <Image src={src.light} alt={`DripDrop screen ${index + 1}`} fill sizes="260px" className="object-cover dark:hidden" />
            <Image src={src.dark} alt={`DripDrop screen ${index + 1}`} fill sizes="260px" className="hidden object-cover dark:block" />
          </>
        ) : null}
        {/* Dynamic Island: 126×37pt on the 402×874pt 16 Pro display. */}
        <span aria-hidden className="absolute left-1/2 top-[1.5%] h-[4.2%] w-[31%] -translate-x-1/2 rounded-full bg-black" />
        {dimmed && <span aria-hidden className="absolute inset-0 bg-black/15 dark:bg-black/35" />}
      </div>
      </div>
    </div>
  )
}
