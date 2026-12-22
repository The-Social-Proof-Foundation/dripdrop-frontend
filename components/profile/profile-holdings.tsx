'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ChevronRight, Coins, Lock } from 'lucide-react'

import { ReservationMediaAvatar } from '@/components/ui/profile-reservation-identity/reservation-media-avatar'
import { fetchPriceQuotes, type PriceQuote } from '@/lib/dripdrop-api'
import { useNetwork } from '@/lib/network-context'
import { getProfilePath } from '@/lib/profile-slug'
import { cn } from '@/lib/utils'
import { fetchWalletHoldings, NATIVE_TOKENS, type SptHolding, type WalletHoldings } from '@/lib/wallet-holdings'

/*
 * Holdings tab: the mysocial.network wallet sidebar's Native Tokens and Social Proof Tokens tables,
 * for any profile. Public balances only (no private or orderbook balances).
 */

/** Rows below this are dust and stay hidden, as in the wallet sidebar. */
const MIN_ROW_BALANCE = 0.0000001

/** Tables collapse borders, so the rounded outline lives on a wrapper around each one. */
const FRAME = 'overflow-hidden rounded-xl border border-border bg-card'
const TABLE = 'w-full'
const TH = 'py-2 text-xs font-normal text-muted-foreground'
const ROW = 'border-t border-border transition-colors'
const CELL_LEFT = 'py-3 pl-4 align-middle'
const CELL_RIGHT = 'py-3 pr-4 text-right align-middle'

/** Up to 4 decimals under 1,000 (3 significant digits for dust), 2 above, grouped. */
function formatAmount(n: number): string {
  if (!(n > 0)) return '0'
  if (n < 1) {
    const zeros = Math.max(0, Math.floor(-Math.log10(n)))
    return n.toLocaleString('en-US', { maximumFractionDigits: Math.min(8, Math.max(4, zeros + 3)) })
  }
  return n.toLocaleString('en-US', { maximumFractionDigits: n >= 1000 ? 2 : 4 })
}

function formatUsd(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n > 0 && n < 0.01) return '<$0.01'
  return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

/** A USD amount with the cents in the secondary color (and, when `centsClassName` says so, lighter). */
function Usd({ value, centsClassName }: { value: number | null; centsClassName?: string }) {
  const text = formatUsd(value)
  const dot = text.lastIndexOf('.')
  if (dot < 0 || text.startsWith('<')) return <>{text}</>
  return (
    <>
      {text.slice(0, dot)}
      <span className={cn('text-muted-foreground', centsClassName)}>{text.slice(dot)}</span>
    </>
  )
}

/** Integer bright, decimals dimmed, symbol small: the wallet sidebar's amount line. */
function Amount({ value, suffix }: { value: string; suffix: string }) {
  const [int, frac] = value.split('.')
  return (
    <span className="text-sm tabular-nums text-foreground">
      {int}
      {frac && <span className="text-muted-foreground">.{frac}</span>}{' '}
      <span className="text-xs text-muted-foreground">{suffix}</span>
    </span>
  )
}

function ChangeBadge({ pct }: { pct: number }) {
  const up = pct >= 0
  return (
    <span className={cn('text-xs tabular-nums', up ? 'text-emerald-500' : 'text-red-500')}>
      {up ? '+' : ''}
      {pct.toFixed(2)}%
    </span>
  )
}

