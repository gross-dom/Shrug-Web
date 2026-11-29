import { useId, type ReactNode } from 'react'
import { VIP_LETTERS } from '../data/logo'
import type { AppId } from './apps'

// The icons of 2002 (Change Era). An icon of that year was not a mark on a rounded tile: it was a thing, drawn
// as if it stood in front of you, lit from above, with a shine on it and a shadow under it, and each had its
// own outline. So in that year each of the desk's icons is the thing its window is about: a portfolio case, two
// speech bubbles, a legal pad, a monitor with a prompt, a sealed letter, an office chair, a picture in a gilt
// frame, a stack of books, a black card, a joystick, a jukebox, a gold seal with its ribbons, and a folder as
// that year's folders were. All of them are drawn here, in the page's own shapes: no picture from an operating
// system is used, and none is copied.

type Draw = (u: (name: string) => string, k: (name: string) => string) => ReactNode

/** A thing, 100 across: its own ids for what it is filled with (an icon is on the page many times over). */
function Thing({ children, box = '0 0 100 100', name = 'app-icon' }: { children: Draw; box?: string; name?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox={box} className={name} data-thing aria-hidden>
      {children(
        (n) => `url(#${id}-${n})`,
        (n) => `${id}-${n}`,
      )}
    </svg>
  )
}

/** One colour of a fill, or a colour and how much of it there is (a shine and a shadow thin away to nothing). */
type Stop = string | [colour: string, much: number]

const stopsOf = (stops: Stop[]) => stops.map((stop, i) => <stop key={i} offset={i / Math.max(1, stops.length - 1)} stopColor={typeof stop === 'string' ? stop : stop[0]} stopOpacity={typeof stop === 'string' ? undefined : stop[1]} />)

/** A fill that goes from one colour to the next, down a shape or across it. */
function Fade({ id, stops, across = false }: { id: string; stops: Stop[]; across?: boolean }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={across ? 1 : 0} y2={across ? 0 : 1}>
      {stopsOf(stops)}
    </linearGradient>
  )
}

/** A fill that goes outward from a point a little up and to the left: what a rounded thing is lit like. */
function Glow({ id, stops, at = [0.36, 0.3] }: { id: string; stops: Stop[]; at?: [number, number] }) {
  return (
    <radialGradient id={id} cx={at[0]} cy={at[1]} r="0.85">
      {stopsOf(stops)}
    </radialGradient>
  )
}

const SHINE: Stop[] = [
  ['#fff', 0.82],
  ['#fff', 0],
]
const SHADE: Stop[] = [
  ['#000', 0.34],
  ['#000', 0],
]
const METAL = ['#f4f6f9', '#c3c8d0', '#8f959f', '#d9dde3']

/** The shadow a thing stands on. */
const Ground = ({ fill, wide = 34, y = 91 }: { fill: string; wide?: number; y?: number }) => <ellipse cx="50" cy={y} rx={wide} ry="5" fill={fill} />
const GroundFill = ({ id }: { id: string }) => <Glow id={id} stops={SHADE} at={[0.5, 0.5]} />

