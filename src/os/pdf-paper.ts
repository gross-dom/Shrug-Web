import { useEffect, useState } from 'react'
import { openPdf } from '../apps/preview/pdf'
import type { Paper } from './papers'

// A PDF Shrug's team has uploaded in Settings, as the site reads it: a Netflix title (src/apps/Netflix.tsx) or an
// essay in Write (src/apps/Essays.tsx). It is anyone's to read, in Preview, in the site (Dom, 4 Dec: "all read
// in-app"), fetched from where it is kept as it is opened: the site's file store, or (the demo's) this browser.
// Where it is given no picture, its cover is its first page, drawn here by the pdf.js Preview uses.

/** A PDF at an address, as Preview opens it. */
export const pdfPaper = (id: string, name: string, pdf: string): Paper => ({
  id,
  name: `${name}.pdf`,
  preparedFor: null,
  pages: {
    kind: 'pdf',
    read: async (): Promise<Uint8Array | { error: 'missing' | 'offline' }> => {
      try {
        const res = await fetch(pdf)
        return res.ok ? new Uint8Array(await res.arrayBuffer()) : { error: 'missing' }
      } catch {
        // (the demo's PDF too large to keep, from a visit before this one, is gone with it)
        return { error: pdf.startsWith('blob:') ? 'missing' : 'offline' }
      }
    },
  },
  download: null,
})

/** The first page of each PDF, drawn as a picture, by its address: drawn once, the first time a tile asks for it. */
const COVERS = new Map<string, Promise<string | null>>()
export function coverOf(pdf: string): Promise<string | null> {
  let made = COVERS.get(pdf)
  if (!made) {
    made = (async () => {
      try {
        const res = await fetch(pdf)
        if (!res.ok) return null
        const doc = await openPdf(new Uint8Array(await res.arrayBuffer()))
        try {
          const page = await doc.getPage(1)
          const at = page.getViewport({ scale: 1 })
          const viewport = page.getViewport({ scale: Math.min(4, 720 / Math.max(at.width, at.height)) })
          const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(viewport.width), height: Math.ceil(viewport.height) })
          await page.render({ canvas, viewport }).promise
          return canvas.toDataURL('image/jpeg', 0.84)
        } finally {
          void doc.loadingTask.destroy()
        }
      } catch {
        return null
      }
    })()
    COVERS.set(pdf, made)
  }
  return made
}

/** A PDF's first page, once it is drawn. */
export function useCover(pdf: string | null | undefined): string | null {
  const [cover, setCover] = useState<string | null>(null)
  useEffect(() => {
    if (!pdf) return
    let live = true
    void coverOf(pdf).then((made) => live && setCover(made))
    return () => {
      live = false
    }
  }, [pdf])
  return pdf ? cover : null
}
