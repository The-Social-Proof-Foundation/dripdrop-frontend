import type {
  InviteCode,
  InvitePreview,
  OnboardResult,
  WaitlistProgram,
  WaitlistStatus,
} from './waitlist-types'
import { getApiAccessToken } from './mysocial-session'

function getBackendUrl(): string {
  // Browser calls same-origin proxy; Next rewrites to DRIPDROP_API_URL server-side.
  if (typeof window !== 'undefined') {
    return '/api/backend'
  }
  const url =
    process.env.DRIPDROP_API_URL ||
    process.env.NEXT_PUBLIC_DRIPDROP_API_URL ||
    'http://127.0.0.1:5050'
  return url.replace(/\/$/, '')
}

export class DripdropApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'DripdropApiError'
    this.status = status
    this.code = code
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, ...init } = options
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init.headers as Record<string, string>),
  }

  if (auth) {
    const token = await getApiAccessToken()
    if (!token) {
      throw new DripdropApiError('Not authenticated', 401)
    }
    headers.Authorization = `Bearer ${token}`
  }

  if (init.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json'
  }

  let res: Response
  try {
    res = await fetch(`${getBackendUrl()}${path}`, { ...init, headers })
  } catch {
    const hint =
      typeof window !== 'undefined'
        ? 'Start dripdrop-backend locally (DRIPDROP_API_URL in .env, default http://127.0.0.1:5050).'
        : 'Set DRIPDROP_API_URL or NEXT_PUBLIC_DRIPDROP_API_URL.'
    throw new DripdropApiError(`Cannot reach DripDrop API. ${hint}`, 0, 'network_error')
  }

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    const bodyError = (data as { error?: string; message?: string }).error
    const bodyMessage = (data as { message?: string }).message
    const message = bodyError || bodyMessage || `Request failed (${res.status})`
    const code = (data as { code?: string }).code

    // Next.js rewrite proxy returns 500 with no JSON body when backend is down.
    if (res.status >= 500 && !bodyError && !bodyMessage) {
      const hint =
        typeof window !== 'undefined'
          ? 'Start dripdrop-backend locally (DRIPDROP_API_URL in .env, default http://127.0.0.1:5050).'
          : 'Set DRIPDROP_API_URL or NEXT_PUBLIC_DRIPDROP_API_URL.'
      throw new DripdropApiError(`Cannot reach DripDrop API. ${hint}`, 0, 'network_error')
    }

    throw new DripdropApiError(message, res.status, code)
  }

  return data as T
}

export type EmailVerificationResult = {
  email: string
  walletAddress: string
  username: string | null
}

export async function confirmEmailVerification(token: string): Promise<EmailVerificationResult | null> {
  try {
    const body = await apiFetch<Partial<EmailVerificationResult>>(
      `/email/verify?token=${encodeURIComponent(token)}`,
    )
    if (typeof body.email !== 'string' || typeof body.walletAddress !== 'string') return null
    return {
      email: body.email,
      walletAddress: body.walletAddress,
      username: typeof body.username === 'string' ? body.username : null,
    }
  } catch {
    return null
  }
}

export async function fetchWaitlistProgram(): Promise<WaitlistProgram> {
  return apiFetch<WaitlistProgram>('/waitlist/program')
}

export async function fetchWaitlistStatus(): Promise<WaitlistStatus> {
  return apiFetch<WaitlistStatus>('/waitlist/status', { auth: true })
}

/**
 * Syncs the signed-in wallet with the backend. Pass the digest of a `join_platform` transaction
 * this device just sent, so the backend can record membership before the indexer catches up.
 */
export async function postUserSession(
  email: string | null,
  options: { platformJoinTxDigest?: string | null } = {},
): Promise<void> {
  const body: Record<string, string> = {}
  if (email) body.email = email
  if (options.platformJoinTxDigest) body.platformJoinTxDigest = options.platformJoinTxDigest
  await apiFetch('/user/session', {
    method: 'POST',
    auth: true,
    body: JSON.stringify(body),
  })
}

export async function postUserOnboard(params: {
  referralCode?: string | null
  inviteCode?: string | null
}): Promise<OnboardResult> {
  const body: Record<string, string> = {}
  if (params.referralCode) body.referralCode = params.referralCode
  if (params.inviteCode) body.inviteCode = params.inviteCode
  return apiFetch<OnboardResult>('/user/onboard', {
    method: 'POST',
    auth: true,
    body: JSON.stringify(body),
  })
}

