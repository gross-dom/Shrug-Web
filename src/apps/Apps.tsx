import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { account } from '../os/account'
import { ALIASES, APPS, type AppId } from '../os/apps'
import { appsPanel, hideApps, IN_APPS, ONE_PAGER_FILE, type InApps } from '../os/apps-panel'
import { pickUp, type Carry } from '../os/carry'
import { deskThing } from '../os/desk-things'
import { dockPoint } from '../os/dom'
import { takesFocus } from '../os/focus'
import { held } from '../os/held'
import { AppIcon, FolderIcon, OnePagerIcon } from '../os/icons'
import { openOnePager } from '../os/papers'
import { dockable, dropOnDesk, layout } from '../os/layout'
import { useStore } from '../os/store'
import { focusWindow, openApp } from '../os/wm'
import { openUpdates } from './Bench'
import { folded } from './fold'
import { showFilm } from './QuickTime'
import { sought } from './state'
import '../styles/desk/apps-panel.css'

// Apps (Dom, 1 Dec: "Apps (preview) app is a new app which looks like a search screen for apps. Add in the apps
// that we currently have inside Bench"). It is after macOS 26's Apps, the app browsing window of Spotlight that
// took Launchpad's place there, as Apple's own Mac User Guide for that system shows it ("View and open apps on
// Mac"; styles/desk/apps-panel.css says what was measured from its picture): a sheet of glass in the middle of
// the screen, a field to search at its head with the caret in it at once, and under it the apps, each its icon
// over its name, set out by name. Typing narrows them as it is typed; Return opens the first; the arrows move
// among them; Escape, or a press anywhere else, puts it away.
//
// It is a panel over the desk and no window, as a Mac's is (os/apps-panel.ts). To assistive tech it is a dialog
// with a search field and a list; the keyboard is kept inside it while it is up, and given back to whatever had
// it when it goes, unless something was opened from it, which then has it.
//
// What it holds is a list of ids (os/apps-panel.ts, IN_APPS): one more app in it is one more id there. What
// each opens is what its window opens anywhere; the two that open something more particular say so here.

const launch = (id: AppId) => (openApp(id, dockPoint(id)), focusWindow(id))

/** The apps that do not simply open their window: the Updates folder lets Log In down for someone it has
 * nothing for, and QuickTime Player opens on its first film (as each did from the Bench folder). And the
 * one-pager, which is a document: it opens in Preview, as it did from its file on the desk. */
const OPENS: Partial<Record<InApps, () => void>> = {
  updates: openUpdates,
  quicktime: () => (showFilm(), launch('quicktime')),
  [ONE_PAGER_FILE]: openOnePager,
}

/** Its name: an app's own, and the one-pager's as its file on the desk was named. */
const nameOf = (id: InApps) => (id === ONE_PAGER_FILE ? 'One-pager' : APPS[id].name)

/** What an app is found by besides its name: the names an address knows it by (`film` finds QuickTime Player;
 * the one-pager is found by the words an address asks Preview for it by). */
const alsoCalled = (id: InApps) => Object.keys(ALIASES).filter((word) => (id === ONE_PAGER_FILE ? /^one-?pager$/.test(word) : ALIASES[word] === id))

/** The glyph at the field's left, where a Mac has its Applications glyph: an A of three strokes. */
const Glyph = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
    <path d="M13.9 4.4 6.2 18.6M10.1 4.4l7.7 14.2M3.4 14.6h9.2M16.2 14.6h4.4" />
  </svg>
)

export function AppsPanel() {
  const open = useStore(appsPanel, (s) => s.open)
  const folder = useStore(appsPanel, (s) => s.folder)
  return open ? folder ? <FolderPanel key={folder} id={folder} /> : <Panel /> : null
}

