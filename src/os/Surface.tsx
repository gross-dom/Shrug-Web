import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { AboutApp } from '../apps/About'
import { ProfileApp } from '../apps/Profile'
import { AppsPanel } from '../apps/Apps'
import { ArcadeApp } from '../apps/Arcade'
import { BenchApp } from '../apps/Bench'
import { DashboardApp } from '../apps/Dashboard'
import { SettingsApp } from '../apps/Settings'
import { WriteApp } from '../apps/Essays'
import { HallOfFameApp } from '../apps/HallOfFame'
import { NotepadApp } from '../apps/Notepad'
import { FinderApp, FolderApp } from '../apps/Finder'
import { BooksApp } from '../apps/Books'
import { MailApp } from '../apps/Mail'
import { MyVipApp } from '../apps/MyVip'
import { MessagesApp } from '../apps/Messages'
import { ModRetroApp } from '../apps/ModRetro'
import { NotesApp } from '../apps/Notes'
import { PhotoBoothApp } from '../apps/PhotoBooth'
import { PreviewApp } from '../apps/Preview'
import { QuickTimeApp } from '../apps/QuickTime'
import { SpotifyApp } from '../apps/Spotify'
import { StoreApp } from '../apps/Store'
import { TerminalApp } from '../apps/Terminal'
import { TrashApp } from '../apps/Trash'
import { UpdatesApp } from '../apps/Updates'
import { InvestorsApp } from '../apps/Investors'
import { PortalApp } from '../apps/Portal'
import { RoomApp } from '../apps/Room'
import { WallpapersApp } from '../apps/Wallpapers'
import { WorkspaceApp } from '../apps/Workspace'
import { WeatherApp } from '../apps/Weather'
import { YouTubeApp } from '../apps/YouTube'
import { NetflixApp } from '../apps/Netflix'
import { FigmaApp } from '../apps/Figma'
import { account, isTeam, unlocked } from './account'
import { APPS, APP_IDS, type AppId } from './apps'
import { Boundary } from './Boundary'
import { Dock } from './Dock'
import { dockPoint } from './dom'
import { focusFirst } from './focus'
import { held } from './held'
import { hidden, inSight, settings, tucked } from './settings'
import { carrying, pickUp, type Carry } from './carry'
import { DeskMenu, type DeskChoice } from './DeskMenu'
import { deskMenu, makeFolder, naming } from './desk-things'
import { showFolderIn } from './folder-window'
import { useRoomFolder } from './room-folder'
import { deleteFolder, deskOf, dockable, dropOnDesk, freeSpots, isFolder, layout, middleSpots, organiseDesk, renameFolder, toDock, type Spot } from './layout'
import { AppIcon, FolderIcon, MadeIcon, OnePagerIcon } from './icons'
import { MadeApp } from '../apps/Made'
import { deskIdOf, isMade, madeApps, madeAsk, madeAt, madeSheet, shownMade, useShownMade } from './made'
import { MadeAsk, MadeSheet } from './MadeSheet'
import { anyUnsaved, deskSaid, saveFromDesk } from './saving'
import { looks } from './looks'
import { MenuBar } from './MenuBar'
import { Notifications } from './Notifications'
import { openOnePager } from './papers'
import { ArtWidget } from './ArtWidget'
import { era, nameThen } from './era'
import { EraReboot } from './EraReboot'
import { SanFrancisco } from './SanFrancisco'
import { saver } from './saver'
import { ScreenSaver } from './ScreenSaver'
import { content, rev } from './content'
import { createStore, useStore } from './store'
import { setTitle } from './title'
import { activeApp, BENCH, DESK_ICONS, leftPlaces, UP_THE_LEFT, deskHolds, deskPlaces, deskRows, deskTall, focusWindow, openApp, tileRect, turnedAway, wm } from './wm'
import { warmStore } from './warm'
import { CartBadge } from './CartBadge'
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
  profile: ProfileApp,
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
  netflix: NetflixApp,
  figma: FigmaApp,
  weather: WeatherApp,
  workspace: WorkspaceApp,
  investors: InvestorsApp,
  portal: PortalApp,
  room: () => <RoomApp />,
  arcade: ArcadeApp,
  trash: TrashApp,
  modretro: ModRetroApp,
  bench: BenchApp,
  // (Apps is a panel over the desk, drawn once below, and has no window to draw here)
  apps: () => <></>,
  notepad: NotepadApp,
  write: WriteApp,
  halloffame: HallOfFameApp,
  dashboard: DashboardApp,
  admin: SettingsApp,
  folder: () => <FolderApp />,
  made: () => <MadeApp />,
}

