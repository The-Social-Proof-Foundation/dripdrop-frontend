'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useNetwork } from '@/lib/network-context'

type SelectableNetwork = 'testnet' | 'localnet'

interface NetworkSwitcherListProps {
  className?: string
  onNetworkSelected?: () => void
}

const networkRowClassName =
  'flex w-full select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors font-space-grotesk'

export function NetworkSwitcherList({
  className,
  onNetworkSelected,
}: NetworkSwitcherListProps) {
  const { currentNetwork, changeNetwork, isChangingNetwork } = useNetwork()

  const handleSelect = (network: SelectableNetwork) => {
    if (isChangingNetwork || currentNetwork === network) {
      onNetworkSelected?.()
      return
    }
    changeNetwork(network)
    onNetworkSelected?.()
  }

  return (
    <div className={cn('p-1', className)}>
      <div
        className={cn(
          networkRowClassName,
          'cursor-not-allowed opacity-50 text-muted-foreground pointer-events-none',
        )}
        aria-disabled
      >
        <div className="flex items-center justify-between w-full">
          <span>Mainnet</span>
          <span className="inline-flex items-center rounded-sm bg-border px-2 py-0.5 text-[10px] text-muted-foreground">
            Coming Soon
          </span>
        </div>
      </div>

      <button
        type="button"
        disabled={isChangingNetwork}
        onClick={() => handleSelect('testnet')}
        className={cn(
          networkRowClassName,
          'cursor-pointer hover:bg-accent hover:text-primary focus:bg-accent focus:text-primary focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          currentNetwork === 'testnet'
            ? 'text-primary'
            : 'text-muted-foreground',
        )}
      >
        <div className="flex items-center justify-between w-full">
          <span>Testnet</span>
          {currentNetwork === 'testnet' && <Check className="h-3 w-3" />}
        </div>
      </button>

      <button
        type="button"
        disabled={isChangingNetwork}
        onClick={() => handleSelect('localnet')}
        className={cn(
          networkRowClassName,
          'cursor-pointer hover:bg-accent hover:text-primary focus:bg-accent focus:text-primary focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          currentNetwork === 'localnet'
            ? 'text-primary'
            : 'text-muted-foreground',
        )}
      >
        <div className="flex items-center justify-between w-full">
          <span>Localnet</span>
          {currentNetwork === 'localnet' && <Check className="h-3 w-3" />}
        </div>
      </button>
    </div>
  )
}
