import { Suspense } from 'react'
import type { Metadata } from 'next'
import { CuratedAdminPage } from '@/components/admin/curated-admin-page'

export const metadata: Metadata = {
  title: 'Curated pages admin — DripDrop',
  robots: { index: false, follow: false },
}

export default function CuratedAdmin() {
  return (
    <Suspense>
      <CuratedAdminPage />
    </Suspense>
  )
}
