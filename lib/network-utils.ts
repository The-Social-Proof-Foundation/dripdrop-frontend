/**
 * Network detection utilities
 * Works in both client-side and server-side contexts
 */

export type NetworkType = 'mainnet' | 'testnet' | 'localnet'

export const NETWORK_LABELS: Record<NetworkType, string> = {
  localnet: 'Localnet',
  testnet: 'Testnet',
  mainnet: 'Mainnet',
}

/** Mainnet is not live yet: it can't be selected, and a saved `mainnet` cookie reads as testnet. */
export function isNetworkEnabled(network: NetworkType): boolean {
  return network !== 'mainnet'
}

export const DEFAULT_NETWORK: NetworkType = 'testnet'

export function parseNetwork(value: string | null | undefined): NetworkType {
  if ((value === 'testnet' || value === 'localnet' || value === 'mainnet') && isNetworkEnabled(value)) return value
  return DEFAULT_NETWORK
}

/** JSON-RPC fullnode for `network`, used by the /api/fullnode proxy. */
export function fullnodeUrlForNetwork(network: NetworkType): string {
  switch (network) {
    case 'localnet':
      return process.env.NEXT_PUBLIC_MYSO_FULLNODE_LOCALNET || 'http://127.0.0.1:9000'
    case 'mainnet':
      return process.env.NEXT_PUBLIC_MYSO_FULLNODE_MAINNET || 'https://fullnode.mainnet.mysocial.network:443'
    case 'testnet':
    default:
      return (
        process.env.NEXT_PUBLIC_MYSO_FULLNODE ||
        process.env.NEXT_PUBLIC_MYS_FULLNODE ||
        'https://fullnode.testnet.mysocial.network:443'
      )
  }
}

/**
 * Get the current network from cookies (client-side).
 * Defaults to testnet to match OAuth host (auth.testnet.mysocial.network).
 */
export function getCurrentNetwork(): NetworkType {
  if (typeof window !== 'undefined') {
    try {
      const Cookies = require('js-cookie')
      return parseNetwork(Cookies.get('selectedNetwork'))
    } catch (error) {
      console.warn('Failed to read network from cookies (client-side):', error)
    }
  }

  return 'testnet'
}

/**
 * Get current network from cookies string (server-side).
 */
export function getCurrentNetworkFromCookies(cookieHeader: string | null | undefined): NetworkType {
  if (!cookieHeader) {
    return 'testnet'
  }

  const cookies: Record<string, string> = {}
  cookieHeader.split(';').forEach((cookie) => {
    const [name, value] = cookie.trim().split('=')
    if (name && value) {
      cookies[name] = decodeURIComponent(value)
    }
  })

  return parseNetwork(cookies['selectedNetwork'])
}

// ── Gas pool (sponsored transactions), ported from sofiswap-frontend ───────────────────────

function trimEnv(value: string | undefined): string | null {
  const v = value?.trim()
  return v ? v : null
}

export function isNetworkType(value: string | undefined | null): value is NetworkType {
  return value === 'mainnet' || value === 'testnet' || value === 'localnet'
}

/** Gas pool REST base URL (no path). Mainnet/testnet only; returns null on localnet. */
export function getGasPoolBaseUrlForNetwork(network: NetworkType): string | null {
  const legacy = trimEnv(process.env.NEXT_PUBLIC_GAS_POOL_URL)
  if (network === 'mainnet') return trimEnv(process.env.NEXT_PUBLIC_GAS_POOL_URL_MAINNET) || legacy
  if (network === 'testnet') return trimEnv(process.env.NEXT_PUBLIC_GAS_POOL_URL_TESTNET) || legacy
  return null
}

export function getGasPoolBearerTokenForNetwork(network: NetworkType): string | null {
  const legacy = trimEnv(process.env.GAS_POOL_TOKEN)
  if (network === 'mainnet') return trimEnv(process.env.GAS_POOL_TOKEN_MAINNET) || legacy
  if (network === 'testnet') return trimEnv(process.env.GAS_POOL_TOKEN_TESTNET) || legacy
  return null
}

/** Sponsored gas needs a configured pool and never runs on localnet (iOS: user pays there). */
export function isSponsoredGasAllowed(network?: NetworkType): boolean {
  const current = network ?? getCurrentNetwork()
  return current !== 'localnet' && Boolean(getGasPoolBaseUrlForNetwork(current))
}

export function buildGasPoolReserveHttpUrl(normalizedGasPoolBase: string): string {
  const base = normalizedGasPoolBase.trim()
  const hasV1 = base.includes('/v1/') || base.endsWith('/v1')
  return `${base}${hasV1 ? '/reserve_gas' : '/v1/reserve_gas'}`
}

export function buildGasPoolExecuteHttpUrl(normalizedGasPoolBase: string): string {
  const base = normalizedGasPoolBase.trim()
  const hasV1 = base.includes('/v1/') || base.endsWith('/v1')
  return `${base}${hasV1 ? '/execute_tx' : '/v1/execute_tx'}`
}

export function normalizeGasPoolBaseUrl(url: string): string {
  let base = url.trim()
  if (!base.startsWith('http://') && !base.startsWith('https://')) base = `https://${base}`
  return base.replace(/\/$/, '')
}
