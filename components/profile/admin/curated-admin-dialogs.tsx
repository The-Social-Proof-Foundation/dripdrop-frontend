'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, ExternalLink, Loader2, Search } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { IOS_SWITCH } from '@/components/settings/settings-ui'
import {
  CURATED_CATEGORIES,
  fetchCuratedCatalog,
  fetchCuratedPagesOverview,
  fetchSeedImport,
  staffSetCatalogBlocked,
  staffSetCatalogCategory,
  staffSetCuratedPagesPaused,
  staffUpdateCuratedPagesSettings,
  staffUpdateSeedImport,
  staffUpdateSeedSource,
  type CuratedCatalogItem,
  type CuratedCategory,
  type CuratedPagesEditable,
  type CuratedPagesOverview,
  type SeedImportOverview,
  type SeedImportSettingsPatch,
} from '@/lib/dripdrop-api'
import { cn } from '@/lib/utils'
import { AdminDialog, StatusLine, errorText, formatWhen, useHud } from './admin-ui'

/** Curated pages admin: campaign controls, the works catalog, and PoC's seed import. */

const MIST_PER_MYSO = 1_000_000_000

/** Fields the dialog edits, in display order. Spend is shown in MYSO and sent in MIST. */
const CURATED_FIELDS: Array<{ key: keyof CuratedPagesEditable; label: string; unit?: string }> = [
  { key: 'dailyVideoLimit', label: 'Videos per day' },
  { key: 'dailyAudioLimit', label: 'Audio per day' },
  { key: 'rampStartVideo', label: 'Day-one videos' },
  { key: 'rampStartAudio', label: 'Day-one audio' },
  { key: 'rampDays', label: 'Ramp length', unit: 'days' },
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
    rampStartVideo: String(s.rampStartVideo),
    rampStartAudio: String(s.rampStartAudio),
    rampDays: String(s.rampDays),
    activePages: String(s.activePages),
    campaignDays: String(s.campaignDays),
    maxClipSeconds: String(s.maxClipSeconds),
    dailySpendLimitMist: String(Number(s.dailySpendLimitMist) / MIST_PER_MYSO),
  }
}

const formatMyso = (mist: string) => `${(Number(mist) / MIST_PER_MYSO).toLocaleString(undefined, { maximumFractionDigits: 2 })} MYSO`

