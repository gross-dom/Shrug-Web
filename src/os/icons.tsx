import { useId, type ReactNode } from 'react'
import { PDF, set } from '../data/lettering'
import { MARK, MARK_TALL, MARK_WIDE, onGround, VIP_LETTERS } from '../data/logo'
import type { AppId } from './apps'
import { ArcadeIcon, DashboardIcon, SettingsIcon, HallIcon, InvestorsIcon, MailIcon, ChromaticIcon, PhotoBoothIcon, QuickTimeIcon, SpotifyIcon, WeatherIcon, WorkspaceIcon, NotepadIcon, WriteIcon, YouTubeIcon, NetflixIcon } from './icons-v1'
import { FigmaIcon } from './icons-v1'
import { useThen } from './era'
import { FolderThen, ICONS_2002, Own, type FolderKind } from './icons-2002'
import { iconOf, looks } from './looks'
import { madeApps, shownMade } from './made'
import { useStore } from './store'

// The desktop's own icons, drawn here: app icons in the rounded-square shape a
// Dock expects, a document, a folder, and Shrug's logo. The group chat's, the
// notes', the portfolio's and the case studies' are drawn after the Mac apps
// they stand for (Messages, Notes, the Finder, Terminal) as those are drawn
// now, and the folder after a Mac's; VIP and Shrug's own are Shrug's. No file
// from an operating system is used.

/** A superellipse as a path: an ellipse whose shoulders are fuller the higher `n` is (at 2 it is a plain ellipse). */
const superellipse = (cx: number, cy: number, rx: number, ry: number, n: number) => {
  const steps = 96
  const pts: string[] = []
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    const x = cx + rx * Math.sign(c) * Math.pow(Math.abs(c), 2 / n)
    const y = cy + ry * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)
    pts.push(`${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
}

/** A continuous-corner square, 100 units across: its corners as round as the Mac's own tiles measure. */
const SQUIRCLE = superellipse(50, 50, 50, 50, 4.4)

/** Shrug's mark: the wordmark SHRUG (src/data/logo.ts), so tall, in whatever color the words round it are. */
export function Logo({ size = 16, ink = 'currentColor', className }: { size?: number; ink?: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${MARK_WIDE} ${MARK_TALL}`} width={(MARK_WIDE / MARK_TALL) * size} height={size} className={className} aria-hidden>
      <path d={MARK} fill={ink} />
    </svg>
  )
}

/** The wordmark across a black disc: Shrug's face in a conversation. */
export function LogoDisc({ size = 28, className }: { size?: number | string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} aria-hidden>
      <circle cx="50" cy="50" r="50" fill="#000" />
      <path d={MARK} fill="#fff" transform={onGround(0.7)} />
    </svg>
  )
}

/** The tile an app's icon is drawn on: flat, as the Mac's are now, with nothing lit along its edge. */
function Tile({ from, to, children }: { from: string; to: string; children: ReactNode }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" className="app-icon" aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={SQUIRCLE} />
        </clipPath>
      </defs>
      <path d={SQUIRCLE} fill={`url(#${id}-bg)`} />
      <g clipPath={`url(#${id}-clip)`}>{children}</g>
    </svg>
  )
}

/** The bubble: wider than it is tall, and only a little fuller at its shoulders than an ellipse. */
const BUBBLE = superellipse(49.8, 48.25, 36.3, 30.2, 2.12)

/** Messages: a pale speech bubble, lit from above, on a soft green, as the app that sends them is drawn now. */
function ChatIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <Tile from="#84ed7d" to="#63ce54">
      <defs>
        <linearGradient id={`${id}-bubble`} gradientUnits="userSpaceOnUse" x1="0" y1="18" x2="0" y2="79">
          <stop offset="0" stopColor="#f8fdf8" />
          <stop offset="1" stopColor="#d5f4d6" />
        </linearGradient>
        <filter id={`${id}-lift`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="1.6" floodColor="#0c6b1c" floodOpacity="0.22" />
        </filter>
      </defs>
      <g fill={`url(#${id}-bubble)`} filter={`url(#${id}-lift)`}>
        <path d={BUBBLE} />
        {/* Its tail: a short nub at its left, down to the level of the bubble's own foot and no lower */}
        <path d="M18.400 64.400C19.600 66.400 20.500 68.500 20.850 70.400C21.150 72.400 19.350 75.300 17.550 77.100C17.050 77.650 17.400 78.450 18.200 78.450C21.900 78.300 26.600 76.400 30.200 74.200L30 66Z" />
      </g>
    </Tile>
  )
}

