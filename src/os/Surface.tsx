import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react'
import { AboutApp } from '../apps/About'
import { ArcadeApp } from '../apps/Arcade'
import { FinderApp } from '../apps/Finder'
import { BooksApp } from '../apps/Books'
import { MailApp } from '../apps/Mail'
import { MyVipApp } from '../apps/MyVip'
import { MessagesApp } from '../apps/Messages'
import { ModRetroApp } from '../apps/ModRetro'
import { NotesApp } from '../apps/Notes'
import { PhotoBoothApp } from '../apps/PhotoBooth'
import { PreviewApp } from '../apps/Preview'
import { QuickTimeApp, showFilm } from '../apps/QuickTime'
import { SpotifyApp } from '../apps/Spotify'
import { StoreApp } from '../apps/Store'
import { TerminalApp } from '../apps/Terminal'
import { TrashApp } from '../apps/Trash'
import { UpdatesApp } from '../apps/Updates'
import { InvestorsApp } from '../apps/Investors'
import { PortalApp } from '../apps/Portal'
import { WallpapersApp } from '../apps/Wallpapers'
import { WorkspaceApp } from '../apps/Workspace'
import { WeatherApp } from '../apps/Weather'
import { YouTubeApp } from '../apps/YouTube'
import { docsOf, account, askLogIn, unlocked } from './account'
import { APPS, APP_IDS, type AppId } from './apps'
import { Boundary } from './Boundary'
import { Dock } from './Dock'
import { dockPoint } from './dom'
import { focusFirst } from './focus'
import { held } from './held'
import { dockable, dropOnDesk, layout, toDock, type Spot } from './layout'
import { AppIcon, FolderIcon, OnePagerIcon } from './icons'
import { MenuBar } from './MenuBar'
import { Notifications } from './Notifications'
import { openOnePager } from './papers'
import { ArtWidget } from './ArtWidget'
import { era, nameThen } from './era'
import { EraReboot } from './EraReboot'
import { SanFrancisco } from './SanFrancisco'
import { saver } from './saver'
import { ScreenSaver } from './ScreenSaver'
import { useStore } from './store'
import { setTitle } from './title'
import { activeApp, deskHolds, deskPlaces, deskRows, focusWindow, openApp, tileRect, wm } from './wm'
import { WindowFrame } from './WindowFrame'

// Everything on the desktop but its wallpaper: the menu bar, the things left
// out on the desk, the windows, the Dock, and the screen saver over them. It
// is loaded on its own, so a phone never downloads it.

const WINDOWS: Record<AppId, () => JSX.Element> = {
  finder: FinderApp,
  messages: MessagesApp,
  notes: NotesApp,
  terminal: TerminalApp,
  about: AboutApp,
  wallpapers: WallpapersApp,
  updates: UpdatesApp,
  store: StoreApp,
  books: BooksApp,
  myvip: MyVipApp,
  preview: PreviewApp,
  mail: MailApp,
  quicktime: QuickTimeApp,
  photobooth: PhotoBoothApp,
  spotify: SpotifyApp,
  youtube: YouTubeApp,
  weather: WeatherApp,
  workspace: WorkspaceApp,
  investors: InvestorsApp,
  portal: PortalApp,
  arcade: ArcadeApp,
  trash: TrashApp,
  modretro: ModRetroApp,
}

interface DeskItem {
  id: string
  name: string
  /** What it is, after its name, for assistive tech. */
  says: string
  icon: JSX.Element
  /** A line under it while it is picked: what it is, where its icon alone does not say. */
  tip?: string
  open: () => void
}

/** What is left out on the desk, down its right-hand side, in this order (design/v1/DESIGN.md, section 3, and
 * Dom's of 27 Nov): Updates, Accredited Investors Only, Investor Portal, Portfolio, the one-pager, Wallpapers,
 * QuickTime Player, Photo Booth, Spotify, YouTube, ModRetro. The Updates folder is first: it is always there, with a lock
 * for anyone who is not one of Shrug's LPs. What is for investors is next to it: the app that asks to become
 * one, and a folder with nothing in it yet. Portfolio is a folder here as well as an icon in the Dock (Niv, 27
 * Nov: it had been taken off the desk when it went into the Dock). (One whose app has nothing real in it yet
 * is left off the live site: os/held.ts.) */
