import { useId, type ReactNode } from 'react'
import { MOV, set } from '../data/lettering'
import { MARK, onGround } from '../data/logo'
import { W_S } from '../data/ws-mark'
import { useStore } from './store'
import { picked } from './workspace'

// The icons of the v1 apps (design/v1). Each is drawn here, as every icon on the desktop is. Mail's,
// QuickTime Player's, Photo Booth's, Spotify's and YouTube's are drawn after the icons Dom supplied for them
// (design/v1/reference): the apps a visitor already knows them by. Workspace's
// is the color last picked in it, with its mark.

/** A continuous-corner square, 100 units across (the same as os/icons.tsx draws its tiles on). */
const squircle = (() => {
  const pts: string[] = []
  for (let i = 0; i < 96; i++) {
    const t = (i / 96) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    pts.push(`${(50 + 50 * Math.sign(c) * Math.pow(Math.abs(c), 2 / 4.4)).toFixed(2)} ${(50 + 50 * Math.sign(s) * Math.pow(Math.abs(s), 2 / 4.4)).toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
})()

function Tile({ fill, children }: { fill: [string, string] | string; children: ReactNode }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" className="app-icon" aria-hidden>
      <defs>
        {typeof fill !== 'string' && (
          <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={fill[0]} />
            <stop offset="1" stopColor={fill[1]} />
          </linearGradient>
        )}
        <clipPath id={`${id}-clip`}>
          <path d={squircle} />
        </clipPath>
      </defs>
      <path d={squircle} fill={typeof fill === 'string' ? fill : `url(#${id}-bg)`} />
      <g clipPath={`url(#${id}-clip)`}>{children}</g>
    </svg>
  )
}

/** Mail: Superhuman's, from Dom's picture of it in a Dock: a large pale envelope, white fading to lilac, its
 * flap one soft violet line, on a tile that goes from indigo to plum. */
export function MailIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <Tile fill={['#3d2c8a', '#5a2869']}>
      <defs>
        <linearGradient id={`${id}-env`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f1daf6" />
        </linearGradient>
      </defs>
      <rect x="14" y="27" width="72" height="46.5" rx="9" fill={`url(#${id}-env)`} />
      <path d="M17.5 31.5Q33 44.5 44.2 55.3a8.3 8.3 0 0 0 11.6 0Q67 44.5 82.5 31.5" fill="none" stroke="#4a2a82" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </Tile>
  )
}

/** QuickTime Player: the Mac's old one, and Dom's own picture of it (public/icons/quicktime.webp, with the white
 * it stood on cut away): the blue Q, with no tile under it, as it was. The white that was left in its edge,
 * which was a pale line round it on a dark window (Dom, 1 Dec: "Fix this outline on dark mode"), is taken out
 * by `python3 tools/icon-defringe.py public/icons/quicktime.webp`. */
export function QuickTimeIcon() {
  return (
    <svg viewBox="0 0 100 100" className="app-icon" aria-hidden>
      <image href="/icons/quicktime.webp" x="3" y="3" width="94" height="94" preserveAspectRatio="xMidYMid meet" />
    </svg>
  )
}

/** Accredited Investors Only: Shrug's wordmark, SHRUG, in white across black (Dom, 2 Dec: "Use the SHRUG logo in
 * white for the accredited investors only app". It was a white padlock on black). The wordmark is the one the
 * site draws everywhere (src/data/logo.ts), set across the tile as About Shrug's is. */
export function InvestorsIcon() {
  return (
    <Tile fill="#000">
      <path d={MARK} fill="#fff" transform={onGround(0.74)} />
    </Tile>
  )
}

/** Weather: the Mac's: a sun behind a white cloud, on a blue sky. */
export function WeatherIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <Tile fill={['#1e6fd9', '#5cb4f5']}>
      <defs>
        <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe066" />
          <stop offset="1" stopColor="#ffb21f" />
        </linearGradient>
      </defs>
      <circle cx="37" cy="40" r="17" fill={`url(#${id}-sun)`} />
      <path d="M33 74a15 15 0 0 1 1.6-29.9A19 19 0 0 1 71 47.5 13.5 13.5 0 0 1 70.5 74z" fill="#fff" />
    </Tile>
  )
}

