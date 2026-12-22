import { NextResponse } from 'next/server'
import { SPLINE_HEADER_URL } from '@/lib/spline-header'

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!/^[\w-]+\.(wasm|png|jpe?g|webp)$/.test(file)) {
    return new NextResponse(null, { status: 404 })
  }

  try {
    const res = await fetch(new URL(file, SPLINE_HEADER_URL), { next: { revalidate: 3600 } })
    if (!res.ok) return new NextResponse(null, { status: 502 })

    return new NextResponse(await res.arrayBuffer(), {
      headers: {
        'Content-Type': file.endsWith('.wasm') ? 'application/wasm' : res.headers.get('content-type') ?? 'image/png',
        'Content-Security-Policy': 'sandbox',
        'Cache-Control': 'public, max-age=300',
      },
    })
  } catch {
    return new NextResponse(null, { status: 502 })
  }
}
