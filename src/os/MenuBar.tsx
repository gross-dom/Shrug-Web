import { AccountItem } from './Account'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { chat, finishChat, replayChat, toggleChat } from '../apps/chat'
import { finder, setFinderView, setNotesQuery, showNote, notes } from '../apps/state'
import { FAQS, WHAT_IS_VIP } from '../data/faqs'
import { SITE } from '../data/site'
import { Popover } from '../kit/motion/Popover'
import { APPS, APP_IDS, type AppId } from './apps'
import { DOCK } from './held'
import { hidden, inSight, tucked } from './settings'
import { dockOf } from './layout'
import { makeFolder } from './desk-things'
import { formatter, shortDay } from './dates'
import { dockPoint, minPoint } from './dom'
import { focusLost } from './focus'
import { openOnePager } from './papers'
import { askedIdle, saver, setSaverNever, startSaver } from './saver'
import { newDoc, showBrowser } from './write-docs'
import { shrugs } from './shrug'
import { useStore } from './store'
import { changeEra, era, nameThen, useThen } from './era'
import { useRoomFolder } from './room-folder'
import { useWindowName } from './folder-window'
import { looks } from './looks'
import { setTheme, theme } from './theme'
import { nextWallpaper, setWallpaperAuto, wallpaper } from './wallpaper'
import { activeApp, bringAllToFront, closeApp, focusApp, focusWindow, minimizeApp, openApp, tileApp, toggleZoom, wm } from './wm'

// The menu bar: Shrug's mark where the system menu goes, the front app's name
// and its menus, and on the right the day and the time. Every item does
// something; nothing is there for show.

type Item =
  /** `says` is the item's name for assistive tech, where its words lean on the heading over it. */
  | { kind: 'item'; label: string; says?: string; run?: () => void; href?: string; checked?: boolean; disabled?: boolean }
  /** A line over a set of choices that says what they are choices of. */
  | { kind: 'heading'; label: string }
  | { kind: 'rule' }

interface MenuDef {
  id: string
  /** What the title says to assistive tech. */
  label: string
  title: ReactNode
  strong?: boolean
  items: Item[]
}

const item = (label: string, run: () => void, more: { checked?: boolean; disabled?: boolean; says?: string } = {}): Item => ({ kind: 'item', label, run, ...more })
const rule: Item = { kind: 'rule' }

const launch = (id: AppId) => openApp(id, dockPoint(id))

/** Opens the FAQs on the question that says what Shrug.VIP is. */
function showWhatIsVip() {
  // Whatever was being looked for in the FAQs is let go of, so that the question is among those listed
  setNotesQuery('')
  showNote(WHAT_IS_VIP)
  launch('notes')
}

/** The mark as a shrug has it: an arm, the face, an arm. With no face to be found in it, it is one piece. */
const SHRUG = SITE.mark.match(/^(.*?)(\(.*\))(.*)$/)

/** Shrug's mark, where the system menu goes. Each time the desk has nothing to give (os/shrug.ts) it
 * lifts its arms, once: it is drawn afresh for each, so that a second shrug begun while the first is on
 * its way down starts from rest. One that happened before the bar was drawn is not acted out late. */
function Mark() {
  const times = useStore(shrugs, (n) => n)
  const [before] = useState(times)
  return (
    <span key={times} className="menubar__mark" data-menu-mark data-shrug={times > before ? times - before : undefined}>
      {SHRUG ? (
        <>
          <span className="menubar__arm" data-side="left">
            {SHRUG[1]}
          </span>
          {SHRUG[2]}
          <span className="menubar__arm" data-side="right">
            {SHRUG[3]}
          </span>
        </>
      ) : (
        SITE.mark
      )}
    </span>
  )
}