/** Notes (the FAQs): a white pad with its yellow binding, the perforation under it on a strip of cream, and two ruled lines that stop short of its edges. */
function NotesIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <Tile from="#fefefe" to="#f4f5f5">
      <defs>
        <linearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8d856" />
          <stop offset="0.900" stopColor="#f7d14a" />
          <stop offset="1" stopColor="#ffe55c" />
        </linearGradient>
        <linearGradient id={`${id}-strip`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f4e8" />
          <stop offset="0.560" stopColor="#f7f4e8" />
          <stop offset="1" stopColor="#f7f4e8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-glow`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff39c" />
          <stop offset="1" stopColor="#fff39c" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect y="24" width="100" height="7.600" fill={`url(#${id}-strip)`} />
      {/* The binding is lit along its lower edge, and a little of that light falls on the strip under it */}
      <rect y="24.600" width="100" height="1.700" fill={`url(#${id}-glow)`} />
      <rect width="100" height="24.600" fill={`url(#${id}-top)`} />
      {/* Fifteen holes, a sixteenth of the pad apart */}
      {Array.from({ length: 15 }, (_, i) => (
        <circle key={i} cx={6.25 + i * 6.25} cy="28.300" r="1.050" fill="#bbbab1" />
      ))}
      <g fill="none" stroke="#c2c2c2" strokeWidth="1.800" strokeLinecap="round">
        <path d="M13.400 50h73.200M13.400 75.100h73.200" />
      </g>
    </Tile>
  )
}

/** Case Studies: a terminal. A prompt and its cursor, small, in the top corner of a black tile. */
function TerminalIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <Tile from="#202020" to="#0e0e0e">
      <defs>
        <linearGradient id={`${id}-edge`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="50">
          <stop offset="0" stopColor="#fff" stopOpacity="0.240" />
          <stop offset="0.160" stopColor="#fff" stopOpacity="0.100" />
          <stop offset="0.280" stopColor="#fff" stopOpacity="0.060" />
          <stop offset="0.480" stopColor="#fff" stopOpacity="0.028" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* The one tile with an edge to it: a faint light along its top that follows the corners round and is gone
          before it is half-way down the sides, so that black still has a shape against a dark desk */}
      <path d={SQUIRCLE} fill="none" stroke={`url(#${id}-edge)`} strokeWidth="3.200" />
      {/* The prompt, cut as type is: its ends upright, and its point too */}
      <path d="M18.400 20.500 36.600 30.850V34.650L18.400 45V40.520L32.060 32.750 18.400 24.980Z" fill="#fff" />
      <rect x="39.800" y="48.750" width="20.900" height="4.250" rx="1" fill="#909092" />
    </Tile>
  )
}

function FolderGlyph() {
  const id = useId().replace(/:/g, '')
  return (
    <>
      <defs>
        <linearGradient id={`${id}-back`} gradientUnits="userSpaceOnUse" x1="0" y1="25.200" x2="0" y2="36">
          <stop offset="0" stopColor="#75bce7" />
          <stop offset="1" stopColor="#58a3d5" />
        </linearGradient>
        <linearGradient id={`${id}-front`} gradientUnits="userSpaceOnUse" x1="0" y1="34.600" x2="0" y2="77.900">
          <stop offset="0" stopColor="#8ccef3" />
          <stop offset="1" stopColor="#62abda" />
        </linearGradient>
        <linearGradient id={`${id}-lit`} gradientUnits="userSpaceOnUse" x1="0" y1="34.600" x2="0" y2="35.800">
          <stop offset="0" stopColor="#fff" stopOpacity="0.420" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <rect x="17" y="34.600" width="66" height="43.300" rx="4.300" />
        </clipPath>
      </defs>
      {/* The back, with its tab, a third of the way along; a sheet of what is in it showing over the front; and the
          front, lit along its top edge. (The light is cut to the front's own corners: left as a bar, its square ends
          stood out past them as two nicks) */}
      <path d="M17 29.500A4.300 4.300 0 0 1 21.300 25.200H36.200C38.300 25.200 39.200 26.500 40.150 27.750C41.100 29 42.100 29.820 44.200 29.820H78.600A4.400 4.400 0 0 1 83 34.220V48H17Z" fill={`url(#${id}-back)`} />
      <rect x="19.650" y="32.200" width="60.700" height="9" rx="2" fill="#fff" />
      <rect x="17" y="34.600" width="66" height="43.300" rx="4.300" fill={`url(#${id}-front)`} />
      <rect x="17" y="34.600" width="66" height="1.200" fill={`url(#${id}-lit)`} clipPath={`url(#${id}-clip)`} />
    </>
  )
}