export async function acceptInvite(inviteCode: string): Promise<{ invite: InviteCode }> {
  return apiFetch<{ invite: InviteCode }>('/invites/accept', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ inviteCode }),
  })
}

export async function fetchInvites(): Promise<{ invites: InviteCode[] }> {
  return apiFetch<{ invites: InviteCode[] }>('/invites', { auth: true })
}

export async function createInvite(): Promise<{ invite: InviteCode }> {
  return apiFetch<{ invite: InviteCode }>('/invites', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({}),
  })
}

export async function fetchInvitePreview(code: string): Promise<InvitePreview> {
  return apiFetch<InvitePreview>(`/invites/${encodeURIComponent(code)}`)
}

// ── Search (Discover) ───────────────────────────────────────────────────────

/** A badge as the backend returns it on search rows (`ProfileBadgeSelection.selectedBadge`). */
export type SearchUserBadge = {
  badgeId: string
  badgeName: string
  badgeType?: number | string | null
  badgeIconUrl?: string | null
}

/** `GET /discover/search?types=users` row (backend `DiscoverSearchUser`). */
export type SearchUser = {
  walletAddress: string
  username: string | null
  fullName: string | null
  profileImage: string | null
  bio?: string | null
  selectedBadge?: SearchUserBadge | null
}

/** People search. Needs a session with platform access (signed in and off the waitlist). */
export async function searchUsers(
  q: string,
  options: { limit?: number; signal?: AbortSignal } = {},
): Promise<SearchUser[]> {
  const params = new URLSearchParams({ q, types: 'users', limit: String(options.limit ?? 10) })
  const data = await apiFetch<{ users?: SearchUser[] }>(`/discover/search?${params}`, {
    auth: true,
    signal: options.signal,
  })
  return data.users ?? []
}

type RecentSearchRow = {
  entityType: string
  username: string | null
  walletAddress: string | null
  fullName: string | null
  profileImage: string | null
  profileImageIcon: string | null
}

/** One page of the signed-in user's recent people searches, newest first (shared with iOS). */
export async function fetchRecentSearches(
  page = 1,
  limit = 8,
): Promise<{ users: SearchUser[]; hasMore: boolean }> {
  const data = await apiFetch<{
    data?: RecentSearchRow[]
    pagination?: { page?: number; totalPages?: number }
  }>(`/user/recent-searches?page=${page}&limit=${limit}`, { auth: true })
  const users = (data.data ?? [])
    .filter((row) => row.entityType === 'user' && row.walletAddress)
    .map((row) => ({
      walletAddress: row.walletAddress!,
      username: row.username,
      fullName: row.fullName,
      profileImage: row.profileImageIcon || row.profileImage,
    }))
  return { users, hasMore: page < (data.pagination?.totalPages ?? 1) }
}

export async function recordRecentSearch(user: SearchUser): Promise<void> {
  await apiFetch('/user/recent-searches', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({
      entityType: 'user',
      walletAddress: user.walletAddress,
      username: user.username,
      fullName: user.fullName,
      profileImage: user.profileImage,
    }),
  })
}

export async function clearRecentSearches(): Promise<void> {
  await apiFetch('/user/recent-searches', { method: 'DELETE', auth: true })
}

// ── Platform staff (dripdrop-backend `/staff`, role checked on chain) ─────────────────────────

/** What a staff dialog shows about the wallet it acts on. */
export type StaffUser = {
  walletAddress: string
  /** Has a DripDrop account (signed in at least once). */
  known: boolean
  username: string | null
  fullName: string | null
  profileImage: string | null
  waitlistStatus: 'waiting' | 'approved' | null
  banned: boolean
}

export type StaffWaitlistConfig = {
  admissionIntervalHours: number
  spotsPerBatch: number
  invitesPerAdmittedUser: number
  isPaused: boolean
  isActive: boolean
  lastBatchAt: string | null
  nextBatchAt: string | null
  batchAdmissionEnabled: boolean
  waitingCount: number
  approvedCount: number
}

