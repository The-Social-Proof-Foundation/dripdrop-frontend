'use client';

import { useEffect } from 'react'
import Script from 'next/script'
import { GA_ID, clearAnalyticsCookies, useCookieChoice } from '@/lib/cookie-consent'

/** Loads once the visitor accepts, or right away where consent isn't required. */
export default function GoogleAnalytics() {
  const choice = useCookieChoice()
  const enabled = choice === 'accepted' || choice === 'not_required'

  useEffect(() => {
    if (!choice || choice === 'locating' || !GA_ID) return
    // Google's own off switch: stops an already loaded script if consent is withdrawn.
    ;(window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = !enabled
    if (!enabled) clearAnalyticsCookies()
  }, [choice, enabled])

  if (!GA_ID || !enabled) return null

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());

          gtag('config', '${GA_ID}');
        `}
      </Script>
    </>
  )
}
