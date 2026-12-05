'use client'

import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import {
  Ban,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Loader2,
  Megaphone,
  Search,
  ShieldCheck,
  Ticket,
  Undo2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { IOS_SWITCH } from '@/components/settings/settings-ui'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ReservationMediaAvatar } from '@/components/ui/profile-reservation-identity/reservation-media-avatar'
import { usePlatformStaff } from '@/hooks/usePlatformStaff'
import {
  fetchStaffUser,
  fetchStaffWaitlistConfig,
  fetchWaitlistProgram,
  searchUsers,
  staffApproveUser,
  staffRunWaitlistBatch,
  staffSendAnnouncement,
  staffSendTestAnnouncement,
  staffSetUserInvites,
  staffSetWaitlistPaused,
  staffCloseWaitlist,
  staffReopenWaitlist,
  type AnnouncementPriority,
  type SearchUser,
  type StaffUser,
  type StaffWaitlistConfig,
} from '@/lib/dripdrop-api'
import { useNetwork } from '@/lib/network-context'
import { fetchProfileByAddressGraphql } from '@/lib/profile-graphql'
import { fetchMySocialProfileByUsername } from '@/lib/profile-utils'
import { abbreviateAddress } from '@/lib/profile-slug'
import {
  banWalletOnChain,
  isWalletBannedOnChain,
  unbanWalletOnChain,
  type PlatformStaffRole,
} from '@/lib/staff/platform-staff'
import { cn } from '@/lib/utils'

type ActionId = 'grant' | 'ban' | 'unban' | 'invites' | 'waitlist' | 'announce'

type Action = {
  id: ActionId
  title: string
  description: string
  icon: ComponentType<{ className?: string }>
  allowed: (role: PlatformStaffRole) => boolean
  destructive?: boolean
  needsWaitlist?: boolean
}

const ACTIONS: Action[] = [
  {
    id: 'grant',
    title: 'Grant early access',
    description: 'Let a person or wallet past the waitlist now.',
    icon: ShieldCheck,
    allowed: (r) => r.canBan,
    needsWaitlist: true,
  },
  {
    id: 'invites',
    title: 'Invite codes',
    description: 'Turn invite codes on or off for a person.',
    icon: Ticket,
    allowed: (r) => r.isDeveloper,
  },
  {
    id: 'waitlist',
    title: 'Waitlist controls',
    description: 'Pause or resume admissions, or admit the next batch.',
    icon: Clock,
    allowed: (r) => r.isDeveloper,
  },
  {
    id: 'announce',
    title: 'Send announcement',
    description: 'Push a message to everyone on DripDrop.',
    icon: Megaphone,
    allowed: (r) => r.canAnnounce,
  },
  {
    id: 'ban',
    title: 'Ban a user',
    description: 'Block a wallet from DripDrop, signed on chain.',
    icon: Ban,
    allowed: (r) => r.canBan,
    destructive: true,
  },
  {
    id: 'unban',
    title: 'Lift a ban',
    description: 'Unblock a wallet that was banned.',
    icon: Undo2,
    allowed: (r) => r.canBan,
  },
]

/**
 * Admin tools on the platform developer's or a moderator's own profile. Each row opens a dialog.
 * Rows follow the on-chain role; the backend and the chain re-check it on every action.
 */
export function PlatformAdminPanel({ wallet }: { wallet: string }) {
  const { role } = usePlatformStaff(wallet)
  const [open, setOpen] = useState<ActionId | null>(null)
  const [waitlistOn, setWaitlistOn] = useState(false)
  useEffect(() => {
    let cancelled = false
    fetchWaitlistProgram()
      .then((program) => {
        if (!cancelled) setWaitlistOn(program.enabled && program.active)
      })
      .catch(() => {
        if (!cancelled) setWaitlistOn(false)
      })
    return () => {
      cancelled = true
    }
  }, [])
  const actions = ACTIONS.filter((a) => a.allowed(role) && (!a.needsWaitlist || waitlistOn))
  if (actions.length === 0) return null

  return (
    <section className="mb-10 w-full max-w-md">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold text-foreground">Platform admin</h2>
        <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          {role.isDeveloper ? 'Developer' : 'Moderator'}
        </span>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            onClick={() => setOpen(action.id)}
            className="group flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-accent"
          >
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent',
                action.destructive ? 'text-destructive' : 'text-primary',
              )}
            >
              <action.icon className="h-4 w-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-sm font-medium leading-tight text-foreground">{action.title}</span>
              <span className="truncate text-xs leading-tight text-muted-foreground">{action.description}</span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>

      <GrantAccessDialog open={open === 'grant'} onOpenChange={(v) => setOpen(v ? 'grant' : null)} />
      <InvitesDialog open={open === 'invites'} onOpenChange={(v) => setOpen(v ? 'invites' : null)} />
      <WaitlistDialog open={open === 'waitlist'} onOpenChange={(v) => setOpen(v ? 'waitlist' : null)} />
      <AnnouncementDialog
        sender={wallet}
        open={open === 'announce'}
        onOpenChange={(v) => setOpen(v ? 'announce' : null)}
      />
      <BanDialog mode="ban" sender={wallet} open={open === 'ban'} onOpenChange={(v) => setOpen(v ? 'ban' : null)} />
      <BanDialog
        mode="unban"
        sender={wallet}
        open={open === 'unban'}
        onOpenChange={(v) => setOpen(v ? 'unban' : null)}
      />
    </section>
  )
}

