'use client'

import { useState } from 'react'
import { Check, Copy, Link2, Loader2, Share, Ticket } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { InviteCode, WaitlistUserStatus } from '@/lib/waitlist-types'
import { truncateAddress } from '@/lib/profile-slug'
import { useInviteCodes } from '@/hooks/useInviteCodes'
import { toast } from 'sonner'

function formatExpiry(iso: string | null): string {
  if (!iso) return 'No expiry'
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })
  } catch {
    return 'Unknown'
  }
}

/** Referral link with the invite code attached (`?ref=…&invite=…`, read by referral-storage). */
export function inviteShareUrl(shareUrl: string | null, code: string | null): string | null {
  if (!shareUrl) return null
  if (!code) return shareUrl
  try {
    const url = new URL(shareUrl)
    url.searchParams.set('invite', code)
    return url.toString()
  } catch {
    return `${shareUrl}${shareUrl.includes('?') ? '&' : '?'}invite=${encodeURIComponent(code)}`
  }
}

/**
 * Opens the share sheet where there is one (phones, Safari), otherwise copies the message.
 * Returns whether it copied, so the button can say so.
 */
export async function shareInvite(shareUrl: string | null, code: string | null): Promise<'shared' | 'copied' | null> {
  const url = inviteShareUrl(shareUrl, code)
  const text = code
    ? `Join me on DripDrop! Use my invite code ${code} to skip the waitlist.`
    : 'Join me on DripDrop, the most fun short-form social video economy.'
  if (!url && !code) return null
  const message = url ? `${text} ${url}` : text
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'DripDrop', text, url: url ?? undefined })
      return 'shared'
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return null
    }
  }
  await navigator.clipboard.writeText(message)
  return 'copied'
}

function InviteCodeRow({ invite }: { invite: InviteCode }) {
  const [copied, setCopied] = useState(false)
  const isClaimed = invite.status === 'accepted'
  const isExpired =
    invite.status === 'expired' ||
    (invite.status === 'pending' &&
      invite.expiresAt &&
      new Date(invite.expiresAt).getTime() <= Date.now())
  const isPending = invite.status === 'pending' && !isExpired

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(invite.inviteCode)
    setCopied(true)
    toast.success('Invite code copied!')
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCopyAddress = async () => {
    if (!invite.inviteeWallet) return
    await navigator.clipboard.writeText(invite.inviteeWallet)
    setCopied(true)
    toast.success('Wallet address copied!')
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-background px-3 py-2 dark:bg-background/40">
      <p
        className={`min-w-0 shrink-0 font-mono text-sm font-medium tracking-wide ${
          isClaimed ? 'text-muted-foreground line-through' : ''
        }`}
      >
        {invite.inviteCode}
      </p>

      <div className="ml-auto flex min-w-0 items-center gap-1">
        {isClaimed ? (
          <>
            <Check className="h-3.5 w-3.5 shrink-0 text-green-500" aria-hidden />
            <span className="min-w-0 shrink font-mono text-[11px] leading-tight text-muted-foreground">
              {invite.inviteeWallet
                ? truncateAddress(invite.inviteeWallet)
                : 'Claimed'}
            </span>
            {invite.inviteeWallet && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                aria-label="Copy wallet address"
                onClick={handleCopyAddress}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-green-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            )}
          </>
        ) : (
          <>
            <span className="min-w-[5.5rem] shrink-0 text-right text-[11px] leading-tight text-muted-foreground">
              {isExpired ? 'Expired' : `Expires ${formatExpiry(invite.expiresAt)}`}
            </span>
            {isPending && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                aria-label={`Copy invite code ${invite.inviteCode}`}
                onClick={handleCopyCode}
              >
                {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  )
}

/**
 * The profile's one sharing card: waitlist position (while waiting), early-access codes (once
 * assigned), the referral link with a copy button, and one Share that sends the next unused code
 * with the link.
 */
export function InviteSharePanel({
  shareUrl = null,
  positionEstimate = null,
  waitlistStatus = null,
}: {
  shareUrl?: string | null
  positionEstimate?: number | null
  waitlistStatus?: WaitlistUserStatus | null
}) {
  const { invites, activeCount, maxInvites, canManage, isLoading, error } = useInviteCodes(true)

  if (isLoading) {
    return (
      <div className="flex w-full items-center justify-center py-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!canManage && !shareUrl) return null

  const displayInvites = invites.filter(
    (i) =>
      i.status === 'accepted' ||
      (i.status === 'pending' && (!i.expiresAt || new Date(i.expiresAt).getTime() > Date.now())),
  )
  const waiting = waitlistStatus === 'waiting'
  const nextCode = displayInvites.find((i) => i.status === 'pending')?.inviteCode ?? null

  const subtitle =
    displayInvites.length > 0
      ? `Give friends a code to skip the waitlist (${activeCount}/${maxInvites} active).`
      : waiting
        ? 'Share your link to move up the waitlist.'
        : 'Share your link to bring friends to DripDrop.'

  return (
    <div className="w-full rounded-xl border border-border bg-card px-4 py-4">
      <div className="flex items-center gap-2">
        <Ticket className="h-4 w-4 shrink-0 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">Share early access</p>
        {waiting && positionEstimate != null && (
          <span className="ml-auto rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground">
            #{positionEstimate.toLocaleString()} in line
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>

      {displayInvites.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          {displayInvites.map((invite) => (
            <InviteCodeRow key={invite.inviteId} invite={invite} />
          ))}
        </div>
      )}

      {shareUrl && <ReferralLinkRow shareUrl={shareUrl} />}

      <InviteShareButton shareUrl={shareUrl} code={nextCode} />

      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </div>
  )
}

/** The plain referral link, copyable, for pasting anywhere. */
function ReferralLinkRow({ shareUrl }: { shareUrl: string }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true)
    toast.success('Referral link copied!')
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="mt-3 flex items-center gap-2 rounded-lg border border-border/60 bg-background py-1 pl-3 pr-1 dark:bg-background/40">
      <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={shareUrl}>
        {shareUrl.replace(/^https?:\/\//, '')}
      </p>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0"
        aria-label="Copy referral link"
        onClick={handleCopy}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
      </Button>
    </div>
  )
}

/**
 * The card's single Share: the next unused code with the referral link, or just the link when every
 * code is used (or none are assigned yet).
 */
function InviteShareButton({ shareUrl, code }: { shareUrl: string | null; code: string | null }) {
  const [copied, setCopied] = useState(false)
  if (!shareUrl && !code) return null
  const handle = async () => {
    const result = await shareInvite(shareUrl, code).catch(() => null)
    if (result !== 'copied') return
    setCopied(true)
    toast.success(code ? 'Invite copied!' : 'Referral link copied!', {
      description: code ? 'Paste it to a friend: it has your code and link.' : undefined,
    })
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <Button type="button" onClick={handle} className="mt-4 h-10 w-full gap-2 rounded-full text-sm font-semibold">
      {copied ? <Check className="h-4 w-4" /> : <Share className="h-4 w-4" />}
      {copied ? 'Copied' : code ? 'Share invite' : 'Share your link'}
    </Button>
  )
}