/** What the desk has besides those six, where it is not left out for now (held.ts). */
const ALSO_ON_DESK = ['quicktime', 'photobooth', 'spotify', 'youtube', 'modretro'] as const
/** How many icons that makes. The window manager is told at once: a window can open before the desk is drawn. */
const ON_DESK = 6 + ALSO_ON_DESK.filter((id) => !held(id)).length
deskHolds(ON_DESK)

function useDesk(): DeskItem[] {
  const then = useStore(era, (e) => e.is === '2002')
  const who = useStore(account, (s) => (s.status === 'member' ? (s.roles.includes('LP') ? 'lp' : 'member') : s.status === 'checking' ? 'checking' : 'nobody'))
  const onDesk = useStore(layout, (s) => s.desk)
  const locked = who !== 'lp'
  /** Whether there is anything in the folder that someone who is not an LP may read (an update for everyone). */
  const some = useStore(account, (s) => docsOf(s).some((doc) => doc.state === 'open'))
  const files: Record<string, DeskItem> = {
    updates: {
      id: 'updates',
      name: 'Updates',
      says: locked ? 'desktop icon, locked' : 'desktop icon',
      icon: <FolderIcon locked={locked} kind="documents" />,
      tip: who === 'lp' ? undefined : some ? 'Some updates are for Shrug’s LPs only.' : who === 'member' ? 'For Shrug’s LPs.' : 'For Shrug’s LPs. Log in to open.',
      open: () => {
        // With nothing in it that anyone may read, and nobody logged in: the folder lets down Log In, which
        // says what it was opened for. Otherwise the window opens: what is theirs to read, and what is locked
        if (account.get().status !== 'member' && !docsOf(account.get()).length) return askLogIn('updates')
        openApp('updates', dockPoint('updates'))
        focusWindow('updates')
      },
    },
    // Accredited Investors Only: its name takes two lines under its icon, and is kept to two (the last two
    // words are held together: left to itself it is set on three, and its place in the line is a line taller)
    investors: { id: 'investors', name: 'Accredited Investors\u00a0Only', says: 'desktop icon', icon: <AppIcon id="investors" />, open: () => launch('investors') },
    // A folder with nothing in it yet (Dom, 27 Nov)
    portal: {
      id: 'portal',
      name: 'Investor Portal',
      says: 'desktop icon',
      icon: <FolderIcon />,
      open: () => {
        openApp('portal', dockPoint('portal'))
        focusWindow('portal')
      },
    },
    // The portfolio, as a folder: the window the Dock's own icon opens, out of this one
    portfolio: {
      id: 'portfolio',
      name: 'Portfolio',
      says: 'desktop icon',
      // (in 2002 it is the disk, which stood at the top right of every desk of that system and opened the Finder)
      icon: <FolderIcon kind="disk" />,
      open: () => {
        const icon = document.querySelector<HTMLElement>('[data-desk="portfolio"] .desk__icon')?.getBoundingClientRect()
        openApp('finder', icon ? { x: icon.left + icon.width / 2, y: icon.top + icon.height / 2 } : dockPoint('finder'))
        focusWindow('finder')
      },
    },
    // A file: it opens in Preview (it was a link to a page elsewhere)
    'one-pager': { id: 'one-pager', name: 'One-pager', says: 'desktop icon', icon: <OnePagerIcon />, open: openOnePager },
    wallpapers: {
      id: 'wallpapers',
      name: 'Wallpapers',
      says: 'desktop icon',
      icon: <FolderIcon kind="pictures" />,
      open: () => {
        // It has no icon in the Dock to open out of: it opens out of its own, here on the desk (dockPoint)
        openApp('wallpapers', dockPoint('wallpapers'))
        focusWindow('wallpapers')
      },
    },
    // QuickTime Player, under its own icon: it opens on the first film. (On the desk it is "QuickTime": the
    // icons' line is spaced for names of one line, and the longer one takes two)
    quicktime: { id: 'quicktime', name: 'QuickTime', says: 'desktop icon', icon: <AppIcon id="quicktime" />, open: () => (showFilm(), launch('quicktime')) },
  }
  // What is out on the desk, in the order the layout has it (os/layout.ts): the files and folders it comes
  // with, the apps that live there, and any app that has been dragged out of the Dock
  // In 2002 (Change Era) the desk has what that year had. YouTube was three years off: it is not there
  // (nor is ModRetro, which is today's alone).
  // Nor was there a Photo Booth: in its place is the game (Arcade), which is on that year's desk alone.
  if (then) files.photobooth = { id: 'photobooth', name: 'Arcade', says: 'desktop icon', icon: <AppIcon id="arcade" />, open: () => (openApp('arcade', dockPoint('photobooth')), focusWindow('arcade')) }
  return onDesk
    .filter((id) => !ALSO_ON_DESK.includes(id as (typeof ALSO_ON_DESK)[number]) || !held(id as AppId))
    .filter((id) => !(then && (id === 'youtube' || id === 'modretro' || id === 'wallpapers')))
    .map((id) => files[id] ?? (id in APPS ? { id, name: nameThen(id, APPS[id as AppId].name, then), says: 'desktop icon', icon: <AppIcon id={id as AppId} />, open: () => launch(id as AppId) } : null))
    .filter((item): item is DeskItem => !!item)
}