/** Portfolio: a leather case, its flap down and clasped, its handle up. */
function PortfolioThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('hide')} stops={['#b87a40', '#8d5727', '#693d19']} />
            <Fade id={k('flap')} stops={['#cf9153', '#a2672f']} />
            <Fade id={k('brass')} stops={['#fdeeb0', '#d7a93f', '#8f6a1b']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={40} />
          <path d="M35 31C35 14 65 14 65 31" fill="none" stroke="#472710" strokeWidth="6.4" strokeLinecap="round" />
          <path d="M35 31C35 14 65 14 65 31" fill="none" stroke="#9a6431" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="8" y="29" width="84" height="58" rx="7" fill={u('hide')} stroke="#452610" strokeWidth="2" />
          <path d="M8 36a7 7 0 0 1 7-7h70a7 7 0 0 1 7 7v15c-14 9.500-28 13-42 13s-28-3.500-42-13z" fill={u('flap')} stroke="#452610" strokeWidth="1.600" />
          <path d="M12.500 38.500v10.400C25 57 37 60 50 60s25-3 37.500-11.100V38.500" fill="none" stroke="#f3d7a4" strokeWidth="1" strokeDasharray="2.400 2.200" opacity="0.85" />
          <path d="M15 32.600h70" stroke="#fff" strokeOpacity="0.38" strokeWidth="1.600" strokeLinecap="round" />
          <rect x="42.500" y="55" width="15" height="14" rx="2.600" fill={u('brass')} stroke="#674b11" strokeWidth="1.200" />
          <circle cx="50" cy="60.600" r="1.900" fill="#49320a" />
          <rect x="49.150" y="61" width="1.700" height="4.400" rx="0.600" fill="#49320a" />
        </>
      )}
    </Thing>
  )
}

/** Group Chat: two speech bubbles of gel, a blue one and a green one answering it. */
function BubblesThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('blue')} stops={['#c4e6ff', '#57abf5', '#1767d2']} />
            <Fade id={k('green')} stops={['#e6fcbd', '#8ad63e', '#409b12']} />
            <Fade id={k('shine')} stops={SHINE} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={38} y={92} />
          <path d="M43 8c20.400 0 37 12.500 37 28S63.400 64 43 64c-4.600 0-9-0.600-13-1.800L13 70.500l5.600-14.200C10.800 51.200 6 44 6 36 6 20.500 22.600 8 43 8z" fill={u('blue')} stroke="#0f4fa8" strokeWidth="1.800" strokeLinejoin="round" />
          <ellipse cx="43" cy="22" rx="27" ry="10.500" fill={u('shine')} />
          <path d="M67 45c14.900 0 27 9 27 20.200 0 5.800-3.200 11-8.400 14.700L89 90.500l-12-6.200c-3.100 1-6.500 1.500-10 1.500-14.900 0-27-9-27-20.200S52.100 45 67 45z" fill={u('green')} stroke="#2f7a0c" strokeWidth="1.800" strokeLinejoin="round" />
          <ellipse cx="67" cy="55.500" rx="19" ry="7.200" fill={u('shine')} />
        </>
      )}
    </Thing>
  )
}

/** FAQs: a yellow pad of ruled paper, bound at its head, with the question on it. */
function PadThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('paper')} stops={['#fffbc4', '#f7e676']} />
            <Fade id={k('bind')} stops={['#c2523a', '#7c2a1b']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={32} y={92} />
          <g transform="rotate(-5 50 52)">
            <rect x="23" y="15.500" width="58" height="73" rx="2" fill="#d9c552" stroke="#a48d25" strokeWidth="1" />
            <rect x="21.500" y="14" width="58" height="73" rx="2" fill="#ecdb6c" stroke="#a48d25" strokeWidth="1" />
            <rect x="20" y="12" width="58" height="73" rx="2" fill={u('paper')} stroke="#a48d25" strokeWidth="1.200" />
            <path d="M20 34.500h58M20 42.500h58M20 50.500h58M20 58.500h58M20 66.500h58M20 74.500h58" stroke="#8fb0dc" strokeWidth="0.900" />
            <path d="M29.500 24v61" stroke="#e07a7a" strokeWidth="0.900" />
            <path d="M20 14a2 2 0 0 1 2-2h54a2 2 0 0 1 2 2v10.500H20z" fill={u('bind')} stroke="#5d1e13" strokeWidth="1" />
            <path d="M22.500 14.600h53" stroke="#fff" strokeOpacity="0.4" strokeWidth="1.200" strokeLinecap="round" />
            <text x="54" y="74" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', Times, serif" fontSize="46" fontWeight="700" fill="#27408b">
              ?
            </text>
          </g>
        </>
      )}
    </Thing>
  )
}