const staffWallet = (wallet: string) => encodeURIComponent(wallet.trim().toLowerCase())

export function fetchStaffUser(wallet: string): Promise<StaffUser> {
  return apiFetch<StaffUser>(`/staff/users/${staffWallet(wallet)}`, { auth: true })
}

/** Stores the ban category and note before the staff member signs the chain ban. */
export function staffRecordBanReason(
  wallet: string,
  reasonCode: string,
  detail: string,
): Promise<{ ok: boolean }> {
  return apiFetch(`/staff/bans/${staffWallet(wallet)}`, {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ reasonCode, detail }),
  })
}

/** Lets the wallet past the waitlist now (works before they've signed up). */
export function staffApproveUser(wallet: string): Promise<unknown> {
  return apiFetch(`/staff/waitlist/users/${staffWallet(wallet)}/approve`, { method: 'POST', auth: true })
}

export function staffSetUserInvites(wallet: string, enabled: boolean): Promise<{ invitesEnabled: boolean }> {
  return apiFetch(`/staff/waitlist/users/${staffWallet(wallet)}/invites`, {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ enabled }),
  })
}

export function fetchStaffWaitlistConfig(): Promise<StaffWaitlistConfig> {
  return apiFetch<StaffWaitlistConfig>('/staff/waitlist/config', { auth: true })
}

export function staffSetWaitlistPaused(paused: boolean): Promise<unknown> {
  return apiFetch(`/staff/waitlist/${paused ? 'pause' : 'resume'}`, { method: 'POST', auth: true })
}

/** Admits the next batch now, even between scheduled runs. */
export function staffRunWaitlistBatch(): Promise<{ admitted: string[]; skipped?: unknown }> {
  return apiFetch('/staff/waitlist/run-batch', { method: 'POST', auth: true, body: JSON.stringify({ force: true }) })
}

/** Turns the waitlist off: everyone waiting is approved and new sign-ups get straight in. */
export function staffCloseWaitlist(): Promise<{ approvedCount: number }> {
  return apiFetch('/staff/waitlist/close', { method: 'POST', auth: true })
}

/** Turns the waitlist back on for new sign-ups. */
export function staffReopenWaitlist(): Promise<unknown> {
  return apiFetch('/staff/waitlist/reopen', { method: 'POST', auth: true })
}

// ── Curated pages campaign (developer only) ─────────────────────────────────────────────────

export type CuratedPagesSettings = {
  dailyVideoLimit: number
  dailyAudioLimit: number
  rampStartVideo: number
  rampStartAudio: number
  rampDays: number
  activePages: number
  campaignDays: number
  campaignStartedAt: string | null
  maxClipSeconds: number
  /** MIST, as a decimal string. */
  dailySpendLimitMist: string
  paused: boolean
  pauseReason: string | null
  catalogSyncedAt: string | null
  updatedBy: string | null
  updatedAt: string
}

export type CuratedPagesEditable = Partial<
  Pick<
    CuratedPagesSettings,
    | 'dailyVideoLimit'
    | 'dailyAudioLimit'
    | 'rampStartVideo'
    | 'rampStartAudio'
    | 'rampDays'
    | 'activePages'
    | 'campaignDays'
    | 'maxClipSeconds'
  > & { dailySpendLimitMist: number }
>

export type CuratedPagesOverview = {
  settings: CuratedPagesSettings
  campaignDay: number
  today: {
    limits: { video: number; audio: number; holding: boolean }
    videoStarted: number
    audioStarted: number
    spentMist: string
  }
  health: { recentFinished: number; recentFailed: number; unattributed: number }
  /** `kind:status` → count, e.g. `video:published`. */
  jobs: Record<string, number>
  pages: CuratedPageRow[]
  failures: Array<{ id: string; kind: string; page_handle: string | null; last_error: string | null; updated_at: string }>
}

export type CuratedPageRow = {
  handle: string
  displayName: string
  category: string
  bio: string
  /** Turned on by staff. */
  enabled: boolean
  /** Enabled and within the active-pages limit: the worker creates and posts from it. */
  active: boolean
  /** Its profile exists on chain and it joined DripDrop. */
  live: boolean
  status: 'new' | 'profile_created' | 'ready' | 'failed'
  walletAddress: string | null
  postsToday: number
  lastError: string | null
}

