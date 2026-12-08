import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { useNewReplies } from '../apps/state'
import { SITE } from '../data/site'
import { APPS, APP_IDS, GUEST_APPS, type AppId } from './apps'
import { carrying, pickUp, type Carry } from './carry'
import { useWindowName } from './folder-window'
import { FIXED, dockOf, dropOnDesk, layout, offDock, toDock } from './layout'
import { dockPoint, minPoint, prefersReducedMotion } from './dom'
import { CART_PAGE, knock } from './doors'
import { appThen, nameThen, useThen } from './era'
import { AppIcon } from './icons'
import { looks } from './looks'
import { hidden, inSight, tucked } from './settings'
import { Own } from './icons-2002'
import { useStore } from './store'
import { useCartCount } from './vipcart'
import { activeApp, closeApp, focusApp, focusWindow, minimizeApp, openApp, wm } from './wm'

// The Dock: one icon per app, a dot under the ones that are open, a hop when
// one launches, and icons that swell under the pointer (unless the visitor
// has asked for less motion). Minimized windows go back into their app's
// icon, and the group chat's icon counts the replies that came in while the
// conversation wasn't showing.
//
// Every icon opens a window. VIP Store is last: it was a link to the points
// site, and is the store in a window now (apps/Store.tsx). The one-pager,
// which was after a rule at the Dock's end, is a file on the desk.
//
// After the apps, and a rule, are the apps that are here only while they have
// something open: Preview, when a document is. With none open there is no rule.
//
// Which apps are here, and in what order, is the layout's (layout.ts). An icon
// can be dragged along the Dock to another place in it, or up out of it onto
// the desk, where it stays; an app's icon on the desk can be dragged in. The
// first icon stays where it is, as the Finder's does on a Mac.
//
// A right click on an icon (or the menu key, with the keyboard on it) opens its menu, as a Mac's Dock has:
// Open, Remove from Dock (the icon goes to the desk), and for an app that is open, Hide and Quit.