export function CuratedPagesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const hud = useHud()
  const [overview, setOverview] = useState<CuratedPagesOverview | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'save' | 'pause' | null>(null)
  const [confirmPause, setConfirmPause] = useState(false)
  const [showPages, setShowPages] = useState(false)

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
      setShowPages(false)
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
  const stats: [string, ReactNode][] = overview && s
    ? [
        ['Videos today', `${overview.today.videoStarted} of ${overview.today.limits.video}`],
        ['Audio today', `${overview.today.audioStarted} of ${overview.today.limits.audio}`],
        ['Campaign day', s.campaignStartedAt ? `${overview.campaignDay + 1} of ${s.campaignDays}` : 'Not started'],
        ['Gas today', formatMyso(overview.today.spentMist)],
        ['Published', `${overview.jobs['video:published'] ?? 0} videos · ${overview.jobs['audio:published'] ?? 0} audio`],
        ['Failed (24h)', `${overview.health.recentFailed} of ${overview.health.recentFinished}`],
      ]
    : []

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      title="Curated pages"
      description="Themed pages repost open-licensed works from the Proof of Creativity registry, crediting each creator."
    >
      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!overview && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {overview && s && (
        <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto pr-1">
          {s.paused ? (
            <StatusLine tone="bad">Paused{s.pauseReason ? `: ${s.pauseReason}` : ''}</StatusLine>
          ) : overview.today.limits.holding ? (
            <StatusLine tone="bad">Holding at day-one limits: too many recent jobs failed.</StatusLine>
          ) : (
            <StatusLine tone="good">Running</StatusLine>
          )}
          <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card">
            {stats.map(([label, value], i) => (
              <div
                key={label}
                className={cn(
                  'flex flex-col gap-1 px-3 py-2.5',
                  i % 2 === 0 && 'border-r border-border',
                  i < stats.length - 2 && 'border-b border-border',
                )}
              >
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-2 gap-2">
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

          <div className="grid grid-cols-2 gap-2">
            <Button
              variant={s.paused ? 'outline' : 'destructive'}
              onClick={togglePause}
              disabled={busy !== null}
              className="h-10 rounded-xl"
            >
              {busy === 'pause' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : s.paused ? (
                'Resume'
              ) : confirmPause ? (
                'Pause all pages?'
              ) : (
                'Emergency pause'
              )}
            </Button>
            <Button onClick={save} disabled={busy !== null || !dirty} className="h-10 rounded-xl">
              {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save changes'}
            </Button>
          </div>

          <button
            type="button"
            onClick={() => setShowPages((v) => !v)}
            className="flex items-center gap-1.5 px-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            {showPages ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            Pages ({overview.pages.filter((p) => p.active).length} active)
          </button>
          {showPages && (
            <ul className="overflow-hidden rounded-xl border border-border">
              {overview.pages.map((page) => (
                <li
                  key={page.handle}
                  className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs last:border-b-0"
                  title={page.lastError ?? undefined}
                >
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      page.status === 'ready' ? 'bg-[#34C759]' : page.status === 'failed' ? 'bg-destructive' : 'bg-muted-foreground/40',
                    )}
                  />
                  <span className={cn('min-w-0 flex-1 truncate', !page.active && 'text-muted-foreground')}>
                    {page.displayName} <span className="text-muted-foreground">@{page.handle}</span>
                  </span>
                  <span className="tabular-nums text-muted-foreground">{page.postsToday} today</span>
                </li>
              ))}
            </ul>
          )}

          {overview.failures.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="px-1 text-xs font-medium text-muted-foreground">Recent failures</p>
              {overview.failures.slice(0, 5).map((f) => (
                <p key={f.id} className="truncate px-1 text-xs text-muted-foreground" title={f.last_error ?? undefined}>
                  {formatWhen(f.updated_at)} · {f.page_handle ? `@${f.page_handle}` : f.kind} · {f.last_error ?? 'failed'}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </AdminDialog>
  )
}


const SELECT_CLASS =
  'h-9 rounded-lg border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring'

const STATE_LABEL: Record<CuratedCatalogItem['state'], string> = {
  available: 'Not posted',
  queued: 'Posting',
  published: 'Posted',
  failed: 'Failed',
  blocked: 'Blocked',
}

const PAGE_SIZE = 25

/** Browse the works the pages can post; block one, or move it to another page's theme. */
export function CuratedCatalogDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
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
      fetchCuratedCatalog({ q: debounced, category, state, mediaType, limit: PAGE_SIZE, offset })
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
      replace(item.discoveryAssetId, { state: blocking ? 'blocked' : item.postId ? 'published' : 'available' })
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
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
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
            className="h-9 rounded-lg pl-9"
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <select value={category} onChange={(e) => setCategory(e.target.value)} className={SELECT_CLASS} aria-label="Theme">
            <option value="">All themes</option>
            {CURATED_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select value={state} onChange={(e) => setState(e.target.value)} className={SELECT_CLASS} aria-label="State">
            <option value="">Any state</option>
            {Object.entries(STATE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select value={mediaType} onChange={(e) => setMediaType(e.target.value)} className={SELECT_CLASS} aria-label="Media">
            <option value="">All media</option>
            <option value="video">Video</option>
            <option value="image">Image</option>
            <option value="audio">Audio</option>
          </select>
        </div>
      </div>

      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!items && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {items && (
        <div className="flex max-h-[55vh] flex-col overflow-y-auto rounded-xl border border-border">
          {items.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">No works match.</p>}
          {items.map((item) => (
            <div key={item.discoveryAssetId} className="flex flex-col gap-1.5 border-b border-border px-3 py-2.5 last:border-b-0">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <a
                    href={item.sourcePageUrl ?? item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-sm font-medium text-foreground hover:underline"
                  >
                    <span className="truncate">{item.title || 'Untitled'}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                  </a>
                  <p className="truncate text-xs text-muted-foreground">
                    {[item.creatorName, item.license?.toUpperCase(), item.mediaType, item.source].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full border px-2 py-0.5 text-[11px]',
                    item.state === 'blocked' || item.state === 'failed'
                      ? 'border-destructive/40 text-destructive'
                      : item.state === 'published'
                        ? 'border-[#34C759]/40 text-[#34C759]'
                        : 'border-border text-muted-foreground',
                  )}
                  title={item.lastError ?? undefined}
                >
                  {STATE_LABEL[item.state]}
                  {item.pageHandle && item.state !== 'available' ? ` · @${item.pageHandle}` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={item.category ?? 'education'}
                  onChange={(e) => void moveCategory(item, e.target.value as CuratedCategory)}
                  disabled={busyId === item.discoveryAssetId || item.state === 'published'}
                  className={cn(SELECT_CLASS, 'h-8 flex-1')}
                  aria-label="Theme"
                >
                  {CURATED_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <Button
                  variant={item.state === 'blocked' ? 'outline' : 'ghost'}
                  size="sm"
                  onClick={() => void toggleBlock(item)}
                  disabled={busyId === item.discoveryAssetId}
                  className={cn('h-8 rounded-lg text-xs', item.state !== 'blocked' && 'text-destructive')}
                >
                  {busyId === item.discoveryAssetId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : item.state === 'blocked' ? (
                    'Unblock'
                  ) : (
                    'Block'
                  )}
                </Button>
              </div>
            </div>
          ))}
          {items.length < total && (
            <button
              type="button"
              onClick={() => load(items.length)}
              className="py-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Show more ({(total - items.length).toLocaleString()} left)
            </button>
          )}
        </div>
      )}
    </AdminDialog>
  )
}

const IMPORT_FIELDS: Array<{ key: keyof SeedImportSettingsPatch & string; label: string; percent?: boolean }> = [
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
export function SeedImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const hud = useHud()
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
    if (!open) {
      setOverview(null)
      return
    }
    setError(null)
    fetchSeedImport()
      .then(show)
      .catch((err) => setError(errorText(err)))
  }, [open, show])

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
        ]
      : []

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      title="Seed import"
      description="How fast Proof of Creativity fingerprints existing works, and from which sources."
    >
      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!overview && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {overview && s && ramp && (
        <div className="flex max-h-[65vh] flex-col gap-4 overflow-y-auto pr-1">
          {s.paused ? (
            <StatusLine tone="bad">Paused: no sources are polled and nothing new is fingerprinted.</StatusLine>
          ) : ramp.holding ? (
            <StatusLine tone="bad">Holding: too many recent fingerprint jobs failed.</StatusLine>
          ) : (
            <StatusLine tone="good">Running</StatusLine>
          )}
          <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card">
            {stats.map(([label, value], i) => (
              <div
                key={label}
                className={cn('flex flex-col gap-1 px-3 py-2.5', i % 2 === 0 && 'border-r border-border', i < 2 && 'border-b border-border')}
              >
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
                  () => staffUpdateSeedImport({ paused: !s.paused }),
                  s.paused ? 'Import resumed' : 'Import paused',
                  'Could not update the import',
                )
              }
              className="h-10 rounded-xl"
            >
              {busy === 'pause' ? <Loader2 className="h-4 w-4 animate-spin" /> : s.paused ? 'Resume import' : 'Pause import'}
            </Button>
            <Button
              disabled={busy !== null || !dirty}
              onClick={() => pending && void run('save', () => staffUpdateSeedImport(pending), 'Settings saved', 'Could not save settings')}
              className="h-10 rounded-xl"
            >
              {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save changes'}
            </Button>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-border">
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
                          () => staffUpdateSeedSource(src.id, { enabled }),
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
                          () => staffUpdateSeedSource(src.id, { max_assets: capValue === '' ? null : Number(capValue) }),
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
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">No seed sources have been polled yet.</p>
            )}
          </div>
        </div>
      )}
    </AdminDialog>
  )
}