// ── Shared pieces ──────────────────────────────────────────────────────────────────────────

const WALLET_RE = /^0x[0-9a-fA-F]{64}$/

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong.'
}

type HudState = {
  tone: 'pending' | 'success' | 'failure'
  title: string
  detail?: string
} | null

/** How long a success HUD stays up before fading away. */
const HUD_SUCCESS_MS = 1600

/**
 * Result HUD shown over a dialog's content: a spinner while working, a check that fades away on
 * success, or an error that stays until dismissed. Rendered inside the dialog, since Radix makes everything outside it inert.
 */
function useHud() {
  const [state, setState] = useState<HudState>(null)
  useEffect(() => {
    if (state?.tone !== 'success') return
    const id = window.setTimeout(() => setState(null), HUD_SUCCESS_MS)
    return () => window.clearTimeout(id)
  }, [state])
  return {
    pending: (title: string, detail?: string) => setState({ tone: 'pending', title, detail }),
    success: (title: string, detail?: string) => setState({ tone: 'success', title, detail }),
    failure: (title: string, detail?: string) => setState({ tone: 'failure', title, detail }),
    clear: () => setState(null),
    element: <Hud state={state} onDismiss={() => setState(null)} />,
  }
}

function Hud({ state, onDismiss }: { state: HudState; onDismiss: () => void }) {
  if (!state) return null
  const ok = state.tone === 'success'
  const pending = state.tone === 'pending'
  return (
    <div
      role={state.tone === 'failure' ? 'alert' : 'status'}
      aria-live="assertive"
      className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-background/60 p-6 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={ok ? onDismiss : undefined}
    >
      <div className="flex w-full max-w-[16rem] flex-col items-center gap-3 rounded-2xl border border-border bg-card px-5 py-6 text-center shadow-2xl animate-in zoom-in-90 duration-200">
        <span
          className={cn(
            'flex h-14 w-14 items-center justify-center rounded-full',
            pending
              ? 'bg-accent text-foreground'
              : ok
                ? 'bg-[#34C759]/15 text-[#34C759]'
                : 'bg-destructive/15 text-destructive',
          )}
        >
          {pending ? (
            <Loader2 className="h-7 w-7 animate-spin" />
          ) : ok ? (
            <Check className="h-7 w-7" strokeWidth={3} />
          ) : (
            <X className="h-7 w-7" strokeWidth={3} />
          )}
        </span>
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold text-foreground">{state.title}</p>
          {state.detail && <p className="text-xs text-muted-foreground">{state.detail}</p>}
        </div>
        {state.tone === 'failure' && (
          <Button variant="outline" onClick={onDismiss} className="mt-1 h-9 w-full rounded-xl">
            OK
          </Button>
        )}
      </div>
    </div>
  )
}

function AdminDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  hud,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
  /** useHud().element */
  hud?: ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-5 rounded-2xl" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader className="text-left">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        {hud}
      </DialogContent>
    </Dialog>
  )
}

type Target = {
  walletAddress: string
  username: string | null
  fullName: string | null
  profileImage: string | null
}

/**
 * Who a wallet is on DripDrop, from its on-chain profile (any signed-in staff can read it; no
 * staff permission needed). `undefined` while loading, `null` when the wallet has no profile.
 */
function useWalletProfile(wallet: string | null): Target | null | undefined {
  const { currentNetwork } = useNetwork()
  const [found, setFound] = useState<Target | null | undefined>(undefined)
  useEffect(() => {
    setFound(undefined)
    if (!wallet) return
    let cancelled = false
    fetchProfileByAddressGraphql(wallet, currentNetwork)
      .then((p) => {
        if (cancelled) return
        setFound(
          p
            ? {
                walletAddress: wallet.toLowerCase(),
                username: p.username ?? null,
                fullName: p.display_name ?? null,
                profileImage: p.profile_photo ?? null,
              }
            : null,
        )
      })
      .catch(() => !cancelled && setFound(null))
    return () => {
      cancelled = true
    }
  }, [wallet, currentNetwork])
  return found
}

/** `extra` first, then `rows`, one row per wallet. */
function mergeTargets(extra: Target | null, rows: Target[]): Target[] {
  const seen = new Set<string>()
  const out: Target[] = []
  for (const row of extra ? [extra, ...rows] : rows) {
    const key = row.walletAddress.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(row)
  }
  return out
}

/**
 * Pick the person an action is for: search by name or @username, or paste a wallet address
 * (which works for wallets that haven't signed up yet). Used by every admin dialog.
 */