/** The Finder's far side: a pale pane set in from the tile's edge, rounded at every corner, with the profile of a face for its near side. */
const PANE =
  'M63.500 7.400H70C84.500 7.400 91.500 14.500 91.500 28.500V71.500C91.500 84.500 84 92 70 92H66.500C57.200 92 54.300 86.400 53.300 80C51.600 73 50.500 66 50.300 58.800C50.250 57.300 49.600 56.700 48.400 56.700H44.200C41.600 56.700 40.200 55.200 40.900 52.300C41.700 41 45 27 47.600 18.500C49.600 11.800 54.600 7.400 63.500 7.400Z'

/** Portfolio: the Finder. A face on blue, its far side a pale pane with the profile for its near side, two small eyes, and a smile across both. */
function FinderIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <Tile from="#0ec4ff" to="#39a5ff">
      <defs>
        <linearGradient id={`${id}-far`} gradientUnits="userSpaceOnUse" x1="0" y1="7.400" x2="0" y2="92">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.250" stopColor="#fdfeff" />
          <stop offset="0.500" stopColor="#f3fbff" />
          <stop offset="0.860" stopColor="#def3fe" />
          <stop offset="1" stopColor="#d7effd" />
        </linearGradient>
      </defs>
      <path d={PANE} fill={`url(#${id}-far)`} />
      <g fill="none" stroke="#000" strokeLinecap="round" strokeLinejoin="round">
        <path d="M27.550 32.450v6.100M68.300 32.450v6.100" strokeWidth="3.700" />
        <path d="M21.850 66.450C35.750 79.970 60.450 79.970 74.350 66.450" strokeWidth="3.700" />
      </g>
    </Tile>
  )
}

/** Own: Dom's own picture for it (9 Dec; public/icons/own.webp), a fold of blue over red, on the same tile
 * every app is drawn on. It is drawn a little over the tile's size, so that the tile's corners are the ones
 * that cut it, and none of the picture's own show inside them. (It was his collage in the pieces' reds and
 * blues, from 27 Nov; a picture hung on a gallery wall, drawn here; and before that an open book of colored
 * leaves.) */
function ArtStoreIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" className="app-icon" aria-hidden>
      <defs>
        <clipPath id={`${id}-clip`}>
          <path d={SQUIRCLE} />
        </clipPath>
      </defs>
      {/* (what is under the picture until it arrives: the blue of its own top) */}
      <path d={SQUIRCLE} fill="#002bc7" />
      <image href="/icons/own.webp" x="-1.5" y="-1.5" width="103" height="103" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}-clip)`} />
    </svg>
  )
}

/** Wallpapers: the desk's own first wallpaper, Indigo, on the tile every app is drawn on (Dom, 8 Dec: "Can we build
 * wallpapers as a standalone app, instead of being a folder". It was a folder's icon). The picture is the small one
 * the app's own tiles show, so nothing more is fetched for it. */
function WallpapersIcon() {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" className="app-icon" aria-hidden>
      <defs>
        <clipPath id={`${id}-clip`}>
          <path d={SQUIRCLE} />
        </clipPath>
      </defs>
      {/* (what is under the picture until it arrives: the wallpaper's own blue) */}
      <path d={SQUIRCLE} fill="#3b3fb8" />
      <image href="/wallpapers/indigo-small.webp" x="-40" y="-1.5" width="183" height="103" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}-clip)`} />
    </svg>
  )
}

/** Books: an open book, white on orange, after the Mac's own. */
function BooksIcon() {
  return (
    <Tile from="#ffb23e" to="#ff8a00">
      <path d="M21 33.5C31 29.5 41.5 30.5 48.8 36V73C41.5 68 31 67 21 70.5Z" fill="#fff" />
      <path d="M79 33.5C69 29.5 58.5 30.5 51.2 36V73C58.5 68 69 67 79 70.5Z" fill="#fff" />
    </Tile>
  )
}