/** Dashboard: Shrug's own window, and no app that anybody has a picture of, so it is a drawing: four columns of
 * a chart, rising, on a dark tile. (It is seen only by Shrug's team: in the Dock while the window is open.) */
export function DashboardIcon() {
  const column = (x: number, tall: number, fill: string) => <path d={`M${x} 77V${81 - tall}a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4V77z`} fill={fill} />
  return (
    <Tile fill={['#3a3a40', '#1a1a1d']}>
      {column(16.5, 20, '#2f7fe0')}
      {column(34.5, 33, '#3d8ff0')}
      {column(52.5, 27, '#3d8ff0')}
      {column(70.5, 48, '#62aaff')}
      <path d="M14 77h72" stroke="#fff" strokeOpacity=".28" strokeWidth="1.5" strokeLinecap="round" />
    </Tile>
  )
}

/** Settings: Shrug's own window, after the Mac's System Settings, and its icon is after that one's: a gear on a
 * grey tile, a ring of teeth round a hub with three spokes. Drawn here; no file of Apple's is used. (It is seen
 * only by Shrug's team: in the Dock while the window is open.) */
export function SettingsIcon() {
  const teeth = Array.from({ length: 12 }, (_, i) => i * 30)
  return (
    <Tile fill={['#d6d6da', '#8e8e93']}>
      <g transform="translate(50 50)">
        <circle r="33" fill="#3a3a3e" />
        {teeth.map((turn) => (
          <rect key={turn} x="-4.6" y="-37.5" width="9.2" height="9" rx="1.6" fill="#3a3a3e" transform={`rotate(${turn})`} />
        ))}
        <circle r="27.5" fill="#cfcfd4" />
        <circle r="23" fill="none" stroke="#3a3a3e" strokeWidth="5.5" />
        {[0, 120, 240].map((turn) => (
          <path key={turn} d="M0 0V-21" stroke="#3a3a3e" strokeWidth="5.5" transform={`rotate(${turn})`} />
        ))}
        <circle r="7.2" fill="#3a3a3e" />
        <circle r="2.6" fill="#cfcfd4" />
      </g>
    </Tile>
  )
}

/** Photo Booth: the Mac's, from Dom's picture of it: a strip of two grey portraits coming down out of a dark
 * slot, on red. */
export function PhotoBoothIcon() {
  return (
    <Tile fill={['#e0453b', '#c32e25']}>
      <rect x="26.5" y="21" width="47" height="74" rx="2.5" fill="#f4f4f2" />
      <rect x="30.5" y="27.5" width="39" height="29.5" rx="1.5" fill="#c8c8c8" />
      <rect x="30.5" y="61" width="39" height="29.5" rx="1.5" fill="#c8c8c8" />
      <g fill="#787878">
        <circle cx="50" cy="38" r="6.6" />
        <path d="M35.5 57c0-8.2 6.3-11.8 14.5-11.8S64.5 48.8 64.5 57z" />
        <circle cx="50" cy="71.5" r="6.6" />
        <path d="M35.5 90.5c0-8.2 6.3-11.8 14.5-11.8s14.5 3.6 14.5 11.8z" />
      </g>
      <rect x="14" y="16.5" width="72" height="9.5" rx="4.75" fill="#27110f" />
    </Tile>
  )
}

/** Spotify: its green disc and three arcs, large on black, as its own icon has them. */
export function SpotifyIcon() {
  return (
    <Tile fill={['#141414', '#050505']}>
      <g transform="translate(50 50) scale(1.2) translate(-50 -50)">
        <circle cx="50" cy="50" r="31" fill="#1ed760" />
        <g fill="none" stroke="#0a0b0b" strokeLinecap="round">
          <path d="M32 40.5c12-3.6 26-2.4 37 3.8" strokeWidth="6" />
          <path d="M34.5 51.5c10-2.8 21-1.8 30 3.4" strokeWidth="5" />
          <path d="M37 61.5c8-2 16-1.2 23 2.8" strokeWidth="4.2" />
        </g>
      </g>
    </Tile>
  )
}

