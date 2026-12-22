/**
 * Signing as a Google/Apple social account: the 1-of-2 multisig {zkLogin, phrase ML-DSA-65}.
 *
 * Mirrors `SocialAccountSigner` in myso-ts-sdks (not in the published @socialproof/myso yet) and
 * mysocial-frontend's `socialAccountSignature`: one member signs, the phrase key when its phrase is
 * on this device, otherwise the zkLogin member (ephemeral key + proof), and the member signature
 * is wrapped in the account multisig. Once the network requires post-quantum authorization only the
 * phrase member signs; there is no zkLogin fallback, and the unlock dialog is opened. A rotated phrase key (an on-chain address alias)
 * signs transactions on its own; personal messages still need a member. Every caller that takes a `Signer` (signAndExecuteTransaction,
 * sponsored execution, signPersonalMessage) works unchanged.
 */

import { Signer, type Keypair, type SignatureScheme } from '@socialproof/myso/cryptography'
import type { MultiSigPublicKey } from '@socialproof/myso/multisig'

import { accountKeysForMnemonic } from '@/lib/account/ensure-social-account'
import { isRotatedKey } from '@/lib/account/phrase-alias'
import { PhraseRequiredError, requestAccountUnlock } from '@/lib/account/unlock-requests'
import { requirePqAuthorization } from '@/lib/account/pq-authorization'
import { socialAccountPublicKey, type StoredAccount } from '@/lib/account/social-account'
import { readDeviceMnemonic } from '@/lib/wallet-vault/device-key'
import { zkLoginMemberSignature } from '@/lib/zklogin/session'

type Intent = 'TransactionData' | 'PersonalMessage'

/** The account's phrase key, when its phrase is stored on this browser. */
async function phraseMemberOnDevice(account: StoredAccount): Promise<Keypair | null> {
  const mnemonic = await readDeviceMnemonic().catch(() => null)
  if (!mnemonic) return null
  return accountKeysForMnemonic(account, mnemonic)?.accountKey ?? null
}

export class SocialAccountSigner extends Signer {
  private readonly _account: StoredAccount
  private readonly _publicKey: MultiSigPublicKey
  private _phrase: Keypair | null | undefined

  constructor(account: StoredAccount) {
    super()
    if (account.kind !== 'social' || !account.zkLogin) throw new Error('Not a social account.')
    this._account = account
    this._publicKey = socialAccountPublicKey({ ...account.zkLogin, phrasePublicKey: account.phrasePublicKey })
    if (this._publicKey.toMySoAddress() !== account.address.toLowerCase()) {
      throw new Error("This account's keys don't match its address.")
    }
  }

  getKeyScheme(): SignatureScheme {
    return 'MultiSig'
  }

  getPublicKey(): MultiSigPublicKey {
    return this._publicKey
  }

  sign(): never {
    throw new Error('SocialAccountSigner signs transactions and personal messages only.')
  }

  private async phraseOnDevice(): Promise<Keypair | null> {
    if (this._phrase === undefined) this._phrase = await phraseMemberOnDevice(this._account)
    return this._phrase
  }

  private async memberSignature(bytes: Uint8Array, intent: Intent): Promise<string> {
    const phrase = await this.phraseOnDevice()
    if (phrase && !isRotatedKey(this._account, phrase)) {
      const { signature } =
        intent === 'TransactionData'
          ? await phrase.signTransaction(bytes)
          : await phrase.signPersonalMessage(bytes)
      return signature
    }
    if (await requirePqAuthorization().catch(() => false)) {
      requestAccountUnlock()
      throw new PhraseRequiredError()
    }
    const zk = await zkLoginMemberSignature(bytes, intent)
    if (!zk) throw new Error('Sign in again with Google or Apple to sign.')
    return zk
  }

  async signTransaction(bytes: Uint8Array) {
    const phrase = await this.phraseOnDevice()
    if (phrase && isRotatedKey(this._account, phrase)) return phrase.signTransaction(bytes)
    const member = await this.memberSignature(bytes, 'TransactionData')
    return { signature: this._publicKey.combinePartialSignatures([member]), bytes: toBase64(bytes) }
  }

  async signPersonalMessage(bytes: Uint8Array) {
    const member = await this.memberSignature(bytes, 'PersonalMessage')
    return { signature: this._publicKey.combinePartialSignatures([member]), bytes: toBase64(bytes) }
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  return btoa(binary)
}