/** Case Studies: a monitor on its foot, its screen black, a prompt on it. */
function MonitorThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('case')} stops={['#fbfcfd', '#d5d9df', '#aeb4bd']} />
            <Fade id={k('metal')} stops={METAL} across />
            <Fade id={k('screen')} stops={['#23272e', '#05060a']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={36} y={90} />
          <path d="M41 74h18l3.500 11.500h-25z" fill={u('metal')} stroke="#6f747d" strokeWidth="1" />
          <ellipse cx="50" cy="86.500" rx="23" ry="4.600" fill={u('metal')} stroke="#6f747d" strokeWidth="1" />
          <rect x="7" y="9" width="86" height="68" rx="8.500" fill={u('case')} stroke="#6a6f78" strokeWidth="1.600" />
          <path d="M11 13.500h78" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.400" strokeLinecap="round" />
          <rect x="14" y="16" width="72" height="51" rx="4" fill={u('screen')} stroke="#2a2d33" strokeWidth="1.400" />
          <path d="M23 28.500l11 7.500-11 7.500" fill="none" stroke="#e2ffe3" strokeWidth="4.200" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M39 45h13" stroke="#e2ffe3" strokeWidth="4.200" strokeLinecap="round" />
          <path d="M23 54h31M23 60h19" stroke="#6fc474" strokeWidth="2.200" strokeLinecap="round" opacity="0.65" />
          <path d="M14 20a4 4 0 0 1 4-4h64a4 4 0 0 1 4 4v13C62 35 38 41 14 51z" fill="#fff" opacity="0.1" />
          <circle cx="50" cy="72" r="1.500" fill="#73df78" />
        </>
      )}
    </Thing>
  )
}

/** Mail: a letter, its flap down and sealed with wax. */
function LetterThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('paper')} stops={['#ffffff', '#e3e6ee']} />
            <Fade id={k('flap')} stops={['#ffffff', '#eceef4']} />
            <Glow id={k('wax')} stops={['#b79cf6', '#6a40c8', '#3d1f85']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={38} y={90} />
          <g transform="rotate(-7 50 52)">
            <rect x="7" y="23" width="86" height="58" rx="3" fill={u('paper')} stroke="#7f8593" strokeWidth="1.600" />
            <path d="M8 80 39 52.500M92 80 61 52.500" stroke="#b6bbc7" strokeWidth="1.200" />
            <path d="M7.800 24.300h84.400L54.500 57a6.800 6.800 0 0 1-9 0z" fill={u('flap')} stroke="#7f8593" strokeWidth="1.600" strokeLinejoin="round" />
            <circle cx="50" cy="55.500" r="9.500" fill={u('wax')} stroke="#35196f" strokeWidth="1.200" />
            <circle cx="50" cy="55.500" r="5.800" fill="none" stroke="#d6c7fb" strokeOpacity="0.75" strokeWidth="1" />
            <path d="M45.500 53.600 50 57l4.500-3.400" fill="none" stroke="#e9e0ff" strokeWidth="1.300" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </>
      )}
    </Thing>
  )
}

