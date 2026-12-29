'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ChevronRight, ExternalLink, ImageOff, Loader2, Music, Plus, Search, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { IOS_SWITCH } from '@/components/settings/settings-ui'
import {
  CURATED_CATEGORIES,
  fetchCuratedCatalog,
  fetchCuratedPagesOverview,
  staffSetCatalogBlocked,
  staffCreateCuratedPage,
  staffDeleteCuratedPage,
  staffSetCatalogCategory,
  staffSetCuratedPagesPaused,
  staffUpdateCuratedPage,
  staffUpdateCuratedPagesSettings,
  type CuratedCatalogItem,
  type CuratedCategory,
  type CuratedPagesEditable,
  type CuratedPagesOverview,
} from '@/lib/dripdrop-api'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { useNetwork } from '@/lib/network-context'
import {
  fetchSeedImport,
  updateSeedImport,
  updateSeedSource,
  type SeedImportOverview,
  type SeedImportSettingsPatch,
} from '@/lib/poc-admin'
import { cn } from '@/lib/utils'
import {
  AdminSelect,
  AdminSurface,
  StatePill,
  StatusLine,
  errorText,
  formatWhen,
  useHud,
  type PillTone,
} from './admin-ui'

/**
 * Curated pages admin: campaign and pages, the works catalog, and PoC's seed import. Each renders
 * as a full section on /admin/curated (`variant="page"`) or as a dialog.
 */

