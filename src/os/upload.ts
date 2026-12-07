import { MOST_IN_BROWSER } from '../../store/shared/content'
import { mostOf, uploadPath, UPLOADS, type UploadKind } from '../../store/shared/uploads'
import { ACCOUNT_DEMO } from './account'

// Uploads from Settings (src/apps/settings-items.tsx; Dom, 7 Dec: "or even a direct upload from computer",
// "Photo Booth needs an upload function", "Titles etc should be addable to Netflix app and with a title and a PDF
// upload"). A picture or a PDF from the team member's computer is kept in the site's file store, and what comes
// back is its address, which Settings puts in the field as if it had been typed: a list is still only words and
// addresses (Dom: "I don't want any code to be written or deployed from here").
//
// A picture is drawn again here first, in the browser, no larger than the field it is for needs (never larger
// than it was): a JPEG, or a PNG where what is clear in it has to stay clear. A GIF is sent as it is, so that
// one that moves still moves. A PDF is sent as it is.
//
// On the real site the file goes from this browser straight to the store (Vercel Blob), after the server has
// said yes to it (store/api/upload.ts): the server is asked for leave, for one of the team, for one kind of
// file at one size, and the file then goes to the store under that leave: whole, or in parts where it is large,
// with how far along it is told part by part. A file never passes through the server, which could take only
// 4.5 MB. Where it cannot be sent (no network), the store's client tries three more times, ten seconds or so in
// all, before Settings says so (vite.config.ts: left to itself it tries for a quarter of an hour and more).
//
// The demo has no server and no store: an upload is kept in this browser, in the list itself, as a data
// address. A picture is made small for it (1200 on its long side at most), since a browser keeps little. A PDF
// small enough is kept the same way; a larger one is kept only until the page is closed, and Settings says so.
//
// Where it comes from is the computer, for now: Settings hands this a File. Another source (Dropbox, which needs
// a key from Shrug) would hand it a File too.

export type Uploaded = { ok: true; url: string; name: string; width?: number; height?: number; note?: string } | { ok: false; said: string }

export interface Sending {
  /** How much has gone, from 0 to 1. */
  progress?: (part: number) => void
}

/** The demo's pictures, at most this many pixels on their long side. */
const DEMO_LONGEST = 1200

const no = (said: string): Uploaded => ({ ok: false, said })
const TOO_LARGE = (kind: UploadKind) => `That is too large: ${kind === 'picture' ? 'a picture' : 'a PDF'} can be ${mostOf(kind)}.`
const NOT_SENT = 'That didn’t upload. Try again.'
const UNREAD = 'That picture could not be read. Try another.'
/** What the server's refusals mean, in words. */
const SAID: Record<string, string> = {
  forbidden: 'You are not signed in as one of the team.',
  anon: 'You are not signed in as one of the team.',
  unset: 'Uploads are not set up yet.',
}

/** A file's name without its ending, as words: "steve-jobs_final.JPG" is "steve jobs final". */
export const wordsOf = (name: string) =>
  name
    .replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60) || 'Untitled'

const isPicture = (file: File) => (UPLOADS.picture.types as readonly string[]).includes(file.type) || (!file.type && /\.(jpe?g|png|webp|gif)$/i.test(file.name))
export const isPdf = (file: File) => file.type === 'application/pdf' || (!file.type && /\.pdf$/i.test(file.name))

const dataOf = (blob: Blob) =>
  new Promise<string | null>((done) => {
    const reader = new FileReader()
    reader.onload = () => done(typeof reader.result === 'string' ? reader.result : null)
    reader.onerror = () => done(null)
    reader.readAsDataURL(blob)
  })

const blobOf = (canvas: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality))