/** Workspace: the chair, in its orange. */
function ChairThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('back')} stops={['#ffb163', '#f57f1c', '#cf590a']} />
            <Fade id={k('seat')} stops={['#ff9c40', '#c4530a']} />
            <Fade id={k('metal')} stops={METAL} across />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={34} y={92} />
          <path d="M50 77 22 88.500M50 77 78 88.500M50 77v14M50 77 35 91M50 77 65 91" stroke="#34373e" strokeWidth="4.200" strokeLinecap="round" />
          <circle cx="22" cy="90" r="3" fill="#15161a" />
          <circle cx="78" cy="90" r="3" fill="#15161a" />
          <circle cx="35" cy="92.500" r="3" fill="#15161a" />
          <circle cx="65" cy="92.500" r="3" fill="#15161a" />
          <circle cx="50" cy="93" r="3" fill="#15161a" />
          <rect x="46.300" y="62" width="7.400" height="17" rx="1.600" fill={u('metal')} stroke="#5b6068" strokeWidth="0.800" />
          <path d="M22 44v11h7M78 44v11h-7" fill="none" stroke="#292b31" strokeWidth="4.200" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="15.500" y="39.500" width="13" height="5.600" rx="2.800" fill="#292b31" />
          <rect x="71.500" y="39.500" width="13" height="5.600" rx="2.800" fill="#292b31" />
          <path d="M31.500 13.500c0-4.100 3.300-7.500 7.500-7.500h22c4.200 0 7.500 3.400 7.500 7.500l2 28.500c0.300 4.100-2.900 7.500-7 7.500h-27c-4.100 0-7.300-3.400-7-7.500z" fill={u('back')} stroke="#96400a" strokeWidth="1.600" />
          <path d="M33 19.500h34M32.600 26.500h34.800M32.100 33.500h35.800M31.600 40.500h36.800" stroke="#a5480b" strokeWidth="0.900" opacity="0.5" />
          <path d="M37 10.500h26" stroke="#fff" strokeOpacity="0.55" strokeWidth="2.200" strokeLinecap="round" />
          <rect x="23" y="49" width="54" height="16" rx="8" fill={u('seat')} stroke="#96400a" strokeWidth="1.600" />
          <path d="M30 53h40" stroke="#fff" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </Thing>
  )
}

/** ArtStore: a picture in a gilt frame. */
function FrameThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('gilt')} stops={['#fbe7a0', '#d8ab45', '#a67c22', '#e2bd5c']} />
            <Fade id={k('sky')} stops={['#1b2a78', '#b3206a', '#ff9a3d']} />
            <clipPath id={k('canvas')}>
              <rect x="21" y="24" width="58" height="48" />
            </clipPath>
          </defs>
          <rect x="12.500" y="16.500" width="80" height="70" rx="2.500" fill="#000" opacity="0.2" />
          <rect x="10" y="13" width="80" height="70" rx="2.500" fill={u('gilt')} stroke="#6b4c11" strokeWidth="1.600" />
          <rect x="13.500" y="16.500" width="73" height="63" rx="1.500" fill="none" stroke="#fff6cf" strokeOpacity="0.75" strokeWidth="1" />
          <rect x="18.500" y="21.500" width="63" height="53" fill="#73540f" />
          <rect x="21" y="24" width="58" height="48" fill={u('sky')} />
          <g clipPath={u('canvas')}>
            <circle cx="59" cy="48" r="12.500" fill="#ffe680" />
            <path d="M21 72 39 43.500l12.500 15 9.500-8.500L79 72z" fill="#131a40" />
            <path d="M39 43.500 43.500 49l-3 1-3.500 5z" fill="#fff" opacity="0.8" />
            <rect x="25.500" y="28.500" width="13" height="8.500" fill="#ff3d5e" />
            <path d="M21 24h58v3.200H21z" fill="#000" opacity="0.26" />
          </g>
        </>
      )}
    </Thing>
  )
}

/** One book lying flat, seen from its head: boards, a spine at the left, and its pages. */
function Book({ x, y, wide, tall, fill, edge }: { x: number; y: number; wide: number; tall: number; fill: string; edge: string }) {
  return (
    <>
      <rect x={x} y={y} width={wide} height={tall} rx="3.200" fill={fill} stroke={edge} strokeWidth="1.200" />
      <rect x={x + 9} y={y + 2.8} width={wide - 10.5} height={tall - 5.6} fill="#fbf6e6" />
      <path d={`M${x + 9} ${y + tall * 0.36}h${wide - 10.5}M${x + 9} ${y + tall * 0.64}h${wide - 10.5}`} stroke="#cfc4a3" strokeWidth="0.700" />
      <path d={`M${x + 4.6} ${y + 1.4}v${tall - 2.8}`} stroke="#f6dc8b" strokeWidth="1.300" opacity="0.9" />
    </>
  )
}