function Panel() {
  const locked = useStore(account, (s) => !(s.status === 'member' && s.roles.includes('LP')))
  const [query, setQuery] = useState('')
  const panel = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const listId = useId()
  const saidId = useId()
  /** What had the keyboard when the panel came up: it is given back when the panel goes. */
  const from = useRef<Element | null>(null)
  /** Something was opened from the panel: the keyboard is that window's, and is not given back. */
  const chose = useRef(false)

  const all = useMemo(
    () =>
      IN_APPS.filter((id) => id === ONE_PAGER_FILE || !held(id))
        .map((id) => ({ id, name: nameOf(id), words: [nameOf(id), ...alsoCalled(id)].map(folded) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [],
  )
  const q = folded(query.trim().replace(/\s+/g, ' '))
  // (a name is found by any run of its letters; another word for an app by how it begins)
  const shown = q ? all.filter((app) => app.words[0]!.includes(q) || app.words.slice(1).some((word) => word.startsWith(q))) : all

  // The caret is in the field at once; and when the panel goes, the keyboard goes back to where it was
  useLayoutEffect(() => {
    from.current = document.activeElement
    field.current?.focus({ preventScroll: true })
    return () => {
      if (chose.current) return
      // (to what had it; and where that has gone meanwhile, a menu's item say, to Apps' own icon on the desk)
      const back = [from.current, document.querySelector('[data-desk="apps"]')].find((el): el is HTMLElement => el instanceof HTMLElement && takesFocus(el))
      back?.focus({ preventScroll: true })
    }
  }, [])

  // The window loses the page (another tab, another app): the panel goes, as a Mac's does. And while it is up
  // the keyboard is its own, wherever it has got to: Escape puts it away, and anything else that would take the
  // keyboard out of it (a window that opens under it, a press that lands on nothing) gives it back to the field
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape' || panel.current?.contains(e.target as Node)) return
      e.preventDefault()
      hideApps()
    }
    const kept = (e: FocusEvent) => {
      // (not as it goes: the keyboard is then on its way back to where it was)
      if (!appsPanel.get().open || !panel.current || panel.current.contains(e.target as Node)) return
      field.current?.focus({ preventScroll: true })
    }
    window.addEventListener('blur', hideApps)
    window.addEventListener('keydown', key, true)
    document.addEventListener('focusin', kept)
    return () => {
      window.removeEventListener('blur', hideApps)
      window.removeEventListener('keydown', key, true)
      document.removeEventListener('focusin', kept)
    }
  }, [])

  const choose = (id: InApps) => {
    chose.current = true
    hideApps()
    ;(OPENS[id] ?? (() => launch(id as AppId)))()
  }

  const apps = () => Array.from(panel.current?.querySelectorAll<HTMLElement>('.appsp__app') ?? [])

  /** The app above or below one: the nearest in the next line that way, or null where there is no such line. */
  const inLine = (at: HTMLElement, down: boolean) => {
    const here = at.getBoundingClientRect()
    const others = apps().filter((el) => (down ? el.getBoundingClientRect().top > here.top + 4 : el.getBoundingClientRect().top < here.top - 4))
    if (!others.length) return null
    const line = down ? Math.min(...others.map((el) => el.getBoundingClientRect().top)) : Math.max(...others.map((el) => el.getBoundingClientRect().top))
    const row = others.filter((el) => Math.abs(el.getBoundingClientRect().top - line) < 4)
    return row.reduce((a, b) => (Math.abs(b.getBoundingClientRect().left - here.left) < Math.abs(a.getBoundingClientRect().left - here.left) ? b : a))
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // (nothing typed here is the desk's: Select All, F6, a window's arrows)
    e.stopPropagation()
    const list = apps()
    const on = document.activeElement as HTMLElement | null
    const at = on ? list.indexOf(on) : -1
    const inField = on === field.current
    if (e.key === 'Escape') {
      e.preventDefault()
      return hideApps()
    }
    if (e.key === 'Tab') {
      // The keyboard stays in the panel: from the field to the apps and round again
      e.preventDefault()
      if (inField) (e.shiftKey ? list[list.length - 1] : list[0])?.focus()
      else if (e.shiftKey ? at <= 0 : at === list.length - 1) field.current?.focus()
      else list[at + (e.shiftKey ? -1 : 1)]?.focus()
      return
    }
    if (inField) {
      if (e.key === 'Enter') {
        e.preventDefault()
        if (shown[0]) choose(shown[0].id)
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        list[0]?.focus()
      }
      return
    }
    if (at < 0) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      list[at + (e.key === 'ArrowRight' ? 1 : -1)]?.focus()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      inLine(on!, true)?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      // (from the first line, back up into the field)
      ;(inLine(on!, false) ?? field.current)?.focus()
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      list[e.key === 'Home' ? 0 : list.length - 1]?.focus()
    } else if (e.key === 'Backspace' || (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey)) {
      // Something typed with the keyboard on an app is meant for the search: the field takes it
      field.current?.focus()
    }
  }

  const icon = (id: InApps): ReactNode => (id === ONE_PAGER_FILE ? <OnePagerIcon /> : id === 'updates' ? <FolderIcon locked={locked} kind="documents" /> : <AppIcon id={id} />)
  const count = shown.length === 1 ? '1 app' : `${shown.length} apps`

  return (
    <div className="appsp">
      {/* A press anywhere else puts it away and does nothing more: this takes that press, so that nothing under
          it does. (It goes on the click, as the menu bar's does: a finger's click comes after its press. And not
          on the second click of a double-click: an icon on the desk that is already picked opens at the first
          click of one, and the second would land here and put away what the first had just let down) */}
      <div className="appsp__away" aria-hidden onMouseDown={(e) => e.preventDefault()} onClick={(e) => e.detail < 2 && hideApps()} />
      <div
        ref={panel}
        className="appsp__panel"
        role="dialog"
        aria-modal="true"
        aria-label={APPS.apps.name}
        onKeyDown={onKey}
        // (a press on the glass itself leaves the keyboard where it is, in the field or on an app)
        onMouseDown={(e) => !(e.target as HTMLElement).closest('button, input') && e.preventDefault()}
      >
        <div className="appsp__head">
          <span className="appsp__glyph">
            <Glyph />
          </span>
          {/* (the field says what a Mac's says, where nothing is typed in it) */}
          <input ref={field} className="appsp__field" type="text" role="searchbox" value={query} placeholder="Applications" aria-label="Search apps" aria-controls={listId} aria-describedby={saidId} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="appsp__body scrolls">
          <ul id={listId} className="appsp__grid" aria-label={APPS.apps.name}>
            {shown.map((app, i) => (
              <li key={app.id}>
                {/* (while something is being looked for, the first found is marked: it is what Return opens) */}
                <button type="button" className="appsp__app" data-apps={app.id} data-top={(q && i === 0) || undefined} aria-label={`${app.name}${app.id === 'updates' && locked ? ', locked' : ''}`} onClick={() => choose(app.id)}>
                  <span className="appsp__icon">{icon(app.id)}</span>
                  <span className="appsp__name">{app.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {!shown.length && (
            <p className="appsp__none">
              <b>No Results for “{sought(query)}”</b>
              <span>Check the spelling or try a new search.</span>
            </p>
          )}
        </div>
        {/* What the search found, said as it changes: how many, and what Return opens */}
        <p id={saidId} className="sr-only" role="status">
          {!shown.length ? `No apps for ${sought(query)}.` : q ? `${count}. Return opens ${shown[0]!.name}.` : `${count}.`}
        </p>
      </div>
    </div>
  )
}

// ---- A folder made on the desk, opened (Dom, 2 Dec, evening: "Add create folder functionality on desktop with the
// ability to name it, and then allow users to drag/drop files into these folders"). It opens as Apps does: the same
// glass in the middle of the desk, headed by the folder's name in place of the field, with what is in it as icons
// that open at a press. An icon carried out of it comes out of the folder: the panel puts itself away as the carry
// begins, so that the desk is there to put it on (os/carry.ts, os/layout.ts). An empty one says so, quietly.

function FolderPanel({ id }: { id: string }) {
  const folder = useStore(layout, (s) => s.folders.find((f) => f.id === id) ?? null)
  const panel = useRef<HTMLDivElement>(null)
  const headId = useId()
  const from = useRef<Element | null>(null)
  const chose = useRef(false)

  // The keyboard is on the first thing in it at once (or the panel, where it is empty); given back when it goes
  useLayoutEffect(() => {
    from.current = document.activeElement
    ;(panel.current?.querySelector<HTMLElement>('.appsp__app') ?? panel.current)?.focus({ preventScroll: true })
    return () => {
      if (chose.current) return
      const back = [from.current, document.querySelector(`[data-desk="${id}"]`)].find((el): el is HTMLElement => el instanceof HTMLElement && takesFocus(el))
      back?.focus({ preventScroll: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    window.addEventListener('blur', hideApps)
    return () => window.removeEventListener('blur', hideApps)
  }, [])

  // (a folder deleted while it is open: the panel goes with it)
  useEffect(() => {
    if (!folder) hideApps()
  }, [folder])
  if (!folder) return null

  const things = folder.items.flatMap((item) => {
    const thing = deskThing(item)
    return thing ? [{ id: item, ...thing }] : []
  })

  const choose = (open: () => void) => {
    chose.current = true
    hideApps()
    open()
  }

  /** Carried out of the panel: picked up as any icon on the desk is, the panel put away, and let go on the desk (or
   * in the Dock, or another folder), where it comes out of this one. */
  const carryOut = (e: ReactPointerEvent<HTMLButtonElement>, item: string) => {
    if (e.pointerType === 'touch' || e.button !== 0) return
    const el = e.currentTarget
    const start = { x: e.clientX, y: e.clientY }
    let lifted: Carry | null = null
    const move = (ev: PointerEvent) => {
      if (!lifted && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 5) return
      if (!lifted) {
        lifted = pickUp(el, item, start, { fromDock: false, dockable: dockable(item) })
        chose.current = true
        document.documentElement.setAttribute('data-wm-busy', '')
        hideApps()
      }
      lifted.move(ev)
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (!lifted) return
      document.documentElement.removeAttribute('data-wm-busy')
      if (ev.type === 'pointercancel') return lifted.cancel()
      if (lifted.drop(ev)) return
      // On the desk, where it was let go: kept on the screen, under the menu bar and over the Dock
      const wide = 92
      const tall = 88
      const dockTop = document.querySelector('.dock__shelf')?.getBoundingClientRect().top ?? window.innerHeight - 96
      const left = Math.max(8, Math.min(window.innerWidth - wide - 8, ev.clientX - wide / 2))
      const top = Math.max(34, Math.min(dockTop - tall - 8, ev.clientY - tall / 2))
      dropOnDesk(item, { r: Math.round(window.innerWidth - left - wide), t: Math.round(top) }, wide, tall)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  /** Along them with the arrows, Home and End to their ends; Escape puts it away; Tab stays in it. */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation()
    const list = Array.from(panel.current?.querySelectorAll<HTMLElement>('.appsp__app') ?? [])
    const at = list.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'Escape') return (e.preventDefault(), hideApps())
    if (e.key === 'Tab') {
      e.preventDefault()
      if (list.length) list[(at + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
      return
    }
    const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : null
    if (to === null || !list.length) return
    e.preventDefault()
    list[Math.max(0, Math.min(list.length - 1, to))]?.focus()
  }

  return (
    <div className="appsp" data-folder-panel={id}>
      <div className="appsp__away" aria-hidden onMouseDown={(e) => e.preventDefault()} onClick={(e) => e.detail < 2 && hideApps()} />
      <div ref={panel} className="appsp__panel" role="dialog" aria-modal="true" aria-labelledby={headId} tabIndex={-1} onKeyDown={onKey} onMouseDown={(e) => !(e.target as HTMLElement).closest('button') && e.preventDefault()}>
        <div className="appsp__head">
          <span className="appsp__glyph" aria-hidden>
            <FolderIcon />
          </span>
          <h2 id={headId} className="appsp__title">
            {folder.name}
          </h2>
        </div>
        <div className="appsp__body scrolls">
          {things.length > 0 ? (
            <ul className="appsp__grid" aria-label={`In ${folder.name}`}>
              {things.map((thing) => (
                <li key={thing.id}>
                  <button type="button" className="appsp__app" data-apps={thing.id} aria-label={thing.name} onPointerDown={(e) => carryOut(e, thing.id)} onClick={() => choose(thing.open)}>
                    <span className="appsp__icon">{thing.icon}</span>
                    <span className="appsp__name">{thing.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="appsp__none">
              <span>This folder is empty.</span>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