type AdminProps = {
  variant?: 'dialog' | 'page'
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

const MIST_PER_MYSO = 1_000_000_000

const EMPTY_NEW_PAGE: {
  handle: string
  displayName: string
  bio: string
  category: CuratedCategory
} = {
  handle: '',
  displayName: '',
  bio: '',
  category: 'animals',
}

/** Fields the dialog edits, in display order. Spend is shown in MYSO and sent in MIST. */
const CURATED_FIELDS: Array<{
  key: keyof CuratedPagesEditable
  label: string
  unit?: string
}> = [
  { key: 'dailyVideoLimit', label: 'Videos per day' },
  { key: 'dailyAudioLimit', label: 'Audio per day' },
  { key: 'activePages', label: 'Active pages' },
  { key: 'campaignDays', label: 'Campaign length', unit: 'days' },
  { key: 'maxClipSeconds', label: 'Longest clip', unit: 's' },
  { key: 'dailySpendLimitMist', label: 'Gas per day', unit: 'MYSO' },
]

function curatedDraft(overview: CuratedPagesOverview): Record<string, string> {
  const s = overview.settings
  return {
    dailyVideoLimit: String(s.dailyVideoLimit),
    dailyAudioLimit: String(s.dailyAudioLimit),
    activePages: String(s.activePages),
    campaignDays: String(s.campaignDays),
    maxClipSeconds: String(s.maxClipSeconds),
    dailySpendLimitMist: String(Number(s.dailySpendLimitMist) / MIST_PER_MYSO),
  }
}

const formatMyso = (mist: string) =>
  `${(Number(mist) / MIST_PER_MYSO).toLocaleString(undefined, { maximumFractionDigits: 2 })} MYSO`

export function CuratedPagesAdmin({ variant = 'dialog', open: openProp = false, onOpenChange = () => {} }: AdminProps) {
  const open = variant === 'page' || openProp
  const hud = useHud()
  const [overview, setOverview] = useState<CuratedPagesOverview | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'save' | 'pause' | 'page' | null>(null)
  const [confirmPause, setConfirmPause] = useState(false)
  const [showLimits, setShowLimits] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [newPage, setNewPage] = useState(EMPTY_NEW_PAGE)
  const [busyPage, setBusyPage] = useState<string | null>(null)

  const load = () => {
    setError(null)
    fetchCuratedPagesOverview()
      .then((next) => {
        setOverview(next)
        setDraft(curatedDraft(next))
      })
      .catch((err) => setError(errorText(err)))
  }
  useEffect(() => {
    if (open) load()
    else {
      setOverview(null)
      setConfirmPause(false)
      setShowLimits(false)
    }
  }, [open])

  const changes = (): CuratedPagesEditable | null => {
    if (!overview) return null
    const current = curatedDraft(overview)
    const patch: Record<string, number> = {}
    for (const { key } of CURATED_FIELDS) {
      if (draft[key] === current[key]) continue
      const value = Number(draft[key])
      if (!Number.isFinite(value)) return null
      patch[key] = key === 'dailySpendLimitMist' ? Math.round(value * MIST_PER_MYSO) : value
    }
    return patch as CuratedPagesEditable
  }
  const pending = changes()
  const dirty = pending !== null && Object.keys(pending).length > 0

  const save = async () => {
    if (!pending || !dirty) return
    setBusy('save')
    try {
      await staffUpdateCuratedPagesSettings(pending)
      hud.success('Settings saved')
      load()
    } catch (err) {
      hud.failure('Could not save settings', errorText(err))
    } finally {
      setBusy(null)
    }
  }

  const togglePause = async () => {
    if (!overview) return
    const pausing = !overview.settings.paused
    if (pausing && !confirmPause) {
      setConfirmPause(true)
      return
    }
    setBusy('pause')
    try {
      await staffSetCuratedPagesPaused(pausing, pausing ? 'Emergency pause from the staff panel' : undefined)
      hud.success(pausing ? 'Curated pages paused' : 'Curated pages resumed')
      load()
    } catch (err) {
      hud.failure('Could not update curated pages', errorText(err))
    } finally {
      setBusy(null)
      setConfirmPause(false)
    }
  }

  const s = overview?.settings
  const stats: [string, ReactNode][] =
    overview && s
      ? [
          ['Videos today', `${overview.today.videoStarted} of ${overview.today.limits.video}`],
          ['Audio today', `${overview.today.audioStarted} of ${overview.today.limits.audio}`],
          ['Campaign day', s.campaignStartedAt ? `${overview.campaignDay + 1} of ${s.campaignDays}` : 'Not started'],
          ['Gas today', formatMyso(overview.today.spentMist)],
          [
            'Published',
            `${overview.jobs['video:published'] ?? 0} videos · ${overview.jobs['audio:published'] ?? 0} audio`,
          ],
          ['Failed (24h)', `${overview.health.recentFailed} of ${overview.health.recentFinished}`],
        ]
      : []

  const pagesByCategory = overview
    ? CURATED_CATEGORIES.map((category) => ({
        category,
        pages: overview.pages.filter((p) => p.category === category),
      })).filter((group) => group.pages.length > 0)
    : []
  const pageCounts = overview
    ? {
        live: overview.pages.filter((p) => p.live).length,
        failed: overview.pages.filter((p) => !p.live && p.status === 'failed').length,
        settingUp: overview.pages.filter((p) => !p.live && p.active && p.status !== 'failed').length,
        off: overview.pages.filter((p) => !p.live && !p.active).length,
      }
    : null

  const pageAction = async (key: string, action: () => Promise<unknown>, done: string, failed: string) => {
    setBusy('page')
    setBusyPage(key)
    try {
      await action()
      hud.success(done)
      load()
    } catch (err) {
      hud.failure(failed, errorText(err))
    } finally {
      setBusy(null)
      setBusyPage(null)
    }
  }

  const addPage = () =>
    void pageAction(
      'new',
      async () => {
        await staffCreateCuratedPage({
          handle: newPage.handle.trim().replace(/^@+/, '').toLowerCase(),
          displayName: newPage.displayName.trim(),
          bio: newPage.bio.trim(),
          category: newPage.category,
        })
        setNewPage(EMPTY_NEW_PAGE)
        setShowAdd(false)
      },
      'Page added: it goes live in about a minute',
      'Could not add the page',
    )

  return (
    <AdminSurface
      variant={variant}
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      size="lg"
      title="Curated pages"
      description="Themed pages repost open-licensed short videos from Wikimedia Commons and the Internet Archive, crediting each creator."
    >
      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!overview && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {overview && s && pageCounts && (
        <div
          className={cn(
            'flex flex-col gap-5 [&>*]:shrink-0',
            variant === 'dialog' && 'max-h-[75vh] overflow-y-auto pr-1',
          )}
        >
          <div className="flex flex-wrap items-center gap-3">
            <StatePill tone={s.paused ? 'bad' : 'good'}>
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {s.paused ? 'Paused' : 'Running'}
            </StatePill>
            <span className="text-xs text-muted-foreground">
              {s.campaignStartedAt ? `Day ${overview.campaignDay + 1} of ${s.campaignDays}` : 'Campaign not started'}
            </span>
            <Button
              size="sm"
              variant={s.paused ? 'outline' : 'destructive'}
              onClick={togglePause}
              disabled={busy !== null}
              className="ml-auto h-8 rounded-lg px-3 text-xs"
            >
              {busy === 'pause' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : s.paused ? (
                'Resume'
              ) : confirmPause ? (
                'Pause all pages?'
              ) : (
                'Emergency pause'
              )}
            </Button>
          </div>
          {s.paused && s.pauseReason && <StatusLine tone="bad">{s.pauseReason}</StatusLine>}

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {stats.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex flex-col">
                <h3 className="text-sm font-semibold text-foreground">Pages</h3>
                <p className="text-xs text-muted-foreground">
                  {pageCounts.live} live · {pageCounts.settingUp} being created
                  {pageCounts.failed ? ` · ${pageCounts.failed} failed` : ''}
                  {pageCounts.off ? ` · ${pageCounts.off} off` : ''}
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowAdd((v) => !v)}
                className="h-8 rounded-lg text-xs"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add page
              </Button>
            </div>
            {pageCounts.settingUp > 0 && (
              <StatusLine>
                Pages are created on chain one at a time, about one every 30 seconds. A page stuck here usually means
                the operator wallet is out of MYSO.
              </StatusLine>
            )}

            {showAdd && (
              <div className="grid gap-2 rounded-xl border border-border bg-card p-3 sm:grid-cols-2">
                <Input
                  value={newPage.displayName}
                  onChange={(e) => setNewPage((p) => ({ ...p, displayName: e.target.value }))}
                  placeholder="Name, e.g. Night Sky Club"
                  className="h-9 rounded-lg"
                />
                <Input
                  value={newPage.handle}
                  onChange={(e) => setNewPage((p) => ({ ...p, handle: e.target.value }))}
                  placeholder="@handle"
                  className="h-9 rounded-lg"
                  autoCapitalize="none"
                />
                <Input
                  value={newPage.bio}
                  onChange={(e) => setNewPage((p) => ({ ...p, bio: e.target.value }))}
                  placeholder="Bio"
                  className="h-9 rounded-lg sm:col-span-2"
                />
                <AdminSelect
                  value={newPage.category}
                  onChange={(e) =>
                    setNewPage((p) => ({
                      ...p,
                      category: e.target.value as CuratedCategory,
                    }))
                  }
                  aria-label="Theme"
                >
                  {CURATED_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {themeLabel(c)}
                    </option>
                  ))}
                </AdminSelect>
                <Button
                  onClick={addPage}
                  disabled={
                    busy !== null || !newPage.handle.trim() || !newPage.displayName.trim() || !newPage.bio.trim()
                  }
                  className="h-9 rounded-lg"
                >
                  {busyPage === 'new' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create page'}
                </Button>
              </div>
            )}

            {pagesByCategory.map(({ category, pages }) => (
              <div key={category} className="flex flex-col gap-1.5">
                <p className="px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {themeLabel(category)}
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {pages.map((page) => {
                    const state = page.live
                      ? { label: 'Live', dot: 'bg-[#34C759]' }
                      : page.status === 'failed'
                        ? { label: 'Setup failed', dot: 'bg-destructive' }
                        : page.active
                          ? { label: 'Being created', dot: 'bg-amber-500' }
                          : { label: 'Off', dot: 'bg-muted-foreground/40' }
                    return (
                      <div
                        key={page.handle}
                        className={cn(
                          'flex flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2',
                          !page.enabled && 'opacity-60',
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span className={cn('h-2 w-2 shrink-0 rounded-full', state.dot)} />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                            {page.displayName}
                          </span>
                          <Switch
                            checked={page.enabled}
                            disabled={busy !== null}
                            onCheckedChange={(active) =>
                              void pageAction(
                                page.handle,
                                () =>
                                  staffUpdateCuratedPage(page.handle, {
                                    active,
                                  }),
                                active ? 'Page on' : 'Page off',
                                'Could not update the page',
                              )
                            }
                            className={IOS_SWITCH}
                            aria-label={`${page.displayName} on`}
                          />
                        </div>
                        <div className="flex items-center gap-1.5 pl-4 text-xs text-muted-foreground">
                          {page.live ? (
                            <a
                              href={`/${page.handle}`}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-foreground hover:underline"
                            >
                              @{page.handle}
                            </a>
                          ) : (
                            <span>@{page.handle}</span>
                          )}
                          <span>·</span>
                          <span>{state.label}</span>
                          {page.live && (
                            <>
                              <span>·</span>
                              <span className="tabular-nums">{page.postsToday} today</span>
                            </>
                          )}
                          {!page.live && (
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() =>
                                void pageAction(
                                  page.handle,
                                  () => staffDeleteCuratedPage(page.handle),
                                  'Page deleted',
                                  'Could not delete the page',
                                )
                              }
                              className="ml-auto text-muted-foreground hover:text-destructive disabled:opacity-50"
                              aria-label={`Delete ${page.displayName}`}
                            >
                              {busyPage === page.handle ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                        {page.status === 'failed' && page.lastError && (
                          <p className="line-clamp-2 pl-4 text-xs text-destructive" title={page.lastError}>
                            {page.lastError}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </section>

          {overview.failures.length > 0 && (
            <section className="flex flex-col gap-1.5">
              <h3 className="px-1 text-sm font-semibold text-foreground">Recent failures</h3>
              <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
                {overview.failures.slice(0, 8).map((f) => (
                  <p
                    key={f.id}
                    className="truncate border-b border-border px-3 py-2 text-xs text-muted-foreground last:border-b-0"
                    title={f.last_error ?? undefined}
                  >
                    <span className="text-foreground">{formatWhen(f.updated_at)}</span> ·{' '}
                    {f.page_handle ? `@${f.page_handle}` : f.kind} · {f.last_error ?? 'failed'}
                  </p>
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setShowLimits((v) => !v)}
              className="flex items-center gap-1.5 self-start px-1 text-sm font-semibold text-foreground"
              aria-expanded={showLimits}
            >
              <ChevronRight
                className={cn('h-4 w-4 text-muted-foreground transition-transform', showLimits && 'rotate-90')}
              />
              Limits and campaign
            </button>
            {showLimits && (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {CURATED_FIELDS.map(({ key, label, unit }) => (
                    <label key={key} className="flex flex-col gap-1">
                      <span className="px-1 text-xs text-muted-foreground">
                        {label}
                        {unit ? ` (${unit})` : ''}
                      </span>
                      <Input
                        inputMode="decimal"
                        value={draft[key] ?? ''}
                        onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                        className="h-9 rounded-lg tabular-nums"
                      />
                    </label>
                  ))}
                </div>
                {pending === null && <StatusLine tone="bad">Every field needs a number.</StatusLine>}
                <Button onClick={save} disabled={busy !== null || !dirty} className="h-10 self-end rounded-xl px-6">
                  {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save changes'}
                </Button>
              </>
            )}
          </section>
        </div>
      )}
    </AdminSurface>
  )
}

const STATE_LABEL: Record<CuratedCatalogItem['state'], string> = {
  available: 'Not posted',
  queued: 'Posting',
  published: 'Posted',
  failed: 'Failed',
  blocked: 'Blocked',
}

const STATE_TONE: Record<CuratedCatalogItem['state'], PillTone> = {
  available: 'neutral',
  queued: 'info',
  published: 'good',
  failed: 'warn',
  blocked: 'bad',
}

const MEDIA_LABEL: Record<string, string> = {
  video: 'Video',
  image: 'Picture',
  audio: 'Audio',
}

function themeLabel(category: string): string {
  return category.charAt(0).toUpperCase() + category.slice(1)
}

/** The pages post video and audio only; a picture's old failed job means nothing now. */
function catalogStatus(item: CuratedCatalogItem): {
  label: string
  tone: PillTone
} {
  if (item.mediaType === 'image' && item.state !== 'published' && item.state !== 'blocked') {
    return { label: 'Pictures aren’t posted', tone: 'neutral' }
  }
  const label = STATE_LABEL[item.state]
  return {
    label: item.pageHandle && item.state !== 'available' ? `${label} · @${item.pageHandle}` : label,
    tone: STATE_TONE[item.state],
  }
}

const PAGE_SIZE = 25

/** A still of the work: the picture itself, a video's opening frame, or a note for audio. */
function CatalogPreview({ item }: { item: CuratedCatalogItem }) {
  const [failed, setFailed] = useState(false)
  const frame = 'h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-muted'
  if (item.mediaType === 'audio' || failed) {
    const Icon = item.mediaType === 'audio' ? Music : ImageOff
    return (
      <div className={cn(frame, 'flex items-center justify-center text-muted-foreground')}>
        <Icon className="h-5 w-5" />
      </div>
    )
  }
  if (item.mediaType === 'video') {
    return (
      <video
        // Seeking past 0 makes browsers paint a frame instead of a black box.
        src={`${item.url}#t=1`}
        preload="metadata"
        muted
        playsInline
        onError={() => setFailed(true)}
        className={cn(frame, 'object-cover')}
      />
    )
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote catalog media on many hosts
    <img src={item.url} alt="" loading="lazy" onError={() => setFailed(true)} className={cn(frame, 'object-cover')} />
  )
}

/** Browse the works the pages can post; block one, or move it to another page's theme. */
export function CuratedCatalogAdmin({
  variant = 'dialog',
  open: openProp = false,
  onOpenChange = () => {},
}: AdminProps) {
  const open = variant === 'page' || openProp
  const hud = useHud()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [category, setCategory] = useState('')
  const [state, setState] = useState('')
  const [mediaType, setMediaType] = useState('')
  const [items, setItems] = useState<CuratedCatalogItem[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(query.trim()), 300)
    return () => window.clearTimeout(id)
  }, [query])

  const load = useCallback(
    (offset: number) => {
      setError(null)
      fetchCuratedCatalog({
        q: debounced,
        category,
        state,
        mediaType,
        limit: PAGE_SIZE,
        offset,
      })
        .then((page) => {
          setTotal(page.total)
          setItems((prev) => (offset === 0 ? page.items : [...(prev ?? []), ...page.items]))
        })
        .catch((err) => setError(errorText(err)))
    },
    [debounced, category, state, mediaType],
  )

  // A new filter starts the list over.
  useEffect(() => {
    setItems(null)
    if (open) load(0)
  }, [open, load])

  const replace = (id: string, patch: Partial<CuratedCatalogItem>) =>
    setItems((prev) => prev?.map((item) => (item.discoveryAssetId === id ? { ...item, ...patch } : item)) ?? null)

  const toggleBlock = async (item: CuratedCatalogItem) => {
    const blocking = item.state !== 'blocked'
    setBusyId(item.discoveryAssetId)
    try {
      await staffSetCatalogBlocked(item.discoveryAssetId, blocking)
      replace(item.discoveryAssetId, {
        state: blocking ? 'blocked' : item.postId ? 'published' : 'available',
      })
    } catch (err) {
      hud.failure(blocking ? 'Could not block this work' : 'Could not unblock this work', errorText(err))
    } finally {
      setBusyId(null)
    }
  }

  const moveCategory = async (item: CuratedCatalogItem, next: CuratedCategory) => {
    setBusyId(item.discoveryAssetId)
    try {
      await staffSetCatalogCategory(item.discoveryAssetId, next)
      replace(item.discoveryAssetId, { category: next })
    } catch (err) {
      hud.failure('Could not move this work', errorText(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AdminSurface
      variant={variant}
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      size="lg"
      title="Curated catalog"
      description="Open-licensed works the pages can post, most popular first. Block anything that should never go out."
    >
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles or creators"
            className="h-9 rounded-lg pl-9 text-sm"
          />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <AdminSelect value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Theme">
            <option value="">All themes</option>
            {CURATED_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {themeLabel(c)}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect value={state} onChange={(e) => setState(e.target.value)} aria-label="State">
            <option value="">Any state</option>
            {Object.entries(STATE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </AdminSelect>
          <AdminSelect value={mediaType} onChange={(e) => setMediaType(e.target.value)} aria-label="Media">
            <option value="">All media</option>
            {Object.entries(MEDIA_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </AdminSelect>
        </div>
      </div>

      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!items && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {items && (
        <div
          className={cn(
            'flex flex-col overflow-hidden rounded-xl border border-border bg-card [&>*]:shrink-0',
            variant === 'dialog' && 'max-h-[60vh] overflow-y-auto',
          )}
        >
          {items.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">No works match.</p>}
          {items.map((item) => {
            const status = catalogStatus(item)
            const busy = busyId === item.discoveryAssetId
            const blocked = item.state === 'blocked'
            const showError = item.state === 'failed' && item.mediaType !== 'image' && item.lastError
            return (
              <div
                key={item.discoveryAssetId}
                className="flex flex-col gap-2 border-b border-border px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <CatalogPreview item={item} />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <a
                        href={item.sourcePageUrl ?? item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex min-w-0 items-center gap-1 text-sm font-medium text-foreground"
                      >
                        <span className="truncate group-hover:underline">{item.title || 'Untitled'}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                      </a>
                      <StatePill tone={status.tone} title={item.lastError ?? undefined}>
                        {status.label}
                      </StatePill>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {[
                        MEDIA_LABEL[item.mediaType] ?? item.mediaType,
                        item.creatorName,
                        item.license?.toUpperCase(),
                        item.source,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {showError && (
                      <p
                        className="mt-1 line-clamp-1 text-xs text-amber-700 dark:text-amber-400"
                        title={item.lastError ?? undefined}
                      >
                        {item.lastError}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {item.mediaType !== 'image' && (
                    <AdminSelect
                      size="sm"
                      wrapperClassName="w-36"
                      value={item.category ?? 'education'}
                      onChange={(e) => void moveCategory(item, e.target.value as CuratedCategory)}
                      disabled={busy || item.state === 'published'}
                      aria-label="Theme"
                    >
                      {CURATED_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {themeLabel(c)}
                        </option>
                      ))}
                    </AdminSelect>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void toggleBlock(item)}
                    disabled={busy}
                    className={cn(
                      'h-8 w-20 rounded-lg text-xs',
                      !blocked && 'text-muted-foreground hover:border-destructive/40 hover:text-destructive',
                    )}
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : blocked ? 'Unblock' : 'Block'}
                  </Button>
                </div>
              </div>
            )
          })}
          {items.length < total && (
            <button
              type="button"
              onClick={() => load(items.length)}
              className="py-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
            >
              Show more ({(total - items.length).toLocaleString()} left)
            </button>
          )}
        </div>
      )}
    </AdminSurface>
  )
}

const IMPORT_FIELDS: Array<{
  key: keyof SeedImportSettingsPatch & string
  label: string
  percent?: boolean
}> = [
  { key: 'ramp_start', label: 'Day-one works' },
  { key: 'ramp_per_day', label: 'More per day' },
  { key: 'total_target', label: 'Total target' },
  { key: 'max_failure_rate', label: 'Hold above failure rate', percent: true },
]

function importDraft(overview: SeedImportOverview): Record<string, string> {
  const s = overview.settings
  return {
    ramp_start: String(s.ramp_start),
    ramp_per_day: String(s.ramp_per_day),
    total_target: String(s.total_target),
    max_failure_rate: String(Math.round(s.max_failure_rate * 100)),
  }
}

/** Proof of Creativity's seed import: the ramp, a pause, and each source's switch and cap. */
export function SeedImportAdmin({ variant = 'dialog', open: openProp = false, onOpenChange = () => {} }: AdminProps) {
  const open = variant === 'page' || openProp
  const hud = useHud()
  const { session } = useMySocialAuth()
  const { currentNetwork } = useNetwork()
  const wallet = session?.user.address ?? null
  const [overview, setOverview] = useState<SeedImportOverview | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [caps, setCaps] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const show = useCallback((next: SeedImportOverview) => {
    setOverview(next)
    setDraft(importDraft(next))
    setCaps(Object.fromEntries(next.sources.map((src) => [src.id, src.max_assets_override?.toString() ?? ''])))
  }, [])
  useEffect(() => {
    if (!open || !wallet) {
      setOverview(null)
      return
    }
    setError(null)
    fetchSeedImport(wallet, currentNetwork)
      .then(show)
      .catch((err) => setError(errorText(err)))
  }, [open, show, wallet, currentNetwork])

  const settingsPatch = (): SeedImportSettingsPatch | null => {
    if (!overview) return null
    const current = importDraft(overview)
    const patch: Record<string, number> = {}
    for (const { key, percent } of IMPORT_FIELDS) {
      if (draft[key] === current[key]) continue
      const value = Number(draft[key])
      if (!Number.isFinite(value)) return null
      patch[key] = percent ? value / 100 : value
    }
    return patch
  }
  const pending = settingsPatch()
  const dirty = pending !== null && Object.keys(pending).length > 0

  const run = async (key: string, action: () => Promise<SeedImportOverview>, done: string, failed: string) => {
    setBusy(key)
    try {
      show(await action())
      hud.success(done)
    } catch (err) {
      hud.failure(failed, errorText(err))
    } finally {
      setBusy(null)
    }
  }

  const s = overview?.settings
  const ramp = overview?.ramp
  const stats: [string, ReactNode][] =
    overview && s && ramp
      ? [
          ['Fingerprinting', `${ramp.admitted.toLocaleString()} of ${ramp.cap_today.toLocaleString()} today`],
          ['Target', s.total_target.toLocaleString()],
          ['Started', ramp.started_at ? formatWhen(ramp.started_at) : 'Not yet'],
          ['Failed (24h)', `${ramp.recent_failed} of ${ramp.recent_jobs}`],
          ['Reusable works', overview.registry.reusable.toLocaleString()],
          ['On chain', overview.registry.on_chain.toLocaleString()],
          ['Creators approved', overview.registry.approved_creators.toLocaleString()],
          ['Creator vaults', overview.registry.vaults.toLocaleString()],
        ]
      : []

  return (
    <AdminSurface
      variant={variant}
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      size="lg"
      title="Seed import"
      description="Proof of Creativity fingerprints existing works, registers the reusable ones on chain, and creates vaults for creators their sources identify. Needs the wallet holding PoCAdminCap."
    >
      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!overview && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {overview && s && ramp && (
        <div
          className={cn(
            'flex flex-col gap-4 [&>*]:shrink-0',
            variant === 'dialog' && 'max-h-[75vh] overflow-y-auto pr-1',
          )}
        >
          {s.paused ? (
            <StatusLine tone="bad">Paused: no sources are polled and nothing new is fingerprinted.</StatusLine>
          ) : ramp.holding ? (
            <StatusLine tone="bad">Holding: too many recent fingerprint jobs failed.</StatusLine>
          ) : (
            <StatusLine tone="good">Running</StatusLine>
          )}
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stats.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-2 gap-2">
            {IMPORT_FIELDS.map(({ key, label, percent }) => (
              <label key={key} className="flex flex-col gap-1">
                <span className="px-1 text-xs text-muted-foreground">
                  {label}
                  {percent ? ' (%)' : ''}
                </span>
                <Input
                  inputMode="decimal"
                  value={draft[key] ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                  className="h-9 rounded-lg tabular-nums"
                />
              </label>
            ))}
          </div>
          {pending === null && <StatusLine tone="bad">Every field needs a number.</StatusLine>}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={s.paused ? 'outline' : 'destructive'}
              disabled={busy !== null}
              onClick={() =>
                void run(
                  'pause',
                  () =>
                    updateSeedImport(wallet!, currentNetwork, {
                      paused: !s.paused,
                    }),
                  s.paused ? 'Import resumed' : 'Import paused',
                  'Could not update the import',
                )
              }
              className="h-10 rounded-xl"
            >
              {busy === 'pause' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : s.paused ? (
                'Resume import'
              ) : (
                'Pause import'
              )}
            </Button>
            <Button
              disabled={busy !== null || !dirty}
              onClick={() =>
                pending &&
                void run(
                  'save',
                  () => updateSeedImport(wallet!, currentNetwork, pending),
                  'Settings saved',
                  'Could not save settings',
                )
              }
              className="h-10 rounded-xl"
            >
              {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save changes'}
            </Button>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
            {overview.sources.map((src) => {
              const capDirty = (caps[src.id] ?? '') !== (src.max_assets_override?.toString() ?? '')
              const capValue = caps[src.id]?.trim() ?? ''
              const capValid = capValue === '' || (Number.isInteger(Number(capValue)) && Number(capValue) >= 0)
              return (
                <div key={src.id} className="flex flex-col gap-2 border-b border-border px-3 py-2.5 last:border-b-0">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{src.name ?? src.adapter_type}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {src.fingerprinted.toLocaleString()} of {src.assets.toLocaleString()} fingerprinted ·{' '}
                        {src.reusable.toLocaleString()} reusable · {src.failed} failed · {src.duplicates} copies
                      </p>
                    </div>
                    <Switch
                      checked={src.enabled}
                      disabled={busy !== null}
                      onCheckedChange={(enabled) =>
                        void run(
                          `src:${src.id}`,
                          () =>
                            updateSeedSource(wallet!, currentNetwork, src.id, {
                              enabled,
                            }),
                          enabled ? 'Source on' : 'Source off',
                          'Could not update the source',
                        )
                      }
                      className={IOS_SWITCH}
                      aria-label={`${src.name ?? src.adapter_type} on`}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      inputMode="numeric"
                      value={caps[src.id] ?? ''}
                      placeholder={`Cap (default ${src.yaml_max_assets ?? 'none'})`}
                      onChange={(e) => setCaps((c) => ({ ...c, [src.id]: e.target.value }))}
                      className="h-8 flex-1 rounded-lg text-xs tabular-nums"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy !== null || !capDirty || !capValid}
                      onClick={() =>
                        void run(
                          `cap:${src.id}`,
                          () =>
                            updateSeedSource(wallet!, currentNetwork, src.id, {
                              max_assets: capValue === '' ? null : Number(capValue),
                            }),
                          capValue === '' ? 'Back to default cap' : 'Cap saved',
                          'Could not save the cap',
                        )
                      }
                      className="h-8 rounded-lg text-xs"
                    >
                      {busy === `cap:${src.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Set cap'}
                    </Button>
                  </div>
                </div>
              )
            })}
            {overview.sources.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                No seed sources have been polled yet.
              </p>
            )}
          </div>
        </div>
      )}
    </AdminSurface>
  )
}
