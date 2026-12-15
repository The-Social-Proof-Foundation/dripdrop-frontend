/**
 * Sign in with a recovery phrase instead of Google/Apple, through the salt service:
 * - `POST /account/lookup`: the account this phrase key belongs to. That is a phrase-only account,
 *   or the Google/Apple account the phrase backs up (its multisig member), so either signs in here.
 * - `POST /account/phrase`: create a phrase-only account when the phrase has none yet.
 *
 * The phrase key signs a single-use nonce; the phrase itself never leaves the browser. It is kept on
 * this device (sealed in IndexedDB) so the account can sign transactions, as after a Google sign-in.
 */

import * as bip39 from 'bip39'
import type { Session } from '@socialproof/mysocial-auth'
import type { Keypair } from '@socialproof/myso/cryptography'

import { deriveAccountKeys } from '@/lib/account/phrase-keys'
import {
  sessionSubject,
  simpleSignature,
  toStored,
  type AccountResponse,
} from '@/lib/account/ensure-social-account'
import { confirmRotatedKey } from '@/lib/account/phrase-alias'
import { bytesToHex, isPhraseMember, writeStoredAccount } from '@/lib/account/social-account'
import { getAuthClientId } from '@/lib/mysocial-auth-config'
import { storeSession } from '@/lib/mysocial-session'
import { enrollDeviceMnemonic } from '@/lib/wallet-vault/device-key'
import { endZkLoginRuntime } from '@/lib/zklogin/session'

type AccountSessionResponse = AccountResponse & {
  session_access_token: string
  refresh_token?: string
  expires_in: number
}

/** The phrase is valid but no account uses it yet: offer to create one. */
export class PhraseHasNoAccountError extends Error {
  constructor() {
    super("No DripDrop account uses this recovery phrase yet.")
    this.name = 'PhraseHasNoAccountError'
  }
}

/** Lowercase words separated by single spaces, as BIP-39 expects. */
export function normalizePhrase(raw: string): string {
  return raw.trim().toLowerCase().split(/\s+/).filter(Boolean).join(' ')
}

/** A user-facing problem with the phrase, or null when it is a valid 12 or 24 word BIP-39 phrase. */
export function phraseProblem(raw: string): string | null {
  const phrase = normalizePhrase(raw)
  const count = phrase ? phrase.split(' ').length : 0
  if (count !== 12 && count !== 24) return 'Recovery phrases are 12 or 24 words.'
  if (!bip39.validateMnemonic(phrase)) return "That isn't a valid recovery phrase. Check each word's spelling."
  return null
}

async function readError(response: Response): Promise<string> {
  const text = (await response.text().catch(() => '')).trim()
  if (response.status === 429) return 'Too many attempts. Wait a minute and try again.'
  if (response.status === 401) return "The phrase couldn't be verified. Try again."
  return text ? text.slice(0, 200) : `Sign-in failed (${response.status}).`
}

async function phraseSession(
  path: '/api/account/lookup' | '/api/account/phrase',
  keypair: Keypair,
  messageTag: string,
) {
  const phrasePublicKey = bytesToHex(keypair.getPublicKey().toRawBytes())

  const challenge = await fetch('/api/account/challenge', { method: 'POST' })
  if (!challenge.ok) throw new Error(await readError(challenge))
  const { nonce } = (await challenge.json()) as { nonce?: string }
  if (!nonce) throw new Error('Sign-in challenge was empty. Try again.')

  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      phrasePublicKey,
      signature: await simpleSignature(keypair, `${messageTag}\n${phrasePublicKey}\n${nonce}`),
      nonce,
      clientId: getAuthClientId(),
    }),
  })
  if (path === '/api/account/lookup' && response.status === 404) throw new PhraseHasNoAccountError()
  if (path === '/api/account/phrase' && response.status === 409) {
    throw new Error('This phrase already has an account. Sign in with it instead.')
  }
  if (!response.ok) throw new Error(await readError(response))
  return { keypair, body: (await response.json()) as AccountSessionResponse }
}

async function finish(mnemonic: string, keypair: Keypair, body: AccountSessionResponse): Promise<void> {
  const account = toStored(body)
  if (!isPhraseMember(account, keypair) && !(await confirmRotatedKey(account, keypair))) {
    throw new Error("This phrase doesn't match the account it signed in to.")
  }

  // Drop any Google/Apple signing state from an earlier session on this browser.
  endZkLoginRuntime()
  await enrollDeviceMnemonic(mnemonic)
  writeStoredAccount(account)

  const sub = sessionSubject(body.session_access_token)
  const session: Session = {
    access_token: body.session_access_token,
    session_access_token: body.session_access_token,
    refresh_token: body.refresh_token,
    expires_at: Date.now() + body.expires_in * 1000,
    sub,
    user: { sub, address: account.address },
  }
  storeSession(session)
}

/** Signs in to the account this phrase belongs to. Throws PhraseHasNoAccountError when there is none. */
export async function signInWithPhrase(raw: string): Promise<void> {
  const mnemonic = normalizePhrase(raw)
  const problem = phraseProblem(mnemonic)
  if (problem) throw new Error(problem)
  const { accountKey } = deriveAccountKeys(mnemonic)
  const { keypair, body } = await phraseSession('/api/account/lookup', accountKey, 'mysocial/account-lookup/v1')
  await finish(mnemonic, keypair, body)
}

/** Creates a phrase-only account for this phrase and signs in. */
export async function createPhraseAccount(raw: string): Promise<void> {
  const mnemonic = normalizePhrase(raw)
  const problem = phraseProblem(mnemonic)
  if (problem) throw new Error(problem)
  const { accountKey } = deriveAccountKeys(mnemonic)
  const { keypair, body } = await phraseSession('/api/account/phrase', accountKey, 'mysocial/account-phrase/v1')
  await finish(mnemonic, keypair, body)
}
