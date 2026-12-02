import type { NetworkType } from './network-utils'

/** Matches the network-specific iOS platform configuration. Never use another network's platform. */
export function dripdropPlatformAddress(network: NetworkType): string {
  switch (network) {
    case 'testnet':
      return process.env.NEXT_PUBLIC_TESTNET_DRIPDROP_PLATFORM_ADDRESS ||
        '0x8b069b6eb6810289257df6ee4e2fe3dae85dd4f679233154830d34609ee7b66e'
    case 'localnet':
      return process.env.NEXT_PUBLIC_LOCALNET_DRIPDROP_PLATFORM_ADDRESS ||
        '0x73d7b2d85390e6403a6f0f9c181decebc084a1073502e537f3a4b5aa2c4a7c99'
    case 'mainnet':
      // Unconfigured mainnet counts must not fall back to all-platform totals.
      return process.env.NEXT_PUBLIC_MAINNET_DRIPDROP_PLATFORM_ADDRESS || '0x0'
  }
}
