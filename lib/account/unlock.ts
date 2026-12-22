/**
 * Unlocking a Google/Apple account's phrase on this browser, as on mysocial-frontend
 * (`lib/account/unlock.ts`).
 *
 * Google/Apple signs the user in and the zkLogin member can sign, but the ML-DSA-65 phrase member
 * is the account's main signer. On a device that didn't create the account the phrase arrives
 * from the account passkey (its PRF unwraps the vault) or from the user typing it. Either way it is
 * checked against the account before it is kept on this device.
 */

import { loadServerVault } from '@/lib/account/backup'
import { accountKeysForMnemonic } from '@/lib/account/ensure-social-account'
import { confirmRotatedKey } from '@/lib/account/phrase-alias'
import { deriveAccountKeys } from '@/lib/account/phrase-keys'
import { normalizePhrase, phraseProblem } from '@/lib/account/phrase-sign-in'
import { readStoredAccount, type StoredAccount } from '@/lib/account/social-account'
import { notifyAccountUnlocked } from '@/lib/account/unlock-requests'
import { getApiAccessToken } from '@/lib/mysocial-session'
import { openVault, unwrapWek, WEK_INFO } from '@/lib/wallet-vault/crypto'
import { enrollDeviceMnemonic, readDeviceMnemonic } from '@/lib/wallet-vault/device-key'
import { canUseAccountPasskey, evaluatePasskeyPrf } from '@/lib/wallet-vault/passkey'

/** The signed-in Google/Apple account when its phrase isn't on this device yet; otherwise null. */
export async function accountNeedingUnlock(): Promise<StoredAccount | null> {
  if (typeof window === 'undefined') return null
  const account = readStoredAccount()
  if (account?.kind !== 'social') return null
  const mnemonic = await readDeviceMnemonic().catch(() => null)
  if (mnemonic && accountKeysForMnemonic(account, mnemonic)) return null
  return account
}

/** Whether the account's vault has a passkey wrap this origin can open. */
export async function accountHasPasskey(): Promise<boolean> {
  if (!canUseAccountPasskey()) return false
  const token = await getApiAccessToken()
  if (!token) return false
  const record = await loadServerVault(token).catch(() => null)
  return Boolean(record?.credentialId && record.prfWrappedWek && record.prfSalt)
}

/** Unlock with the recovery phrase: it must be this account's phrase member (or its rotated key). */
export async function unlockAccountWithPhrase(raw: string): Promise<void> {
  const account = readStoredAccount()
  if (account?.kind !== 'social') throw new Error('Sign in with Google or Apple first.')
  const mnemonic = normalizePhrase(raw)
  const problem = phraseProblem(mnemonic)
  if (problem) throw new Error(problem)
  if (!accountKeysForMnemonic(account, mnemonic)) {
    const { accountKey } = deriveAccountKeys(mnemonic)
    if (!(await confirmRotatedKey(account, accountKey))) {
      throw new Error("This phrase doesn't match your account.")
    }
  }
  await enrollDeviceMnemonic(mnemonic)
  notifyAccountUnlocked()
}

/** Unlock with the account passkey: PRF → vault key → phrase. */
export async function unlockAccountWithPasskey(): Promise<void> {
  const token = await getApiAccessToken()
  if (!token) throw new Error('Sign in again to unlock your account.')
  const record = await loadServerVault(token)
  if (!record?.credentialId || !record.prfWrappedWek || !record.prfSalt) {
    throw new Error('No passkey is saved for this account yet. Enter your recovery phrase instead.')
  }
  const prf = await evaluatePasskeyPrf(record.credentialId)
  if (!prf) throw new Error("Your MySocial passkey didn't unlock. Try again or enter your recovery phrase.")
  const wek = await unwrapWek(record.prfWrappedWek, record.prfSalt, prf, WEK_INFO)
  prf.fill(0)
  const plain = await openVault(record, wek)
  wek.fill(0)
  await unlockAccountWithPhrase(plain.mnemonic)
}