/** Books: three of them, one on another. */
function BooksThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('red')} stops={['#d6483c', '#96241b']} />
            <Fade id={k('green')} stops={['#3f8f68', '#1f553b']} />
            <Fade id={k('orange')} stops={['#ffb347', '#e97b0c']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={42} y={89} />
          <Book x={10} y={66} wide={80} tall={19} fill={u('red')} edge="#651710" />
          <Book x={17} y={47} wide={70} tall={18} fill={u('green')} edge="#143a28" />
          <g transform="rotate(-5 48 37)">
            <Book x={12} y={29} wide={70} tall={17} fill={u('orange')} edge="#9a4f06" />
          </g>
        </>
      )}
    </Thing>
  )
}

/** My VIP: the black card, with VIP on it in gold. */
function CardThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('black')} stops={['#44444a', '#17171a', '#060607']} />
            <Fade id={k('gold')} stops={['#fdeeb0', '#dab04a', '#a17a22']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={38} y={90} />
          <g transform="rotate(-9 50 52)">
            <rect x="7" y="24" width="86" height="56" rx="7" fill={u('black')} stroke="#000" strokeWidth="1.400" />
            <rect x="10.800" y="27.800" width="78.400" height="48.400" rx="4.600" fill="none" stroke={u('gold')} strokeWidth="1" />
            <path d={VIP_LETTERS} fill={u('gold')} fillRule="evenodd" transform="translate(50 52) scale(0.7) translate(-50 -50)" />
            <path d="M7 31a7 7 0 0 1 7-7h72a7 7 0 0 1 7 7v7C62 39 34 45 7 55z" fill="#fff" opacity="0.1" />
          </g>
        </>
      )}
    </Thing>
  )
}

/** Arcade: a joystick, its red ball up, two buttons on its box. */
function JoystickThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('top')} stops={['#70747f', '#454851']} />
            <Fade id={k('front')} stops={['#4a4d57', '#1f2126']} />
            <Fade id={k('metal')} stops={METAL} across />
            <Glow id={k('ball')} stops={['#ffb1a3', '#e2251a', '#7d0a05']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={42} y={90} />
          <path d="M22 50h56l10 14H12z" fill={u('top')} stroke="#1b1c20" strokeWidth="1.400" strokeLinejoin="round" />
          <rect x="12" y="64" width="76" height="23" rx="4" fill={u('front')} stroke="#1b1c20" strokeWidth="1.400" />
          <path d="M16 67.500h68" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.200" strokeLinecap="round" />
          <ellipse cx="29" cy="57" rx="6" ry="2.900" fill="#ffd23c" stroke="#8a6a05" strokeWidth="1" />
          <ellipse cx="71" cy="57" rx="6" ry="2.900" fill="#4aa0ff" stroke="#0e4c9a" strokeWidth="1" />
          <ellipse cx="50" cy="56.500" rx="10.500" ry="4.200" fill="#121317" />
          <rect x="46.600" y="27" width="6.800" height="30" rx="2" fill={u('metal')} stroke="#5b6068" strokeWidth="0.800" />
          <circle cx="50" cy="21" r="14" fill={u('ball')} stroke="#6b0703" strokeWidth="1.200" />
          <ellipse cx="45" cy="14.500" rx="5.500" ry="3.400" fill="#fff" opacity="0.7" />
        </>
      )}
    </Thing>
  )
}

