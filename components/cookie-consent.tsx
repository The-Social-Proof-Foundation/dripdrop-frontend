'use client'

import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from "@/components/ui/button"
import { saveCookieChoice, useCookieChoice, useCookieSettingsOpen } from '@/lib/cookie-consent'
import { LEGAL_LINKS } from '@/lib/legal-links'

export function CookieConsent() {
  const choice = useCookieChoice()
  const settingsOpen = useCookieSettingsOpen()
  const visible = choice === 'undecided' || settingsOpen

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="region"
          aria-label="Cookie choices"
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed bottom-4 md:bottom-6 left-4 right-4 md:right-6 md:left-auto z-50 max-w-[500px] md:max-w-[400px] mx-auto md:mx-0 border border-[var(--muted-foreground)]/50 rounded-lg shadow-[0_6px_16px_rgba(0,0,0,0.15)]"
        >
          <div className="bg-[var(--background-transparent)] backdrop-blur supports-[backdrop-filter]:bg-[var(--background-transparent)] rounded-lg p-4">
            <p className="text-sm text-[var(--primary)] font-sans font-medium">
              Can we use Google Analytics cookies to see how the site is used? The site works the same if you
              decline. See our{' '}
              <Link href={LEGAL_LINKS.cookiePolicy} className="underline underline-offset-2 hover:opacity-80">
                Cookie Policy
              </Link>
              .
            </p>
            {/* Same style on purpose: neither choice is pushed over the other. */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Button onClick={() => saveCookieChoice('declined')}>Decline</Button>
              <Button onClick={() => saveCookieChoice('accepted')}>Accept</Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
