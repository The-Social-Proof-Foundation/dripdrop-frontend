/**
 * Rotated recovery phrases. After a phrase is replaced in the app, the new phrase's ML-DSA-65 key is
 * not the account's multisig member: it is an on-chain address alias of the account
 * (`0x2::address_alias`). It signs transactions on its own and proves itself to the salt service
 * with the account's `AddressAliases` object id. Mirrors the iOS `AccountVault` rotated-key marker.
 */

import type { Keypair } from '@socialproof/myso/cryptography'
import { MySoJsonRpcClient } from '@socialproof/myso/jsonRpc'
import { deriveObjectID, fromHex, normalizeMySoAddress } from '@socialproof/myso/utils'

import { bytesToHex, isPhraseMember, type StoredAccount } from '@/lib/account/social-account'
import { getCurrentNetwork } from '@/lib/network-utils'

const ALIAS_STATE_OBJECT_ID = '0xa'
const ALIAS_KEY_TYPE = '0x2::address_alias::AliasKey'
const ROTATED_KEY_PREFIX = 'mysocial_rotated_phrase_key:'

/** The account's `AddressAliases` object, derived from the alias state with `AliasKey(address)`. */
export function aliasesObjectId(address: string): string {
  return deriveObjectID(ALIAS_STATE_OBJECT_ID, ALIAS_KEY_TYPE, fromHex(normalizeMySoAddress(address).slice(2)))
}

type AliasesContents = { aliases?: { fields?: { contents?: unknown }; contents?: unknown } }

/** The account's on-chain aliases; null until aliases are enabled for it. */
export async function accountAliases(address: string): Promise<string[] | null> {
  const client = new MySoJsonRpcClient({ url: '/api/fullnode', network: getCurrentNetwork() })
  const object = await client.getObject({ id: aliasesObjectId(address), options: { showContent: true } })
  const content = object.data?.content
  if (!content || content.dataType !== 'moveObject') return null
  const fields = content.fields as AliasesContents
  const contents = fields.aliases?.fields?.contents ?? fields.aliases?.contents
  if (!Array.isArray(contents)) return null
  return contents.filter((entry): entry is string => typeof entry === 'string').map((entry) => normalizeMySoAddress(entry))
}

function rotatedKeyHex(address: string): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(ROTATED_KEY_PREFIX + address.toLowerCase())
}

/** Whether `keypair` is this account's rotated phrase key, as confirmed on this browser. */
export function isRotatedKey(account: StoredAccount, keypair: Keypair): boolean {
  if (account.kind !== 'social' || isPhraseMember(account, keypair)) return false
  return rotatedKeyHex(account.address) === bytesToHex(keypair.getPublicKey().toRawBytes())
}

/** The `AddressAliases` object to send with a signature, when the rotated phrase key signs it. */
export function aliasesObjectIdIfRotated(account: StoredAccount, keypair: Keypair): string | undefined {
  return isRotatedKey(account, keypair) ? aliasesObjectId(account.address) : undefined
}

/**
 * Check on chain that `keypair` is one of the account's aliases and remember it on this browser.
 * False when it isn't (or the chain can't be read).
 */
export async function confirmRotatedKey(account: StoredAccount, keypair: Keypair): Promise<boolean> {
  if (account.kind !== 'social' || typeof window === 'undefined') return false
  const aliases = await accountAliases(account.address).catch(() => null)
  const keyAddress = normalizeMySoAddress(keypair.toMySoAddress())
  if (!aliases?.includes(keyAddress) || keyAddress === normalizeMySoAddress(account.address)) return false
  localStorage.setItem(ROTATED_KEY_PREFIX + account.address.toLowerCase(), bytesToHex(keypair.getPublicKey().toRawBytes()))
  return true
}