export function staffCreateCuratedPage(input: {
  handle: string
  displayName: string
  bio: string
  category: string
}): Promise<{ page: unknown }> {
  return apiFetch('/staff/curated-pages/pages', { method: 'POST', auth: true, body: JSON.stringify(input) })
}

/** Name and bio only change before the page is live; theme and on/off any time. */
export function staffUpdateCuratedPage(
  handle: string,
  patch: { displayName?: string; bio?: string; category?: string; active?: boolean },
): Promise<{ page: unknown }> {
  return apiFetch(`/staff/curated-pages/pages/${encodeURIComponent(handle)}`, {
    method: 'PUT',
    auth: true,
    body: JSON.stringify(patch),
  })
}

/** Only a page that never went live can be deleted. */
export function staffDeleteCuratedPage(handle: string): Promise<unknown> {
  return apiFetch(`/staff/curated-pages/pages/${encodeURIComponent(handle)}`, { method: 'DELETE', auth: true })
}

export function fetchCuratedPagesOverview(): Promise<CuratedPagesOverview> {
  return apiFetch<CuratedPagesOverview>('/staff/curated-pages', { auth: true })
}

export function staffUpdateCuratedPagesSettings(patch: CuratedPagesEditable): Promise<{ settings: CuratedPagesSettings }> {
  return apiFetch('/staff/curated-pages/settings', { method: 'PUT', auth: true, body: JSON.stringify(patch) })
}

export const CURATED_CATEGORIES = [
  'animals', 'comedy', 'history', 'science', 'travel', 'sports', 'art', 'music', 'education',
] as const
export type CuratedCategory = (typeof CURATED_CATEGORIES)[number]
export type CuratedCatalogState = 'available' | 'queued' | 'published' | 'failed' | 'blocked'

export type CuratedCatalogItem = {
  discoveryAssetId: string
  source: string | null
  mediaType: string
  url: string
  title: string | null
  creatorName: string | null
  license: string | null
  sourcePageUrl: string | null
  popularityScore: number | null
  category: CuratedCategory | null
  state: CuratedCatalogState
  pageHandle: string | null
  postId: string | null
  lastError: string | null
  blockedBy: string | null
}

export function fetchCuratedCatalog(filter: {
  q?: string
  category?: string
  mediaType?: string
  state?: string
  limit?: number
  offset?: number
}): Promise<{ total: number; items: CuratedCatalogItem[] }> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filter)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  return apiFetch(`/staff/curated-pages/catalog?${params}`, { auth: true })
}

/** A blocked work is never posted; one waiting to be posted is dropped. */
export function staffSetCatalogBlocked(discoveryAssetId: string, blocked: boolean): Promise<unknown> {
  return apiFetch(`/staff/curated-pages/catalog/${encodeURIComponent(discoveryAssetId)}/block`, {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ blocked }),
  })
}

export function staffSetCatalogCategory(discoveryAssetId: string, category: CuratedCategory): Promise<unknown> {
  return apiFetch(`/staff/curated-pages/catalog/${encodeURIComponent(discoveryAssetId)}/category`, {
    method: 'PUT',
    auth: true,
    body: JSON.stringify({ category }),
  })
}

/** Proof of Creativity's seed import, through dripdrop-backend. */
export type SeedImportOverview = {
  settings: {
    paused: boolean
    ramp_start: number
    ramp_per_day: number
    total_target: number
    max_failure_rate: number
    updated_by: string | null
    updated_at: string | null
  }
  ramp: {
    admitted: number
    cap_today: number
    started_at: string | null
    recent_jobs: number
    recent_failed: number
    holding: boolean
  }
  sources: Array<{
    id: string
    name: string | null
    adapter_type: string
    enabled: boolean
    trust_score: number
    last_polled_at: string | null
    max_assets_override: number | null
    yaml_max_assets: string | null
    assets: number
    fingerprinted: number
    in_progress: number
    failed: number
    reusable: number
    duplicates: number
  }>
}

export type SeedImportSettingsPatch = Partial<
  Pick<SeedImportOverview['settings'], 'paused' | 'ramp_start' | 'ramp_per_day' | 'total_target' | 'max_failure_rate'>
>