/** Jukebox (the player Spotify is drawn as that year): the machine itself, its arch lit, a record in its window. */
function JukeboxThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('wood')} stops={['#b9652f', '#7c3c18', '#4f230c']} />
            <Fade id={k('tube')} stops={['#fff27a', '#ff9d2e', '#f0392b']} />
            <Glow id={k('disc')} stops={['#f4f6fa', '#9aa1ad', '#555b66']} at={[0.4, 0.35]} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={36} y={93} />
          <path d="M20 90V40a30 30 0 0 1 60 0v50z" fill={u('wood')} stroke="#34160a" strokeWidth="1.800" strokeLinejoin="round" />
          <path d="M28.500 88V41a21.500 21.500 0 0 1 43 0v47" fill="none" stroke="#2a1108" strokeWidth="9" />
          <path d="M28.500 88V41a21.500 21.500 0 0 1 43 0v47" fill="none" stroke={u('tube')} strokeWidth="6" />
          <path d="M27 86V41a23 23 0 0 1 6.500-16" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.400" strokeLinecap="round" />
          <path d="M37 57V42.500a13 13 0 0 1 26 0V57z" fill="#15151b" stroke="#000" strokeWidth="1" />
          <circle cx="50" cy="45.500" r="8.600" fill={u('disc')} stroke="#30343c" strokeWidth="0.800" />
          <circle cx="50" cy="45.500" r="2.600" fill="#e33a2c" />
          <circle cx="50" cy="45.500" r="0.900" fill="#15151b" />
          <rect x="37" y="59.500" width="26" height="6.500" rx="1" fill="#f6e9b5" stroke="#8d7a39" strokeWidth="0.800" />
          <path d="M40 62.750h20" stroke="#8d7a39" strokeWidth="0.900" strokeDasharray="2.600 1.400" />
          <rect x="37" y="68.500" width="26" height="19" rx="2" fill="#27160c" stroke="#120904" strokeWidth="1" />
          <path d="M41 71v14M45.500 71v14M50 71v14M54.500 71v14M59 71v14" stroke="#d9a94a" strokeWidth="1.300" strokeLinecap="round" />
          <rect x="16" y="88.500" width="68" height="5" rx="2" fill="#2a1108" />
        </>
      )}
    </Thing>
  )
}

/** A seal's edge: a circle with sixteen scallops round it. */
const SEAL = (() => {
  const pts: string[] = []
  for (let i = 0; i < 160; i++) {
    const t = (i / 160) * Math.PI * 2
    const r = 28.5 + 2.6 * Math.cos(16 * t)
    pts.push(`${(50 + r * Math.cos(t)).toFixed(2)} ${(39 + r * Math.sin(t)).toFixed(2)}`)
  }
  return `M${pts.join('L')}Z`
})()

/** Accredited Investors Only: a gold seal with a tick in it, and its two ribbons. */
function SealThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('gold')} stops={['#fdf0b8', '#e0b751', '#a57d22']} />
            <Glow id={k('face')} stops={['#fff4c4', '#e6bf5c', '#b88c2a']} />
            <Fade id={k('ribbon')} stops={['#2c4fb0', '#122a72']} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={28} y={94} />
          <path d="M37 58 27.500 93l10-5.500 6 8.500L52 62z" fill={u('ribbon')} stroke="#0c1c4d" strokeWidth="1" strokeLinejoin="round" />
          <path d="M63 58 72.500 93l-10-5.500-6 8.500L48 62z" fill={u('ribbon')} stroke="#0c1c4d" strokeWidth="1" strokeLinejoin="round" />
          <path d={SEAL} fill={u('gold')} stroke="#76570f" strokeWidth="1.400" strokeLinejoin="round" />
          <circle cx="50" cy="39" r="21" fill={u('face')} stroke="#8a6718" strokeWidth="1" />
          <path d="M40 40.300l7.200 7.700L61 31.500" fill="none" stroke="#fff6d2" strokeWidth="5.400" strokeLinecap="round" strokeLinejoin="round" transform="translate(0.800 1)" />
          <path d="M40 40.300l7.200 7.700L61 31.500" fill="none" stroke="#5c4009" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </Thing>
  )
}

