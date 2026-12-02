'use client'

import { useEffect, useState } from 'react'
import { Check, Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'

import { SettingsCard } from '@/components/settings/settings-ui'

const OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
] as const

/** Theme for this browser (like iOS Appearance, which is per device). */
export function AppearanceSection() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard footer="Saved on this browser.">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            onClick={() => setTheme(value)}
            className="flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-accent"
          >
            <Icon className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1 text-sm text-foreground">{label}</span>
            {mounted && theme === value && <Check className="h-4 w-4 text-primary" />}
          </button>
        ))}
      </SettingsCard>
    </div>
  )
}
