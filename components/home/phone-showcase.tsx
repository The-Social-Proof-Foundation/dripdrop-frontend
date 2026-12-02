'use client'

import Image from 'next/image'
import { cn } from '@/lib/utils'

/**
 * Screenshot slots, back-left to back-right; the middle one sits in front. Drop app screenshots
 * (iPhone portrait, ~1179×2556) into /public and put their paths here; `null` draws a placeholder.
 */
const SCREENS: (string | null)[] = [null, null, null, null, null]

/** Fan layout per slot: offset from centre (% of phone width), scale, stacking order. */
const FAN = [
  { x: -104, scale: 0.78, z: 10, rotate: -6 },
  { x: -56, scale: 0.89, z: 20, rotate: -3 },
  { x: 0, scale: 1, z: 30, rotate: 0 },
  { x: 56, scale: 0.89, z: 20, rotate: 3 },
  { x: 104, scale: 0.78, z: 10, rotate: 6 },
]

/**
 * Five iPhones fanned behind each other, `var(--phone-h)` tall. A mask fades the whole fan (phones
 * and their shadows) from about a quarter of the way down, so it melts into any background.
 */
export function PhoneFan({ className }: { className?: string }) {
  return (
    <div
      style={{
        maskImage: 'linear-gradient(to bottom, black 28%, transparent 82%)',
        WebkitMaskImage: 'linear-gradient(to bottom, black 28%, transparent 82%)',
      }}
      className={cn(
        'relative flex w-full items-start justify-center',
        className,
      )}
    >
      {SCREENS.map((src, i) => {
        const fan = FAN[i]
        return (
          // Static: no load animation, the fan is already in place.
          <div
            key={i}
            className="absolute top-0 aspect-[9/19.5] h-[var(--phone-h)]"
            style={{
              zIndex: fan.z,
              transformOrigin: '50% 30%',
              transform: `translateX(${fan.x}%) scale(${fan.scale}) rotate(${fan.rotate}deg)`,
            }}
          >
            <PhoneSilhouette src={src} index={i} dimmed={i !== 2} />
          </div>
        )
      })}
    </div>
  )
}

function PhoneSilhouette({ src, index, dimmed }: { src: string | null; index: number; dimmed: boolean }) {
  return (
    <div
      className={cn(
        'relative aspect-[9/19.5] h-full w-full rounded-[2.6rem] bg-neutral-900 p-[7px] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] ring-1 ring-white/10 dark:bg-neutral-800',
      )}
    >
      {/* Side buttons */}
      <span aria-hidden className="absolute -left-[3px] top-[18%] h-[6%] w-[3px] rounded-l bg-neutral-800 dark:bg-neutral-700" />
      <span aria-hidden className="absolute -left-[3px] top-[27%] h-[9%] w-[3px] rounded-l bg-neutral-800 dark:bg-neutral-700" />
      <span aria-hidden className="absolute -right-[3px] top-[24%] h-[13%] w-[3px] rounded-r bg-neutral-800 dark:bg-neutral-700" />

      <div className="relative h-full w-full overflow-hidden rounded-[2.15rem] bg-gradient-to-b from-neutral-200 to-neutral-300 dark:from-neutral-800 dark:to-neutral-900">
        {src ? (
          <Image src={src} alt={`DripDrop screen ${index + 1}`} fill sizes="260px" className="object-cover" />
        ) : (
          <div className="flex h-1/2 items-center justify-center">
            <span className="text-xs font-medium text-neutral-400 dark:text-neutral-600">Screenshot {index + 1}</span>
          </div>
        )}
        {/* Dynamic Island */}
        <span aria-hidden className="absolute left-1/2 top-[1.6%] h-[3.4%] w-[32%] -translate-x-1/2 rounded-full bg-black" />
        {dimmed && <span aria-hidden className="absolute inset-0 bg-black/15 dark:bg-black/30" />}
      </div>
    </div>
  )
}