/** Preview: a photograph, and a glass to look at it through. */
function LoupeThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('sky')} stops={['#6db4f2', '#cfe9fb']} />
            <Fade id={k('metal')} stops={METAL} across />
            <Fade id={k('grip')} stops={['#5b3a22', '#2c1a0d']} across />
            <Glow
              id={k('glass')}
              stops={[
                ['#fff', 0.75],
                ['#d2e8ff', 0.3],
                ['#96bef0', 0.34],
              ]}
            />
            <clipPath id={k('print')}>
              <rect x="16" y="17" width="54" height="44" />
            </clipPath>
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={36} y={91} />
          <g transform="rotate(-8 44 46)">
            <rect x="11" y="12" width="64" height="62" rx="1.500" fill="#fdfdfb" stroke="#8b909b" strokeWidth="1.200" />
            <rect x="16" y="17" width="54" height="44" fill={u('sky')} />
            <g clipPath={u('print')}>
              <circle cx="56" cy="29" r="6.500" fill="#ffe27a" />
              <path d="M16 61 33 37l12 13 8-7 17 18z" fill="#3f8a4b" />
              <path d="M16 61 28 50l14 11z" fill="#2c6a39" />
            </g>
          </g>
          <path d="M68 70 86.500 89" stroke="#1d1209" strokeWidth="9.500" strokeLinecap="round" />
          <path d="M68 70 86.500 89" stroke={u('grip')} strokeWidth="7" strokeLinecap="round" />
          <path d="M63.500 65.500 69 71" stroke={u('metal')} strokeWidth="6.500" />
          <circle cx="52" cy="54" r="19.500" fill={u('glass')} stroke="#5c626c" strokeWidth="5.200" />
          <circle cx="52" cy="54" r="19.500" fill="none" stroke={u('metal')} strokeWidth="3.200" />
          <path d="M39.500 46.500a15 15 0 0 1 12-7.500" fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="2.600" strokeLinecap="round" />
        </>
      )}
    </Thing>
  )
}

/** Weather: the sun, and a cloud in front of it. */
function SkyThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <Glow id={k('sun')} stops={['#fff7b8', '#ffd23c', '#f29a0c']} />
            <Fade id={k('cloud')} stops={['#ffffff', '#e9eef6', '#bcc8dc']} />
            <Fade id={k('shine')} stops={SHINE} />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={34} y={90} />
          <path d="M62 4v9M62 67v9M26 40h9M89 40h9M36.500 14.500l6.400 6.400M81.100 59.100l6.400 6.400M87.500 14.500l-6.400 6.400M42.900 59.100l-6.400 6.400" stroke="#f6a90f" strokeWidth="4.600" strokeLinecap="round" />
          <circle cx="62" cy="40" r="21" fill={u('sun')} stroke="#c97a06" strokeWidth="1.600" />
          <ellipse cx="57" cy="30" rx="11" ry="6" fill={u('shine')} />
          <path d="M27.500 84C16 84 7 76.500 7 67c0-8.300 6.500-15.200 15.200-16.700C24.600 42 32.200 36 41.200 36c8.300 0 15.400 5 18.400 12.200 1.800-0.600 3.700-0.900 5.700-0.900 10 0 18.200 8.200 18.200 18.300S75.300 84 65.300 84z" fill={u('cloud')} stroke="#7e8ba3" strokeWidth="1.600" strokeLinejoin="round" />
          <path d="M22 56c2.600-8 10-13.500 18.800-13.500 6 0 11.300 2.600 15 6.700" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
    </Thing>
  )
}

