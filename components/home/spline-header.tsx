'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from 'next-themes'
import { cn } from '@/lib/utils'

const THEME_TRANSITION_MS = 550

export function SplineHeader({ className }: { className?: string }) {
  const { resolvedTheme } = useTheme()
  const frame = useRef<HTMLIFrameElement>(null)
  const theme = useRef(resolvedTheme)
  const [src, setSrc] = useState<string>()
  const [visible, setVisible] = useState(false)

  const sendTheme = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ splineTheme: theme.current === 'dark' ? 'dark' : 'light' }, '*')
  }, [])

  useEffect(() => {
    theme.current = resolvedTheme
    sendTheme()
  }, [resolvedTheme, sendTheme])

  useEffect(() => {
    let timer: number | undefined
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.data !== 'spline-ready') return
      sendTheme()
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setVisible(true), theme.current === 'dark' ? THEME_TRANSITION_MS : 0)
    }
    window.addEventListener('message', onMessage)
    setSrc('/api/spline-header')
    return () => {
      window.removeEventListener('message', onMessage)
      window.clearTimeout(timer)
    }
  }, [sendTheme])

  return (
    <div
      className={cn(
        'h-[calc(var(--header-h)*0.78)] overflow-hidden',
        '[mask-image:linear-gradient(to_bottom,black_55%,transparent)]',
        className,
      )}
    >
      <iframe
        ref={frame}
        src={src}
        title="DripDrop"
        tabIndex={-1}
        sandbox="allow-scripts"
        className={cn(
          'block h-[var(--header-h)] w-full border-0 transition-opacity duration-300',
          visible ? 'opacity-100' : 'opacity-0',
        )}
      />
    </div>
  )
}