/** My VIP: black, with VIP in white capitals (it was the VIP Store's). */
export function VipIcon() {
  return (
    <Tile from="#2a2a2e" to="#000000">
      <path d={VIP_LETTERS} fill="#fff" fillRule="evenodd" />
    </Tile>
  )
}

/** Shrug's own: the wordmark, white across a black tile. */
function ShrugIcon() {
  return (
    <Tile from="#2a2a2e" to="#000000">
      <path d={MARK} fill="#fff" transform={onGround(0.74)} />
    </Tile>
  )
}

/** Preview: a picture on a page under a loupe, after the Mac's own, on a pale blue tile. */
function PreviewIcon() {
  return (
    <Tile from="#eaf4ff" to="#cfe3fb">
      <rect x="20" y="17" width="46" height="58" rx="5" fill="#fff" stroke="#b9cde6" strokeWidth="1.2" />
      <path d="M26 61l11-13 8 9 6-6 9 10z" fill="#7fb2ee" />
      <circle cx="52" cy="34" r="5" fill="#f7c64a" />
      <circle cx="64" cy="62" r="14.5" fill="#fff" fillOpacity=".5" stroke="#1f2a44" strokeWidth="5" />
      <path d="M74.5 73.5 86 85.5" stroke="#1f2a44" strokeWidth="7" strokeLinecap="round" />
    </Tile>
  )
}

/** Apps, after macOS 26's own (as its Dock draws it in Apple's Mac User Guide for that system, "Use the Dock on
 * Mac"): a white tile with a search field across its head, grey, its magnifying glass at its left, and under it
 * six apps in two rows of three: orange, pink and green, then lilac, blue and grey. Drawn here; no file of
 * Apple's is used. */
function AppsIcon() {
  // (each square's place and colour was read off the guide's picture of the icon, 60 pixels across)
  const squares: [number, number, string][] = [
    [20, 44.5, '#f5953f'],
    [42.5, 44.5, '#ee5aa9'],
    [65, 44.5, '#4fcf9f'],
    [20, 65.5, '#c892f8'],
    [42.5, 65.5, '#69b9f9'],
    [65, 65.5, '#a9a9a9'],
  ]
  return (
    <Tile from="#ffffff" to="#ebebeb">
      <rect x="16.5" y="20" width="67" height="17.5" rx="8.75" fill="#a6a6a6" />
      <g fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round">
        <circle cx="26.6" cy="28" r="3.9" />
        <path d="M29.5 31l3.3 3.4" />
      </g>
      {squares.map(([x, y, fill]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="15" height="15" rx="4" fill={fill} />
      ))}
    </Tile>
  )
}

const ICONS: Record<AppId, () => ReactNode> = {
  messages: ChatIcon,
  notes: NotesIcon,
  terminal: TerminalIcon,
  finder: FinderIcon,
  about: ShrugIcon,
  profile: VipIcon,
  wallpapers: WallpapersIcon,
  updates: () => <FolderIcon />,
  store: ArtStoreIcon,
  books: BooksIcon,
  myvip: VipIcon,
  preview: PreviewIcon,
  mail: MailIcon,
  quicktime: QuickTimeIcon,
  photobooth: PhotoBoothIcon,
  spotify: SpotifyIcon,
  youtube: YouTubeIcon,
  netflix: NetflixIcon,
  figma: FigmaIcon,
  arcade: ArcadeIcon,
  trash: () => <Own name="trash-empty" />,
  weather: WeatherIcon,
  workspace: WorkspaceIcon,
  investors: InvestorsIcon,
  portal: () => <FolderIcon />,
  room: () => <FolderIcon />,
  modretro: ChromaticIcon,
  bench: () => <FolderIcon />,
  apps: AppsIcon,
  notepad: NotepadIcon,
  write: WriteIcon,
  halloffame: HallIcon,
  dashboard: DashboardIcon,
  admin: SettingsIcon,
  folder: () => <FolderIcon />,
  made: ShownMadeIcon,
}

export function AppIcon({ id }: { id: AppId }) {
  // (in 2002 an icon is that system's own picture and not today's tile: os/icons-2002.tsx)
  const then = useThen()
  // (an icon uploaded for it in Settings, where there is one: os/looks.ts. Not in 2002)
  const picture = useStore(looks, (s) => iconOf(id, s))
  if (picture && !then) return <PictureIcon src={picture} />
  const Glyph = (then && ICONS_2002[id]) || ICONS[id]
  return <Glyph />
}

