// What a window will want, fetched before it is asked for.
//
// The store's own pages (store/, served by this site at /vip/store/) are a program of their own, in a frame of
// whichever window sells something: Own's whole window, a book's page in Read, .VIP's cart and settings, a chair's
// checkout. The first time one of them was opened in a visit, its script, its stylesheet and its type were fetched
// before anything could be drawn in the window. They are fetched here instead, once, when the desk is up and the
// browser has nothing else to do; it keeps them (they never change under the names they have), and a window opened
// afterwards has them already. Dom, 8 Dec: "Improve loading time and loading state for Own app and anything else
// with a reasonable loading time."
//
// Nothing is fetched for someone who has asked their browser to save data, or is on a connection too slow to spare.
// A phone's stores are the phone's own screens, with no frame: this is the desk's alone (os/Surface.tsx).

/** Where the store's pages are (apps/storefront.tsx, SHELVES). */
const STORE = '/vip/store/'
/** The files a page of the store names: its script and its stylesheet, as the build named them. */
const NAMED = /(?:src|href)="(\/vip\/store\/assets\/[^"]+\.(?:js|css))"/g
/** The type its stylesheet names, in the one format every browser the site is drawn in reads. */
const TYPE = /url\((\/vip\/store\/assets\/inter-latin-[^)]+\.woff2)\)/g

/** Fetched and let go: the browser keeps it. */
const keep = (href: string) => fetch(href, { credentials: 'same-origin' }).then((res) => (res.ok ? res.arrayBuffer() : null))

let warmed = false
/** Fetches what the store's pages are made of, once, when the browser is idle. It never throws, and says nothing
 * of what it could not fetch: the window that wants it fetches it then, as it always did. */
export function warmStore(): void {
  if (warmed || typeof window === 'undefined') return
  warmed = true
  const line = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection
  if (line?.saveData || /(^|-)2g$/.test(line?.effectiveType ?? '')) return
  const fetchAll = async () => {
    try {
      const page = await fetch(STORE, { credentials: 'same-origin' })
      if (!page.ok) return
      const files = [...(await page.text()).matchAll(NAMED)].map((found) => found[1]!)
      const sheet = files.find((file) => file.endsWith('.css'))
      await Promise.all(files.filter((file) => file !== sheet).map(keep))
      if (!sheet) return
      const styles = await fetch(sheet, { credentials: 'same-origin' })
      if (!styles.ok) return
      await Promise.all([...new Set([...(await styles.text()).matchAll(TYPE)].map((found) => found[1]!))].map(keep))
    } catch {
      // (offline, or the site is being put up afresh: the window fetches what it wants when it is opened)
    }
  }
  const idle = (window as Window & { requestIdleCallback?: (run: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
  // (a moment after the desk is drawn, so that nothing of its own waits behind this)
  setTimeout(() => (idle ? idle(() => void fetchAll(), { timeout: 4000 }) : void fetchAll()), 1200)
}
