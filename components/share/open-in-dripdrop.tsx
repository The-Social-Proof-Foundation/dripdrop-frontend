'use client'

import { useEffect } from 'react'

export function OpenInDripDrop({ href }: { href: string }) {
  useEffect(() => {
    const ua = navigator.userAgent || ''
    const ios =
      /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    if (!ios) return
    try {
      if (sessionStorage.getItem('dripdrop-autopen') === '1') return
      sessionStorage.setItem('dripdrop-autopen', '1')
    } catch {
      /* private mode */
    }
    window.location.replace(href)
  }, [href])

  return (
    <a
      href={href}
      className="absolute bottom-[18%] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/45 bg-white/55 px-5 py-3.5 text-[17px] font-semibold text-neutral-900 backdrop-blur-xl"
    >
      Open in DripDrop
    </a>
  )
}
