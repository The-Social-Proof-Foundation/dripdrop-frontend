'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { gsap } from 'gsap'
import { ScrollSmoother } from 'gsap/ScrollSmoother'
import { LiquidGlassMaterial } from '@/components/nav/liquid-glass-capsule'

gsap.registerPlugin(ScrollSmoother)

/** Same idea as the walkthrough "Swipe up to continue" hint: a chevron that rises a little. */
export function ScrollHint({ children }: { children?: React.ReactNode }) {
  const [gone, setGone] = useState(false)
  const goneRef = useRef(false)

  useEffect(() => {
    const tick = () => {
      const smoother = ScrollSmoother.get()
      const y = smoother ? smoother.scrollTop() : window.scrollY
      const next = y > 16
      if (next === goneRef.current) return
      goneRef.current = next
      setGone(next)
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
    }
  }, [])

  return (
    <div
      className="pointer-events-none flex flex-col items-center gap-3 transition-opacity duration-300 ease-out"
      style={{ opacity: gone ? 0 : 1, visibility: gone ? 'hidden' : 'visible', transitionProperty: 'opacity, visibility' }}
    >
      <span className="scroll-hint-chevron inline-flex drop-shadow-[0_6px_10px_rgba(0,0,0,0.28)]">
        <LiquidGlassMaterial
          shape="capsule"
          className="flex h-7 w-7 items-center justify-center text-foreground"
        >
          <ChevronDown className="relative z-10 h-3.5 w-3.5" strokeWidth={2.5} />
        </LiquidGlassMaterial>
      </span>
      <span className="font-sans text-xs font-medium text-muted-foreground">
        <span className="sm:hidden">scroll down to continue</span>
        <span className="hidden sm:inline">Scroll down to continue</span>
      </span>
      {/* Fades with the hint (e.g. the TestFlight countdown). */}
      {children}
    </div>
  )
}
