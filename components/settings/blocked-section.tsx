'use client'

import { useEffect, useState } from 'react'
import { Loader2, ShieldOff } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { SettingsCard, SettingsNotice } from '@/components/settings/settings-ui'
import { errorMessage } from '@/components/settings/edit-profile-section'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { socialSharedObject } from '@/lib/chain/shared-objects'
import { DripdropApiError, fetchBlockedUsers, type BlockedUser } from '@/lib/dripdrop-api'
import { useNetwork } from '@/lib/network-context'
import { abbreviateAddress } from '@/lib/profile-slug'
import { unblockWalletOnChain } from '@/lib/settings/profile-chain'

/** People you blocked (on chain, listed by the backend), with an unblock you sign yourself. */
export function BlockedSection() {
  const { session } = useMySocialAuth()
  const { currentNetwork } = useNetwork()
  const wallet = session?.user.address ?? null
  const [users, setUsers] = useState<BlockedUser[] | null>(null)
  const [error, setError] = useState<'access' | 'failed' | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchBlockedUsers()
      .then(({ users }) => !cancelled && setUsers(users))
      .catch((err) => {
        if (!cancelled) setError(err instanceof DripdropApiError && err.status === 403 ? 'access' : 'failed')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const unblock = async (user: BlockedUser) => {
    if (!wallet || busy) return
    setBusy(user.walletAddress)
    try {
      const blockList = await socialSharedObject(currentNetwork, 'block_list::BlockListRegistry')
      await unblockWalletOnChain({ network: currentNetwork, sender: wallet, target: user.walletAddress, blockList })
      setUsers((list) => list?.filter((u) => u.walletAddress !== user.walletAddress) ?? null)
      toast.success(`Unblocked ${user.username ? `@${user.username}` : 'user'}`)
    } catch (err) {
      toast.error("Couldn't unblock", { description: errorMessage(err) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {error ? (
        <SettingsNotice>
          {error === 'access'
            ? 'Your blocked list is available once you have DripDrop access.'
            : "Couldn't load your blocked list. Try again in a moment."}
        </SettingsNotice>
      ) : !users ? (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : users.length === 0 ? (
        <SettingsNotice>
          <ShieldOff className="mx-auto mb-2 h-5 w-5" />
          You haven&apos;t blocked anyone.
        </SettingsNotice>
      ) : (
        <SettingsCard footer={`${users.length} blocked. People you block can't see your posts or message you.`}>
          {users.map((user) => {
            const name = user.fullName?.trim() || user.username || abbreviateAddress(user.walletAddress, 6, 4)
            return (
              <div key={user.walletAddress} className="flex items-center gap-3 border-b border-border px-4 py-3 last:border-b-0">
                {user.profileImage ? (
                  // eslint-disable-next-line @next/next/no-img-element -- user image on any host
                  <img src={user.profileImage} alt="" className="h-9 w-9 shrink-0 rounded-full border border-border object-cover" />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
                    {name.charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-sm font-medium leading-none text-foreground">{name}</span>
                  <span className="truncate text-xs leading-none text-muted-foreground">
                    {user.username ? `@${user.username}` : abbreviateAddress(user.walletAddress, 8, 6)}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => unblock(user)}
                  disabled={busy !== null}
                  className="h-8 rounded-full px-4"
                >
                  {busy === user.walletAddress ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Unblock'}
                </Button>
              </div>
            )
          })}
        </SettingsCard>
      )}
    </div>
  )
}