/** Opens an app out of its icon on the desk, and to the front. */
function launch(id: AppId) {
  openApp(id, dockPoint(id))
  focusWindow(id)
}

function DeskIcons() {
  const [picked, setPicked] = useState<string | null>(null)
  const items = useDesk()
  // An LP who has just logged in is shown their folder: it is picked, as the note beside it says it is open
  const opened = useStore(unlocked, (s) => s?.at ?? 0)
  useEffect(() => {
    if (opened) setPicked('updates')
  }, [opened])
  /** What last pressed an icon, whether that icon was already picked when it did, and whether the press became a drag. */
  const press = useRef({ pointer: '', again: false, dragged: false })
  const spots = useStore(layout, (s) => s.at)
  useEffect(() => {
    if (!picked) return
    const away = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.desk__item')) setPicked(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [picked])
  // Those with no place of their own are in the line down the right; one that has been dragged is where it was put
  const lined = items.filter((item) => !spots[item.id])
  const placed = items.filter((item) => spots[item.id])
  // How many of them to a line: all of them where the desk is tall enough, and otherwise shared evenly
  // among as many lines as it takes at their one size (wm.ts)
  const tall = useStore(wm, (s) => s.viewport.h)
  const rows = deskRows(lined.length, tall)
  const places = deskPlaces(lined.length, rows)
  // How wide the line of icons is, all told, for what lands beside it (a notification): one line of them, or
  // two on a screen too short for one (styles/os.css)
  const desk = useRef<HTMLUListElement>(null)
  useLayoutEffect(() => {
    const el = desk.current
    const os = el?.closest<HTMLElement>('.os')
    if (!el || !os) return
    const measure = () => {
      const rects = [...el.querySelectorAll('.desk__item')].map((item) => item.getBoundingClientRect())
      os.style.setProperty('--desk-wide', rects.length ? `${Math.round(Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left)))}px` : '0px')
    }
    measure()
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('resize', measure)
      os.style.removeProperty('--desk-wide')
    }
  }, [lined.length, tall])

  /** A drag: the icon follows the pointer, and is left where it is let go: on the desk, or, for an app, in the Dock. */
  const drag = (e: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (e.pointerType === 'touch' || e.button !== 0) return
    const el = e.currentTarget
    const from = { x: e.clientX, y: e.clientY }
    const was = el.getBoundingClientRect()
    const shelf = () => document.querySelector<HTMLElement>('.dock__shelf')
    const overDock = (ev: PointerEvent) => {
      const r = shelf()?.getBoundingClientRect()
      return !!r && dockable(id) && ev.clientX >= r.left - 12 && ev.clientX <= r.right + 12 && ev.clientY >= r.top - 14
    }
    let moved = false
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - from.x
      const dy = ev.clientY - from.y
      if (!moved && Math.hypot(dx, dy) < 5) return
      if (!moved) {
        moved = true
        press.current.dragged = true
        el.setAttribute('data-dragging', '')
        document.documentElement.setAttribute('data-wm-busy', '')
      }
      el.style.transform = `translate(${dx}px, ${dy}px)`
      shelf()?.toggleAttribute('data-drop', overDock(ev))
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!moved) return
      el.style.transform = ''
      el.removeAttribute('data-dragging')
      document.documentElement.removeAttribute('data-wm-busy')
      shelf()?.removeAttribute('data-drop')
      if (ev.type === 'pointercancel') return
      if (overDock(ev)) {
        // Into the Dock, before whichever of its icons is to the right of where it was dropped
        const before = [...(shelf()?.querySelectorAll<HTMLElement>('[data-dock-item]:not([data-guest])') ?? [])].filter((icon) => icon.getBoundingClientRect().left + icon.getBoundingClientRect().width / 2 < ev.clientX).length
        return toDock(id as AppId, before)
      }
      // On the desk, where it was let go: kept on the screen, under the menu bar and over the Dock
      const dockTop = shelf()?.getBoundingClientRect().top ?? window.innerHeight - 96
      const left = Math.max(8, Math.min(window.innerWidth - was.width - 8, was.left + ev.clientX - from.x))
      const top = Math.max(34, Math.min(dockTop - was.height - 8, was.top + ev.clientY - from.y))
      // (or, let go of over the line of icons down the right, into the line there)
      dropOnDesk(id, { r: Math.round(window.innerWidth - left - was.width), t: Math.round(top) }, was.width, was.height)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const icon = (item: DeskItem, spot?: Spot, at?: { line: number; row: number }) => (
    <li key={item.id} className="desk__cell" style={spot ? { right: Math.max(8, spot.r), top: Math.max(34, spot.t) } : at ? { gridColumn: at.line, gridRow: at.row } : undefined}>
      <button
        type="button"
        className="desk__item"
        data-desk={item.id}
        data-placed={spot ? '' : undefined}
        data-picked={picked === item.id || undefined}
        aria-label={`${item.name}, ${item.says}`}
        aria-describedby={item.tip ? `desk-tip-${item.id}` : undefined}
        onPointerDown={(e) => {
          press.current = { pointer: e.pointerType, again: picked === item.id, dragged: false }
          if (e.pointerType === 'mouse') setPicked(item.id)
          drag(e, item.id)
        }}
        onClick={(e) => {
          // (a press that became a drag has put the icon somewhere: it opens nothing)
          if (press.current.dragged) return
          // A mouse picks an icon with one click and opens it with the
          // next, however long after (a double-click is the two together);
          // a finger or the keyboard (a click with no count) opens at once
          const { pointer, again } = press.current
          if (pointer !== 'mouse' || e.detail === 0 || again) item.open()
        }}
      >
        <span className="desk__icon">{item.icon}</span>
        <span className="desk__name">{item.name}</span>
      </button>
      {item.tip && (
        <span className="desk__tip" id={`desk-tip-${item.id}`} role="tooltip">
          {item.tip}
        </span>
      )}
    </li>
  )
  return (
    <>
      <ul ref={desk} className="desk" aria-label="On the desktop" style={{ '--desk-n': Math.max(1, lined.length), '--desk-rows': rows } as CSSProperties}>
        {/* (each in its line and its place down it, the lines as even as can be: wm.ts, deskPlaces) */}
        {lined.map((item, i) => icon(item, undefined, places[i]))}
      </ul>
      {placed.length > 0 && (
        <ul className="desk-free" aria-label="On the desktop, where you put them">
          {placed.map((item) => icon(item, spots[item.id]))}
        </ul>
      )}
    </>
  )
}

/** Said once, beside the desk's icons, when an LP has just logged in: their folder is open to them. It goes by itself. */
function Unlocked() {
  const note = useStore(unlocked, (s) => s)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => unlocked.set(null), 6500)
    return () => clearTimeout(timer)
  }, [note])
  if (!note) return null
  const count = ['No documents', 'One document', 'Two documents', 'Three documents', 'Four documents', 'Five documents'][note.docs] ?? `${note.docs} documents`
  return (
    <button type="button" className="desk-note" onClick={() => (unlocked.set(null), openApp('updates', dockPoint('updates')), focusWindow('updates'))}>
      <span className="desk-note__icon">
        <FolderIcon />
      </span>
      <span role="status">
        <b>Updates is unlocked</b>
        {note.docs ? `${count} written for your funds.` : 'Documents written for your funds will appear here.'}
      </span>
    </button>
  )
}