/** A folder, as that year's were: deeper blue, its tab at the left, its front lit along its head and faintly lined. One that is locked has a brass padlock at its corner. */
export function FolderThen({ locked = false }: { locked?: boolean }) {
  return (
    <Thing box="12 20 76 62" name="folder-icon">
      {(u, k) => (
        <>
          <defs>
            <Fade id={k('back')} stops={['#7fb0ec', '#4a82d0']} />
            <Fade id={k('front')} stops={['#b9d8fb', '#7fb2ee', '#5a93dc']} />
            <Fade id={k('brass')} stops={['#fdeeb0', '#d7a93f', '#8f6a1b']} />
            <pattern id={k('lines')} width="4" height="2.400" patternUnits="userSpaceOnUse">
              <rect width="4" height="1.200" fill="#fff" opacity="0.16" />
            </pattern>
          </defs>
          <path d="M16 29.500a4 4 0 0 1 4-4h17.500c2 0 3.200 0.900 4.300 2.300l1.800 2.300c0.900 1.100 1.900 1.700 3.600 1.700H80a4 4 0 0 1 4 4V50H16z" fill={u('back')} stroke="#2c5aa6" strokeWidth="1.200" strokeLinejoin="round" />
          <rect x="15" y="36.500" width="70" height="42" rx="3.400" fill={u('front')} stroke="#2c5aa6" strokeWidth="1.200" />
          <rect x="15.600" y="37.100" width="68.800" height="40.800" rx="2.900" fill={u('lines')} />
          <path d="M18.500 38.800h63" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.300" strokeLinecap="round" />
          {locked && (
            <g data-lock>
              <path d="M68.200 63.500v-3.700a5.300 5.300 0 0 1 10.600 0v3.700" fill="none" stroke="#6f7480" strokeWidth="2.600" />
              <path d="M68.200 63.500v-3.700a5.300 5.300 0 0 1 10.600 0v3.700" fill="none" stroke="#e3e6ec" strokeWidth="1.100" />
              <rect x="64.500" y="63" width="18" height="14" rx="2.400" fill={u('brass')} stroke="#674b11" strokeWidth="1.100" />
              <circle cx="73.500" cy="68.800" r="1.700" fill="#49320a" />
              <rect x="72.750" y="69.200" width="1.500" height="4" rx="0.500" fill="#49320a" />
            </g>
          )}
        </>
      )}
    </Thing>
  )
}

/** Trash: a basket of wire, which is where the Dock of that year ended (src/apps/Trash.tsx). */
export function TrashThen() {
  return (
    <Thing>
      {(u, k) => (
        <>
          <defs>
            <pattern id={k('mesh')} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="#e3e6ea" />
              <path d="M0 0H7M0 0V7" stroke="#6f7680" strokeWidth="1.500" />
            </pattern>
            <Fade
              id={k('round')}
              stops={[
                ['#000', 0.28],
                ['#fff', 0.25],
                ['#000', 0.32],
              ]}
              across
            />
            <GroundFill id={k('ground')} />
          </defs>
          <Ground fill={u('ground')} wide={28} y={93} />
          <path d="M21 27 78 27 71 89Q50 97 29 89Z" fill={u('mesh')} stroke="#4d535c" strokeWidth="2.500" strokeLinejoin="round" />
          <path d="M21 27 78 27 71 89Q50 97 29 89Z" fill={u('round')} />
          <ellipse cx="49.500" cy="27" rx="29.500" ry="7.500" fill="#eef0f3" stroke="#4d535c" strokeWidth="2.500" />
          <ellipse cx="49.500" cy="27.500" rx="23" ry="4.600" fill="#8d949e" />
        </>
      )}
    </Thing>
  )
}

/** What each window's icon is in 2002, where that year would have drawn it as another thing than today's tile. */
export const ICONS_2002: Partial<Record<AppId, () => ReactNode>> = {
  finder: PortfolioThen,
  messages: BubblesThen,
  notes: PadThen,
  terminal: MonitorThen,
  mail: LetterThen,
  workspace: ChairThen,
  store: FrameThen,
  books: BooksThen,
  myvip: CardThen,
  arcade: JoystickThen,
  spotify: JukeboxThen,
  investors: SealThen,
  preview: LoupeThen,
  weather: SkyThen,
}
