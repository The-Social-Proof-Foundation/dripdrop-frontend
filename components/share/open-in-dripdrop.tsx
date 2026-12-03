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

export function OpenInDripDrop({ href }: { href: string }) {
  useOpenInApp(href)

  return (
    <a
      href={href}
      className="absolute bottom-[18%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/45 bg-white/55 px-5 py-3.5 text-[17px] font-semibold text-neutral-900 backdrop-blur-xl"
    >
      Open in DripDrop
    </a>
  )
}

