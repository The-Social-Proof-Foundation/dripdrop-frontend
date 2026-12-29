'use client'

import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, Loader2, Search } from 'lucide-react'

import { Input } from '@/components/ui/input'
import { useNetwork } from '@/lib/network-context'
import { fetchBeneficiaryVaults, type BeneficiaryVault, type VaultStatus } from '@/lib/poc-seed'
import { cn } from '@/lib/utils'
import { AdminSelect, AdminSurface, StatePill, StatusLine, errorText, type PillTone } from './admin-ui'

const MIST_PER_MYSO = 1_000_000_000

const STATUS_LABEL: Record<VaultStatus, string> = {
  active: 'Waiting',
  claimed: 'Claimed',
  ended: 'Ended',
}
const STATUS_TONE: Record<VaultStatus, PillTone> = {
  active: 'info',
  claimed: 'good',
  ended: 'neutral',
}

function formatMyso(mist: bigint): string {
  const whole = Number(mist) / MIST_PER_MYSO
  return `${whole.toLocaleString(undefined, { maximumFractionDigits: whole < 1 ? 4 : 2 })} MYSO`
}

function formatDay(ms: number | null): string {
  if (ms == null) return '—'
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

const SHOWN = 100

/** Vaults PoC created for creators who haven't joined, with what each holds and who claimed it. */
export function BeneficiaryVaultsAdmin() {
  const { currentNetwork } = useNetwork()
  const [vaults, setVaults] = useState<BeneficiaryVault[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<VaultStatus | ''>('')
  const [shown, setShown] = useState(SHOWN)

  useEffect(() => {
    let cancelled = false
    setVaults(null)
    setError(null)
    fetchBeneficiaryVaults(currentNetwork)
      .then((next) => !cancelled && setVaults(next))
      .catch((err) => !cancelled && setError(errorText(err)))
    return () => {
      cancelled = true
    }
  }, [currentNetwork])

  const filtered = useMemo(() => {
    const q = query.trim().replace(/^@/, '').toLowerCase()
    return (vaults ?? []).filter(
      (v) =>
        (!status || v.status === status) &&
        (!q || v.handle.toLowerCase().includes(q) || v.username.toLowerCase().includes(q)),
    )
  }, [vaults, query, status])

  useEffect(() => setShown(SHOWN), [query, status])

  const stats: [string, string][] = vaults
    ? [
        ['Vaults', vaults.length.toLocaleString()],
        ['Waiting', vaults.filter((v) => v.status === 'active').length.toLocaleString()],
        ['Claimed', vaults.filter((v) => v.status === 'claimed').length.toLocaleString()],
        [
          'MYSO waiting',
          formatMyso(vaults.filter((v) => v.status === 'active').reduce((sum, v) => sum + v.pendingMist, BigInt(0))),
        ],
        ['MYSO paid in', formatMyso(vaults.reduce((sum, v) => sum + v.depositedMist, BigInt(0)))],
        ['Posts paying in', vaults.reduce((sum, v) => sum + v.sourcePosts, 0).toLocaleString()],
      ]
    : []

  return (
    <AdminSurface
      variant="page"
      open
      onOpenChange={() => {}}
      title="Beneficiary vaults"
      description="Earnings from posts that use a creator's work wait here until the creator verifies their X account and claims them."
    >
      {error && <StatusLine tone="bad">{error}</StatusLine>}
      {!vaults && !error && (
        <div className="flex h-24 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}
      {vaults && (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {stats.map(([label, value]) => (
              <div key={label} className="flex flex-col gap-1 rounded-xl border border-border bg-card px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_12rem]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search X handles"
                className="h-9 rounded-lg pl-9 text-sm"
              />
            </div>
            <AdminSelect
              value={status}
              onChange={(e) => setStatus(e.target.value as VaultStatus | '')}
              aria-label="Status"
            >
              <option value="">Any status</option>
              {Object.entries(STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </AdminSelect>
          </div>

          <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card [&>*]:shrink-0">
            {filtered.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                {vaults.length === 0
                  ? 'No vaults yet. PoC creates one when a seeded work names its creator’s X account.'
                  : 'No vaults match.'}
              </p>
            )}
            {filtered.slice(0, shown).map((vault) => (
              <div
                key={vault.beneficiaryId}
                className="flex flex-col gap-1 border-b border-border px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <a
                      href={`https://x.com/${encodeURIComponent(vault.handle)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex min-w-0 items-center gap-1 text-sm font-medium text-foreground"
                    >
                      <span className="truncate group-hover:underline">@{vault.handle}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                    </a>
                    <StatePill tone={STATUS_TONE[vault.status]}>{STATUS_LABEL[vault.status]}</StatePill>
                    {vault.joinReferrer && <StatePill tone="neutral">Referred</StatePill>}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {[
                      `${vault.deposits.toLocaleString()} ${vault.deposits === 1 ? 'payment' : 'payments'}`,
                      `${vault.sourcePosts.toLocaleString()} ${vault.sourcePosts === 1 ? 'post' : 'posts'}`,
                      `created ${formatDay(vault.provisionedAtMs)}`,
                      vault.claimedAtMs != null ? `claimed ${formatDay(vault.claimedAtMs)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col sm:items-end">
                  <span
                    className={cn(
                      'text-sm font-semibold tabular-nums',
                      vault.pendingMist > BigInt(0) ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {formatMyso(vault.pendingMist)}
                  </span>
                  <span className="text-xs text-muted-foreground">{formatMyso(vault.depositedMist)} paid in</span>
                </div>
              </div>
            ))}
            {filtered.length > shown && (
              <button
                type="button"
                onClick={() => setShown((n) => n + SHOWN)}
                className="py-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
              >
                Show more ({(filtered.length - shown).toLocaleString()} left)
              </button>
            )}
          </div>
        </>
      )}
    </AdminSurface>
  )
}