function UserPicker({
  value,
  onChange,
  badge,
}: {
  value: Target | null
  onChange: (target: Target | null) => void
  badge?: ReactNode
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Target[]>([])
  const [loading, setLoading] = useState(false)
  const trimmed = query.trim()
  const isWallet = WALLET_RE.test(trimmed)
  // People type "@name"; usernames are stored without the @.
  const term = trimmed.replace(/^@+/, '')
  const walletProfile = useWalletProfile(isWallet ? trimmed : null)
  // The picked person, filled in from their profile when it was picked by bare wallet.
  const pickedProfile = useWalletProfile(value && !value.username && !value.profileImage ? value.walletAddress : null)

  useEffect(() => {
    if (isWallet || term.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    setLoading(true)
    const controller = new AbortController()
    const id = window.setTimeout(() => {
      // People search, plus an exact @username match (found even when search ranks it low).
      const exact = /^[a-z0-9_.]{2,}$/i.test(term)
        ? fetchMySocialProfileByUsername(term).catch(() => null)
        : Promise.resolve(null)
      Promise.all([searchUsers(term, { limit: 6, signal: controller.signal }).catch(() => [] as SearchUser[]), exact])
        .then(([rows, profile]) => {
          if (controller.signal.aborted) return
          const exactTarget: Target | null = profile?.owner_address
            ? {
                walletAddress: profile.owner_address,
                username: profile.username ?? null,
                fullName: profile.display_name ?? null,
                profileImage: profile.profile_photo ?? null,
              }
            : null
          setResults(mergeTargets(exactTarget, rows))
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 300)
    return () => {
      controller.abort()
      window.clearTimeout(id)
    }
  }, [term, isWallet])

  if (value) {
    const shown =
      pickedProfile && value.walletAddress.toLowerCase() === pickedProfile.walletAddress
        ? {
            ...pickedProfile,
            fullName: value.fullName === 'You' ? 'You' : pickedProfile.fullName,
          }
        : value
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5">
        <TargetIdentity target={shown} />
        {badge}
        <button
          type="button"
          onClick={() => onChange(null)}
          className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          aria-label="Choose someone else"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    )
  }

  const pick = (target: Target) => {
    onChange(target)
    setQuery('')
  }
  const walletRow: Target | null = isWallet
    ? (walletProfile ?? {
        walletAddress: trimmed.toLowerCase(),
        username: null,
        fullName: null,
        profileImage: null,
      })
    : null

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 transition-colors focus-within:border-foreground/30">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search @username, name or wallet"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
        />
        {(loading || (isWallet && walletProfile === undefined)) && (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" />
        )}
      </div>

      {walletRow && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <PickRow onClick={() => pick(walletRow)} target={walletRow} />
        </div>
      )}
      {isWallet && walletProfile === null && (
        <p className="px-1 text-xs text-muted-foreground">
          No DripDrop profile for this wallet. You can still pick it.
        </p>
      )}
      {results.length > 0 && (
        <div className="max-h-64 overflow-y-auto rounded-xl border border-border bg-card">
          {results.map((user) => (
            <PickRow key={user.walletAddress} target={user} onClick={() => pick(user)} />
          ))}
        </div>
      )}
      {!isWallet && !loading && term.length >= 2 && results.length === 0 && (
        <p className="px-1 text-xs text-muted-foreground">No one found. Paste their wallet address instead.</p>
      )}
    </div>
  )
}

function PickRow({ target, onClick }: { target: Target; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-border px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-accent first:rounded-t-xl last:rounded-b-xl"
    >
      <TargetIdentity target={target} />
    </button>
  )
}

function TargetIdentity({ target }: { target: Target }) {
  const username = target.username?.trim().replace(/^@+/, '') || null
  const fullName = target.fullName?.trim() || null
  const name = fullName || (username ? `@${username}` : abbreviateAddress(target.walletAddress, 6, 4))
  // Under a real name show the @username; otherwise the short wallet address (in mono).
  const secondary = fullName && username ? `@${username}` : abbreviateAddress(target.walletAddress, 6, 6)
  const secondaryIsAddress = !(fullName && username)
  return (
    <span className="flex min-w-0 flex-1 items-center gap-3">
      <ReservationMediaAvatar
        preset="mdMarquee"
        imageSrc={target.profileImage}
        imageAlt={name}
        ringColorMode="preset"
        innerClassName="border border-border bg-card"
      />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate text-sm font-medium leading-none text-foreground">{name}</span>
        <span className={cn('truncate text-xs leading-none text-muted-foreground', secondaryIsAddress && 'font-mono')}>
          {secondary}
        </span>
      </span>
    </span>
  )
}

/** The backend's view of the picked wallet (waitlist state, ban flag). */
function useStaffUser(target: Target | null, open: boolean) {
  const [user, setUser] = useState<StaffUser | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    setUser(null)
    setError(null)
    if (!target || !open) return
    let cancelled = false
    fetchStaffUser(target.walletAddress)
      .then((u) => !cancelled && setUser(u))
      .catch((err) => !cancelled && setError(errorText(err)))
    return () => {
      cancelled = true
    }
  }, [target, open, version])
  return { user, error, reload: () => setVersion((v) => v + 1) }
}