/** A picture as an app's icon (one uploaded in Settings, or for an app made on the desk): cut to the rounded square
 * every icon is, with the fine edge a pale tile has. */
export function PictureIcon({ src }: { src: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 100 100" className="app-icon" data-picture aria-hidden>
      <defs>
        <clipPath id={`${id}-clip`}>
          <path d={SQUIRCLE} />
        </clipPath>
      </defs>
      <path d={SQUIRCLE} fill="#fff" />
      <image href={src} x="0" y="0" width="100" height="100" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id}-clip)`} />
      <path d={SQUIRCLE} fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="0.8" transform="translate(0.4 0.4) scale(0.992)" />
    </svg>
  )
}

/** An app made on the desk with no picture of its own: a pale tile with the outline of one, as a Mac draws an app
 * that has no icon. */
export function PlainAppIcon() {
  return (
    <Tile from="#fbfbfd" to="#e4e4e9">
      <rect x="27" y="27" width="46" height="46" rx="11" fill="none" stroke="#a1a1a8" strokeWidth="3" strokeDasharray="7 5" />
    </Tile>
  )
}

/** An app made on the desk, as its icon: its picture, or the plain one. */
export const MadeIcon = ({ src }: { src: string }) => (src ? <PictureIcon src={src} /> : <PlainAppIcon />)

/** The window of the apps made on the desk, as the Dock has it: the icon of the app it shows. */
function ShownMadeIcon() {
  const id = useStore(shownMade, (s) => s)
  const src = useStore(madeApps, (list) => list.find((app) => app.id === id)?.icon ?? '')
  return <MadeIcon src={src} />
}

/** A page with a folded corner: the one-pager, as a file on the desk. */
export function DocumentIcon() {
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
      <g fill="none" strokeWidth="3.6" strokeLinecap="round">
        <path d="M32 44h22" stroke="#0a6de6" />
        <path d="M32 56h36M32 66h36M32 76h24" stroke="#c4c7cf" />
      </g>
    </svg>
  )
}

/** A PDF, as a row in a folder has it: a page with a folded corner, its first line dark. */
export function PdfIcon() {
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
      <g fill="none" strokeLinecap="round">
        <path d="M32 42h30" stroke="#1d1d1f" strokeWidth="4" />
        <path d="M32 53h36M32 62h36M32 71h24" stroke="#c4c7cf" strokeWidth="3" />
      </g>
    </svg>
  )
}

/** A folder, as it sits in a Finder window or on the desktop. One that is locked wears a padlock at its corner. */
export function FolderIcon({ locked = false, kind = 'plain' }: { locked?: boolean; kind?: FolderKind }) {
  // (in 2002 a folder is that system's own, and may be one of the kinds it had a picture for; today's are all one)
  const then = useThen()
  if (then) return <FolderThen locked={locked} kind={kind} />
  return (
    <svg viewBox="12 20 76 62" className="folder-icon" aria-hidden>
      <FolderGlyph />
      {locked && (
        <g data-lock>
          <circle cx="72" cy="68" r="10.5" fill="#1d1d1f" stroke="#fff" strokeWidth="1.5" />
          <rect x="67.2" y="66.5" width="9.6" height="7.2" rx="1.6" fill="#fff" />
          <path d="M69 66.5v-2.3a3 3 0 0 1 6 0v2.3" fill="none" stroke="#fff" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  )
}

/** The one-pager, as a file on the desk: a sheet with Shrug's mark at its head, a few lines, and what kind of file it is. */
export function OnePagerIcon() {
  const id = useId().replace(/:/g, '')
  // (in 2002 it is that system's picture of a PDF)
  const then = useThen()
  if (then) return <Own name="doc-pdf" />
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
      <path d={MARK} fill="#111" transform={`translate(30 37.5) scale(${(26 / MARK_WIDE).toFixed(5)})`} />
      <g fill="none" strokeLinecap="round">
        <path d="M30 57h40" stroke="#1d1d1f" strokeWidth="4.2" />
        <path d="M30 66h40M30 73h40M30 80h26" stroke="#c4c7cf" strokeWidth="2.8" />
      </g>
      <rect x="52" y="85" width="24" height="10" rx="3" fill="#e5484d" />
      <path d={PDF.d} transform={set(PDF, 7.5, 64, 92.8)} fill="#fff" />
    </svg>
  )
}
