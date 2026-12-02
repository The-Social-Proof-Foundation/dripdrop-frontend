'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, ImagePlus, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { XLogo } from '@/components/profile/profile-badge-icon'
import { IOS_SWITCH, SettingsCard, SettingsRow } from '@/components/settings/settings-ui'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import {
  DripdropApiError,
  fetchAccountEmail,
  fetchHiddenBadgeIds,
  saveAccountEmail,
  saveHiddenBadgeIds,
} from '@/lib/dripdrop-api'
import { useNetwork } from '@/lib/network-context'
import { uploadProfileImage, type ProfileImageKind } from '@/lib/settings/image-upload'
import { updateProfileOnChain } from '@/lib/settings/profile-chain'
import { cn } from '@/lib/utils'

/** Limits from the iOS editor (EditProfileView). */
const NAME_LIMIT = 20
const BIO_LIMIT = 120
const WEBSITE_LIMIT = 200
const LOCATION_LIMIT = 80

/** Hidden-badge id of the verified X badge (`ecosystem_badge_` + badge name), as iOS writes it. */
const X_BADGE_ID = 'ecosystem_badge_verified_x_account'

type Fields = { name: string; bio: string; website: string; location: string; avatar: string; cover: string }

const inputClass =
  'w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground'

export function EditProfileSection() {
  const { session, profile, refreshProfile } = useMySocialAuth()
  const { currentNetwork } = useNetwork()
  const wallet = session?.user.address ?? null

  // What's on chain (or was just saved: the indexer can lag a few seconds behind).
  const [baseline, setBaseline] = useState<Fields | null>(null)
  const [fields, setFields] = useState<Fields | null>(null)
  const [uploading, setUploading] = useState<ProfileImageKind | null>(null)
  const [saving, setSaving] = useState(false)

  const [email, setEmail] = useState('')
  const [savedEmail, setSavedEmail] = useState<string | null>(null)
  const [emailLoaded, setEmailLoaded] = useState(false)

  const [hiddenBadges, setHiddenBadges] = useState<string[] | null>(null)
  const [xSaving, setXSaving] = useState(false)

  useEffect(() => {
    if (!profile || baseline) return
    const loaded: Fields = {
      name: profile.display_name ?? '',
      bio: profile.bio ?? '',
      website: profile.website ?? '',
      location: profile.current_location ?? '',
      avatar: profile.profile_photo ?? '',
      cover: profile.cover_photo ?? '',
    }
    setBaseline(loaded)
    setFields(loaded)
  }, [profile, baseline])

  useEffect(() => {
    if (!wallet) return
    let cancelled = false
    fetchAccountEmail(wallet)
      .then((value) => {
        if (cancelled) return
        setSavedEmail(value)
        setEmail(value ?? '')
      })
      .catch(() => {})
      .finally(() => !cancelled && setEmailLoaded(true))
    fetchHiddenBadgeIds(wallet)
      .then((ids) => !cancelled && setHiddenBadges(ids))
      .catch(() => !cancelled && setHiddenBadges(null))
    return () => {
      cancelled = true
    }
  }, [wallet])

  const chainChanged = useMemo(
    () => Boolean(fields && baseline && (Object.keys(fields) as (keyof Fields)[]).some((k) => fields[k] !== baseline[k])),
    [fields, baseline],
  )
  const emailChanged = emailLoaded && email.trim() !== (savedEmail ?? '')
  const emailValid = !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const dirty = chainChanged || emailChanged

  if (!wallet || !fields || !baseline || !profile) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const set = (key: keyof Fields, value: string) => setFields((f) => (f ? { ...f, [key]: value } : f))

  const pickImage = async (kind: ProfileImageKind, file: File | undefined) => {
    if (!file) return
    setUploading(kind)
    try {
      const url = await uploadProfileImage(file, kind)
      set(kind, url)
    } catch (err) {
      toast.error("Couldn't upload photo", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setUploading(null)
    }
  }

  const save = async () => {
    if (!dirty || saving || !emailValid) return
    setSaving(true)
    const submitted = fields
    try {
      if (chainChanged) {
        await updateProfileOnChain({
          network: currentNetwork,
          sender: wallet,
          profileId: profile.profile_id,
          fields: {
            displayName: submitted.name,
            bio: submitted.bio,
            website: submitted.website,
            location: submitted.location,
            profilePhotoUrl: submitted.avatar !== baseline.avatar ? submitted.avatar : null,
            coverPhotoUrl: submitted.cover !== baseline.cover ? submitted.cover : null,
          },
        })
        setBaseline(submitted)
        // The indexer catches up a moment after the transaction.
        window.setTimeout(refreshProfile, 2500)
      }
      if (emailChanged) {
        const next = email.trim() || null
        await saveAccountEmail(next)
        setSavedEmail(next)
      }
      toast.success('Profile updated')
    } catch (err) {
      toast.error("Couldn't update profile", { description: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const xHandle = profile.x_username?.trim().replace(/^@+/, '') || null
  const xShown = hiddenBadges ? !hiddenBadges.includes(X_BADGE_ID) : true
  const toggleX = async (show: boolean) => {
    if (!hiddenBadges) return
    const next = show ? hiddenBadges.filter((id) => id !== X_BADGE_ID) : [...hiddenBadges, X_BADGE_ID]
    const previous = hiddenBadges
    setHiddenBadges(next)
    setXSaving(true)
    try {
      await saveHiddenBadgeIds(next)
    } catch (err) {
      setHiddenBadges(previous)
      toast.error("Couldn't update", { description: errorMessage(err) })
    } finally {
      setXSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Cover + avatar */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ImagePicker
          kind="cover"
          busy={uploading === 'cover'}
          onPick={pickImage}
          className="relative block h-32 w-full bg-muted sm:h-40"
        >
          {fields.cover ? (
            // eslint-disable-next-line @next/next/no-img-element -- user image on any host
            <img src={fields.cover} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full items-center justify-center gap-2 text-xs text-muted-foreground">
              <ImagePlus className="h-4 w-4" /> Add a cover photo
            </span>
          )}
        </ImagePicker>
        <div className="flex items-end gap-4 px-4 pb-4">
          <ImagePicker
            kind="avatar"
            busy={uploading === 'avatar'}
            onPick={pickImage}
            className="relative -mt-10 shrink-0 rounded-full ring-4 ring-card"
          >
            {fields.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element -- user image on any host
              <img src={fields.avatar} alt="" className="h-20 w-20 rounded-full border border-border object-cover" />
            ) : (
              <span className="flex h-20 w-20 items-center justify-center rounded-full border border-border bg-muted text-2xl font-semibold text-muted-foreground">
                {(fields.name || profile.username || '?').charAt(0).toUpperCase()}
              </span>
            )}
          </ImagePicker>
          <div className="flex min-w-0 flex-col gap-1 pb-1">
            <span className="truncate text-base font-semibold leading-none text-foreground">{fields.name || 'Your name'}</span>
            {profile.username && <span className="truncate text-sm leading-none text-muted-foreground">@{profile.username}</span>}
          </div>
        </div>
      </div>

      <SettingsCard title="Name & bio">
        <FieldRow label="Name" count={`${fields.name.length}/${NAME_LIMIT}`}>
          <input
            value={fields.name}
            maxLength={NAME_LIMIT}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Full name"
            className={inputClass}
          />
        </FieldRow>
        <FieldRow label="Bio" count={`${fields.bio.length}/${BIO_LIMIT}`} warn={fields.bio.length >= BIO_LIMIT}>
          <textarea
            value={fields.bio}
            maxLength={BIO_LIMIT}
            onChange={(e) => set('bio', e.target.value)}
            placeholder="Enter a short bio..."
            rows={3}
            className={cn(inputClass, 'resize-none leading-relaxed')}
          />
        </FieldRow>
      </SettingsCard>

      <SettingsCard title="Location & website" footer="Shown publicly on your profile.">
        <FieldRow label="Location">
          <input
            value={fields.location}
            maxLength={LOCATION_LIMIT}
            onChange={(e) => set('location', e.target.value)}
            placeholder="City, Country"
            className={inputClass}
          />
        </FieldRow>
        <FieldRow label="Website">
          <input
            value={fields.website}
            maxLength={WEBSITE_LIMIT}
            onChange={(e) => set('website', e.target.value)}
            placeholder="https://"
            inputMode="url"
            autoCapitalize="none"
            spellCheck={false}
            className={inputClass}
          />
        </FieldRow>
      </SettingsCard>

      <SettingsCard title="Email" footer="Email is private and is not shared.">
        <FieldRow label="Email" warn={!emailValid}>
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={emailLoaded ? 'Email address' : 'Loading...'}
            disabled={!emailLoaded}
            type="email"
            autoCapitalize="none"
            spellCheck={false}
            className={inputClass}
          />
        </FieldRow>
      </SettingsCard>

      {xHandle && (
        <SettingsCard footer="Your verified X account shows as a link on your DripDrop profile.">
          <SettingsRow
            title={
              <span className="flex items-center gap-2">
                <XLogo className="h-3.5 w-3.5" /> Show X badge
              </span>
            }
            description={`@${xHandle}`}
            trailing={<Switch className={IOS_SWITCH} checked={xShown} disabled={!hiddenBadges || xSaving} onCheckedChange={toggleX} />}
          />
        </SettingsCard>
      )}

      <div className="flex items-center justify-end gap-3">
        {dirty && !saving && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
        <Button
          onClick={save}
          disabled={!dirty || saving || uploading !== null || !emailValid}
          className="h-11 min-w-32 rounded-full px-6"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save changes'}
        </Button>
      </div>
    </div>
  )
}

function FieldRow({
  label,
  count,
  warn,
  children,
}: {
  label: string
  count?: string
  warn?: boolean
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5 border-b border-border px-4 py-3 last:border-b-0 focus-within:bg-accent/40">
      <span className="flex items-center justify-between text-xs text-muted-foreground">
        {label}
        {count && <span className={cn('tabular-nums', warn && 'text-destructive')}>{count}</span>}
      </span>
      {children}
    </label>
  )
}

function ImagePicker({
  kind,
  busy,
  onPick,
  className,
  children,
}: {
  kind: ProfileImageKind
  busy: boolean
  onPick: (kind: ProfileImageKind, file: File | undefined) => void
  className?: string
  children: React.ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <button
      type="button"
      onClick={() => input.current?.click()}
      disabled={busy}
      className={cn('group overflow-hidden', className)}
      aria-label={kind === 'avatar' ? 'Change profile photo' : 'Change cover photo'}
    >
      {children}
      <span
        className={cn(
          'absolute inset-0 flex items-center justify-center bg-black/40 text-white transition-opacity',
          busy ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          kind === 'avatar' && 'rounded-full',
        )}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
      </span>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          onPick(kind, e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </button>
  )
}

export function errorMessage(err: unknown): string {
  if (err instanceof DripdropApiError && err.status === 403) return 'Available once you have DripDrop access.'
  return err instanceof Error ? err.message : 'Something went wrong.'
}
