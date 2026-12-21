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
          className="fixed bottom-4 md:bottom-6 left-4 right-4 md:right-6 md:left-auto z-50 bg-black/30 backdrop-blur-[6px] max-w-[520px] mx-auto md:mx-0 border border-[var(--muted-foreground)]/50 rounded-lg shadow-[0_6px_16px_rgba(0,0,0,0.15)]"
        >
          <div className="p-3 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between sm:p-2.5">
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:gap-1.5">
              <Button onClick={() => saveCookieChoice('accepted')} className="h-10 px-3 text-sm sm:h-8 sm:text-xs whitespace-nowrap bg-white text-black hover:bg-white/90 dark:border-white dark:bg-white dark:text-black dark:hover:bg-white/90 dark:hover:text-black dark:active:bg-white/80">
                Accept
              </Button>
              <Button onClick={() => saveCookieChoice('declined')} className="h-10 px-3 text-sm sm:h-8 sm:text-xs whitespace-nowrap">
                Decline
              </Button>
            </div>
            <p className="text-xs leading-snug text-white font-sans font-medium">
              We use cookies to enhance your browsing experience and analyze our traffic. See our{' '}
              <Link href={LEGAL_LINKS.cookiePolicy} className="hover:underline underline-offset-2">Cookie Policy</Link>.
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