interface DeskItem {
  id: string
  /** What the page says it is (`data-desk`), where that is not its id. */
  shown?: string
  name: string
  /** What it is, after its name, for assistive tech. */
  says: string
  icon: JSX.Element
  /** A line under it while it is picked: what it is, where its icon alone does not say. */
  tip?: string
  open: () => void
}

/** What is left out on the desk, down its right-hand side, in this order (design/v1/DESIGN.md, section 3, and
 * Dom's of 27 and 30 Nov): Accredited Investors Only, Portfolio, Wallpapers, Photo Booth, Song, YouTube, Netflix (3 Dec),
 * ModRetro, Hall of Fame. (The one-pager, Notepad and Write were in the line too until 2 Dec: they are in Apps.) Portfolio is a folder here as well as an icon in the Dock (Niv, 27
 * Nov: it had been taken off the desk when it went into the Dock). (One whose app has nothing real in it yet
 * is left off the live site: os/held.ts.) And by itself at the desk's bottom right, Apps (Dom, 1 Dec; the Bench
 * folder stood there from 30 Nov, and in 2002 still does): Updates, Investor Portal, QuickTime Player and Weather
 * are in it, and not out on the desk any more. */
/** What the desk has besides those three, where it is not left out for now (held.ts). */
// (Notepad and Write are in Apps, and not out on the desk: Dom, 2 Dec. Nor Song, since that evening; 2002's desk
// still has its Jukebox, which is why it is here)
const ALSO_ON_DESK = ['photobooth', 'spotify', 'youtube', 'netflix', 'figma', 'modretro', 'halloffame'] as const
/** How many icons that makes down the right (Apps, in the corner, is not among them, nor the three that stand over it
 * up the left: wm.ts, UP_THE_LEFT). The window manager is told at once: a window can open before the desk is drawn. */
// (Accredited Investors Only, Portfolio and Wallpapers, and YouTube: the one-pager is in Apps since 2 Dec, Song since
// that evening, and ModRetro, Photo Booth and Hall of Fame stand up the left)
// (and Netflix, beside YouTube: Dom, 3 Dec)
// (and Write, at its foot: Dom, 7 Dec)
// (and Figma, after Netflix: Dom, 8 Dec)
const ON_DESK = 4 + (['youtube', 'netflix', 'figma'] as const).filter((id) => !held(id)).length
deskHolds(ON_DESK)

/** An app's window, begun again whenever a list it is drawn from has been drawn anew (os/content.ts, `rev`):
 * what Shrug's team sets in Settings is written over an app's own data, and the app reads it as it opens. */
function Drawn({ id, Body }: { id: AppId; Body: () => JSX.Element }) {
  const times = useStore(rev, (r) => r[id] ?? 0)
  return <Body key={times} />
}

