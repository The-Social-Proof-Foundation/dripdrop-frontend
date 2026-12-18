/** Addresses of the legal documents in /legal, safe to import from client components. */
export type LegalSlug =
  | 'terms-of-service'
  | 'community-guidelines'
  | 'music-terms'
  | 'copyright-policy'
  | 'creator-agreement'
  | 'branded-content-policy'
  | 'payments-policy'
  | 'eula'
  | 'child-safety'
  | 'privacy-policy'
  | 'cookie-policy'

export const legalHref = (slug: LegalSlug) => `/legal/${slug}` as const

export const LEGAL_LINKS = {
  index: '/legal',
  termsOfService: legalHref('terms-of-service'),
  communityGuidelines: legalHref('community-guidelines'),
  musicTerms: legalHref('music-terms'),
  copyrightPolicy: legalHref('copyright-policy'),
  creatorAgreement: legalHref('creator-agreement'),
  brandedContentPolicy: legalHref('branded-content-policy'),
  paymentsPolicy: legalHref('payments-policy'),
  eula: legalHref('eula'),
  childSafety: legalHref('child-safety'),
  privacyPolicy: legalHref('privacy-policy'),
  cookiePolicy: legalHref('cookie-policy'),
} as const

/** MySocial agreements the DripDrop documents refer to; they live on the MySocial site. */
export const MYSOCIAL_LEGAL_LINKS = {
  walletAgreement: 'https://mysocial.network/legal/wallet-agreement',
  mydataAgreement: 'https://mysocial.network/legal/mydata-agreement',
} as const

export const TERMS_URL = LEGAL_LINKS.termsOfService
export const PRIVACY_URL = LEGAL_LINKS.privacyPolicy
