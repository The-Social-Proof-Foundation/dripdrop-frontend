import type { NetworkType } from './network-utils'

/** Matches the network-specific iOS platform configuration. Never use another network's platform. */
export function dripdropPlatformAddress(network: NetworkType): string {
  switch (network) {
    case 'testnet':
      return process.env.NEXT_PUBLIC_TESTNET_DRIPDROP_PLATFORM_ADDRESS ||
        '0x9e8cc14c01947a95100a2d467d98f6aedd62001ef09ab66c02fe3b3956841525'
    case 'localnet':
      return process.env.NEXT_PUBLIC_LOCALNET_DRIPDROP_PLATFORM_ADDRESS ||
        '0x99f45a4f1fb762cd308ee65a686b9f2a1ff26db62d95713ffc688088a760f7cc'
    case 'mainnet':
      // Unconfigured mainnet counts must not fall back to all-platform totals.
      return process.env.NEXT_PUBLIC_MAINNET_DRIPDROP_PLATFORM_ADDRESS || '0x0'
  }
}