function useDesk(): DeskItem[] {
  const then = useStore(era, (e) => e.is === '2002')
  // (what is in Apps is not on today's desk; 2002's has the one-pager where it was: os/layout.ts, deskOf)
  const kept = useStore(layout, (s) => s.desk)
  const folders = useStore(layout, (s) => s.folders)
  // (nor what Shrug's team has moved into Apps, in Settings; and what they have moved out of it is: os/layout.ts)
  const inApps = useStore(tucked, (line) => line)
  const keptDock = useStore(layout, (s) => s.dock)
  const onDesk = useMemo(() => deskOf(kept, then, inApps, [...keptDock, ...folders.flatMap((folder) => folder.items)]), [kept, then, inApps, keptDock, folders])
  // (what Settings has put out of the sight of whoever is here is not on their desk: os/settings.ts. The disk that
  // opens Portfolio is Portfolio's icon here)
  const out = useStore(hidden, (line) => line)
  const own = useRoomFolder()
  const madeNow = useStore(madeApps, (list) => list)
  // (and drawn again when an app's name or icon is set in Settings: os/looks.ts)
  useStore(looks, (s) => s)
  const files: Record<string, DeskItem> = {
    // At the desk's bottom right: Apps, a panel with a field to search and the apps that are not out on the desk
    // (apps/Apps.tsx; Dom, 1 Dec). It stands where the Bench folder stood. In 2002, where design is paused, the
    // Bench folder still does, as it was drawn: a folder, with four things in its window (apps/Bench.tsx), and
    // the page says `bench` of it there (`shown`), as it did
    apps: then
      ? { id: 'apps', shown: 'bench', name: 'Bench', says: 'desktop icon', icon: <FolderIcon />, open: () => launch('bench') }
      : { id: 'apps', name: APPS.apps.name, says: 'desktop icon', icon: <AppIcon id="apps" />, open: () => launch('apps') },
    // Accredited Investors Only: its name takes two lines under its icon, and is kept to two (the last two
    // words are held together: left to itself it is set on three, and its place in the line is a line taller)
    investors: { id: 'investors', name: 'Accredited Investors\u00a0Only', says: 'desktop icon', icon: <AppIcon id="investors" />, open: () => launch('investors') },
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
  }
  // (Wallpapers was a folder here until 8 Dec: it is an app now, drawn with its own icon as any app on the desk is)
  // What is out on the desk, in the order the layout has it (os/layout.ts): the files and folders it comes
  // with, the apps that live there, and any app that has been dragged out of the Dock
  // In 2002 (Change Era) the desk has what that year had. YouTube was three years off: it is not there
  // (nor are ModRetro, Hall of Fame, Notepad and Write, which are today's alone).
  // Nor was there a Photo Booth: in its place is the game (Arcade), which is on that year's desk alone.
  if (then) files.photobooth = { id: 'photobooth', name: 'Arcade', says: 'desktop icon', icon: <AppIcon id="arcade" />, open: () => (openApp('arcade', dockPoint('photobooth')), focusWindow('arcade')) }
  // The folders made on the desk (Dom, 2 Dec, evening), each a folder under its name, opening in a window in the design
  // of Portfolio's (Dom, 3 Dec: apps/Finder.tsx, FolderApp), in front. Today's alone: 2002's desk, where design is
  // paused, has none
  for (const folder of folders) files[folder.id] = { id: folder.id, name: folder.name, says: 'folder', icon: <FolderIcon />, open: () => (showFolderIn(folder.id), launch('folder')) }
  // Someone's own folder in the dataroom (os/room-folder.ts), under the name Shrug's team gave it: on the desk
  // where they have one, at the end of the line until they put it somewhere of their own. Today's alone
  if (own && !then) files.room = { id: 'room', name: own.folder.name, says: 'folder', icon: <FolderIcon />, open: () => launch('room') }
  // The apps made on the desk with Create App (os/made.ts), each its picture under its name, opening as a note in a window
  // after Notes' (apps/Made.tsx). Where one has not been put anywhere it stands in the middle of the desk (DeskIcons).
  // Today's alone
  const made = then ? [] : madeNow
  for (const app of made) files[deskIdOf(app.id)] = { id: deskIdOf(app.id), name: app.name, says: 'desktop icon', icon: <MadeIcon src={app.icon} />, open: () => (shownMade.set(app.id), launch('made')) }
  return [...onDesk.filter((id) => id !== 'room'), ...(own && !then ? ['room'] : []), ...made.map((app) => deskIdOf(app.id)).filter((id) => !onDesk.includes(id))]
    .filter((id) => !(then && isFolder(id)))
    .filter((id) => !ALSO_ON_DESK.includes(id as (typeof ALSO_ON_DESK)[number]) || !held(id as AppId))
    .filter((id) => inSight(id === 'portfolio' ? 'finder' : id, out))
    .filter((id) => !(then && (id === 'youtube' || id === 'netflix' || id === 'figma' || id === 'modretro' || id === 'wallpapers' || id === 'halloffame' || id === 'notepad' || id === 'write')))
    .map((id) => files[id] ?? (id in APPS ? { id, name: nameThen(id, APPS[id as AppId].name, then), says: 'desktop icon', icon: <AppIcon id={id as AppId} />, open: () => launch(id as AppId) } : null))
    .filter((item): item is DeskItem => !!item)
}

/** Opens an app out of its icon on the desk, and to the front. */
function launch(id: AppId) {
  openApp(id, dockPoint(id))
  focusWindow(id)
}

// One of Shrug's team has moved an app into Apps or out of it by hand, on the desk (os/carry.ts, apps/Apps.tsx):
// it is theirs alone until it is saved, and Settings is where that is. It is said once, in the corner where a
// notification lands (Moved, below), and Settings is not opened for it (Dom, 8 Dec: "If I drag something out of the
// Apps folder it shouldn't force load settings"; it came to the front by itself until then). Pressed, the note opens it
/** The app last moved into Apps or out of it on the desk, and where to, while it is said. */
const moved = createStore<{ app: AppId; to: 'desk' | 'apps'; at: number } | null>(null)
if (typeof window !== 'undefined')
  window.addEventListener('shrug:moved', (e) => {
    const said = (e as CustomEvent<{ app?: string; to?: string }>).detail
    if (said?.app && said.app in APPS) moved.set({ app: said.app as AppId, to: said.to === 'apps' ? 'apps' : 'desk', at: Date.now() })
  })

