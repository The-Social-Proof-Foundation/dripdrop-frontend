'use client'

import { Check, Globe } from 'lucide-react'

import { SettingsCard } from '@/components/settings/settings-ui'
import { useNetwork } from '@/lib/network-context'
import { NETWORK_LABELS, isNetworkEnabled, type NetworkType } from '@/lib/network-utils'
import { cn } from '@/lib/utils'

const NETWORKS: NetworkType[] = ['mainnet', 'testnet', 'localnet']

/** Which MySocial network this browser talks to (same switch as the account menu's Switch Network). */
export function NetworkSection() {
  const { currentNetwork, changeNetwork, isChangingNetwork } = useNetwork()

  return (
    <SettingsCard footer="Saved on this browser. Your account and data are separate on each network.">
      {NETWORKS.map((network) => {
        const enabled = isNetworkEnabled(network)
        const selected = currentNetwork === network
        return (
          <button
            key={network}
            type="button"
            disabled={!enabled || isChangingNetwork}
            onClick={() => !selected && changeNetwork(network)}
            className={cn(
              'flex w-full items-center gap-3 border-b border-border px-4 py-3 text-left transition-colors last:border-b-0',
              enabled ? 'hover:bg-accent' : 'cursor-not-allowed opacity-50',
            )}
          >
            <Globe className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1 text-sm text-foreground">{NETWORK_LABELS[network]}</span>
            {!enabled && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">Coming soon</span>
            )}
            {selected && <Check className="h-4 w-4 text-primary" />}
          </button>
        )
      })}
    </SettingsCard>
  )
}