/** The outline a dragged window will take if let go against this edge. It
 * sits just under the window being dragged, over the others. */
function TilePreview() {
  const preview = useStore(wm, (s) => s.preview)
  const viewport = useStore(wm, (s) => s.viewport)
  const front = useStore(wm, (s) => s.order.length)
  const [last, setLast] = useState(preview)
  useEffect(() => {
    if (preview) setLast(preview)
  }, [preview])
  const tile = preview ?? last
  const r = tile ? tileRect(tile, viewport, false) : null
  return <div className="tile-preview" data-show={preview ? '' : undefined} style={r ? { left: r.x, top: r.y, width: r.w, height: r.h, zIndex: 9 + front } : undefined} aria-hidden />
}

/** F6 steps between the three places a keyboard works in: the menu bar, the window in front, the Dock.
 * Shift goes the other way. Without it, Tab has to walk every control of every open window to get from
 * one to the next. */
function stepRegion(back: boolean) {
  const front = document.querySelector<HTMLElement>('.wf[data-active]')
  const stops = [document.querySelector('.menubar [data-menu-title]'), front ? (front.querySelector('[data-autofocus]') ?? front) : null, document.querySelector('.dock [data-dock-item]')]
  const held = document.activeElement
  const at = held?.closest('.menubar') ? 0 : held?.closest('.wf') ? 1 : held?.closest('.dock') ? 2 : back ? 0 : -1
  focusFirst(...[1, 2, 3].map((n) => stops[(((at + (back ? -n : n)) % 3) + 3) % 3]))
}