function useMenus(): MenuDef[] {
  const active = useStore(wm, activeApp)
  // (an app's name as Settings has set it: os/looks.ts. And the windows called by what they show: a folder made on the
  // desk, an app made there)
  useStore(looks, (s) => s)
  const folderName = useWindowName('folder')
  const madeName = useWindowName('made')
  const out = useStore(hidden, (line) => line)
  // (nor what Shrug's team has moved into Apps: os/settings.ts, Hidden Apps)
  const inApps = useStore(tucked, (line) => line)
  const open = useStore(wm, (s) =>
    // (every window that is open: the Dock's first, in its order, then the rest)
    [...DOCK, ...APP_IDS.filter((id) => !DOCK.includes(id))].filter((id) => s.wins[id].open).join(' '),
  )
  const tile = useStore(wm, (s) => (active ? s.wins[active].tile : null))
  const compact = useStore(wm, (s) => s.compact)
  const paused = useStore(chat, (s) => s.paused)
  const done = useStore(chat, (s) => s.done)
  const view = useStore(finder, (s) => s.view)
  const note = useStore(notes, (s) => s.note)
  const never = useStore(saver, (s) => s.never)
  const auto = useStore(wallpaper, (s) => s.auto)
  /** The address sets the screen saver's wait itself (`?idle=20`): that is what it does, whatever was chosen. */
  const idle = askedIdle()
  const spec = active ? APPS[active] : null
  const sizable = !!spec?.resizable && !compact

  const year = useStore(era, (e) => e.is)

  const viewItems: Item[] =
    active === 'messages'
      ? [item(paused ? 'Resume Replies' : 'Pause Replies', toggleChat, { disabled: done }), item('Show Every Reply', finishChat, { disabled: done }), rule, item('Play From the Start', replayChat)]
      : active === 'finder'
        ? [item('as Icons', () => setFinderView('icons'), { checked: view === 'icons' }), item('as List', () => setFinderView('list'), { checked: view === 'list' })]
        : active === 'notes'
          ? [item('Next Question', () => showNote((note + 1) % FAQS.length)), item('Previous Question', () => showNote((note + FAQS.length - 1) % FAQS.length))]
          : // (2002 has no Wallpapers: its desk wears its own picture and no other)
            active === 'wallpapers' && year === 'now'
            ? [item('Next Wallpaper', nextWallpaper), rule, item('Change Each Visit', () => setWallpaperAuto(!auto), { checked: auto })]
            : []

  const appearance = useStore(theme, (t) => t.is)
  // (someone's own folder in the dataroom is called what Shrug's team called it, here as on its window: os/room-folder.ts)
  const own = useRoomFolder()
  const called = (id: AppId) => (id === 'room' && own ? own.folder.name : id === 'folder' && folderName ? folderName : id === 'made' && madeName ? madeName : nameThen(id, APPS[id].name, year === '2002'))
  const named = spec ? called(spec.id) : null
  const menus: MenuDef[] = [
    {
      id: 'mark',
      label: 'Shrug menu',
      title: <Mark />,
      items: [
        item('About Shrug', () => launch('about')),
        // What Shrug.VIP is, as the FAQs say it: the item is the question, in its own words, and opens the FAQs on
        // it. It is there for as long as they have the question. (Dom, 2 Dec: it was "What’s New in Shrug V", and
        // led to a question on the fund that the FAQs no longer have)
        ...(WHAT_IS_VIP >= 0 ? [item(FAQS[WHAT_IS_VIP]!.question, showWhatIsVip)] : []),
        rule,
        // The replies can be held from here whatever window is in front, or none
        item(paused ? 'Resume Replies' : 'Pause Replies', toggleChat, { disabled: done }),
        rule,
        item('Start Screen Saver', startSaver),
        { kind: 'heading', label: 'Screen Saver' },
        item(idle ? `After ${idle} Seconds` : 'After 2½ Minutes', () => setSaverNever(false), { checked: idle ? true : !never, says: `Screen Saver: ${idle ? `After ${idle} Seconds` : 'After 2½ Minutes'}` }),
        item('Never', () => setSaverNever(true), { checked: idle ? false : never, disabled: idle !== null, says: 'Screen Saver: Never' }),
        rule,
        // (2002 had one appearance: light and dark are today's to choose between)
        ...(year === 'now' ? ([{ kind: 'heading', label: 'Appearance' }, item('Light', () => setTheme('light'), { checked: appearance === 'light', says: 'Appearance: Light' }), item('Dark', () => setTheme('dark'), { checked: appearance === 'dark', says: 'Appearance: Dark' }), rule] as const) : []),
        // The desk as another year would have drawn it (os/era.ts)
        item(year === 'now' ? 'Change Era (Beta)' : 'Back to Today', changeEra, { says: year === 'now' ? 'Change Era, beta: the desk as it was in 2002' : 'Back to today’s desk' }),
        rule,
        item('One-pager', openOnePager),
      ],
    },
    {
      id: 'app',
      // With no window open this one is the desk's, and the mark's is the only "Shrug menu"
      label: named ? `${named} menu` : `${SITE.name} desktop menu`,
      title: named ?? SITE.name,
      strong: true,
      // (with no window in front it is the desk's menu: About Shrug, and today New Folder, as a Mac's Finder has it. Dom, 2 Dec, evening)
      items: spec && active ? [item(`Hide ${named}`, () => minimizeApp(active, minPoint(active)), { disabled: !spec.resizable }), item(`Quit ${named}`, () => closeApp(active))] : [item('About Shrug', () => launch('about')), ...(year === 'now' ? [rule, item('New Folder', () => makeFolder())] : [])],
    },
    {
      id: 'go',
      label: 'Go menu',
      title: 'Go',
      // The Dock's own row: its apps (the VIP Store last among them), then the one-pager, which opens in Preview,
      // and Apps, for whatever is neither in the Dock nor out on the desk (as a Mac's Go menu has Applications.
      // Dom, 1 Dec; today's alone: 2002's desk has its Bench folder for those)
      // (today's Dock has no Case Studies, which is in Apps; 2002's still has it: os/layout.ts, dockOf)
      // (nor what Settings has put out of the sight of whoever is here: os/settings.ts)
      items: [...dockOf(DOCK, year === '2002', [], inApps).filter((id) => inSight(id, out)).map((id) => item(APPS[id].name, () => launch(id))), rule, item('One-pager', openOnePager), ...(year === 'now' ? [item(APPS.apps.name, () => launch('apps'))] : [])],
    },
  ]
  // Write has a File menu, as Pages has: a new document, and the list of them to open one from (os/write-docs.ts)
  if (active === 'write' && year === 'now') menus.splice(2, 0, { id: 'file', label: 'File menu', title: 'File', items: [item('New', newDoc), item('Open…', showBrowser)] })
  if (viewItems.length) menus.push({ id: 'view', label: 'View menu', title: 'View', items: viewItems })
  const shown = open ? (open.split(' ') as AppId[]) : []
  menus.push({
    id: 'window',
    label: 'Window menu',
    title: 'Window',
    items: [
      item('Minimize', () => active && minimizeApp(active, minPoint(active)), { disabled: !active || !spec?.resizable }),
      item(tile ? 'Restore' : 'Zoom', () => active && toggleZoom(active), { disabled: !sizable }),
      rule,
      item('Fill', () => active && tileApp(active, 'fill'), { disabled: !sizable, checked: tile === 'fill' }),
      item('Left Half', () => active && tileApp(active, 'left'), { disabled: !sizable, checked: tile === 'left' }),
      item('Right Half', () => active && tileApp(active, 'right'), { disabled: !sizable, checked: tile === 'right' }),
      rule,
      item('Bring All to Front', bringAllToFront, { disabled: !shown.length }),
      ...(shown.length ? [rule, ...shown.map((id) => item(called(id), () => (wm.get().wins[id].minimized ? openApp(id, minPoint(id)) : focusApp(id)), { checked: id === active }))] : []),
    ],
  })
  return menus
}

