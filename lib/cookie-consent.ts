'use client'

import { useSyncExternalStore } from 'react'
import Cookies from 'js-cookie'

/** Unset means Google Analytics never loads, whatever the visitor chose. */
export const GA_ID = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID?.trim()

const COOKIE = 'cookieConsent'
const EVENT = 'dripdrop:cookie-consent'

/**
 * `undecided`: visitor is somewhere that needs consent, so the banner shows and analytics stays off.
 * `not_required`: no banner, analytics on. `locating`: location not known yet, so neither.
 */
export type CookieChoice = 'accepted' | 'declined' | 'undecided' | 'not_required' | 'locating'

/** EU/EEA and UK (GDPR). */
const CONSENT_COUNTRIES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR',
  'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU',
  'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'GB',
]
const CONSENT_US_STATES = ['CA', 'VA', 'CO', 'CT', 'UT', 'TX']

let consentRequired: boolean | null = null
let locating = false

async function locate() {
  if (locating || consentRequired !== null) return
  locating = true
  try {
    const data = await (await fetch('https://ipapi.co/json/')).json()
    consentRequired =
      !data.country_code ||
      CONSENT_COUNTRIES.includes(data.country_code) ||
      (data.country_code === 'US' && CONSENT_US_STATES.includes(data.region_code))
  } catch {
    // Unknown location: ask.
    consentRequired = true
  }
  notify()
}

let settingsOpen = false

function notify() {
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  if (readChoice() === 'locating') void locate()
  return () => window.removeEventListener(EVENT, onChange)
}

function readChoice(): CookieChoice {
  const saved = Cookies.get(COOKIE)
  if (saved === 'accepted' || saved === 'declined') return saved
  // The old banner saved 'true' without offering a way to decline, so those visitors are asked again.
  const gpc = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl
  if (gpc) return 'declined'
  if (consentRequired === null) return 'locating'
  return consentRequired ? 'undecided' : 'not_required'
}

export function saveCookieChoice(choice: 'accepted' | 'declined') {
  const withdrawing = choice === 'declined' && ['accepted', 'not_required'].includes(readChoice())
  Cookies.set(COOKIE, choice, { expires: 365, sameSite: 'lax' })
  settingsOpen = false
  if (withdrawing) {
    // Google queues events and would still send them, so unload its script instead of leaving it idle.
    ;(window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = true
    clearAnalyticsCookies()
    window.location.reload()
    return
  }
  notify()
}

/** Shows the banner again so a visitor can change an earlier choice. */
export function openCookieSettings() {
  settingsOpen = true
  notify()
}

/** `null` during server rendering and hydration, before the cookie can be read. */
export function useCookieChoice(): CookieChoice | null {
  return useSyncExternalStore<CookieChoice | null>(subscribe, readChoice, () => null)
}

export function useCookieSettingsOpen(): boolean {
  return useSyncExternalStore(subscribe, () => settingsOpen, () => false)
}

/** Google sets its cookies on the parent domain, so try every level of the hostname. */
export function clearAnalyticsCookies() {
  const parts = window.location.hostname.split('.')
  for (const name of Object.keys(Cookies.get())) {
    if (name !== '_ga' && !name.startsWith('_ga_')) continue
    Cookies.remove(name)
    for (let i = 0; i < parts.length - 1; i += 1) {
      Cookies.remove(name, { domain: `.${parts.slice(i).join('.')}` })
    }
  }
}
