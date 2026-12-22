/**
 * Transactions signed by the signed-in account, paid the way iOS pays (AuthenticationService
 * `moveCall`): the user pays when they hold enough MYSO, otherwise the gas pool sponsors it
 * (mainnet/testnet with NEXT_PUBLIC_GAS_POOL_URL set; never localnet).
 */

import type { Signer } from '@socialproof/myso/cryptography'
import { MySoJsonRpcClient } from '@socialproof/myso/jsonRpc'
import type { Transaction } from '@socialproof/myso/transactions'

import { SocialAccountSigner } from '@/lib/account/account-signer'
import { accountKeysForMnemonic } from '@/lib/account/ensure-social-account'
import { readStoredAccount } from '@/lib/account/social-account'
import type { NetworkType } from '@/lib/network-utils'
import { executeTransactionWithSmartGas } from '@/lib/transaction-utils'
import { readDeviceMnemonic } from '@/lib/wallet-vault/device-key'

/** Canonical MySocial package (`0x50c1`), the same id on every network. */
export const SOCIAL_PACKAGE = '0x00000000000000000000000000000000000000000000000000000000000050c1'
export const CLOCK_OBJECT_ID = '0x6'

const sameAddress = (a?: string | null, b?: string | null) =>
  Boolean(a && b) && a!.trim().toLowerCase() === b!.trim().toLowerCase()

/** The signed-in account's signer: the phrase key, or the Google/Apple social account multisig. */
export async function accountSigner(expectedAddress: string): Promise<Signer> {
  const account = readStoredAccount()
  if (!account || !sameAddress(account.address, expectedAddress)) {
    throw new Error('Sign out and sign in again on this device to make changes.')
  }
  if (account.kind === 'social') return new SocialAccountSigner(account)
  const mnemonic = await readDeviceMnemonic().catch(() => null)
  if (!mnemonic) throw new Error("This account's recovery phrase isn't on this device.")
  const keys = accountKeysForMnemonic(account, mnemonic)
  if (!keys) throw new Error("This device's key doesn't match the account.")
  return keys.accountKey
}

export function rpcClient(network: NetworkType): MySoJsonRpcClient {
  return new MySoJsonRpcClient({ url: '/api/fullnode', network })
}

/**
 * Builds, signs and executes a transaction as `sender`. Throws with the chain's error when it
 * fails; resolves with the digest once the transaction is readable.
 */
export async function executeAccountTransaction(input: {
  network: NetworkType
  sender: string
  build: (tx: Transaction) => void
  /** Always use the gas pool (when the network allows sponsorship), even if the account holds MYSO. */
  forceSponsored?: boolean
}): Promise<string> {
  const signer = await accountSigner(input.sender)
  const client = rpcClient(input.network)
  const response = await executeTransactionWithSmartGas({
    network: input.network,
    client,
    signer,
    sender: input.sender,
    build: (tx) => input.build(tx),
    forceSponsored: input.forceSponsored,
    executeOptions: { showEffects: true },
  })
  await client.waitForTransaction({ digest: response.digest }).catch(() => undefined)
  return response.digest
}