function useNow(every = 10_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}

const TIME = formatter({ hour: 'numeric', minute: '2-digit' })

export function MenuBar() {
  const then = useThen()
  const menus = useMenus()
  const [open, setOpen] = useState<string | null>(null)
  const bar = useRef<HTMLElement>(null)
  const compact = useStore(wm, (s) => s.compact)
  const now = useNow()

  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setOpen(null)
    }
    const blur = () => setOpen(null)
    document.addEventListener('pointerdown', away, true)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('pointerdown', away, true)
      window.removeEventListener('blur', blur)
    }
  }, [open])

  // A menu that would run off the right of a narrow screen slides back onto it
  const width = useStore(wm, (s) => s.viewport.w)
  useLayoutEffect(() => {
    if (!open) return
    const menu = bar.current?.querySelector<HTMLElement>(`[data-menu="${open}"] .menu`)
    if (!menu) return
    menu.style.left = '0px'
    const over = menu.getBoundingClientRect().right - (width - 8)
    if (over > 0) menu.style.left = `${-Math.ceil(over)}px`
  }, [open, width])

  const title = (id: string) => bar.current?.querySelector<HTMLElement>(`[data-menu-title="${id}"]`)

  // A menu is also worked the way a Mac's is: press on its title, draw the pointer down to an item with the
  // button held, and let go on it. The press that opened the menu is remembered; let go over an item of the
  // menu that is open, having moved to get there, that item is chosen. Let go clear of the bar after such a
  // drag, the menu goes, as it does on a Mac. Let go where it was pressed, the menu stays open to be clicked in
  const drawn = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => {
    const up = (e: PointerEvent) => {
      const from = drawn.current
      drawn.current = null
      if (!from || e.pointerType !== 'mouse') return
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return
      const under = document.elementFromPoint(e.clientX, e.clientY)
      const item = under?.closest<HTMLElement>('[data-menu-item]')
      if (item && bar.current?.contains(item)) {
        if (item.getAttribute('aria-disabled') !== 'true') item.click()
        return
      }
      if (!under?.closest('.menubar__menu')) setOpen(null)
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])

  /** A letter typed in an open menu goes to the next item that begins with it, as it does in a Mac's. */
  const toLetter = (id: string, key: string) => {
    const list = entries(id)
    if (!list.length) return false
    const at = list.indexOf(document.activeElement as HTMLElement)
    const after = [...list.slice(at + 1), ...list.slice(0, at + 1)]
    const hit = after.find((el) => (el.querySelector('.menu__label')?.textContent ?? '').trim().toLowerCase().startsWith(key.toLowerCase()))
    hit?.focus()
    return !!hit
  }
  const isLetter = (e: KeyboardEvent) => e.key.length === 1 && /\S/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey

  /** A choice has been made and its menu has gone, and the keyboard with it unless the choice put it
   * somewhere (a window opened, the screen saver came on). Left with nothing, it goes to the window in
   * front, or back to the menu's title. */
  const settle = (id: string) =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!focusLost(bar.current?.querySelector(`[data-menu="${id}"] .menu`))) return
        const front = activeApp(wm.get())
        if (front) focusWindow(front)
        else title(id)?.focus({ preventScroll: true })
      }),
    )
  const entries = (id: string) => Array.from(bar.current?.querySelectorAll<HTMLElement>(`[data-menu="${id}"] [data-menu-item]:not([aria-disabled="true"])`) ?? [])

  /** Opens a menu and, from the keyboard, puts focus on its first or last item. */
  const show = (id: string, focus?: 'first' | 'last') => {
    setOpen(id)
    if (!focus) return
    requestAnimationFrame(() => {
      const list = entries(id)
      ;(focus === 'first' ? list[0] : list[list.length - 1])?.focus()
    })
  }

  const step = (from: string, by: number, focus?: 'first') => {
    const at = menus.findIndex((m) => m.id === from)
    const next = menus[(at + by + menus.length) % menus.length]!
    if (open) show(next.id, focus)
    if (!focus) title(next.id)?.focus()
  }

  const onTitleKey = (id: string) => (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      show(id, 'first')
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      show(id, 'last')
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      step(id, 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      step(id, -1)
    } else if (e.key === 'Escape') setOpen(null)
    // Opened with the pointer, the keyboard is still on the title: a letter typed goes into the menu
    else if (open === id && isLetter(e) && toLetter(id, e.key)) e.preventDefault()
  }

  const onMenuKey = (id: string) => (e: KeyboardEvent) => {
    const list = entries(id)
    const at = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      list[(at + 1) % list.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      list[(at - 1 + list.length) % list.length]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      list[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      list[list.length - 1]?.focus()
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      step(id, 1, 'first')
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      step(id, -1, 'first')
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(null)
      title(id)?.focus()
    } else if (e.key === 'Tab') setOpen(null)
    else if (isLetter(e) && toLetter(id, e.key)) e.preventDefault()
  }

  return (
    // A navigation landmark, not a banner: the page's one banner is its hidden heading (Desktop.tsx),
    // and the clock sits inside this landmark with the menus, as it sits in the bar
    <nav
      ref={bar}
      className="menubar"
      aria-label="Menu bar"
      data-open={open ? '' : undefined}
      data-compact={compact || undefined}
      onPointerDown={(e) => {
        // A press on the bar itself, off the menus (the clock, the gaps), puts an open menu away
        if (open && !(e.target as HTMLElement).closest('.menubar__menu, .menubar__shade')) setOpen(null)
      }}
    >
      {/* With a menu open, a press anywhere else puts it away and does nothing more: this takes that press,
          so that nothing under it (a window, a Dock icon) does. It goes on the click, not the press: a
          finger's click comes after its press, and would land on whatever was underneath by then */}
      {open && <div className="menubar__shade" aria-hidden onClick={() => setOpen(null)} />}
      <div className="menubar__menus">
        {menus.map((menu) => {
          const shown = open === menu.id
          return (
            <div key={menu.id} className="menubar__menu" data-menu={menu.id} data-strong={menu.strong || undefined}>
              <button
                type="button"
                className="menubar__title"
                data-menu-title={menu.id}
                data-open={shown || undefined}
                aria-haspopup="menu"
                aria-expanded={shown}
                aria-label={menu.label}
                onPointerDown={(e) => {
                  if (e.button !== 0) return
                  e.preventDefault()
                  setOpen(shown ? null : menu.id)
                  e.currentTarget.focus()
                  // Held and drawn down to an item, the item is chosen where the button is let go (above)
                  drawn.current = shown || e.pointerType !== 'mouse' ? null : { x: e.clientX, y: e.clientY }
                }}
                onPointerEnter={(e) => {
                  if (open && !shown && e.pointerType === 'mouse') setOpen(menu.id)
                }}
                onClick={(e) => {
                  // Assistive tech presses with a click that no pointer made
                  if (e.detail === 0 && !shown) show(menu.id, 'first')
                }}
                onKeyDown={onTitleKey(menu.id)}
              >
                {menu.title}
              </button>
              <Popover show={shown} origin="top left" className="menu" role="menu" aria-label={menu.label} onKeyDown={onMenuKey(menu.id)} {...(shown ? null : ({ inert: '' } as object))}>
                {menu.items.map((entry, i) => {
                  if (entry.kind === 'rule') return <div key={i} className="menu__rule" role="separator" />
                  if (entry.kind === 'heading')
                    return (
                      <div key={i} className="menu__heading" aria-hidden>
                        {entry.label}
                      </div>
                    )
                  const done = () => {
                    setOpen(null)
                    entry.run?.()
                    settle(menu.id)
                  }
                  const body = (
                    <>
                      <span className="menu__tick" aria-hidden>
                        {entry.checked && (
                          <svg viewBox="0 0 12 12" width="11" height="11">
                            <path d="M2.4 6.4l2.5 2.5 4.7-5.6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <span className="menu__label">{entry.label}</span>
                      {entry.href && (
                        <svg className="menu__out" viewBox="0 0 12 12" width="10" height="10" aria-hidden>
                          <path d="M4 3h5v5M9 3L3.2 8.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </>
                  )
                  return entry.href ? (
                    <a
                      key={i}
                      className="menu__item"
                      data-menu-item
                      role="menuitem"
                      href={entry.href}
                      target="_blank"
                      rel="noreferrer"
                      draggable={false}
                      aria-label={`${entry.label}, opens in a new tab`}
                      onClick={() => {
                        setOpen(null)
                        settle(menu.id)
                      }}
                    >
                      {body}
                    </a>
                  ) : (
                    <button
                      key={i}
                      type="button"
                      className="menu__item"
                      data-menu-item
                      role={entry.checked === undefined ? 'menuitem' : 'menuitemradio'}
                      aria-checked={entry.checked === undefined ? undefined : entry.checked}
                      aria-label={entry.says}
                      aria-disabled={entry.disabled || undefined}
                      onClick={entry.disabled ? undefined : done}
                    >
                      {body}
                    </button>
                  )
                })}
              </Popover>
            </div>
          )
        })}
      </div>
      <div className="menubar__status">
        <AccountItem />
        <time className="menubar__clock" dateTime={now.toISOString()}>
          {/* (in 2002 the bar's clock had the day of the week and the time, and no date) */}
          <span>{then ? shortDay(now).split(' ')[0] : shortDay(now)}</span>
          <span>{TIME.format(now)}</span>
        </time>
      </div>
    </nav>
  )
}