/** YouTube: its red shape, nearly the tile's width, and the white triangle, on white, as its own icon has them. */
/** Arcade: a stick with a red ball on it and a button, on a dark tile. */
export function ArcadeIcon() {
  return (
    <Tile fill={['#3a3f58', '#171a2b']}>
      <rect x="18" y="62" width="64" height="20" rx="6" fill="#d7dbe8" stroke="#0d0f1a" strokeWidth="3" />
      <rect x="46" y="34" width="8" height="30" fill="#d7dbe8" stroke="#0d0f1a" strokeWidth="3" />
      <circle cx="50" cy="28" r="13" fill="#e3261a" stroke="#0d0f1a" strokeWidth="3" />
      <ellipse cx="45.5" cy="23.5" rx="4" ry="2.6" fill="#fff" opacity="0.7" />
      <circle cx="70" cy="68" r="5.5" fill="#ffd21f" stroke="#0d0f1a" strokeWidth="3" />
      <circle cx="30" cy="68" r="5.5" fill="#3f86e0" stroke="#0d0f1a" strokeWidth="3" />
    </Tile>
  )
}

export function YouTubeIcon() {
  return (
    <Tile fill={['#ffffff', '#f4f4f5']}>
      <path d="M50 18.5C75 18.5 88 19.3 91.8 23.3C95.5 27.2 96 39 96 50C96 61 95.5 72.8 91.8 76.7C88 80.7 75 81.5 50 81.5C25 81.5 12 80.7 8.2 76.7C4.5 72.8 4 61 4 50C4 39 4.5 27.2 8.2 23.3C12 19.3 25 18.5 50 18.5Z" fill="#e52d27" />
      <path d="M40.5 35.5 65.5 50 40.5 64.5Z" fill="#fff" />
    </Tile>
  )
}

/** Notepad (it was Write until 1 Dec): Notion's own mark (Dom, 30 Nov: "Notion logo"), black on a white tile, as its app's icon has it.
 * (The mark's outline is Notion's, as the Simple Icons set publishes it.) */
export function NotepadIcon() {
  return (
    <Tile fill="#fff">
      <path
        transform="translate(17 16) scale(2.75)"
        fill="#111"
        d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z"
      />
    </Tile>
  )
}

/** Write: Pages' icon as macOS draws it now (as it is at the head of every page of Apple's Pages User Guide for
 * Mac: a pen laid across the tile from its lower left, lit along its length, over the line it has drawn), on a
 * blue ground where Pages' is orange (Dom, 1 Dec: "change the background app colour to blue"). Pages' own is
 * all of one colour, its pen a lighter tint of its ground: so is this, in blue. Drawn here. */
export function WriteIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <Tile fill={['#2f8dff', '#0a3db8']}>
      <defs>
        <linearGradient id={`${id}-pen`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="78" y2="0">
          <stop offset="0" stopColor="#f2fbff" />
          <stop offset="0.16" stopColor="#a9dcff" />
          <stop offset="1" stopColor="#5fb0ff" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>
      {/* (the pen: its point at the lower left, widening to a barrel with a round end at the upper right) */}
      <g transform="translate(17 83) rotate(-45.6)">
        <path d="M0 0 13 -5.7H77.5a5.7 5.7 0 0 1 0 11.4H13Z" fill="#8fd0ff" opacity="0.55" filter={`url(#${id}-glow)`} />
        <path data-pen d="M0 0 13 -5.7H77.5a5.7 5.7 0 0 1 0 11.4H13Z" fill={`url(#${id}-pen)`} />
      </g>
      <rect data-line x="26" y="79.6" width="54.5" height="4.6" rx="2.3" fill="#8fcbff" />
    </Tile>
  )
}

/** Netflix (the app Dom asked for on 3 Dec: "Create a Netflix app called Netflix"): Netflix's N, the ribbon in its
 * red over the two stems in a deeper one, on black, as its app's icon has it (Dom, 4 Dec: "Add the Netflix N to the
 * app logo"). The icon alone: earlier that day he had the logo out of the app ("Remove the Netflix logo everywhere.
 * Call this app Netflix by word in the top left like all the other apps"), and inside its window the name is still a
 * word. Drawn here. */
export function NetflixIcon() {
  return (
    <Tile fill="#000">
      <g data-n transform="translate(31 18)">
        <path d="M0 0h12v64l-12-1.6z" fill="#b1060f" />
        <path d="M26 0h12v62.4l-12 1.6z" fill="#b1060f" />
        <path d="M0 0h12l26 62.4-12 1.6z" fill="#e50914" />
      </g>
    </Tile>
  )
}

