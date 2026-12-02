'use client'

import React, {
  createContext,
  useState,
  useContext,
  useEffect,
  ReactNode,
  useMemo,
  useCallback,
} from 'react'
import { flushSync } from 'react-dom'
import Cookies from 'js-cookie'
import { resetMySoGraphQLClient } from '@/lib/myso-graphql-client'
import { DEFAULT_NETWORK, NETWORK_LABELS, isNetworkEnabled, parseNetwork, type NetworkType } from '@/lib/network-utils'
import { toast } from 'sonner'

interface NetworkContextType {
  currentNetwork: NetworkType
  changeNetwork: (network: NetworkType) => void
  isChangingNetwork: boolean
  isNetworkHydrated: boolean
}

const NetworkContext = createContext<NetworkContextType>({
  currentNetwork: 'testnet',
  changeNetwork: () => {},
  isChangingNetwork: false,
  isNetworkHydrated: false,
})

export const useNetwork = () => useContext(NetworkContext)

interface NetworkProviderProps {
  children: ReactNode
}

export const NetworkProvider: React.FC<NetworkProviderProps> = ({ children }) => {
  const [currentNetwork, setCurrentNetwork] = useState<NetworkType>(DEFAULT_NETWORK)
  const [isChangingNetwork, setIsChangingNetwork] = useState(false)
  const [isNetworkHydrated, setIsNetworkHydrated] = useState(false)

  useEffect(() => {
    const saved = Cookies.get('selectedNetwork')
    const network = parseNetwork(saved)
    // Missing, unknown or disabled (mainnet) cookies are rewritten so the server reads the same network.
    if (saved !== network) Cookies.set('selectedNetwork', network, { expires: 365 })
    setCurrentNetwork(network)
    setIsNetworkHydrated(true)
  }, [])

  const changeNetwork = useCallback(
    async (network: NetworkType) => {
      if (isChangingNetwork || network === currentNetwork) return
      if (!isNetworkEnabled(network)) {
        toast.error(`${NETWORK_LABELS[network]} is not available yet`)
        return
      }

      setIsChangingNetwork(true)

      try {
        flushSync(() => {
          Cookies.set('selectedNetwork', network, { expires: 365 })
          resetMySoGraphQLClient()
          setCurrentNetwork(network)
        })

        toast.success(`Network changed to ${NETWORK_LABELS[network]}`)
        // Chain clock, profile caches and zkLogin state are per network: start the page fresh.
        setTimeout(() => window.location.reload(), 400)
      } catch (error) {
        console.error('Error changing network:', error)
        toast.error('Failed to change network')
      } finally {
        queueMicrotask(() => setIsChangingNetwork(false))
      }
    },
    [currentNetwork, isChangingNetwork],
  )

  const contextValue = useMemo(
    () => ({ currentNetwork, changeNetwork, isChangingNetwork, isNetworkHydrated }),
    [currentNetwork, changeNetwork, isChangingNetwork, isNetworkHydrated],
  )

  return <NetworkContext.Provider value={contextValue}>{children}</NetworkContext.Provider>
}

export type { NetworkType }