function DeskIcons() {
  const [picked, setPicked] = useState<string | null>(null)
  const then = useStore(era, (e) => e.is === '2002')
  const named = useStore(naming, (s) => s)
  const menu = useStore(deskMenu, (s) => s)
  // (Shrug's team's own: Create App, Save, and an app made on the desk's Edit App and Delete App)
  const team = useStore(account, isTeam)
  const changedSees = useStore(settings, () => anyUnsaved())
  const changedLists = useStore(content, () => anyUnsaved())
  const changed = changedSees || changedLists
  // A right click on the bare desk (its wallpaper, or the ground the icons stand on) lets the desk's menu down, with New
  // Folder in it, as a Mac's does. Today's alone
  useEffect(() => {
    if (then) return
    const asked = (e: MouseEvent) => {
      const at = e.target as HTMLElement | null
      if (!at?.matches?.('.os__wallpaper, .os__windows, .desk, .desk-free')) return
      e.preventDefault()
      deskMenu.set({ x: e.clientX, y: e.clientY, on: null })
    }
    document.addEventListener('contextmenu', asked)
    return () => document.removeEventListener('contextmenu', asked)
  }, [then])
  const items = useDesk()
  // An LP who has just logged in is shown their folder: it is picked, as the note beside it says it is open
  const opened = useStore(unlocked, (s) => s?.at ?? 0)
  useEffect(() => {
    if (opened) setPicked('apps')
  }, [opened])
  /** What last pressed an icon, whether that icon was already picked when it did, and whether the press became a drag. */
  const press = useRef({ pointer: '', again: false, dragged: false })
  const keptAt = useStore(layout, (s) => s.at)
  const settled = useStore(layout, (s) => !!s.settled)
  // How many of them to a line: all of them where the desk is tall enough, and otherwise shared evenly
  // among as many lines as it takes at their one size (wm.ts)
  const tall = useStore(wm, (s) => s.viewport.h)
  const wide = useStore(wm, (s) => s.viewport.w)
  // Where each has been put (os/layout.ts). Once anything on today's desk has been moved, every icon there has a place of
  // its own (Dom, 8 Dec: "just let people move apps to wherever they want"), and what has come onto it since and has
  // none yet is in the first place down the right that nothing is on, until anything is moved again and it is given
  // that place for good. 2002's desk, where design is paused, lays its line out as it did: it goes by the places icons
  // were dragged to, and not by those they were only given where they stood
  let spots: Record<string, Spot> = then ? Object.fromEntries(Object.entries(keptAt).filter(([, spot]) => !spot.kept)) : keptAt
  // (an app made on the desk that has not been put anywhere stands in the middle of it, beside any others: os/made.ts)
  const middle = then ? [] : items.filter((item) => isMade(item.id) && !spots[item.id]).map((item) => item.id)
  if (middle.length) spots = { ...spots, ...middleSpots(middle, { w: wide, h: tall }) }
  if (settled && !then) {
    const missing = items.filter((item) => !spots[item.id]).map((item) => item.id)
    // (how tall each is drawn, a name on two lines being taller, is how it is drawn now)
    const tallOf = (id: string) => (typeof document === 'undefined' ? 0 : document.querySelector(`[data-desk="${id}"]`)?.getBoundingClientRect().height) || DESK_ICONS.pitch - DESK_ICONS.gap
    const taken = items.flatMap((item) => (spots[item.id] ? [{ spot: spots[item.id]!, tall: tallOf(item.id) }] : []))
    if (missing.length) spots = { ...spots, ...freeSpots(missing, taken, { w: wide, h: tall }) }
  }
  useEffect(() => {
    if (!picked) return
    const away = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.desk__item')) setPicked(null)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [picked])
  // Those with no place of their own are in the line down the right; one that has been dragged is where it was
  // put. Apps is neither until it is dragged: it stands by itself in the desk's bottom left corner (Dom, 2 Dec: "Can
  // you put the Apps app in the other bottom corner?"; it stood at the bottom right, where the Bench folder did, from
  // 30 Nov). 2002's Bench folder is still at the bottom right. Where it stands is the stylesheet's (styles/os.css,
  // .desk-free [data-corner]), so a layout kept before has it in its new corner, unless it was dragged somewhere
  // of its own, which is kept
  // ModRetro, Photo Booth and Hall of Fame, where they have no place of their own, stand up the left over Apps (Dom, 2 Dec,
  // evening: "Please move ModRetro, Photo Booth, Hall of Fame to the left side of the screen, vertically above the Apps
  // icon"; wm.ts, UP_THE_LEFT and leftPlaces). Today's alone: 2002's game, where Photo Booth is, stays in the line
  const upLeft = (id: string) => !then && (UP_THE_LEFT as readonly string[]).includes(id)
  const column = UP_THE_LEFT.flatMap((id) => items.filter((item) => item.id === id && !spots[item.id] && upLeft(item.id)))
  const lined = items.filter((item) => !spots[item.id] && item.id !== 'apps' && !upLeft(item.id))
  const placed = items.filter((item) => spots[item.id] || item.id === 'apps')
  // Apps stands in the corner, beside the Dock. Where the Dock reaches that far it stands over the Dock's
  // end instead, and the line above it ends that much higher: on a narrow screen (wm.ts, BENCH, which the
  // window manager goes by too), and on any screen whose Dock has had so many apps put in it that it
  // reaches the corner, which is found by looking
  const [crowded, setCrowded] = useState(false)
  useLayoutEffect(() => {
    const shelf = document.querySelector<HTMLElement>('.dock__shelf')
    if (!shelf) return
    // (the Dock is in the middle of the screen's foot, so it reaches the left corner as it reaches the right. Not
    // while it has parted for an icon being carried to it: os/carry.ts)
    const measure = () => !carrying.get() && setCrowded(shelf.getBoundingClientRect().right > window.innerWidth - 10 - DESK_ICONS.wide)
    measure()
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    seen?.observe(shelf)
    window.addEventListener('resize', measure)
    return () => {
      seen?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])
  const lifted = wide < BENCH.under || crowded
  /** The room kept at the desk's foot: the Dock's and the corner icon's, and more where that is over the Dock. */
  const foot = DESK_ICONS.bottom + (lifted ? BENCH.lift : 0)
  const rows = deskRows(lined.length, deskTall({ w: wide, h: tall }, lifted))
  const places = deskPlaces(lined.length, rows)
  const columnAt = leftPlaces(column.length, { w: wide, h: tall }, lifted)
  /** Where Apps stands from the foot: in the corner, or over the Dock's end where the Dock reaches that far. */
  const base = lifted ? BENCH.lift + 13 : 10
  // (How wide the line of icons stood was measured here, for a notification to land beside it. A notification
  // lands in the screen's corner now, over the icons, as a Mac's does: Dom, 1 Dec. styles/os.css, .notices)

  /** Where an icon with a place of its own is drawn: from the screen's right edge and its top, or, for one kept up the left
   * or in the corner where it came (os/layout.ts), from its left edge and its foot. Always on the screen, however small
   * it has been made since: under the menu bar, clear of its edges, and with its name above the screen's foot. */
  const where = (spot: Spot): CSSProperties => ({
    ...(spot.l !== undefined && !then ? { left: Math.max(8, Math.min(wide - DESK_ICONS.wide - 8, spot.l)) } : { right: Math.max(8, Math.min(wide - DESK_ICONS.wide - 8, spot.r)) }),
    ...(spot.b !== undefined && !then ? { bottom: Math.max(8, Math.min(tall - 34 - DESK_ICONS.pitch, spot.b)) } : { top: Math.max(34, Math.min(tall - DESK_ICONS.pitch, spot.t)) }),
  })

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
    // (today it is carried as a Mac carries an icon: in front of everything, and the Dock parts for an app where it
    // would land: os/carry.ts, Dom, 2 Dec. 2002's desk keeps the drag it had)
    let lifted: Carry | null = null
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - from.x
      const dy = ev.clientY - from.y
      if (!moved && Math.hypot(dx, dy) < 5) return
      if (!moved) {
        moved = true
        press.current.dragged = true
        document.documentElement.setAttribute('data-wm-busy', '')
        if (then) el.setAttribute('data-dragging', '')
        else lifted = pickUp(el, id, from, { fromDock: false, dockable: dockable(id) })
      }
      if (lifted) return lifted.move(ev)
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
      if (lifted && ev.type === 'pointercancel') return lifted.cancel()
      if (ev.type === 'pointercancel') return
      // (let go over the Dock where it has parted, it is put in the gap)
      if (lifted && lifted.drop(ev)) return
      if (!lifted && overDock(ev)) {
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

  const icon = (item: DeskItem, spot?: Spot, at?: { line: number; row: number }, up?: { line: number; row: number }) => (
    <li
      key={item.id}
      className="desk__cell"
      data-corner={!spot && !at && !up ? (then ? '' : 'left') : undefined}
      data-column={up ? `${up.line}:${up.row}` : undefined}
      data-kept={spot?.kept}
      style={spot ? where(spot) : at ? { gridColumn: at.line, gridRow: at.row } : up ? { left: 10 + (up.line - 1) * (DESK_ICONS.wide + DESK_ICONS.gap), bottom: base + up.row * DESK_ICONS.pitch } : lifted ? { bottom: base } : undefined}
    >
      {named === item.id ? (
        <NameField id={item.id} name={item.name} icon={item.icon} />
      ) : (
      <button
        type="button"
        className="desk__item"
        data-desk={item.shown ?? item.id}
        data-folder={isFolder(item.id) ? item.id : undefined}
        data-placed={spot ? '' : undefined}
        data-picked={picked === item.id || undefined}
        aria-label={`${item.name}, ${item.says}`}
        aria-describedby={item.tip ? `desk-tip-${item.id}` : undefined}
        // (its menu: a right click, or the menu key, as on a Mac's desk. Today's alone)
        onContextMenu={(e) => {
          if (then) return
          e.preventDefault()
          e.stopPropagation()
          const r = e.currentTarget.getBoundingClientRect()
          deskMenu.set({ x: e.clientX || r.left + r.width / 2, y: e.clientY || r.top + r.height / 2, on: item.id })
        }}
        onKeyDown={(e) => {
          if (then || !(e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) return
          e.preventDefault()
          const r = e.currentTarget.getBoundingClientRect()
          deskMenu.set({ x: r.left + r.width / 2, y: r.top + r.height / 2, on: item.id })
        }}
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
        <span className="desk__icon">
          {item.icon}
          {item.id === 'myvip' && <CartBadge className="desk__badge" />}
        </span>
        <span className="desk__name">{item.name}</span>
      </button>
      )}
      {item.tip && (
        <span className="desk__tip" id={`desk-tip-${item.id}`} role="tooltip">
          {item.tip}
        </span>
      )}
    </li>
  )
  return (
    <>
      <ul className="desk" aria-label="On the desktop" style={{ '--desk-n': Math.max(1, lined.length), '--desk-rows': rows, '--desk-foot': `${foot}px` } as CSSProperties}>
        {/* (each in its line and its place down it, the lines as even as can be: wm.ts, deskPlaces) */}
        {lined.map((item, i) => icon(item, undefined, places[i]))}
      </ul>
      {(placed.length > 0 || column.length > 0) && (
        <ul className="desk-free" aria-label="On the desktop, where you put them">
          {/* (up the left over Apps, from the top down as they are read: wm.ts, leftPlaces) */}
          {[...column].reverse().map((item) => icon(item, undefined, undefined, columnAt[column.indexOf(item)]))}
          {placed.map((item) => icon(item, spots[item.id]))}
        </ul>
      )}
      {menu && !then && (() => {
        const on = menu.on ? items.find((item) => item.id === menu.on) : null
        const folder = on && isFolder(on.id) ? on : null
        // (an app made on the desk: Shrug's team can change it, in the sheet it was made in, and delete it. os/made.ts)
        const made = on && team ? madeAt(on.id) : null
        const choices: DeskChoice[] = on
          ? [
              { label: 'Open', does: on.open },
              ...(folder ? [{ label: 'Rename', does: () => naming.set(folder.id) }, { label: 'Delete Folder', does: () => deleteFolder(folder.id) }] : []),
              ...(made ? [{ label: 'Edit App', does: () => madeSheet.set({ id: made.id }) }, { label: 'Delete App', does: () => madeAsk.set({ id: made.id }) }] : []),
              { label: 'New Folder', does: () => makeFolder(), apart: true },
            ]
          : // (on the bare desk, a Mac's own next two as well: Dom, 3 Dec, "Add Get Info (About Shrug) and Change Wallpaper
            // options to right click". Get Info is About Shrug, and Change Wallpaper is Wallpapers, each in front)
            [
              { label: 'New Folder', does: () => makeFolder(menu) },
              // (and for Shrug's team, Create App: Dom, 9 Dec. os/made.ts, os/MadeSheet.tsx)
              ...(team ? [{ label: 'Create App', does: () => madeSheet.set({ id: null }) }] : []),
              { label: 'Get Info', does: () => (openApp('about', dockPoint('about')), focusWindow('about')), apart: true },
              { label: 'Change Wallpaper', does: () => (openApp('wallpapers', dockPoint('wallpapers')), focusWindow('wallpapers')) },
              // (and under it, Organise Desktop: everything on the desk back where it comes, tidy. Dom, 8 Dec: "Add 'Organise
              // Desktop' inside the right click desktop options below Change Wallpaper which organises the apps". os/layout.ts)
              { label: 'Organise Desktop', does: organiseDesk },
              // (and last, for Shrug's team, Save: what Settings' Save does, from the desk. Dom, 9 Dec: "Add right click save
              // on the desktop that saves the changes made (instead of needing to go to settings)". There, and greyed, when
              // nothing is changed. os/saving.ts)
              ...(team ? [{ label: 'Save', does: () => void saveFromDesk(), apart: true, off: !changed }] : []),
            ]
        return (
          <DeskMenu
            x={menu.x}
            y={menu.y}
            label={on ? on.name : 'Desktop'}
            choices={choices}
            onClose={(refocus) => {
              deskMenu.set(null)
              if (refocus && on) setTimeout(() => document.querySelector<HTMLElement>(`[data-desk="${on.shown ?? on.id}"]`)?.focus(), 0)
            }}
          />
        )
      })()}
    </>
  )
}

/** A folder's name as a field: chosen to be typed over; Return keeps what is typed, Escape what it was ("untitled
 * folder", for one just made), and so does going elsewhere. An empty name is "untitled folder". */
function NameField({ id, name, icon }: { id: string; name: string; icon: ReactNode }) {
  const field = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => {
    field.current?.focus({ preventScroll: true })
    field.current?.select()
  }, [])
  const end = (keep: boolean) => {
    if (done.current) return
    done.current = true
    if (keep) renameFolder(id, field.current?.value ?? name)
    naming.set(null)
    setTimeout(() => document.querySelector<HTMLElement>(`[data-desk="${id}"]`)?.focus({ preventScroll: true }), 0)
  }
  return (
    <div className="desk__item" data-desk={id} data-folder={id} data-naming="">
      <span className="desk__icon">{icon}</span>
      <input
        ref={field}
        className="desk__rename"
        type="text"
        defaultValue={name}
        aria-label="Folder name"
        autoComplete="off"
        spellCheck={false}
        maxLength={80}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter') (e.preventDefault(), end(true))
          else if (e.key === 'Escape') (e.preventDefault(), end(false))
        }}
        onBlur={() => end(true)}
      />
    </div>
  )
}

/** One of the desk's own notes, with the X that puts it away at the corner a Mac keeps it, there under a pointer
 * as a notification's is (os/Notifications.tsx; Dom, 9 Dec, of the note that an app is in Apps: "The notification
 * should have an X to close"). The X is beside the note and not in it: a note that is pressed opens something. */
function Note({ away, children }: { away: () => void; children: ReactNode }) {
  return (
    <div className="desk-note-box">
      {children}
      <button type="button" className="notify__close" aria-label="Close" onClick={away}>
        <X size={11} strokeWidth={3.2} />
      </button>
    </div>
  )
}

/** Said once, in the screen's top right corner where a notification lands, when an LP has just logged in: their folder is open to them. It goes by itself. */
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
    <Note away={() => unlocked.set(null)}>
      <button type="button" className="desk-note" onClick={() => (unlocked.set(null), openApp('updates', dockPoint('updates')), focusWindow('updates'))}>
        <span className="desk-note__icon">
          <FolderIcon />
        </span>
        <span role="status">
          <b>Updates is unlocked</b>
          {note.docs ? `${count} written for your funds.` : 'Documents written for your funds will appear here.'}
        </span>
      </button>
    </Note>
  )
}