/** Select All takes in the window in front and no more: not the windows behind it, the Dock's names or the desk's. */
function selectFront() {
  const content = document.querySelector('.wf[data-active] .wf__content')
  const selection = window.getSelection()
  if (!content || !selection) return
  const range = document.createRange()
  range.selectNodeContents(content)
  selection.removeAllRanges()
  selection.addRange(range)
}

/** The desktop's surface. */
export default function Surface() {
  const year = useStore(era, (e) => e.is)
  const saving = useStore(saver, (s) => s.on)
  const front = useStore(wm, activeApp)

  // The page's title names the window in front; the bare desk and the screen saver are the site's own
  useEffect(() => setTitle(!saving && front ? APPS[front].name : null), [front, saving])
  useEffect(() => () => setTitle(), [])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (saver.get().on) return
      if (e.key === 'F6' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        stepRegion(e.shiftKey)
      } else if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'a') {
        // A field selects its own words, as ever
        if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable="true"]')) return
        e.preventDefault()
        selectFront()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  // On a tablet the keyboard can leave the page nudged up after it has gone:
  // once no field has the caret, the page is put back
  useEffect(() => {
    if (!window.matchMedia('(any-pointer: coarse)').matches) return
    const field = (el: unknown) => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
    let timer: ReturnType<typeof setTimeout>
    const left = (e: FocusEvent) => {
      if (!field(e.target)) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (!field(document.activeElement) && (window.scrollX || window.scrollY)) window.scrollTo(0, 0)
      }, 80)
    }
    window.addEventListener('focusout', left)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focusout', left)
    }
  }, [])

  return (
    <>
      {/* Under the screen saver the desk is out of reach: of a pointer, of the keyboard and of a screen reader alike */}
      <div className="os__desk" {...(saving ? ({ inert: '' } as object) : null)}>
        <MenuBar />
        <main className="os__windows">
          <DeskIcons />
          <Unlocked />
          <SanFrancisco />
          {/* (the art's widget is today's alone: 2002's desk has the one note on it. Dom, 30 Nov: "Let's remove
              the widget for the ArtStore") */}
          {year !== '2002' && <ArtWidget />}
          {/* In 2002 the desk has one more thing on it: a script that should not be opened (os/EraReboot.tsx) */}
          {year === '2002' && <EraReboot />}
          <TilePreview />
          {APP_IDS.map((id) => {
            const Body = WINDOWS[id]
            return (
              <WindowFrame key={id} id={id}>
                {/* A window that fails says so, and the rest of the desktop carries on */}
                <Boundary
                  fallback={(retry) => (
                    <div className="window-failed" role="alert">
                      <p>This window ran into a problem.</p>
                      <button type="button" className="window-failed__retry" onClick={retry}>
                        Try Again
                      </button>
                    </div>
                  )}
                >
                  <Body />
                </Boundary>
              </WindowFrame>
            )
          })}
        </main>
        <Notifications />
        <Dock />
      </div>
      <ScreenSaver />
    </>
  )
}
