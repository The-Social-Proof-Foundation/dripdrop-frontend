'use client'

import { useEffect, useState } from 'react'
import { LiquidGlassMaterial } from '@/components/nav/liquid-glass-capsule'

/** TestFlight opens at the start of this day, local time. */
const LAUNCH_AT = new Date(2027, 0, 1, 0, 0, 0, 0).getTime()

function remainingParts(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

export function AlphaCountdown() {
  const [now, setNow] = useState<number | null>(null)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  const left = now == null ? null : LAUNCH_AT - now
  const live = left != null && left <= 0
  const parts = left == null ? null : remainingParts(left)

  const units =
    parts == null
      ? null
      : [
          { value: parts.days, suffix: 'd' },
          { value: parts.hours, suffix: 'h' },
          { value: parts.minutes, suffix: 'm' },
          { value: parts.seconds, suffix: 's' },
        ]

  return (
    <LiquidGlassMaterial
      shape="capsule"
      className="pointer-events-auto mb-3 w-max whitespace-nowrap font-sans text-xs font-medium"
      style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 18px 6px 14px' }}
    >
      <span aria-hidden>🚨</span>
      <span className="text-muted-foreground" style={{ marginLeft: 10 }}>
        TestFlight Dropping In:
      </span>
      <span className="font-semibold tabular-nums" style={{ marginLeft: 14 }}>
        {units == null ? (
          '—'
        ) : live ? (
          'Live on TestFlight'
        ) : (
          units.map((unit, index) => (
            <span key={unit.suffix} style={{ marginLeft: index === 0 ? 0 : 12 }}>
              {unit.value}
              <span className="text-muted-foreground">{unit.suffix}</span>
            </span>
          ))
        )}
      </span>
      <span aria-hidden style={{ marginLeft: 14 }}>
        🚨
      </span>
    </LiquidGlassMaterial>
  )
}