/** Said once, in the same corner, when one of Shrug's team has moved an app into Apps or out of it on the desk (os/carry.ts,
 * apps/Apps.tsx): it is moved for them alone until it is saved in Settings. Settings is not opened for it (Dom, 8 Dec: "If
 * I drag something out of the Apps folder it shouldn't force load settings"): pressed, the note opens it. It goes by itself. */
function Moved() {
  const note = useStore(moved, (s) => s)
  // (where it was let go of: on the desk, in the Dock, or in a folder made on the desk)
  const there = useStore(layout, (s) => {
    if (!note) return ''
    const folder = s.folders.find((f) => f.items.includes(note.app))
    return s.dock.includes(note.app) ? 'In your Dock' : folder ? `In the folder “${folder.name}”` : 'On your desk'
  })
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => moved.set(null), 6500)
    return () => clearTimeout(timer)
  }, [note])
  if (!note) return null
  const name = APPS[note.app].name
  return (
    <Note away={() => moved.set(null)}>
      <button type="button" className="desk-note" data-moved={note.app} onClick={() => (moved.set(null), launch('admin'))}>
        <span className="desk-note__icon">
          <AppIcon id={note.app} />
        </span>
        {note.to === 'apps' ? (
          <span role="status">
            <b>{name} is in Apps</b>
            Only for you for now. Save it in Settings to move it for everyone.
          </span>
        ) : (
          <span role="status">
            <b>{name} is out of Apps</b>
            {there} for now. Save it in Settings to move it for everyone.
          </span>
        )}
      </button>
    </Note>
  )
}