export function fetchSeedImport(): Promise<SeedImportOverview> {
  return apiFetch('/staff/curated-pages/import', { auth: true })
}

export function staffUpdateSeedImport(patch: SeedImportSettingsPatch): Promise<SeedImportOverview> {
  return apiFetch('/staff/curated-pages/import/settings', { method: 'PUT', auth: true, body: JSON.stringify(patch) })
}

/** `max_assets: null` goes back to the source's default cap. */
export function staffUpdateSeedSource(
  sourceId: string,
  patch: { enabled?: boolean; trust_score?: number; max_assets?: number | null },
): Promise<SeedImportOverview> {
  return apiFetch(`/staff/curated-pages/import/sources/${encodeURIComponent(sourceId)}`, {
    method: 'PUT',
    auth: true,
    body: JSON.stringify(patch),
  })
}

/** Emergency pause stops new posts at once; resume picks up where it stopped. */
export function staffSetCuratedPagesPaused(paused: boolean, reason?: string): Promise<{ settings: CuratedPagesSettings }> {
  return apiFetch(`/staff/curated-pages/${paused ? 'pause' : 'resume'}`, {
    method: 'POST',
    auth: true,
    body: JSON.stringify(paused ? { reason } : {}),
  })
}

/**
 * - `low`: each person gets it at their best time (send-time optimization), never in quiet hours.
 * - `normal`: now, as a regular push.
 * - `urgent`: now, as a time-sensitive push that can break through Focus.
 */
export type AnnouncementPriority = 'low' | 'normal' | 'urgent'

export type StaffAnnouncement = {
  title: string
  message: string
  priority?: AnnouncementPriority
  imageUrl?: string
  /** On-chain post the push opens. */
  postAddress?: string
  /** https link the push opens. */
  webUrl?: string
}

/**
 * Pushes a product announcement to every DripDrop member (inbox, badge and push, for people with
 * announcement pushes on). Resolves once every member has been sent it.
 */
export function staffSendAnnouncement(input: StaffAnnouncement): Promise<{ sent: number }> {
  return apiFetch('/staff/announcement', { method: 'POST', auth: true, body: JSON.stringify(input) })
}

export type TestAnnouncementResult = {
  /** `deliverAt` is set when a low-priority push is held for the person's best time. */
  sent: { wallet: string; deliverAt: string | null }[]
  /** `not_member` (not an active DripDrop member) or `failed`. */
  skipped: { wallet: string; reason: string }[]
}

/** Sends the announcement to a few wallets only (at most 10), to check it before broadcasting. */
export function staffSendTestAnnouncement(
  input: StaffAnnouncement & { recipientWallets: string[] },
): Promise<TestAnnouncementResult> {
  return apiFetch('/staff/announcement/test', { method: 'POST', auth: true, body: JSON.stringify(input) })
}

// ── Settings (same endpoints the iOS app uses) ────────────────────────────────────────────────

/** `GET /user/settings`: key/value rows; a key with no row uses its default. */
export async function fetchUserSettings(): Promise<Record<string, string>> {
  const body = await apiFetch<{ settings?: { setting_name: string; setting_value: string }[] }>('/user/settings', {
    auth: true,
  })
  const out: Record<string, string> = {}
  for (const row of body.settings ?? []) out[row.setting_name] = row.setting_value
  return out
}

/** `POST /user/setting`: upsert one setting (iOS `updateSetting`). */
export async function saveUserSetting(name: string, value: boolean | string): Promise<void> {
  await apiFetch('/user/setting', {
    method: 'POST',
    auth: true,
    body: JSON.stringify({ settingName: name, settingValue: String(value) }),
  })
}

export type BlockedUser = {
  walletAddress: string
  username: string | null
  fullName: string | null
  profileImage: string | null
}

/** `GET /user/blocked`: wallets the signed-in user blocked on chain. */
export async function fetchBlockedUsers(page = 1, limit = 50): Promise<{ users: BlockedUser[]; total: number; hasMore: boolean }> {
  const body = await apiFetch<{
    users?: { id: string; username: string | null; fullname: string | null; profile_image_icon: string | null }[]
    pagination?: { totalCount?: number; hasNextPage?: boolean }
  }>(`/user/blocked?page=${page}&limit=${limit}`, { auth: true })
  return {
    users: (body.users ?? []).map((u) => ({
      walletAddress: u.id,
      username: u.username,
      fullName: u.fullname,
      profileImage: u.profile_image_icon,
    })),
    total: body.pagination?.totalCount ?? body.users?.length ?? 0,
    hasMore: Boolean(body.pagination?.hasNextPage),
  }
}

