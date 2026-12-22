import { NextResponse } from 'next/server'
import { SPLINE_HEADER_URL } from '@/lib/spline-header'

const BRIDGE = `<script>
(() => {
  const listen = EventTarget.prototype.addEventListener
  listen.call(window, 'message', (event) => {
    if (event.source !== window.parent) return
    const theme = event.data && event.data.splineTheme
    if (theme !== 'dark' && theme !== 'light') return
    const key = theme === 'dark' ? 'd' : 'l'
    window.dispatchEvent(new KeyboardEvent('keydown', { key }))
    window.dispatchEvent(new KeyboardEvent('keyup', { key }))
  })
  for (const type of ['keydown', 'keyup']) {
    listen.call(window, type, (event) => event.isTrusted && event.stopImmediatePropagation(), true)
  }
  EventTarget.prototype.addEventListener = function (type, ...rest) {
    if (type === 'touchstart' || type === 'wheel') return
    return listen.call(this, type, ...rest)
  }
  const store = WeakMap.prototype.set
  WeakMap.prototype.set = function (key, value) {
    if (value && value.__wbg_ptr && value.onFrame) {
      setTimeout(() => window.parent.postMessage('spline-ready', '*'), 0)
    }
    return store.call(this, key, value)
  }
})()
</script>`

export async function GET() {
  try {
    const res = await fetch(SPLINE_HEADER_URL, { next: { revalidate: 3600 } })
    const html = res.ok ? await res.text() : ''
    if (!html.includes('<head>')) {
      return new NextResponse(null, { status: 502 })
    }

    return new NextResponse(html.replace('<head>', () => `<head><base href="/api/spline-header/">${BRIDGE}`), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'Content-Security-Policy': "sandbox allow-scripts; frame-ancestors 'self'",
      },
    })
  } catch {
    return new NextResponse(null, { status: 502 })
  }
}