/** Said once, in the same corner, when the desk's Save has been pressed (Dom, 9 Dec: right click, Save): that it was
 * saved, or the server's own words for why it was not; and where an app made on the desk was not saved, why. Pressed,
 * the note opens Settings. It goes by itself. */
function Saved() {
  const note = useStore(deskSaid, (s) => s)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => deskSaid.set(null), note.ok ? 4000 : 9000)
    return () => clearTimeout(timer)
  }, [note])
  if (!note) return null
  return (
    <Note away={() => deskSaid.set(null)}>
      <button type="button" className="desk-note" data-desk-saved={note.ok ? 'ok' : 'not'} onClick={() => (deskSaid.set(null), launch('admin'))}>
        <span className="desk-note__icon">
          <AppIcon id="admin" />
        </span>
        {note.ok ? (
          <span role="status">
            <b>{note.words}</b>
          </span>
        ) : (
          <span role="alert">
            <b>Not saved</b>
            {note.words}
          </span>
        )}
      </button>
    </Note>
  )
}

/** The art's widget is Own's door on the desk: where Settings has put Own out of someone's sight, it is not on their desk (os/settings.ts). */
function ArtWidgetIfShown() {
  const there = useStore(hidden, (line) => inSight('store', line))
  return there ? <ArtWidget /> : null
}