export function ProfileHoldings({ wallet }: { wallet: string }) {
  const { currentNetwork } = useNetwork()
  const [holdings, setHoldings] = useState<WalletHoldings | null>(null)
  const [prices, setPrices] = useState<Record<string, PriceQuote>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setHoldings(null)
    setError(null)
    fetchWalletHoldings(wallet, currentNetwork)
      .then((h) => !cancelled && setHoldings(h))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : 'Could not load holdings.'))
    // Prices are best effort: without them values read "—" but balances still show.
    fetchPriceQuotes(['mysocial', 'bitcoin', 'ethereum'])
      .then((p) => !cancelled && setPrices(p))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [wallet, currentNetwork])

  const usd = (id: string, amount: number): number | null => {
    if (id === 'myusd') return amount
    const price = prices[id]?.priceUsd
    return price != null && Number.isFinite(price) ? amount * price : null
  }
  const mysoUsd = prices.mysocial?.priceUsd ?? null

  if (error) {
    return <p className="py-16 text-center text-sm text-muted-foreground">{error}</p>
  }

  const loading = holdings == null
  const nativeRows = NATIVE_TOKENS.map((t) => ({ ...t, amount: holdings?.native[t.id] ?? 0 })).filter(
    (t) => t.amount > MIN_ROW_BALANCE,
  )
  const pricesLoaded = Object.keys(prices).length > 0
  const nativeUsd = nativeRows.reduce((sum, t) => sum + (usd(t.id, t.amount) ?? 0), 0)
  // 24h change of the native part, weighted by each token's value (SPTs have no 24h quote here).
  const changeWeighted = nativeRows.reduce((sum, t) => {
    const pct = t.id === 'myusd' ? 0 : prices[t.id]?.percentChange24h
    const value = usd(t.id, t.amount) ?? 0
    return pct != null && Number.isFinite(pct) ? sum + value * pct : sum
  }, 0)
  const totalChangePct = nativeUsd > 0 && pricesLoaded ? changeWeighted / nativeUsd : null
  const sptRows = (holdings?.spt ?? [])
    .map((s) => ({ ...s, valueUsd: mysoUsd != null ? s.amount * s.priceMyso * mysoUsd : null }))
    .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0))

  const totalUsd = nativeUsd + sptRows.reduce((sum, s) => sum + (s.valueUsd ?? 0), 0)

  // One list, highest USD value first (unpriced rows last).
  type Asset =
    | {
        type: 'native'
        key: string
        valueUsd: number | null
        changePct: number | null
        token: (typeof nativeRows)[number]
      }
    | { type: 'spt'; key: string; valueUsd: number | null; token: SptHolding }
  const assets: Asset[] = [
    ...nativeRows.map(
      (t): Asset => ({
        type: 'native',
        key: t.id,
        token: t,
        valueUsd: usd(t.id, t.amount),
        changePct: t.id === 'myusd' ? null : (prices[t.id]?.percentChange24h ?? null),
      }),
    ),
    ...sptRows.map((s): Asset => ({ type: 'spt', key: `${s.kind}-${s.poolId}`, token: s, valueUsd: s.valueUsd })),
  ].sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1))

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 py-4">
      <TotalValueCard loading={loading} totalUsd={pricesLoaded ? totalUsd : null} changePct={totalChangePct} />
      <div className={FRAME}>
        <table className={TABLE}>
          <thead>
            <tr>
              <th className={cn(TH, 'pl-4 text-left')}>Assets</th>
              <th className={cn(TH, 'pr-4 text-right')}>Value</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <SkeletonRows count={4} />
            ) : assets.length === 0 ? (
              <tr className={ROW}>
                <td colSpan={2} className="px-4 py-8 text-center">
                  <Coins className="mx-auto h-8 w-8 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium text-foreground">No assets yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tokens and Social Proof Tokens will show up here.
                  </p>
                </td>
              </tr>
            ) : (
              assets.map((a) =>
                a.type === 'native' ? (
                  <NativeRow key={a.key} token={a.token} valueUsd={a.valueUsd} changePct={a.changePct} />
                ) : (
                  <SptRow key={a.key} token={a.token} valueUsd={a.valueUsd} />
                ),
              )
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function NativeRow({
  token,
  valueUsd,
  changePct,
}: {
  token: (typeof NATIVE_TOKENS)[number] & { amount: number }
  valueUsd: number | null
  changePct: number | null
}) {
  return (
    <tr className={ROW}>
      <td className={CELL_LEFT}>
        <div className="flex items-center gap-3">
          <Image src={token.icon} alt="" width={36} height={36} className="h-9 w-9 rounded-full" />
          <div className="flex flex-col gap-0.5">
            <span className="text-base leading-tight text-foreground">{token.name}</span>
            <Amount value={formatAmount(token.amount)} suffix={token.symbol} />
          </div>
        </div>
      </td>
      <td className={CELL_RIGHT}>
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-base tabular-nums text-foreground"><Usd value={valueUsd} /></span>
          {changePct != null && <ChangeBadge pct={changePct} />}
        </div>
      </td>
    </tr>
  )
}

function SptRow({ token, valueUsd }: { token: SptHolding; valueUsd: number | null }) {
  const href = token.profileAddress ? getProfilePath(token.profileAddress, { username: token.username }) : null
  const suffix = token.isPost
    ? token.kind === 'reservation'
      ? 'reserved'
      : 'SPT'
    : token.kind === 'reservation'
      ? 'MySo reserved'
      : 'SPT'
  const left = (
    <div className="flex min-w-0 items-center gap-3">
      {token.isPost ? (
        <div className="relative h-9 w-9 shrink-0">
          <div className="h-9 w-[26px] translate-x-[5px] overflow-hidden rounded-md border border-border bg-muted">
            {token.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- post stills from any host
              <img src={token.image} alt="" loading="lazy" className="h-full w-full object-cover" />
            ) : (
              <Coins className="m-auto mt-2.5 h-4 w-4 text-muted-foreground" />
            )}
          </div>
          {token.kind === 'reservation' && (
            <span className="absolute -bottom-0.5 left-0 flex h-4 w-4 items-center justify-center rounded-full bg-black/75">
              <Lock className="h-2.5 w-2.5 text-white" />
            </span>
          )}
        </div>
      ) : (
        <ReservationMediaAvatar
          preset="md"
          imageSrc={token.image}
          imageAlt={token.label}
          fallback={<Coins className="h-5 w-5 text-muted-foreground" />}
          ringColorMode="syncFromImage"
          showRing
          showLockBadge={token.kind === 'reservation'}
          lockBadgeSize="sm"
          ringPercent={token.poolPercent ?? 0}
          innerClassName="border border-border bg-card"
        />
      )}
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-base leading-tight text-foreground">{token.label}</span>
        <span className="truncate">
          <Amount value={formatAmount(token.amount)} suffix={suffix} />
          {token.username && <span className="pl-1.5 text-xs text-muted-foreground">@{token.username}</span>}
        </span>
      </div>
    </div>
  )
  return (
    <tr className={cn(ROW, href && 'hover:bg-accent')}>
      <td className={cn(CELL_LEFT, 'max-w-0')}>
        {href ? (
          <Link href={href} className="block">
            {left}
          </Link>
        ) : (
          left
        )}
      </td>
      <td className={CELL_RIGHT}>
        <div className="flex items-center justify-end gap-2">
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-base tabular-nums text-foreground"><Usd value={valueUsd} /></span>
            {token.windowReturnPct != null && <ChangeBadge pct={token.windowReturnPct} />}
          </div>
          {href && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
        </div>
      </td>
    </tr>
  )
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <tr key={i} className={ROW}>
          <td className={CELL_LEFT}>
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 animate-pulse rounded-full bg-muted" />
              <div className="flex flex-col gap-1.5">
                <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded bg-muted" />
              </div>
            </div>
          </td>
          <td className={CELL_RIGHT}>
            <div className="ml-auto h-4 w-16 animate-pulse rounded bg-muted" />
          </td>
        </tr>
      ))}
    </>
  )
}

/** Total Balance: every asset below, in USD, with the native tokens' value-weighted 24h change. */
function TotalValueCard({
  loading,
  totalUsd,
  changePct,
}: {
  loading: boolean
  totalUsd: number | null
  changePct: number | null
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-5 py-5 text-center">
      <p className="text-sm text-muted-foreground">Total Balance</p>
      {loading ? (
        <div className="mx-auto mt-2 h-9 w-32 animate-pulse rounded-md bg-muted" />
      ) : (
        <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight text-foreground">
          {totalUsd == null ? '—' : <Usd value={totalUsd} centsClassName="font-normal" />}
        </p>
      )}
      {!loading && changePct != null && (
        <div className="mt-1">
          <ChangeBadge pct={changePct} />
          <span className="pl-1 text-xs text-muted-foreground">24h</span>
        </div>
      )}
    </div>
  )
}