/** One icon's menu: a small sheet of glass over it, with a point at its foot. */
function DockMenu({ id, slot, x, inDock, open, onClose }: { id: AppId; slot: AppId; x: number; inDock: boolean; open: boolean; onClose: (refocus: boolean) => void }) {
  const sheet = useRef<HTMLDivElement>(null)
  const then = useThen()
  const showing = useStore(wm, (s) => s.wins[id].open && !s.wins[id].minimized)
  // Kept inside the screen: the point stays over the icon
  const left = Math.max(104, Math.min(window.innerWidth - 104, x))
  useEffect(() => {
    sheet.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const away = (e: PointerEvent) => !sheet.current?.contains(e.target as Node) && onClose(false)
    const gone = () => onClose(false)
    document.addEventListener('pointerdown', away, true)
    window.addEventListener('blur', gone)
    window.addEventListener('resize', gone)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      window.removeEventListener('blur', gone)
      window.removeEventListener('resize', gone)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(sheet.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape' || e.key === 'Tab') return (e.preventDefault(), e.stopPropagation(), onClose(true))
    const to = e.key === 'ArrowDown' ? (at + 1) % items.length : e.key === 'ArrowUp' ? (at - 1 + items.length) % items.length : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1
    if (to < 0) return
    e.preventDefault()
    e.stopPropagation()
    items[to]?.focus()
  }
  const item = (label: string, does: () => void, refocus = false) => (
    <button type="button" role="menuitem" className="dock-menu__item" onClick={() => (onClose(refocus), does())}>
      {label}
    </button>
  )
  return (
    <div ref={sheet} className="dock-menu" role="menu" aria-label={nameThen(id, APPS[id].name, then)} style={{ left, ['--point' as string]: `${x - left}px` }} onKeyDown={onKey} onContextMenu={(e) => e.preventDefault()}>
      {!showing && item(open ? 'Show' : 'Open', () => (openApp(id, dockPoint(id)), focusWindow(id)))}
      {showing && item('Show', () => (focusApp(id), focusWindow(id)))}
      {/* (what is taken out of the Dock is the icon that is kept there: in 2002 that can be one this stands in the place of) */}
      {inDock && slot !== FIXED && item('Remove from Dock', () => offDock(slot))}
      {open && (
        <>
          <span className="dock-menu__rule" role="separator" />
          {showing && item('Hide', () => minimizeApp(id, minPoint(id)), true)}
          {item('Quit', () => closeApp(id), true)}
        </>
      )}
    </div>
  )
}

/** How much the icon under the pointer grows, and how far the swell reaches. */
const SWELL = 0.55
const REACH = 150

/** Shrug's address, as it is said: its host without the "www". */
const WEB = new URL(SITE.url).host.replace(/^www\./, '')

export function Dock() {
  const compact = useStore(wm, (s) => s.compact)
  const then = useThen()
  // (what is in Apps is not in today's Dock; 2002's has Case Studies where it was: os/layout.ts, dockOf)
  const kept = useStore(layout, (s) => s.dock)
  const keptDesk = useStore(layout, (s) => s.desk)
  // (nor is what Settings has put out of the sight of whoever is here: os/settings.ts)
  const out = useStore(hidden, (line) => line)
  // (nor what Shrug's team has moved into Apps, in Settings: Hidden Apps)
  const inApps = useStore(tucked, (line) => line)
  const DOCK = useMemo(() => dockOf(kept, then, keptDesk, inApps).filter((id) => inSight(id, out)), [kept, then, keptDesk, out, inApps])
  /** An icon being carried today, and where in the Dock it would land (os/carry.ts). */
  const carried = useStore(carrying, (c) => c)
  const trashOpen = useStore(wm, (s) => s.wins.trash.open)
  /** The windows that are put away. In 2002 each stands in the Dock by itself, before the Trash. */
  const away = useStore(wm, (s) => APP_IDS.filter((id) => s.wins[id].open && s.wins[id].minimized).join(' '))
  const inDock = DOCK.join(' ')
  const openApps = useStore(wm, (s) => [...(inDock.split(' ') as AppId[]), ...GUEST_APPS].filter((id) => s.wins[id].open).join(' '))
  const active = useStore(wm, activeApp)
  // (a folder's window is called by the folder it shows, here as in its frame: os/folder-window.ts)
  const folderName = useWindowName('folder')
  const roomName = useWindowName('room')
  // (and an app made on the desk's window, by that app's name: os/made.ts. Every app's name as Settings has set it: os/looks.ts)
  const madeName = useWindowName('made')
  useStore(looks, (s) => s)
  const named = (id: AppId) => (id === 'folder' && folderName ? folderName : id === 'room' && roomName ? roomName : id === 'made' && madeName ? madeName : nameThen(id, APPS[id].name, then))
  const unread = useNewReplies()
  // (and .VIP counts what is in the cart, as an app counts what it has waiting: Dom, 8 Dec, "If you add something to
  // your cart from anywhere, a notification button pops up on the VIP app icon instead of opening the app")
  const inCart = useCartCount()
  const countOf = (as: AppId) => (as === 'messages' ? unread : as === 'myvip' && !then ? inCart : 0)
  const shelf = useRef<HTMLDivElement>(null)
  const [hopping, setHopping] = useState<AppId | null>(null)
  const frame = useRef(0)
  /** The icon whose menu is open (and the one kept in the Dock that it is drawn for, which in 2002 can be another), and where its middle is. */
  const [menu, setMenu] = useState<{ id: AppId; slot: AppId; x: number } | null>(null)

  const swell = (x: number | null) => {
    const el = shelf.current
    if (!el) return
    const items = Array.from(el.querySelectorAll<HTMLElement>('[data-dock-item]'))
    // Measured before any is resized, so the swell follows the pointer, not itself
    const centers = items.map((item) => {
      const r = item.getBoundingClientRect()
      return r.left + r.width / 2
    })
    items.forEach((item, i) => {
      const d = x === null ? Infinity : Math.abs(x - centers[i]!)
      const k = d >= REACH ? 0 : Math.pow(Math.cos((d / REACH) * (Math.PI / 2)), 2)
      item.style.setProperty('--swell', (1 + SWELL * k).toFixed(3))
    })
  }

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const launch = (id: AppId) => {
    const win = wm.get().wins[id]
    // (.VIP with a count on it opens on its cart, wherever it was left: Dom, 8 Dec, "Clicking on this loads a
    // singular 'cart' page")
    if (id === 'myvip' && countOf(id) > 0) knock('myvip', CART_PAGE)
    if (!win.open) {
      setHopping(id)
      setTimeout(() => setHopping((h) => (h === id ? null : h)), 760)
    }
    if (win.open && !win.minimized) focusApp(id)
    else openApp(id, win.minimized ? minPoint(id) : dockPoint(id))
    // The window that was asked for takes the keyboard, wherever focus was
    focusWindow(id)
  }

  const open = openApps.split(' ')

  /** Along the Dock with the arrows, as along a Mac's: left and right from icon to icon, Home and End to
   * its ends. (Tab still stops on each, so nothing that worked before is taken away.) */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const items = Array.from(shelf.current?.querySelectorAll<HTMLElement>('[data-dock-item]') ?? [])
    const at = items.indexOf(document.activeElement as HTMLElement)
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : -1
    if (at < 0 || to < 0 || to >= items.length) return
    e.preventDefault()
    items[to]!.focus()
  }

  const guests = GUEST_APPS.filter((id) => open.includes(id) && !DOCK.some((docked) => appThen(docked, then) === id))

  /** A press that became a drag has moved the icon: the click that ends it opens nothing. */
  const dragged = useRef(false)
  /** A drag: the icon follows the pointer. Let go along the Dock, it takes that place; let go above it, it is out on the desk.
   * Today it is carried as a Mac's Dock carries one (os/carry.ts: in front of everything, its place the gap at once,
   * and the Dock parting where it would land: Dom, 2 Dec); 2002's Dock keeps the drag it had. */
  const drag = (e: ReactPointerEvent<HTMLButtonElement>, id: AppId) => {
    dragged.current = false
    if (e.pointerType === 'touch' || e.button !== 0 || compact || id === FIXED || !DOCK.includes(id)) return
    const el = e.currentTarget
    const from = { x: e.clientX, y: e.clientY }
    let moved = false
    let lifted: Carry | null = null
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - from.x
      const dy = ev.clientY - from.y
      if (!moved && Math.hypot(dx, dy) < 6) return
      if (!moved) {
        moved = true
        dragged.current = true
        document.documentElement.setAttribute('data-wm-busy', '')
        // (today the icons are their own size again at once: the Dock's places are measured from it, os/carry.ts)
        if (!then) shelf.current?.removeAttribute('data-settling')
        swell(null)
        if (then) el.setAttribute('data-dragging', '')
        else lifted = pickUp(el, id, from, { fromDock: true, dockable: true })
      }
      if (lifted) lifted.move(ev)
      else el.style.transform = `translate(${dx}px, ${dy}px)`
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!moved) return
      el.style.transform = ''
      el.removeAttribute('data-dragging')
      document.documentElement.removeAttribute('data-wm-busy')
      if (lifted && ev.type === 'pointercancel') return lifted.cancel()
      // (let go over the Dock, or a little above it, it is put where the gap was)
      if (lifted && lifted.drop(ev)) return
      const bar = shelf.current?.getBoundingClientRect()
      if (ev.type === 'pointercancel' || !bar) return
      if (lifted || ev.clientY < bar.top - 28) {
        // Up out of the Dock: on the desk, where it was let go
        const left = Math.max(8, Math.min(window.innerWidth - 100, ev.clientX - 46))
        const top = Math.max(34, Math.min(bar.top - 100, ev.clientY - 40))
        // (or, let go of over the line of icons down the right, into the line there)
        return dropOnDesk(id, { r: Math.round(window.innerWidth - left - 92), t: Math.round(top) })
      }
      // Along the Dock: before whichever of the others is to the right of where it was let go
      const others = [...(shelf.current?.querySelectorAll<HTMLElement>('[data-dock-item]:not([data-guest])') ?? [])].filter((icon) => icon !== el)
      toDock(id, others.filter((icon) => icon.getBoundingClientRect().left + icon.getBoundingClientRect().width / 2 < ev.clientX).length)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  // (in 2002 an icon is what stood in its place that year, or is not there: os/era.ts, appThen. Where it is in
  // the Dock and how it is dragged are still its own)
  const tile = (id: AppId) => {
    const as = appThen(id, then)
    if (!as) return null
    return (
      <button
        key={id}
        type="button"
        className="dock__item"
        data-dock-item
        data-dock-app={as}
        data-guest={!DOCK.includes(id) || undefined}
        data-away={(carried?.fromDock && carried.id === id && !then) || undefined}
        data-open={open.includes(as) || undefined}
        aria-current={active === as || undefined}
        data-hop={hopping === as || undefined}
        aria-label={`${named(as)}: ${APPS[as].blurb}${as === 'messages' && unread ? `, ${unread} unread` : as === 'myvip' && countOf(as) ? `, ${countOf(as)} in your cart` : ''}`}
        aria-haspopup="menu"
        aria-expanded={menu?.id === as || undefined}
        onPointerDown={(e) => drag(e, id)}
        onClick={() => !dragged.current && launch(as)}
        onContextMenu={(e) => {
          e.preventDefault()
          if (compact) return
          const r = e.currentTarget.getBoundingClientRect()
          swell(null)
          setMenu({ id: as, slot: id, x: r.left + r.width / 2 })
        }}
      >
        <span className="dock__label" aria-hidden>
          {named(as)}
        </span>
        <span className="dock__icon">
          <AppIcon id={as} />
          {countOf(as) > 0 && (
            <span className="dock__badge" data-digits={String(countOf(as)).length} aria-hidden>
              {countOf(as)}
            </span>
          )}
        </span>
        <span className="dock__dot" aria-hidden />
      </button>
    )
  }

  return (
    <nav className="dock" aria-label="Dock" data-compact={compact || undefined} data-menu={menu ? '' : undefined}>
      {menu && (
        <DockMenu
          key={menu.id}
          id={menu.id}
          slot={menu.slot}
          x={menu.x}
          inDock={DOCK.includes(menu.slot)}
          open={open.includes(menu.id)}
          onClose={(refocus) => {
            const id = menu.id
            setMenu(null)
            if (refocus) setTimeout(() => shelf.current?.querySelector<HTMLElement>(`[data-dock-app="${id}"]`)?.focus(), 0)
          }}
        />
      )}
      <div
        ref={shelf}
        className="dock__shelf"
        onKeyDown={onKey}
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse' || compact || menu || prefersReducedMotion() || document.documentElement.hasAttribute('data-wm-busy')) return
          const x = e.clientX
          shelf.current?.removeAttribute('data-settling')
          cancelAnimationFrame(frame.current)
          frame.current = requestAnimationFrame(() => swell(x))
        }}
        onPointerLeave={() => {
          cancelAnimationFrame(frame.current)
          shelf.current?.setAttribute('data-settling', '')
          swell(null)
        }}
      >
        {/* (while an icon is being carried today, the Dock parts where it would land: a gap before each of its kept
            icons and one after the last, the one where it would land open. One carried out of it is not drawn in
            it meanwhile: its place is the gap. os/carry.ts) */}
        {carried && !then
          ? (() => {
              let n = 0
              const gap = (i: number) => <span key={`gap-${i}`} className="dock__gap" data-open={carried.at === i || undefined} aria-hidden />
              return [...DOCK.flatMap((id) => (carried.fromDock && id === carried.id ? [tile(id)] : [gap(n++), tile(id)])), gap(n)]
            })()
          : DOCK.map(tile)}
        {/* (today, what is open and not kept here is after a line. The Dock of 2002 had its applications,
            kept or only open, before its line, and after it the Trash, which is where that Dock ended: it
            stays where it is, and opens empty) */}
        {!then && guests.length > 0 && <span className="dock__rule" aria-hidden />}
        {guests.map(tile)}
        {then && <span className="dock__rule" aria-hidden />}
        {/* (after its line, the Dock of 2002 had a way to its maker's place on the web: an "@" on a spring. Here
            it is the way to Shrug's, in a tab of its own) */}
        {then && (
          <a className="dock__item" data-dock-item data-dock-link data-guest href={SITE.url} target="_blank" rel="noopener noreferrer" draggable={false} aria-label={`${WEB}: Shrug’s place on the web, opens in a new tab`}>
            <span className="dock__label" aria-hidden>
              {WEB}
            </span>
            <span className="dock__icon">
              <Own name="web-location" />
            </span>
          </a>
        )}
        {/* (a window put away, in 2002: a small picture of a window with its application's icon at its
            corner, as that Dock stood them. Pressed, the window comes back out of it) */}
        {then &&
          (away ? (away.split(' ') as AppId[]) : []).map((id) => (
            <button key={`away-${id}`} type="button" className="dock__item dock__item--away" data-dock-item data-dock-min={id} data-guest aria-label={`${nameThen(id, APPS[id].name, then)}, a window put away. Bring it back`} onClick={() => launch(id)}>
              <span className="dock__label" aria-hidden>
                {nameThen(id, APPS[id].name, then)}
              </span>
              <span className="dock__icon dock__thumb" aria-hidden>
                <span className="dock__thumb-window" />
                <span className="dock__thumb-app">
                  <AppIcon id={id} />
                </span>
              </span>
            </button>
          ))}
        {then && (
          <button type="button" className="dock__item" data-dock-item data-dock-app="trash" data-guest data-open={trashOpen || undefined} aria-current={active === 'trash' || undefined} aria-label={`${APPS.trash.name}: ${APPS.trash.blurb}`} onClick={() => launch('trash')}>
            <span className="dock__label" aria-hidden>
              {APPS.trash.name}
            </span>
            <span className="dock__icon">
              <AppIcon id="trash" />
            </span>
            <span className="dock__dot" aria-hidden />
          </button>
        )}
      </div>
    </nav>
  )
}