/** A picture, read: its pixels and its size. */
async function decoded(file: File): Promise<{ image: CanvasImageSource; width: number; height: number; close: () => void } | null> {
  try {
    const bitmap = await createImageBitmap(file)
    return { image: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() }
  } catch {
    // (a browser that cannot make a bitmap of it may still draw it as an image)
    const url = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = url
      await image.decode()
      return { image, width: image.naturalWidth, height: image.naturalHeight, close: () => {} }
    } catch {
      return null
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

/** Whether a drawing has anything clear in it. */
function hasClear(canvas: HTMLCanvasElement) {
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
  if (!pixels) return false
  for (let at = 3; at < pixels.length; at += 4) if (pixels[at]! < 255) return true
  return false
}

/** A picture drawn again: no more than `longest` on its long side, as a PNG where it keeps what is clear, and a
 * JPEG otherwise, as small as it can be while it fits within `most` bytes (null: it does not). A GIF is left as
 * it is. 'unread': it could not be read as a picture. */
async function redrawn(file: File, longest: number, clear: boolean, most: number): Promise<{ blob: Blob; ending: string; width: number; height: number } | 'unread' | null> {
  const read = await decoded(file)
  if (!read) return 'unread'
  try {
    const scale = Math.min(1, longest / Math.max(read.width, read.height))
    const width = Math.max(1, Math.round(read.width * scale))
    const height = Math.max(1, Math.round(read.height * scale))
    if (file.type === 'image/gif' && file.size <= most) return { blob: file, ending: 'gif', width: read.width, height: read.height }
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    const drawing = canvas.getContext('2d')
    if (!drawing) return null
    drawing.imageSmoothingQuality = 'high'
    const keepsClear = clear && file.type !== 'image/jpeg'
    if (keepsClear) drawing.drawImage(read.image, 0, 0, width, height)
    if (keepsClear && hasClear(canvas)) {
      const png = await blobOf(canvas, 'image/png')
      return png && png.size <= most ? { blob: png, ending: 'png', width, height } : null
    }
    // (what is clear is put on white, as a JPEG has no clear)
    drawing.fillStyle = '#fff'
    drawing.fillRect(0, 0, width, height)
    drawing.drawImage(read.image, 0, 0, width, height)
    // (a JPEG that was already as small as it needs to be is sent as it was: drawing it again would only lose some of it)
    if (scale === 1 && file.type === 'image/jpeg' && file.size <= most && file.size < width * height * 0.5) return { blob: file, ending: 'jpg', width, height }
    for (const quality of [0.86, 0.78, 0.68, 0.56]) {
      const jpeg = await blobOf(canvas, 'image/jpeg', quality)
      if (jpeg && jpeg.size <= most) return { blob: jpeg, ending: 'jpg', width, height }
    }
    return null
  } finally {
    read.close()
  }
}

/** A file larger than this goes to the store in parts of this size (the store takes no part smaller than 5 MB
 * but the last). */
const PART = 8 * 1024 * 1024

/** Sends a file to the store: leave asked of the server, then the file itself. */
async function send(kind: UploadKind, body: Blob, name: string, ending: string, type: string, { progress }: Sending): Promise<Uploaded> {
  const pathname = uploadPath(kind, name, ending)
  const multipart = body.size > PART
  let token: string
  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      body: JSON.stringify({ type: 'blob.generate-client-token', payload: { pathname, clientPayload: JSON.stringify({ type, size: body.size }), multipart } }),
    })
    const answer = (await res.json().catch(() => null)) as { clientToken?: unknown; error?: unknown } | null
    if (!res.ok || typeof answer?.clientToken !== 'string') {
      const error = String(answer?.error ?? (res.status === 401 || res.status === 403 ? 'forbidden' : ''))
      return no(error === 'large' ? TOO_LARGE(kind) : error === 'kind' ? `That is not ${UPLOADS[kind].says}.` : (SAID[error] ?? NOT_SENT))
    }
    token = answer.clientToken
  } catch {
    return no(NOT_SENT)
  }
  try {
    // (the store's own client, fetched the first time something is sent: the demo, and every visitor, never needs it)
    const store = await import('@vercel/blob/client')
    const the = { access: 'public' as const, token, contentType: type }
    // (a file goes whole, or in parts where it is large, and never as a stream. The store's client can tell how
    // far along a file is byte by byte only by sending it as a stream, which one browser does and another does
    // not, and which a network that reads what passes through it (an office's, often) does not carry at all: the
    // file then never arrives. Whole and in parts go the same way from every browser, over every network.)
    if (!multipart) return { ok: true, url: (await store.put(pathname, body, the)).url, name }
    const { key, uploadId } = await store.createMultipartUpload(pathname, the)
    const parts: { etag: string; partNumber: number }[] = []
    progress?.(0)
    for (let from = 0; from < body.size; from += PART) {
      parts.push(await store.uploadPart(pathname, body.slice(from, from + PART), { ...the, key, uploadId, partNumber: parts.length + 1 }))
      // (how far along it is, is known as each part arrives)
      progress?.(Math.min(1, (from + PART) / body.size))
    }
    return { ok: true, url: (await store.completeMultipartUpload(pathname, parts, { ...the, key, uploadId })).url, name }
  } catch (error) {
    console.error('upload: not sent', error)
    return no(NOT_SENT)
  }
}

