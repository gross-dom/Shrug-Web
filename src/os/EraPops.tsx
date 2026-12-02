import type { CSSProperties, ReactNode } from 'react'
import { APPS, DOCK_APPS, type AppId } from './apps'
import { dockOf } from './layout'
import { AppIcon } from './icons'

// What opens on the desk of 2002 once the script is running (os/EraReboot.tsx): the windows a machine of that
// year threw up when something had got into it, each drawn as its kind was. The system's own boxes (a red
// stop sign and one blue button on stripes; "Copy", with a bar that never fills; "Force Quit Applications",
// with everything in it not responding), a box from the system before it (grey, with a bomb), windows of a
// browser that nobody asked for (the advertisements of the time: a prize, a question, a fake message box,
// a game, free wallpapers, more memory), a Terminal in green that says who did it, a yellow note, and
// Terminals that only print. None of it is anyone's artwork but ours: every part is drawn here, and the
// pictures in the advertisements are the site's own (a chair, the wallpapers, the apps' icons).

export const FILE = 'do_not_open.command'

type Ad = 'winner' | 'chair' | 'ram' | 'message' | 'punch' | 'wallpapers'

/** One window of the outbreak: its kind, and where it opens (0 to 1 of the room there is, and so many pixels on from there). */
export type Pop = { x: number; y: number; dx?: number; dy?: number } & ({ kind: 'alert'; sign: 'stop' | 'caution'; app?: AppId; what: string; small?: string } | { kind: 'copy' | 'force' | 'bomb' | 'hack' | 'sticky' | 'spew' } | { kind: 'ad'; ad: Ad })

const QUIT = 'The system and other applications have been affected.'

/** The outbreak, in the order it opens: slowly at first, then faster than anything could be closed, and at the last a run of the same box one on another. */
export const OUTBREAK: Pop[] = [
  { kind: 'alert', sign: 'stop', app: 'finder', what: 'The application “Dock” has unexpectedly quit.', small: QUIT, x: 0.5, y: 0.07 },
  { kind: 'copy', x: 0.05, y: 0.22 },
  { kind: 'ad', ad: 'winner', x: 0.93, y: 0.12 },
  { kind: 'spew', x: 0.08, y: 0.8 },
  { kind: 'alert', sign: 'caution', what: 'The Finder cannot complete the operation because the desktop cannot be found.', small: '(Error code −43)', x: 0.88, y: 0.66 },
  { kind: 'ad', ad: 'chair', x: 0.2, y: 0.46 },
  { kind: 'force', x: 0.74, y: 0.3 },
  { kind: 'bomb', x: 0.4, y: 0.82 },
  { kind: 'ad', ad: 'message', x: 0.62, y: 0.02 },
  { kind: 'hack', x: 0.02, y: 0.02 },
  { kind: 'alert', sign: 'stop', app: 'messages', what: 'The application “Group Chat” has unexpectedly quit.', small: QUIT, x: 0.3, y: 0.3 },
  { kind: 'ad', ad: 'ram', x: 0.99, y: 0.9 },
  { kind: 'sticky', x: 0.57, y: 0.58 },
  { kind: 'ad', ad: 'punch', x: 0, y: 0.52 },
  { kind: 'alert', sign: 'caution', what: 'The desktop is almost full.', small: `Delete some copies of “${FILE}” to make room.`, x: 0.68, y: 0.84 },
  { kind: 'ad', ad: 'wallpapers', x: 0.36, y: 0.04 },
  { kind: 'spew', x: 0.82, y: 0.46 },
  { kind: 'alert', sign: 'stop', what: 'You opened it.', small: `The file was called “${FILE}”.`, x: 0.46, y: 0.36 },
  ...Array.from({ length: 8 }, (_, i): Pop => ({ kind: 'alert', sign: 'stop', what: 'An unexpected error occurred (error code −43).', small: FILE, x: 0.22, y: 0.2, dx: i * 24, dy: i * 24 })),
]

/** How long after one window the next opens, in thousandths of a second. */
export const gapAfter = (i: number) => (i < 6 ? 480 : i < 12 ? 300 : i < 18 ? 200 : 90)

/** A bar of the time: three lights, and a name in its middle (an `@` before a page's). */
function Bar({ title, page = false, lights = true }: { title?: string; page?: boolean; lights?: boolean }) {
  return (
    <div className="era-pop__bar">
      {lights && (
        <span className="era-lights">
          <i />
          <i />
          <i />
        </span>
      )}
      {title && (
        <span className="era-pop__title">
          {page && <span className="era-pop__at">@</span>}
          {title}
        </span>
      )}
    </div>
  )
}

/** A window a browser opened by itself: a bar, the page, and the line at its foot that says where it is from. */
function Web({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <Bar title={title} page />
      <div className="era-web">{children}</div>
      <div className="era-web__foot">
        <i />
        Internet zone
      </div>
    </>
  )
}

