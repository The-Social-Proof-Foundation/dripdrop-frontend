'use client'

import { useEffect } from 'react'

/** One attempt per link, so coming back to Safari does not loop. */
export function useOpenInApp(href: string | null) {
  useEffect(() => {
    if (!href) return
    const ua = navigator.userAgent || ''
    const mobile =
      /iPad|iPhone|iPod|Android/i.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (!mobile) return
    const key = `dripdrop-autopen:${href}`
    try {
      if (sessionStorage.getItem(key) === '1') return
      sessionStorage.setItem(key, '1')
    } catch {
      /* private mode */
    }
    window.location.href = href
  }, [href])
}

export function OpenInDripDrop({ href, className = '' }: { href: string; className?: string }) {
  useOpenInApp(href)

  return (
    <a
      href={href}
      className={`absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/70 bg-white/70 px-4 py-3 text-base font-semibold text-neutral-900 shadow-lg backdrop-blur-xl ${className || 'bottom-[18%]'}`}
    >
      Open in DripDrop
    </a>
  )
}

