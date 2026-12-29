'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Loader2, ShieldAlert } from 'lucide-react'

import { CuratedCatalogAdmin, CuratedPagesAdmin, SeedImportAdmin } from '@/components/profile/admin/curated-admin'
import { BeneficiaryVaultsAdmin } from '@/components/profile/admin/curated-vaults-admin'
import { useMySocialAuth } from '@/hooks/useMySocialAuth'
import { usePlatformStaff } from '@/hooks/usePlatformStaff'
import { cn } from '@/lib/utils'

const TABS = [
  { id: 'pages', label: 'Pages & campaign' },
  { id: 'catalog', label: 'Catalog' },
  { id: 'vaults', label: 'Vaults' },
  { id: 'import', label: 'Seed import' },
] as const
type TabId = (typeof TABS)[number]['id']

/**
 * Private admin page for the curated pages: only the DripDrop platform developer wallet sees it
 * (checked on chain here, and again by dripdrop-backend on every request).
 */
export function CuratedAdminPage() {
  const router = useRouter()
  const params = useSearchParams()
  const { isAuthenticated, isLoading, session } = useMySocialAuth()
  const wallet = session?.user.address ?? null
  const { role, loading } = usePlatformStaff(wallet)
  const tab: TabId = TABS.some((t) => t.id === params.get('tab')) ? (params.get('tab') as TabId) : 'pages'

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace('/login?next=/admin/curated')
  }, [isLoading, isAuthenticated, router])

  if (isLoading || !wallet || loading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </main>
    )
  }

  if (!role.isDeveloper) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
        <ShieldAlert className="h-8 w-8 text-muted-foreground" />
        <h1 className="text-lg font-semibold text-foreground">Developer only</h1>
        <p className="text-sm text-muted-foreground">
          Sign in with the wallet that created the DripDrop platform to manage curated pages.
        </p>
        <Link href="/profile" className="text-sm text-primary hover:underline">
          Back to your profile
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pb-24 pt-28 sm:px-6">
      <div className="flex items-center gap-3">
        <Link
          href="/profile"
          aria-label="Back to profile"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Curated pages</h1>
          <p className="text-sm text-muted-foreground">Private admin · developer wallet only</p>
        </div>
      </div>

      <nav className="flex gap-1 rounded-xl border border-border bg-card p-1" aria-label="Sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => router.replace(`/admin/curated?tab=${t.id}`, { scroll: false })}
            className={cn(
              'flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              tab === t.id ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === 'pages' && <CuratedPagesAdmin variant="page" />}
      {tab === 'catalog' && <CuratedCatalogAdmin variant="page" />}
      {tab === 'vaults' && <BeneficiaryVaultsAdmin />}
      {tab === 'import' && <SeedImportAdmin variant="page" />}
    </main>
  )
}