/** Figma (Dom, 8 Dec: "New app: Figma"): Figma's own mark, its five shapes in their five colours, on a white tile,
 * as Figma's icon is in Dom's Dock (9 Dec: "Please get Figma app design perfect"): the mark in the middle, seven
 * tenths of the tile high. Drawn here, from the mark's own measures (it is 38 by 57, in halves of 19). */
export function FigmaIcon() {
  return (
    <Tile fill="#ffffff">
      <g data-figma transform="translate(26.5 14.8) scale(1.235)">
        <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" fill="#1abcfe" />
        <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" fill="#0acf83" />
        <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" fill="#ff7262" />
        <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" fill="#f24e1e" />
        <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" fill="#a259ff" />
      </g>
    </Tile>
  )
}

/** Hall of Fame: X's own mark (Dom, 30 Nov: "the Twitter (X) logo"), white on black, as its app's icon is. */
export function HallIcon() {
  return (
    <Tile fill="#000">
      <path transform="translate(26 26) scale(2)" fill="#fff" d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z" />
    </Tile>
  )
}

/** Chromatic, which was ModRetro: Dom's own picture of the handheld, drawn in squares (9 Dec: "Update ModRetro app
 * to be called Chromatic and use the attached image"), whole and as it came (public/icons/chromatic.webp, which has
 * no ground of its own), on a white tile of the Dock's shape with a margin about it. (Until then it was ModRetro's
 * logo, its name in white on black.) */
export function ChromaticIcon() {
  return (
    <Tile fill="#ffffff">
      <image href="/icons/chromatic.webp" x="11" y="11" width="78" height="78" preserveAspectRatio="xMidYMid meet" />
    </Tile>
  )
}

/** Workspace: its mark on the color last picked in it. Before any has been, on the orange it is known by. */
export function WorkspaceIcon() {
  const color = useStore(picked, (s) => s)
  const id = useId().replace(/:/g, '')
  const base = color?.color ?? '#f4640a'
  const n = parseInt(base.slice(1), 16)
  // (words on a color are near-black or white, whichever is read better: data/workspace.ts says the same)
  const lin = (c: number) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : Math.pow((c / 255 + 0.055) / 1.055, 2.4))
  const light = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  const ink = (light + 0.05) / 0.057 >= 1.05 / (light + 0.05) && color ? '#141414' : '#fff'
  return (
    <svg viewBox="0 0 100 100" className="app-icon" aria-hidden>
      <defs>
        {color?.shift ? (
          <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
            {color.shift.map((stop, i) => (
              <stop key={i} offset={i / (color.shift!.length - 1)} stopColor={stop} />
            ))}
          </linearGradient>
        ) : (
          <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color ? base : '#ff8a2a'} />
            <stop offset="1" stopColor={base} />
          </linearGradient>
        )}
      </defs>
      <path d={squircle} fill={`url(#${id}-bg)`} />
      <path data-mark d={W_S.d} transform={set(W_S, 36, 50, 63.6)} fill={color?.shift ? '#fff' : ink} />
    </svg>
  )
}

export function FilmIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" className="app-icon" aria-hidden>
      <defs>
        <linearGradient id={`${id}-page`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e9ebf0" />
        </linearGradient>
      </defs>
      <path d="M22 13a7 7 0 0 1 7-7h29l21 21v60a7 7 0 0 1-7 7H29a7 7 0 0 1-7-7z" fill={`url(#${id}-page)`} stroke="rgba(0,0,0,0.16)" strokeWidth="1" />
      <path d="M58 6l21 21H65a7 7 0 0 1-7-7z" fill="#d3d6de" />
      <rect x="28" y="36" width="45" height="30" rx="3" fill="#15161a" />
      <path d="M45 44 58 51 45 58Z" fill="#fff" />
      <g fill="#15161a">
        <rect x="28" y="71" width="6" height="5" rx="1" />
        <rect x="37.8" y="71" width="6" height="5" rx="1" />
        <rect x="47.6" y="71" width="6" height="5" rx="1" />
        <rect x="57.4" y="71" width="6" height="5" rx="1" />
        <rect x="67" y="71" width="6" height="5" rx="1" />
      </g>
      <rect x="52" y="85" width="24" height="10" rx="3" fill="#1657d6" />
      <path d={MOV.d} transform={set(MOV, 7.5, 64, 92.8)} fill="#fff" />
    </svg>
  )
}
