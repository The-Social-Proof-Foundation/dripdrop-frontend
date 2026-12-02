'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

import { Switch } from '@/components/ui/switch'
import { IOS_SWITCH, SettingsCard, SettingsNotice, SettingsRow } from '@/components/settings/settings-ui'
import { errorMessage } from '@/components/settings/edit-profile-section'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { DripdropApiError, fetchUserSettings, saveUserSetting } from '@/lib/dripdrop-api'
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_TITLES,
  notificationEnabled,
  type NotificationCategory,
  type NotificationSettingKey,
} from '@/lib/settings/notifications'

/**
 * Manage Notifications, as on iOS: categories, each opening its switches. Values are the same
 * `/user/settings` rows the app reads, so a change here applies to the phone too.
 */
export function NotificationsSection() {
  const { profile } = useMySocialAuth()
  const [values, setValues] = useState<Record<string, string> | null>(null)
  const [error, setError] = useState<'access' | 'failed' | null>(null)
  const [pending, setPending] = useState<Set<NotificationSettingKey>>(new Set())
  // The open category lives in the URL (?category=), so it opens in place and Back returns to the list.
  const router = useRouter()
  const params = useSearchParams()
  const open: NotificationCategory | null =
    NOTIFICATION_CATEGORIES.find((c) => c.id === params.get('category')) ?? null
  const setOpen = (category: NotificationCategory | null) =>
    router.push(
      category ? `/settings?section=notifications&category=${category.id}` : '/settings?section=notifications',
      { scroll: false },
    )

  useEffect(() => {
    let cancelled = false
    fetchUserSettings()
      .then((v) => !cancelled && setValues(v))
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof DripdropApiError && err.status === 403 ? 'access' : 'failed')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const toggle = async (key: NotificationSettingKey, on: boolean) => {
    if (!values || pending.has(key)) return
    const previous = values[key]
    setValues((v) => ({ ...v, [key]: String(on) }))
    setPending((p) => new Set(p).add(key))
    try {
      await saveUserSetting(key, on)
    } catch (err) {
      setValues((v) => {
        const next = { ...v }
        if (previous === undefined) delete next[key]
        else next[key] = previous
        return next
      })
      toast.error("Couldn't update", { description: errorMessage(err) })
    } finally {
      setPending((p) => {
        const next = new Set(p)
        next.delete(key)
        return next
      })
    }
  }

  if (error) {
    return (
      <>
        <SettingsNotice>
          {error === 'access'
            ? 'Notification settings are available once you have DripDrop access.'
            : "Couldn't load your notification settings. Try again in a moment."}
        </SettingsNotice>
      </>
    )
  }

  if (!values) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (open) {
    const name = profile?.display_name?.trim() || 'Alex'
    return (
      <div className="flex flex-col gap-6">
        <button
          type="button"
          onClick={() => setOpen(null)}
          className="-mb-2 flex w-fit items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Notifications
          <span className="text-muted-foreground/50">/</span>
          <span className="text-foreground">{open.title}</span>
        </button>
        {open.sections.map((section) => (
          <SettingsCard key={section.id} title={section.title} footer={section.footer.replace('{name}', name)}>
            {section.settings.map((key) => (
              <SettingsRow
                key={key}
                title={NOTIFICATION_TITLES[key]}
                trailing={
                  <Switch
                    className={IOS_SWITCH}
                    checked={notificationEnabled(values, key)}
                    disabled={pending.has(key)}
                    onCheckedChange={(on) => toggle(key, on)}
                  />
                }
              />
            ))}
          </SettingsCard>
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard footer="Changes apply to the DripDrop app too. Message alerts are set in the app.">
        {NOTIFICATION_CATEGORIES.map((category) => {
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => setOpen(category)}
              className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-accent"
            >
              <span className="min-w-0 flex-1 text-sm text-foreground">{category.title}</span>
              <span className="text-xs text-muted-foreground">{category.channels}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          )
        })}
      </SettingsCard>
    </div>
  )
}