/** Lines that mean nothing, for a Terminal that only prints. */
const SPEW = Array.from({ length: 64 }, (_, i) => {
  const hex = (n: number) => ((n * 2654435761) >>> 0).toString(16).padStart(8, '0')
  return i % 9 === 4 ? 'tcsh: fork: Resource temporarily unavailable' : i % 13 === 7 ? `${FILE}: Bus error` : `${hex(i + 1).slice(0, 7)}0  ${hex(i * 7 + 3)} ${hex(i * 13 + 5)} ${hex(i * 29 + 11)} ${hex(i * 31 + 17)}`
}).join('\n')

const SKULL = ['      ______', '   .-"      "-.', '  /            \\', ' |              |', ' |,  .-.  .-.  ,|', ' | )(__/  \\__)( |', ' |/     /\\     \\|', ' (_     ^^     _)', '  \\__|IIIIII|__/', '   | \\IIIIII/ |', '   \\          /', '    `--------`'].join('\n')

const ADS: Record<Ad, { title: string; page: ReactNode }> = {
  winner: {
    title: 'YOU WON!!!',
    page: (
      <div className="era-ad era-ad--winner">
        <p className="era-ad__stars">★ ★ ★ ★ ★</p>
        <p className="era-ad__big">CONGRATULATIONS!!!</p>
        <p>
          You are the <b>1,000,000th</b> visitor to this desktop
        </p>
        <p className="era-ad__link era-blink">&gt;&gt; CLICK HERE &lt;&lt;</p>
        <p className="era-ad__tiny">to claim nothing at all</p>
      </div>
    ),
  },
  chair: {
    title: 'A question for you',
    page: (
      <div className="era-ad era-ad--chair">
        <p className="era-ad__big">IS YOUR CHAIR THIS RED?</p>
        <img src="/workspace/chairs/scuderia-red.webp" alt="" draggable={false} />
        <p className="era-ad__keys">
          <span className="era-bevel">YES</span>
          <span className="era-bevel">NO</span>
        </p>
        <p className="era-ad__run">
          <span>your chair · your chair · your chair · your chair · your chair · your chair · your chair · your chair ·</span>
        </p>
      </div>
    ),
  },
  ram: {
    title: 'More Memory',
    page: (
      <div className="era-ad era-ad--ram">
        <p className="era-ad__big">LOW MEMORY!</p>
        <p>Your desktop is using 100% of its memory</p>
        <p className="era-ad__meter">
          <i />
        </p>
        <p>
          Download <b>512 MB of RAM</b> now
        </p>
        <span className="era-ad__go">DOWNLOAD</span>
      </div>
    ),
  },
  message: {
    title: 'Untitled',
    page: (
      <div className="era-ad era-ad--message">
        <div className="era-win">
          <div className="era-win__bar">
            Message Alert<i>×</i>
          </div>
          <div className="era-win__body">
            <span className="era-win__sign">!</span>
            <p>You have (1) new message waiting.</p>
            <span className="era-bevel">OK</span>
          </div>
        </div>
      </div>
    ),
  },
  punch: {
    title: 'PUNCH + WIN',
    page: (
      <div className="era-ad era-ad--punch">
        <p className="era-ad__big">PUNCH THE SHRUG</p>
        <p className="era-ad__target">
          <span>¯\_(ツ)_/¯</span>
        </p>
        <p className="era-ad__big era-ad__win">AND WIN*</p>
        <p className="era-ad__tiny">*there is nothing to win</p>
      </div>
    ),
  },
  wallpapers: {
    title: 'FREE WALLPAPERS',
    page: (
      <div className="era-ad era-ad--walls">
        <p className="era-ad__big">
          1000 FREE WALLPAPERS <span className="era-blink">NEW!</span>
        </p>
        <p className="era-ad__tiles">
          <img src="/wallpapers/dusk-small.webp" alt="" draggable={false} />
          <img src="/wallpapers/ember-small.webp" alt="" draggable={false} />
          <img src="/wallpapers/lagoon-small.webp" alt="" draggable={false} />
          <img src="/wallpapers/indigo-small.webp" alt="" draggable={false} />
        </p>
        <p className="era-ad__link">+ 500 screen savers &gt;&gt;</p>
      </div>
    ),
  },
}

/** The pictures the advertisements show, to have them ready before the windows open. */
export const AD_PICTURES = ['/workspace/chairs/scuderia-red.webp', '/wallpapers/dusk-small.webp', '/wallpapers/ember-small.webp', '/wallpapers/lagoon-small.webp', '/wallpapers/indigo-small.webp']

/** That system's own alert signs and its picture of a file that runs (public/icons/2002), to have them ready too. */
export const SIGNS = ['/icons/2002/alert-stop-cut.png', '/icons/2002/alert-caution-yellow.png', '/icons/2002/doc-exec.png']

