/**
 * Proof of Creativity's seed import controls, called straight from the browser. Each request is
 * signed by the signed-in wallet as a personal message, and PoC checks on chain that the wallet holds
 * `PoCAdminCap` (`app/services/poc_admin_auth.py`). No key is shared with any server.
 */

import { accountSigner } from '@/lib/chain/account-tx'
import type { NetworkType } from '@/lib/network-utils'

const DEFAULT_POC: Record<NetworkType, string> = {
  mainnet: 'https://proof-of-creativity.mainnet.mysocial.network',
  testnet: 'https://proof-of-creativity.testnet.mysocial.network',
  localnet: 'http://127.0.0.1:8080',
}

export function pocBaseUrl(network: NetworkType): string {
  const override =
    network === 'mainnet'
      ? process.env.NEXT_PUBLIC_POC_MAINNET_URL
      : network === 'testnet'
        ? process.env.NEXT_PUBLIC_POC_TESTNET_URL
        : process.env.NEXT_PUBLIC_POC_LOCALNET_URL
  return (override || DEFAULT_POC[network]).replace(/\/+$/, '')
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The exact text PoC's `admin_message` rebuilds and verifies. */
export async function pocAdminMessage(input: {
  network: string
  method: string
  pathAndQuery: string
  body: string
  timestampMs: number
}): Promise<string> {
  return [
    'MySocial PoC admin request',
    `network: ${input.network}`,
    `request: ${input.method.toUpperCase()} ${input.pathAndQuery}`,
    `body-sha256: ${await sha256Hex(input.body)}`,
    `timestamp: ${input.timestampMs}`,
  ].join('\n')
}

async function pocAdminFetch<T>(
  wallet: string,
  network: NetworkType,
  method: 'GET' | 'PUT',
  path: string,
  payload?: unknown,
): Promise<T> {
  const pathAndQuery = `${path}?network=${network}`
  const body = payload === undefined ? '' : JSON.stringify(payload)
  const timestampMs = Date.now()
  const message = await pocAdminMessage({ network, method, pathAndQuery, body, timestampMs })
  const signer = await accountSigner(wallet)
  const { signature } = await signer.signPersonalMessage(new TextEncoder().encode(message))
  const response = await fetch(`${pocBaseUrl(network)}${pathAndQuery}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      'X-Admin-Address': wallet,
      'X-Admin-Timestamp': String(timestampMs),
      'X-Admin-Signature': signature,
    },
    body: body || undefined,
  })
  const data = (await response.json().catch(() => ({}))) as { detail?: unknown }
  if (!response.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : `Proof of Creativity returned ${response.status}`
    throw new Error(response.status === 403 ? 'This wallet does not hold the PoCAdminCap.' : detail)
  }
  return data as T
}

export type SeedImportOverview = {
  network: string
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
  /** Works reusable, registered on chain, approved creators and their vaults. */
  registry: { reusable: number; on_chain: number; approved_creators: number; vaults: number }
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

export function fetchSeedImport(wallet: string, network: NetworkType): Promise<SeedImportOverview> {
  return pocAdminFetch(wallet, network, 'GET', '/oracle/admin/seed/import')
}

export function updateSeedImport(
  wallet: string,
  network: NetworkType,
  patch: SeedImportSettingsPatch,
): Promise<SeedImportOverview> {
  return pocAdminFetch(wallet, network, 'PUT', '/oracle/admin/seed/import/settings', patch)
}

/** `max_assets: null` goes back to the source's default cap. */
export function updateSeedSource(
  wallet: string,
  network: NetworkType,
  sourceId: string,
  patch: { enabled?: boolean; trust_score?: number; max_assets?: number | null },
): Promise<SeedImportOverview> {
  const body = patch.max_assets === null ? { ...patch, max_assets: undefined, clear_max_assets: true } : patch
  return pocAdminFetch(wallet, network, 'PUT', `/oracle/admin/seed/import/sources/${encodeURIComponent(sourceId)}`, body)
}