/** The account email the backend has on file (private; never shown on the profile). */
export async function fetchAccountEmail(wallet: string): Promise<string | null> {
  const body = await apiFetch<{ email?: string | null }>(`/user/${encodeURIComponent(wallet)}`, { auth: true })
  return body.email?.trim() || null
}

/** `POST /user/update` with the off-chain email (iOS `backendProfileUpdateBody(email:)`). */
export async function saveAccountEmail(email: string | null): Promise<void> {
  await apiFetch('/user/update', { method: 'POST', auth: true, body: JSON.stringify({ email }) })
}

/** `PUT /user/profile-display`: badge ids the owner hides on DripDrop (e.g. the X badge). */
export async function saveHiddenBadgeIds(hiddenBadgeIds: string[]): Promise<void> {
  await apiFetch('/user/profile-display', {
    method: 'PUT',
    auth: true,
    body: JSON.stringify({ hiddenBadgeIds }),
  })
}

export async function fetchHiddenBadgeIds(wallet: string): Promise<string[]> {
  const body = await apiFetch<{ hiddenBadgeIds?: unknown }>(`/user/${encodeURIComponent(wallet)}/profile-display`, {
    auth: true,
  })
  return Array.isArray(body.hiddenBadgeIds) ? body.hiddenBadgeIds.filter((v): v is string => typeof v === 'string') : []
}

/** `POST /images/direct-upload`: a one-time Cloudflare Images upload URL. */
export function requestImageUploadTicket(): Promise<{ uploadURL: string; draftId: string; variants?: string[] }> {
  return apiFetch('/images/direct-upload', { method: 'POST', auth: true })
}

/** Sends the session token when there is one, so lists can carry viewer flags; works signed out. */
async function apiFetchOptionalAuth<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getApiAccessToken().catch(() => null)
  return apiFetch<T>(path, {
    ...init,
    headers: { ...(init.headers as Record<string, string>), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
}

/** One tile of a profile's post grid (`GET /post/:wallet` and friends), as the iOS grid reads it. */
export interface ProfileGridPost {
  postAddress: string
  shareUrl?: string | null
  description?: string | null
  previewImage?: string | null
  loopCount?: number | null
  postType?: string | null
  hasLiked?: boolean | null
  hasBookmarked?: boolean | null
}

export interface ProfilePostsPage {
  posts: ProfileGridPost[]
  pagination: { totalCount: number; hasNextPage: boolean }
}

/** Which authored list to load: the iOS profile tabs (bookmarks are the signed-in viewer's own). */
export type ProfilePostList = 'posts' | 'reposts' | 'replies' | 'bookmarks'

/** A profile's DripDrop posts, page by page, newest first. */
export function fetchProfilePosts(
  list: ProfilePostList,
  wallet: string,
  page: number,
  limit = 24,
  signal?: AbortSignal,
): Promise<ProfilePostsPage> {
  const path =
    list === 'posts'
      ? `/post/${encodeURIComponent(wallet)}`
      : list === 'bookmarks'
        ? '/post/bookmarks'
        : `/post/${list}/${encodeURIComponent(wallet)}`
  const query = `?page=${page}&limit=${limit}&sort=timestamp`
  if (list === 'bookmarks') return apiFetch<ProfilePostsPage>(`${path}${query}`, { auth: true, signal })
  return apiFetchOptionalAuth<ProfilePostsPage>(`${path}${query}`, { signal })
}

export interface PriceQuote {
  token: string
  priceUsd: number
  percentChange24h: number | null
}

/** USD quotes for native tokens (`mysocial`, `bitcoin`, `ethereum`), from the backend's price cache. */
export async function fetchPriceQuotes(symbols: string[]): Promise<Record<string, PriceQuote>> {
  const { quotes } = await apiFetch<{ quotes: PriceQuote[] }>(`/price?symbols=${symbols.join(',')}`)
  return Object.fromEntries(quotes.map((q) => [q.token, q]))
}
