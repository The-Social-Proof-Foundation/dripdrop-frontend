/**
 * Profile and cover photo upload, as iOS UploadService does it: resize to a JPEG (1024px avatar,
 * 2048px cover, quality 0.85), upload it to a one-time Cloudflare Images URL from the backend,
 * then use the delivery URL Cloudflare returns.
 */

import { requestImageUploadTicket } from '@/lib/dripdrop-api'

export type ProfileImageKind = 'avatar' | 'cover'

const MAX_DIMENSION: Record<ProfileImageKind, number> = { avatar: 1024, cover: 2048 }
const JPEG_QUALITY = 0.85
const MAX_SOURCE_BYTES = 20 * 1024 * 1024

async function toJpeg(file: File, maxDimension: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file isn't an image we can read.")
  })
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not prepare the image.')
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not prepare the image.'))), 'image/jpeg', JPEG_QUALITY),
  )
}

type CloudflareUploadResponse = {
  success?: boolean
  errors?: { message?: string }[]
  result?: { id?: string; variants?: string[] }
}

/** Uploads `file` and returns its public delivery URL. */
export async function uploadProfileImage(file: File, kind: ProfileImageKind): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file.')
  if (file.size > MAX_SOURCE_BYTES) throw new Error('That image is over 20 MB.')
  const jpeg = await toJpeg(file, MAX_DIMENSION[kind])

  let lastError: unknown
  // Cloudflare consumes each upload URL on first use, so every attempt gets a new ticket.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const ticket = await requestImageUploadTicket()
      const form = new FormData()
      form.append('file', jpeg, `${kind}.jpg`)
      const res = await fetch(ticket.uploadURL, { method: 'POST', body: form })
      const body = (await res.json().catch(() => ({}))) as CloudflareUploadResponse
      if (!res.ok || body.success === false) {
        throw new Error(body.errors?.[0]?.message || (res.status === 413 ? 'That image is too large.' : `Upload failed (${res.status}).`))
      }
      const urls = body.result?.variants ?? []
      // Avatars use the backend's default variant (ticket.variants[0]); covers use `public`, as on iOS.
      const preferred = kind === 'avatar' ? ticket.variants?.[0] : 'public'
      const url = urls.find((u) => preferred && u.endsWith(`/${preferred}`)) ?? urls.find((u) => u.endsWith('/public')) ?? urls[0]
      if (!url) throw new Error('The upload finished without an image URL.')
      return url
    } catch (err) {
      lastError = err
      await new Promise((r) => setTimeout(r, 600 * 2 ** attempt))
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Upload failed.')
}