function StatusLine({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'good' | 'bad' }) {
  return (
    <p
      className={cn(
        'px-1 text-xs',
        tone === 'good' && 'text-green-600 dark:text-green-400',
        tone === 'bad' && 'text-destructive',
        tone === 'muted' && 'text-muted-foreground',
      )}
    >
      {children}
    </p>
  )
}

/** Resets the dialog's picked person whenever it closes. */
function useTarget(open: boolean) {
  const [target, setTarget] = useState<Target | null>(null)
  useEffect(() => {
    if (!open) setTarget(null)
  }, [open])
  return [target, setTarget] as const
}

// ── Dialogs ────────────────────────────────────────────────────────────────────────────────

function GrantAccessDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const hud = useHud()
  const [target, setTarget] = useTarget(open)
  const { user, error, reload } = useStaffUser(target, open)
  const [busy, setBusy] = useState(false)
  const approved = user?.waitlistStatus === 'approved'

  const grant = async () => {
    if (!target) return
    setBusy(true)
    try {
      await staffApproveUser(target.walletAddress)
      hud.success('Access granted', 'They can use DripDrop now.')
      reload()
    } catch (err) {
      hud.failure('Could not grant access', errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      title="Grant early access"
      description="Skip the waitlist for one person. A wallet that hasn't signed up yet gets access when it does."
    >
      <UserPicker value={target} onChange={setTarget} />
      {target && error && <StatusLine tone="bad">{error}</StatusLine>}
      {target && user && (
        <StatusLine tone={approved ? 'good' : 'muted'}>
          {approved
            ? 'Already has access.'
            : user.waitlistStatus === 'waiting'
              ? 'On the waitlist.'
              : user.known
                ? "Hasn't joined the waitlist."
                : "Hasn't signed up yet."}
          {user.banned && ' Banned on DripDrop.'}
        </StatusLine>
      )}
      <Button onClick={grant} disabled={!target || busy || approved || !user} className="h-10 rounded-xl">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : approved ? 'Has access' : 'Grant access'}
      </Button>
    </AdminDialog>
  )
}

function InvitesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const hud = useHud()
  const [target, setTarget] = useTarget(open)
  const [busy, setBusy] = useState<'on' | 'off' | null>(null)

  const set = async (enabled: boolean) => {
    if (!target) return
    setBusy(enabled ? 'on' : 'off')
    try {
      await staffSetUserInvites(target.walletAddress, enabled)
      hud.success(enabled ? 'Invite codes on' : 'Invite codes off')
    } catch (err) {
      hud.failure('Could not update invite codes', errorText(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      title="Invite codes"
      description="Choose whether this person can share invite codes."
    >
      <UserPicker value={target} onChange={setTarget} />
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          onClick={() => set(false)}
          disabled={!target || busy !== null}
          className="h-10 rounded-xl"
        >
          {busy === 'off' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Turn off'}
        </Button>
        <Button onClick={() => set(true)} disabled={!target || busy !== null} className="h-10 rounded-xl">
          {busy === 'on' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Turn on'}
        </Button>
      </div>
    </AdminDialog>
  )
}

function formatWhen(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function WaitlistDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const hud = useHud()
  const [config, setConfig] = useState<StaffWaitlistConfig | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'pause' | 'batch' | 'toggle' | null>(null)
  const [confirmBatch, setConfirmBatch] = useState(false)
  const [confirmToggle, setConfirmToggle] = useState(false)

  const load = () => {
    setError(null)
    fetchStaffWaitlistConfig()
      .then(setConfig)
      .catch((err) => setError(errorText(err)))
  }
  useEffect(() => {
    if (open) load()
    else {
      setConfig(null)
      setConfirmBatch(false)
      setConfirmToggle(false)
    }
  }, [open])

  const toggleWaitlist = async () => {
    if (!config) return
    if (!confirmToggle) {
      setConfirmToggle(true)
      return
    }
    setBusy('toggle')
    try {
      if (config.isActive) {
        const { approvedCount } = await staffCloseWaitlist()
        hud.success(
          approvedCount
            ? `Waitlist off. Let in ${approvedCount} ${approvedCount === 1 ? 'person' : 'people'}`
            : 'Waitlist off',
        )
      } else {
        await staffReopenWaitlist()
        hud.success('Waitlist on')
      }
      load()
    } catch (err) {
      hud.failure('Could not update the waitlist', errorText(err))
    } finally {
      setBusy(null)
      setConfirmToggle(false)
    }
  }

  const togglePause = async () => {
    if (!config) return
    setBusy('pause')
    try {
      await staffSetWaitlistPaused(!config.isPaused)
      hud.success(config.isPaused ? 'Admissions resumed' : 'Admissions paused')
      load()
    } catch (err) {
      hud.failure('Could not update the waitlist', errorText(err))
    } finally {
      setBusy(null)
    }
  }

  const runBatch = async () => {
    if (!confirmBatch) {
      setConfirmBatch(true)
      return
    }
    setBusy('batch')
    try {
      const { admitted } = await staffRunWaitlistBatch()
      hud.success(
        admitted.length
          ? `Admitted ${admitted.length} ${admitted.length === 1 ? 'person' : 'people'}`
          : 'No one was waiting',
      )
      load()
    } catch (err) {
      hud.failure('Could not run the batch', errorText(err))
    } finally {
      setBusy(null)
      setConfirmBatch(false)
    }
  }

  const stats: [string, ReactNode][] = config
    ? [
        ['Waiting', config.waitingCount.toLocaleString()],
        ['Approved', config.approvedCount.toLocaleString()],
        ['Per batch', `${config.spotsPerBatch} every ${config.admissionIntervalHours}h`],
        ['Next batch', config.isPaused ? 'Paused' : formatWhen(config.nextBatchAt)],
      ]
    : []

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      title="Waitlist controls"
      description="Admissions run in batches on a schedule. Pause them or admit the next batch now."
    >
      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!config && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {config && (
        <>
          <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-card">
            {stats.map(([label, value], i) => (
              <div
                key={label}
                className={cn(
                  'flex flex-col gap-1 px-3 py-2.5',
                  i % 2 === 0 && 'border-r border-border',
                  i < 2 && 'border-b border-border',
                )}
              >
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          {!config.isActive && <StatusLine>The waitlist is closed: everyone gets in.</StatusLine>}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              onClick={togglePause}
              disabled={busy !== null || !config.isActive}
              className="h-10 rounded-xl"
            >
              {busy === 'pause' ? <Loader2 className="h-4 w-4 animate-spin" /> : config.isPaused ? 'Resume' : 'Pause'}
            </Button>
            <Button onClick={runBatch} disabled={busy !== null || !config.isActive} className="h-10 rounded-xl">
              {busy === 'batch' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : confirmBatch ? (
                `Admit ${config.spotsPerBatch} now?`
              ) : (
                'Admit next batch'
              )}
            </Button>
          </div>
          <button
            type="button"
            onClick={toggleWaitlist}
            disabled={busy !== null}
            className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
          >
            {busy === 'toggle' && <Loader2 className="h-3 w-3 animate-spin" />}
            {config.isActive
              ? confirmToggle
                ? `Let ${config.waitingCount.toLocaleString()} waiting in and turn off?`
                : 'Turn off waitlist'
              : confirmToggle
                ? 'Turn the waitlist back on?'
                : 'Turn waitlist back on'}
          </button>
        </>
      )}
    </AdminDialog>
  )
}

const BAN_REASONS: { id: string; label: string }[] = [
  { id: 'spam', label: 'Spam' },
  { id: 'harassment', label: 'Harassment or bullying' },
  { id: 'nsfw', label: 'Nudity or sexual content' },
  { id: 'violence', label: 'Violence or dangerous acts' },
  { id: 'hate', label: 'Hate speech' },
  { id: 'ip', label: 'Intellectual property' },
  { id: 'self_harm', label: 'Self-harm or suicide' },
  { id: 'other', label: 'Something else' },
]

function BanDialog({
  mode,
  sender,
  open,
  onOpenChange,
}: {
  mode: 'ban' | 'unban'
  sender: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const hud = useHud()
  const { currentNetwork } = useNetwork()
  const [target, setTarget] = useTarget(open)
  const [banned, setBanned] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [reasonCode, setReasonCode] = useState('')
  const [note, setNote] = useState('')
  const self = target?.walletAddress.toLowerCase() === sender.toLowerCase()

  useEffect(() => {
    setBanned(null)
    setConfirm(false)
    setFailure(null)
    setReasonCode('')
    setNote('')
    if (!target) return
    let cancelled = false
    isWalletBannedOnChain(target.walletAddress, currentNetwork)
      .then((v) => !cancelled && setBanned(v))
      .catch(() => !cancelled && setBanned(null))
    return () => {
      cancelled = true
    }
  }, [target, currentNetwork])

  const isBan = mode === 'ban'
  const alreadyDone = banned !== null && banned === isBan

  const run = async () => {
    if (!target) return
    if (isBan && !reasonCode) {
      setFailure('Choose what they did wrong.')
      return
    }
    if (isBan && !confirm) {
      setConfirm(true)
      return
    }
    setBusy(true)
    setFailure(null)
    hud.pending(isBan ? 'Banning…' : 'Lifting ban…', 'Signing with your account and waiting for the network.')
    try {
      if (isBan) {
        await banWalletOnChain({
          network: currentNetwork,
          sender,
          target: target.walletAddress,
          reasonCode,
          detail: note.trim(),
        })
      } else {
        await unbanWalletOnChain({
          network: currentNetwork,
          sender,
          target: target.walletAddress,
        })
      }
      hud.success(isBan ? 'User banned' : 'Ban lifted')
      setBanned(isBan)
    } catch (err) {
      // Shown in the dialog too: a toast is easy to miss behind it.
      setFailure(errorText(err))
      hud.failure(isBan ? 'Could not ban this user' : 'Could not lift the ban', errorText(err))
    } finally {
      setBusy(false)
      setConfirm(false)
    }
  }

  return (
    <AdminDialog
      open={open}
      onOpenChange={onOpenChange}
      hud={hud.element}
      title={isBan ? 'Ban a user' : 'Lift a ban'}
      description={
        isBan
          ? 'Blocks the wallet from DripDrop on chain. Tell them what they did wrong — that reason is what they see.'
          : 'Unblocks the wallet on chain. You sign it with your account.'
      }
    >
      <UserPicker
        value={target}
        onChange={setTarget}
        badge={
          target && !self && banned !== null ? (
            <span
              className={cn(
                'shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium',
                banned
                  ? 'border-destructive/40 text-destructive'
                  : 'border-border text-muted-foreground',
              )}
            >
              {banned ? 'Banned' : 'Not banned'}
            </span>
          ) : null
        }
      />
      {target && self && <StatusLine tone="bad">You can&apos;t {isBan ? 'ban' : 'unban'} yourself.</StatusLine>}
      {isBan && (
        <>
          <FieldLabel htmlFor="ban-reason">What they did wrong</FieldLabel>
          <div className="relative">
            <select
              id="ban-reason"
              value={reasonCode}
              onChange={(event) => {
                setReasonCode(event.target.value)
                setConfirm(false)
              }}
              className={cn(
                'h-10 w-full appearance-none rounded-xl border border-input bg-background pl-3 pr-10 text-sm outline-none focus:outline-none focus-visible:outline-none',
                reasonCode ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              <option value="">Choose a reason</option>
              {BAN_REASONS.map((reason) => (
                <option key={reason.id} value={reason.id} className="text-foreground">
                  {reason.label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <FieldLabel htmlFor="ban-note" hint={`${note.length}/280`}>
            What happened
          </FieldLabel>
          <Textarea
            id="ban-note"
            value={note}
            maxLength={280}
            onChange={(event) => {
              setNote(event.target.value)
              setConfirm(false)
            }}
            placeholder="Optional. Shown to them in their own words."
            className="min-h-20 rounded-xl focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </>
      )}
      {failure && <StatusLine tone="bad">{failure}</StatusLine>}
      <Button
        variant={isBan ? 'destructive' : 'default'}
        onClick={run}
        disabled={!target || self || busy || alreadyDone || (isBan && !reasonCode)}
        className="h-10 rounded-xl"
      >
        {busy ? (
          <span className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" /> Signing on chain…
          </span>
        ) : alreadyDone ? (
          isBan ? (
            'Already banned'
          ) : (
            'Not banned'
          )
        ) : isBan ? (
          confirm ? (
            'Tap again to ban'
          ) : (
            'Ban'
          )
        ) : (
          'Lift ban'
        )}
      </Button>
    </AdminDialog>
  )
}

const TITLE_MAX = 120
const MESSAGE_MAX = 300

/** Most people one test send may reach (the backend enforces the same). */
const TEST_MAX = 10

const PRIORITIES: { id: AnnouncementPriority; label: string; hint: string }[] = [
  {
    id: 'low',
    label: 'Low',
    hint: 'Each person gets it at their best time of day, within 12 hours, never during their quiet hours.',
  },
  { id: 'normal', label: 'Normal', hint: 'Sends now as a regular push.' },
  {
    id: 'urgent',
    label: 'Urgent',
    hint: 'Sends now as time-sensitive: it can break through Focus. Save it for real emergencies.',
  },
]

type TapTarget = 'none' | 'post' | 'link'

const TAP_TARGETS: { id: TapTarget; label: string }[] = [
  { id: 'none', label: 'Open the app' },
  { id: 'post', label: 'A post' },
  { id: 'link', label: 'A link' },
]

function isHttpsUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === 'https:'
  } catch {
    return false
  }
}

function FieldLabel({ htmlFor, children, hint }: { htmlFor?: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between px-1">
      <label htmlFor={htmlFor} className="text-xs font-medium text-foreground">
        {children}
      </label>
      {hint && <span className="text-[11px] tabular-nums text-muted-foreground">{hint}</span>}
    </div>
  )
}

/**
 * Product announcement push to every member: title, message, an optional image, and what tapping
 * it opens (the app, a post, or an https link). Shows a preview, and sending takes a second tap
 * because it reaches everyone at once.
 */
function AnnouncementDialog({
  sender,
  open,
  onOpenChange,
}: {
  sender: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const hud = useHud()
  const me: Target = {
    walletAddress: sender.toLowerCase(),
    username: null,
    fullName: 'You',
    profileImage: null,
  }
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [tap, setTap] = useState<TapTarget>('none')
  const [postAddress, setPostAddress] = useState('')
  const [webUrl, setWebUrl] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [priority, setPriority] = useState<AnnouncementPriority>('normal')
  // Test mode (on by default): send only to a few people, so it can be checked on phones first.
  const [testMode, setTestMode] = useState(true)
  const [testTargets, setTestTargets] = useState<Target[]>([me])

  // Fresh form each time it opens; keep it while a send is running.
  useEffect(() => {
    if (open || busy) return
    setTitle('')
    setMessage('')
    setImageUrl('')
    setTap('none')
    setPostAddress('')
    setWebUrl('')
    setConfirm(false)
    setPriority('normal')
    setTestMode(true)
    setTestTargets([me])
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `me` only changes with `sender`
  }, [open, busy, sender])

  // Any edit after "Send" asks for the confirmation again.
  useEffect(() => setConfirm(false), [title, message, imageUrl, tap, postAddress, webUrl, testMode, priority])

  const image = imageUrl.trim()
  const post = postAddress.trim()
  const link = webUrl.trim()
  const imageError = image && !isHttpsUrl(image) ? 'Use an https image link.' : null
  const targetError =
    tap === 'post' && post && !WALLET_RE.test(post)
      ? 'A post address is 0x followed by 64 hex characters.'
      : tap === 'link' && link && !isHttpsUrl(link)
        ? 'Use an https link.'
        : null
  const targetMissing = (tap === 'post' && !post) || (tap === 'link' && !link)
  const ready =
    Boolean(title.trim() && message.trim()) &&
    !imageError &&
    !targetError &&
    !targetMissing &&
    (!testMode || testTargets.length > 0)
  const nameOf = (t: Target) =>
    t.walletAddress === me.walletAddress
      ? 'yourself'
      : t.username
        ? `@${t.username}`
        : abbreviateAddress(t.walletAddress, 6, 4)
  const testName = testTargets.length === 1 ? nameOf(testTargets[0]) : `${testTargets.length} people`
  const addTestTarget = (t: Target) =>
    setTestTargets((list) =>
      list.some((x) => x.walletAddress.toLowerCase() === t.walletAddress.toLowerCase()) || list.length >= TEST_MAX
        ? list
        : [...list, t],
    )
  const removeTestTarget = (wallet: string) =>
    setTestTargets((list) => list.filter((x) => x.walletAddress.toLowerCase() !== wallet.toLowerCase()))

  const payload = () => ({
    title: title.trim(),
    message: message.trim(),
    ...(image ? { imageUrl: image } : {}),
    ...(tap === 'post' ? { postAddress: post } : {}),
    ...(tap === 'link' ? { webUrl: link } : {}),
    priority,
  })

  const sendTest = async () => {
    if (!ready || testTargets.length === 0) return
    setBusy(true)
    try {
      const result = await staffSendTestAnnouncement({
        ...payload(),
        recipientWallets: testTargets.map((t) => t.walletAddress),
      })
      const nameFor = (wallet: string) => {
        const t = testTargets.find((x) => x.walletAddress.toLowerCase() === wallet.toLowerCase())
        return t ? nameOf(t) : abbreviateAddress(wallet, 6, 4)
      }
      const held = result.sent.filter((r) => r.deliverAt)
      const notes = [
        held.length
          ? `${held.length === result.sent.length ? 'Held' : `${held.length} held`} for their best time (low priority).`
          : 'Pushes only show for people with announcement notifications on.',
        ...result.skipped.map(
          (r) => `${nameFor(r.wallet)}: ${r.reason === 'not_member' ? 'not a DripDrop member' : 'failed'}.`,
        ),
      ]
      if (result.sent.length === 0) {
        hud.failure('Test not sent', notes.slice(1).join(' ') || 'No one could receive it.')
      } else {
        hud.success(
          result.skipped.length ? `Sent to ${result.sent.length} of ${testTargets.length}` : `Test sent to ${testName}`,
          notes.join(' '),
        )
      }
    } catch (err) {
      hud.failure('Could not send the test', errorText(err))
    } finally {
      setBusy(false)
    }
  }

  const send = async () => {
    if (!ready) return
    if (testMode) return sendTest()
    if (!confirm) {
      setConfirm(true)
      return
    }
    setBusy(true)
    try {
      const { sent } = await staffSendAnnouncement(payload())
      hud.success(
        priority === 'low' ? 'Announcement scheduled' : 'Announcement sent',
        `${priority === 'low' ? 'Queued for' : 'Delivered to'} ${sent.toLocaleString()} ${sent === 1 ? 'member' : 'members'}${priority === 'low' ? ', each at their best time' : ''}.`,
      )
      // Let the HUD play before closing.
      window.setTimeout(() => onOpenChange(false), HUD_SUCCESS_MS)
    } catch (err) {
      hud.failure('Could not send the announcement', errorText(err))
    } finally {
      setBusy(false)
      setConfirm(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent
        className="block max-h-[90dvh] max-w-md overflow-hidden rounded-2xl p-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {/* Scrolls inside, so the result HUD always covers the visible dialog. */}
        <div className="flex max-h-[90dvh] flex-col gap-5 overflow-y-auto p-6">
          <DialogHeader className="text-left">
            <DialogTitle>Send announcement</DialogTitle>
            <DialogDescription>
              Goes to every DripDrop member&apos;s inbox, and as a push to anyone with announcement notifications on.
            </DialogDescription>
          </DialogHeader>

          {/* Lock-screen style preview. */}
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/60 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- app icon */}
            <img
              src="/dripdrop-silhouette-black-sm.ico"
              alt=""
              className="h-9 w-9 shrink-0 rounded-lg bg-white p-1.5"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">DripDrop</span>
                <span className="text-[11px] text-muted-foreground">now</span>
              </div>
              <p
                className={cn(
                  'truncate text-sm font-semibold',
                  title.trim() ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {title.trim() || 'Title'}
              </p>
              <p
                className={cn('line-clamp-3 text-sm', message.trim() ? 'text-foreground/90' : 'text-muted-foreground')}
              >
                {message.trim() || 'Your message'}
              </p>
            </div>
            {image && !imageError && (
              // eslint-disable-next-line @next/next/no-img-element -- any image host
              <img src={image} alt="" className="h-10 w-10 shrink-0 rounded-md border border-border object-cover" />
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="announce-title" hint={`${title.length}/${TITLE_MAX}`}>
              Title
            </FieldLabel>
            <Input
              id="announce-title"
              value={title}
              maxLength={TITLE_MAX}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="New on DripDrop"
              className="h-10 rounded-xl"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="announce-message" hint={`${message.length}/${MESSAGE_MAX}`}>
              Message
            </FieldLabel>
            <Textarea
              id="announce-message"
              value={message}
              maxLength={MESSAGE_MAX}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What do you want everyone to know?"
              rows={3}
              className="resize-none rounded-xl"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel htmlFor="announce-image" hint="Optional">
              Image link
            </FieldLabel>
            <Input
              id="announce-image"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://…"
              inputMode="url"
              spellCheck={false}
              autoCapitalize="none"
              className="h-10 rounded-xl"
            />
            {imageError && <StatusLine tone="bad">{imageError}</StatusLine>}
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel>Tapping it opens</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1">
              {TAP_TARGETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTap(t.id)}
                  className={cn(
                    'h-8 rounded-lg text-xs font-medium transition-colors',
                    tap === t.id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            {tap === 'post' && (
              <Input
                value={postAddress}
                onChange={(e) => setPostAddress(e.target.value)}
                placeholder="Post address (0x…)"
                spellCheck={false}
                autoCapitalize="none"
                className="h-10 rounded-xl font-mono text-xs"
              />
            )}
            {tap === 'link' && (
              <Input
                value={webUrl}
                onChange={(e) => setWebUrl(e.target.value)}
                placeholder="https://…"
                inputMode="url"
                spellCheck={false}
                autoCapitalize="none"
                className="h-10 rounded-xl"
              />
            )}
            {targetError && <StatusLine tone="bad">{targetError}</StatusLine>}
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel>Priority</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-card p-1">
              {PRIORITIES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPriority(p.id)}
                  className={cn(
                    'h-8 rounded-lg text-xs font-medium transition-colors',
                    priority === p.id
                      ? p.id === 'urgent'
                        ? 'bg-destructive/15 text-destructive'
                        : 'bg-accent text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <StatusLine tone={priority === 'urgent' ? 'bad' : 'muted'}>
              {PRIORITIES.find((p) => p.id === priority)?.hint}
            </StatusLine>
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <label htmlFor="announce-test" className="text-sm font-medium text-foreground">
                  Test send
                </label>
                <p className="text-xs text-muted-foreground">
                  {testMode
                    ? `Only the people below get it (up to ${TEST_MAX}).`
                    : 'Turn on to send it to a few people first.'}
                </p>
              </div>
              <Switch id="announce-test" checked={testMode} onCheckedChange={setTestMode} className={IOS_SWITCH} />
            </div>
            {testMode && (
              <div className="flex flex-col gap-2">
                {testTargets.map((t) => (
                  <UserPicker
                    key={t.walletAddress}
                    value={t}
                    onChange={(v) => !v && removeTestTarget(t.walletAddress)}
                  />
                ))}
                {testTargets.length < TEST_MAX && <UserPicker value={null} onChange={(v) => v && addTestTarget(v)} />}
              </div>
            )}
          </div>

          <Button variant="default" onClick={send} disabled={!ready || busy} className="h-10 rounded-xl">
            {busy ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" /> {testMode ? 'Sending test…' : 'Sending to everyone…'}
              </span>
            ) : testMode ? (
              testTargets.length ? (
                `Send test to ${testName}`
              ) : (
                'Pick who gets the test'
              )
            ) : confirm ? (
              'Tap again to send to everyone'
            ) : (
              'Send announcement'
            )}
          </Button>
        </div>
        {hud.element}
      </DialogContent>
    </Dialog>
  )
}
