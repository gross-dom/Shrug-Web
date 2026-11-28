import type { AppId } from './apps'

// In 2002 some of what is on this desk did not exist as applications, and would have been pages: a shop, a
// place to watch films, the mail, the weather. A page was looked at in a browser, so in that year their
// windows have a browser's bars (os/WindowFrame.tsx): the five things it could be told to do, each a picture
// with its name under it; the line the page's address is written on; and at the window's foot the line that
// says where the page is from. The page inside is left as it is. The address shown is the one this site does
// answer to for that window. The bars are a picture of a browser and do nothing: they are kept from the
// keyboard and from assistive technology, which have the window's own controls.

/** The windows that are pages in 2002, and the word in the address that opens each. */
export const PAGES: Partial<Record<AppId, string>> = { store: 'artstore', books: 'books', workspace: 'workspace', myvip: 'myvip', mail: 'mail', youtube: 'youtube', weather: 'weather' }

const TOOLS: [string, string][] = [
  ['Back', 'M13 4 5 10l8 6v-4h4V8h-4z'],
  ['Forward', 'M9 4l8 6-8 6v-4H5V8h4z'],
  ['Stop', 'M5.6 4 10 8.4 14.4 4 16 5.6 11.6 10l4.4 4.4-1.6 1.6-4.4-4.4L5.6 16 4 14.4 8.4 10 4 5.6z'],
  ['Refresh', 'M10 3.5a6.5 6.5 0 0 1 6.2 4.6l1.6-.5-1 4.2-3.8-2.6 1.5-.5A4.6 4.6 0 0 0 10 5.4zm0 13a6.5 6.5 0 0 1-6.2-4.6l-1.6.5 1-4.2L7 10.8l-1.5.5A4.6 4.6 0 0 0 10 14.6z'],
  ['Home', 'M10 3 2.5 9.4h2.2V17h4v-4.6h2.6V17h4V9.4h2.2z'],
]

/** The bars over the page: what the browser could be told to do, and the line the address is on. */
export function BrowserBars({ id }: { id: AppId }) {
  const host = typeof window === 'undefined' ? '' : window.location.host
  return (
    <div className="wf__browser" data-drag aria-hidden>
      <div className="wf__browser-tools">
        {TOOLS.map(([name, d]) => (
          <span key={name} className="wf__browser-tool" data-tool={name.toLowerCase()}>
            <svg viewBox="0 0 20 20" width="22" height="22">
              <path d={d} />
            </svg>
            {name}
          </span>
        ))}
      </div>
      <div className="wf__browser-address">
        <span>Address:</span>
        <span className="wf__browser-url">
          <i>@</i>
          http://{host}/{PAGES[id]}
        </span>
        <em>go</em>
      </div>
    </div>
  )
}

/** The line at the window's foot. */
export function BrowserFoot() {
  return (
    <div className="wf__browser-foot" aria-hidden>
      <i />
      Internet zone
    </div>
  )
}