/** Said once, in the same corner, when a window that is Shrug's own (the Dashboard, Settings) was asked for by
 * someone it is not for (os/wm.ts, TEAM_ONLY): whose it is, and no more. And when an app that Settings has put out
 * of someone's sight is asked for by them, by an address or a door in another window: that it is not available
 * (os/settings.ts). It goes by itself. */
function TurnedAway() {
  const note = useStore(turnedAway, (s) => s)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => turnedAway.set(null), 6500)
    return () => clearTimeout(timer)
  }, [note])
  if (!note) return null
  return (
    <Note away={() => turnedAway.set(null)}>
      <div className="desk-note" data-turned-away={note.id}>
        <span className="desk-note__icon">
          <AppIcon id={note.id} />
        </span>
        {note.why === 'hidden' ? (
          <span role="status">
            <b>{APPS[note.id].name} is not available</b>
            It is not open just now.
          </span>
        ) : (
          <span role="status">
            <b>{APPS[note.id].name} is Shrug’s own</b>
            It opens for Shrug’s team.
          </span>
        )}
      </div>
    </Note>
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
  // (an app's name as Settings has set it, os/looks.ts; and an app made on the desk by its own name, os/made.ts)
  const looked = useStore(looks, (s) => s)
  const made = useShownMade()
  useEffect(() => setTitle(!saving && front ? (front === 'made' ? (made?.name ?? APPS.made.name) : APPS[front].name) : null), [front, saving, looked, made])
  // (what the store's windows are made of is fetched while the desk is idle, so that the first of them to be
  // opened has it already: os/warm.ts)
  useEffect(() => warmStore(), [])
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
          {/* (the weather is an app in Apps now, and no widget: Dom, 30 Nov. 2002's desk keeps its
              one note, which is that system's own) */}
          {year === '2002' && <SanFrancisco />}
          {/* (the art's widget is today's alone: 2002's desk has the one note on it. Dom, 30 Nov: "Let's remove
              the widget for the ArtStore") */}
          {year !== '2002' && <ArtWidgetIfShown />}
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
                  <Drawn id={id} Body={Body} />
                </Boundary>
              </WindowFrame>
            )
          })}
        </main>
        {/* The screen's top right corner, where a Mac's notifications come down (Dom, 1 Dec): the desk's own
            note first, and word of a reply under it (styles/os.css, .notices) */}
        <div className="notices">
          <Unlocked />
          <TurnedAway />
          <Moved />
          <Saved />
          <Notifications />
        </div>
        <Dock />
        {/* Apps: a panel over all of it, when it is asked for (apps/Apps.tsx). Today's alone */}
        {year !== '2002' && <AppsPanel />}
        {/* Create App's sheet, and Edit App's, over the desk (os/MadeSheet.tsx). Today's alone */}
        {year !== '2002' && <MadeSheet />}
        {/* and Delete App's question, which deletes nothing until it is answered (Dom, 11 Dec) */}
        {year !== '2002' && <MadeAsk said={(words) => deskSaid.set({ ok: false, words, at: Date.now() })} />}
      </div>
      <ScreenSaver />
    </>
  )
}
