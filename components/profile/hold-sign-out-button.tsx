'use client'

import { useRef, useState, type MouseEvent, type ReactNode, type TouchEvent } from 'react'
import { motion, useAnimation } from 'framer-motion'
import { LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'

type HoldSignOutButtonProps = {
  onConfirm: () => void
  holdDuration?: number
  text?: string
  holdText?: string
  icon?: ReactNode
  className?: string
}

/**
 * Press and hold to sign out, as mysocial-frontend's `HoldBtn`: a red fill sweeps across the row
 * over `holdDuration`, and signing out fires when it reaches the end. Letting go early rewinds it.
 */
export function HoldSignOutButton({
  onConfirm,
  holdDuration = 650,
  text = 'Sign Out',
  holdText = 'Keep holding...',
  icon = <LogOut className="mx-2 h-4 w-4 shrink-0" />,
  className = '',
}: Readonly<HoldSignOutButtonProps>) {
  const [isHolding, setIsHolding] = useState(false)
  const controls = useAnimation()
  const holdingRef = useRef(false)
  const firedRef = useRef(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const start = (e: MouseEvent<HTMLButtonElement> | TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if ('button' in e && e.button !== 0) return
    firedRef.current = false
    holdingRef.current = true
    setIsHolding(true)
    controls.set({ width: '0%' })
    void controls
      .start({ width: '100%', transition: { duration: holdDuration / 1000, ease: 'linear' } })
      .then(() => {
        if (!holdingRef.current || firedRef.current) return
        firedRef.current = true
        holdingRef.current = false
        onConfirm()
      })
  }

  const end = (e: MouseEvent<HTMLButtonElement> | TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    if (holdingRef.current && !firedRef.current) {
      holdingRef.current = false
      setIsHolding(false)
      controls.stop()
      void controls.start({ width: '0%', transition: { duration: 0.12, ease: 'easeOut' } })
    }
    buttonRef.current?.blur()
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      className={cn('relative w-full touch-none overflow-hidden', className)}
      onMouseDown={start}
      onMouseUp={end}
      onMouseLeave={end}
      onTouchStart={start}
      onTouchEnd={end}
      onTouchCancel={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      <motion.span
        aria-hidden
        initial={{ width: '0%' }}
        animate={controls}
        className="pointer-events-none absolute inset-y-0 left-0 z-0 bg-red-500/25 dark:bg-red-400/25"
      />
      <span className="relative z-10 flex w-full select-none items-center gap-2.5">
        {icon}
        <span>{isHolding ? holdText : text}</span>
      </span>
    </button>
  )
}
