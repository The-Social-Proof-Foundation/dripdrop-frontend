'use client'

import { useOpenInApp } from '@/components/share/open-in-dripdrop'

/** Tries the app once on mobile; for server-rendered share pages that can't call the hook. */
export function OpenInAppTrigger({ href }: { href: string }) {
  useOpenInApp(href)
  return null
}
