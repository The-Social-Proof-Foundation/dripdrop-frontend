/**
 * On-chain profile changes, the same Move calls the iOS app makes.
 */

import { CLOCK_OBJECT_ID, executeAccountTransaction, SOCIAL_PACKAGE } from '@/lib/chain/account-tx'
import type { NetworkType } from '@/lib/network-utils'

export type ProfileChainFields = {
  displayName: string
  bio: string
  website: string
  location: string
  /** New image URL, or null to keep the current one. */
  profilePhotoUrl: string | null
  coverPhotoUrl: string | null
}

const encoder = new TextEncoder()

/**
 * `profile::update_profile` (iOS EditProfileView.saveProfile). Empty image URLs keep the current
 * image; website/location are always sent, so an empty value clears them; birthdate is untouched.
 */
export function updateProfileOnChain(input: {
  network: NetworkType
  sender: string
  profileId: string
  fields: ProfileChainFields
}): Promise<string> {
  const { fields } = input
  return executeAccountTransaction({
    network: input.network,
    sender: input.sender,
    build: (tx) => {
      tx.moveCall({
        target: `${SOCIAL_PACKAGE}::profile::update_profile`,
        arguments: [
          tx.object(input.profileId),
          tx.pure.string(fields.displayName.trim()),
          tx.pure.string(fields.bio),
          tx.pure.vector('u8', Array.from(encoder.encode(fields.profilePhotoUrl ?? ''))),
          tx.pure.vector('u8', Array.from(encoder.encode(fields.coverPhotoUrl ?? ''))),
          tx.pure.option('string', fields.website.trim()),
          tx.pure.option('string', null),
          tx.pure.option('string', fields.location.trim()),
          tx.object(CLOCK_OBJECT_ID),
        ],
      })
    },
  })
}

/** Unblocks a wallet you blocked: `social_graph::unblock_wallet` (block_list's is package-only). */
export function unblockWalletOnChain(input: { network: NetworkType; sender: string; target: string; blockList: string }): Promise<string> {
  return executeAccountTransaction({
    network: input.network,
    sender: input.sender,
    build: (tx) => {
      tx.moveCall({
        target: `${SOCIAL_PACKAGE}::social_graph::unblock_wallet`,
        arguments: [tx.object(input.blockList), tx.pure.address(input.target)],
      })
    },
  })
}