/** The file's picture and name, for the file and for each copy of itself it makes. */
export function ScriptIcon({ name = FILE }: { name?: string }) {
  return (
    <>
      <span className="era-file__icon" aria-hidden>
        <span className="era-file__prompt">&gt;_</span>
      </span>
      <span className="era-file__name">{name}</span>
    </>
  )
}

/** One window of the outbreak. `copies` is how many of itself the script has made so far (the Copy window counts them). */
export function Popup({ pop, copies }: { pop: Pop; copies: number }) {
  const at = { '--x': pop.x, '--y': pop.y, '--dx': `${pop.dx ?? 0}px`, '--dy': `${pop.dy ?? 0}px` } as CSSProperties
  const kind = pop.kind === 'ad' ? `web era-pop--${pop.ad}` : pop.kind
  return (
    <div className={`era-pop era-pop--${kind}`} style={at}>
      {pop.kind === 'alert' && (
        <>
          <Bar lights={false} />
          <div className="era-alert">
            <span className="era-alert__sign">
              <i className={`era-sign era-sign--${pop.sign}`}>!</i>
              {pop.app && (
                <span className="era-alert__app">
                  <AppIcon id={pop.app} />
                </span>
              )}
            </span>
            <p className="era-alert__what">{pop.what}</p>
            {pop.small && <p className="era-alert__small">{pop.small}</p>}
            <span className="era-gel era-gel--blue">OK</span>
          </div>
        </>
      )}
      {pop.kind === 'copy' && (
        <>
          <Bar title="Copy" />
          <div className="era-copy">
            <p className="era-copy__what">
              <i />
              Copying “{FILE}” to “Desktop”
            </p>
            <p className="era-copy__bar">
              <span className="era-pole" />
              <span className="era-gel era-gel--small">Stop</span>
            </p>
            <p>Item: “do_not_open copy {Math.max(1, copies)}.command”</p>
            <p>Copied: {Math.max(1, copies).toLocaleString('en-US')} of 1,048,576 items</p>
            <p>Time remaining: About 19 years</p>
          </div>
        </>
      )}
      {pop.kind === 'force' && (
        <>
          <Bar title="Force Quit Applications" />
          <div className="era-force">
            <p>If an application doesn’t respond for a while, select its name and click Force Quit.</p>
            <ul>
              {dockOf(DOCK_APPS, true).slice(0, 6).map((id, i) => (
                <li key={id} data-picked={i === 2 || undefined}>
                  <span className="era-force__icon">
                    <AppIcon id={id} />
                  </span>
                  {APPS[id].name} <em>(not responding)</em>
                </li>
              ))}
            </ul>
            <p className="era-force__foot">
              <small>You can open this window by pressing Command+Option+Escape.</small>
              <span className="era-gel era-gel--blue">Force Quit</span>
            </p>
          </div>
        </>
      )}
      {pop.kind === 'bomb' && (
        <div className="era-bomb">
          <svg className="era-bomb__picture" viewBox="0 0 48 48" aria-hidden>
            <circle cx="21" cy="30" r="14" fill="#111" />
            <ellipse cx="15.5" cy="24" rx="4" ry="2.6" fill="#fff" opacity="0.55" transform="rotate(-35 15.5 24)" />
            <rect x="26.5" y="12.5" width="7" height="7" rx="1" fill="#111" transform="rotate(38 30 16)" />
            <path d="M33 13c3-5 7-5 9-2" fill="none" stroke="#111" strokeWidth="1.6" />
            <path d="M43 6l1 3 3-1-2 3 3 2-3.4.4.6 3.4-2.6-2.2L40 17l.2-3.4-3.2-1 3-1.4-1-3 2.8 1.6z" fill="#111" />
          </svg>
          <p>Sorry, a system error occurred.</p>
          <p className="era-bomb__small">
            “Desktop”
            <br />
            error type 11
          </p>
          <span className="era-platinum">Restart</span>
        </div>
      )}
      {pop.kind === 'hack' && (
        <>
          <Bar title="Terminal — sh (ttyp3)" />
          <pre className="era-hack">
            {SKULL}
            {'\n\n'}
            {'  ALL YOUR DESKTOP\n  ARE BELONG TO US\n\n'}
            {`  0wn3d by ${FILE}\n  greetz 2 nobody`}
          </pre>
        </>
      )}
      {pop.kind === 'sticky' && (
        <div className="era-sticky">
          <p>hello :-)</p>
          <p>this desktop is mine now</p>
          <p>do not restart</p>
          <p>(it will restart)</p>
        </div>
      )}
      {pop.kind === 'spew' && (
        <>
          <Bar title="Terminal — tcsh (ttyp2)" />
          <div className="era-spew">
            <pre>{SPEW}</pre>
          </div>
        </>
      )}
      {pop.kind === 'ad' && <Web title={ADS[pop.ad].title}>{ADS[pop.ad].page}</Web>}
    </div>
  )
}