/** A picture from the computer, uploaded: its address, and its size in pixels as it is kept. `longest` is the most
 * it is on its long side; `clear` keeps what is clear in a PNG or a WebP. */
export async function uploadPicture(file: File, { longest = 2400, clear = false, progress }: { longest?: number; clear?: boolean } & Sending = {}): Promise<Uploaded> {
  if (!isPicture(file)) return no(`That is not ${UPLOADS.picture.says}.`)
  if (file.size > UPLOADS.picture.most) return no(TOO_LARGE('picture'))
  if (ACCOUNT_DEMO) {
    // (kept in this browser: made small enough for a list to hold, at a smaller size again if it has to be)
    for (const most of [Math.min(longest, DEMO_LONGEST), 800, 480]) {
      const made = await redrawn(file, most, clear, MOST_IN_BROWSER)
      if (made === 'unread') return no(UNREAD)
      const url = made && (await dataOf(made.blob))
      if (made && url && url.length <= MOST_IN_BROWSER) return { ok: true, url, name: file.name, width: made.width, height: made.height }
    }
    return no('That picture is too large to keep in the demo, which keeps it in this browser.')
  }
  const made = await redrawn(file, longest, clear, UPLOADS.picture.most)
  if (made === 'unread') return no(UNREAD)
  if (!made) return no(TOO_LARGE('picture'))
  const sent = await send('picture', made.blob, file.name, made.ending, made.blob.type || 'image/jpeg', { progress })
  return sent.ok ? { ...sent, width: made.width, height: made.height } : sent
}

/** A PDF from the computer, uploaded as it is: its address. (`as`: 'document' for one of Updates', which is on
 * its way to Airtable and is not kept in the file store: store/shared/uploads.ts.) */
export async function uploadFile(file: File, { progress, as = 'file' }: Sending & { as?: 'file' | 'document' } = {}): Promise<Uploaded> {
  if (!isPdf(file)) return no(`That is not ${UPLOADS.file.says}.`)
  if (file.size > UPLOADS.file.most) return no(TOO_LARGE('file'))
  if (ACCOUNT_DEMO) {
    const url = file.size < (MOST_IN_BROWSER * 3) / 4 - 64 ? await dataOf(new Blob([file], { type: 'application/pdf' })) : null
    if (url && url.length <= MOST_IN_BROWSER) return { ok: true, url, name: file.name }
    // (too large for this browser to keep: it lasts as long as the page does)
    return { ok: true, url: URL.createObjectURL(file), name: file.name, note: 'The demo keeps a PDF this large for this visit only: after a reload it is gone.' }
  }
  return send(as, file, file.name, 'pdf', 'application/pdf', { progress })
}
