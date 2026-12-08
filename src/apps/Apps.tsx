import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { account, isTeam } from '../os/account'
import { ALIASES, APPS, type AppId } from '../os/apps'
import { appsPanel, hideApps, ONE_PAGER_FILE, type InApps } from '../os/apps-panel'
import { pickUp, type Carry } from '../os/carry'
import { dockPoint } from '../os/dom'
import { takesFocus } from '../os/focus'
import { held } from '../os/held'
import { AppIcon, FolderIcon, OnePagerIcon } from '../os/icons'
import { looks } from '../os/looks'
import { openOnePager } from '../os/papers'
import { dropOnDesk, settleDesk } from '../os/layout'
import { hidden, inSight, placeOf, setPlace, tucked } from '../os/settings'
import { useStore } from '../os/store'
import { CartBadge } from '../os/CartBadge'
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
// What it holds is a list of ids: as it comes, os/apps-panel.ts, IN_APPS; and since 7 Dec whichever apps Shrug's
// team has put in it, in Settings, where they are Hidden Apps (os/settings.ts, `tucked`), with the one-pager,
// which is a file and stays. What each opens is what its window opens anywhere; the two that open something
// more particular say so here.
//
// One of the team can carry an app out of it onto the desk, or into the Dock (Dom, 7 Dec: "Niv and team users
// should be able to drag/drop apps in and out of this folder at will"): that moves it out of Apps for them at
// once, as a change made in Settings is drawn, and it is everybody's when it is saved there. (It is said so; Settings is
// not opened for it: Dom, 8 Dec)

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
  // (a folder made on the desk opened as this panel until 3 Dec; it is a window now: apps/Finder.tsx, FolderApp)
  return open ? <Panel /> : null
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

  // (what Settings has put out of the sight of whoever is here is not in it: os/settings.ts)
  const out = useStore(hidden, (line) => line)
  const holds = useStore(tucked, (line) => line)
  // (each app by its name as Settings has set it: os/looks.ts)
  const looked = useStore(looks, (s) => s)
  const all = useMemo(
    () =>
      ([...holds.split(' ').filter(Boolean), ONE_PAGER_FILE] as InApps[])
        .filter((id) => id === ONE_PAGER_FILE || (!held(id) && inSight(id, out)))
        .map((id) => ({ id, name: nameOf(id), words: [nameOf(id), ...alsoCalled(id)].map(folded) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [out, holds, looked],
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

  /** One of the team presses an app here and carries it out: it is out of Apps, where it is let go of (on the
   * desk, in the Dock, in a folder), for them, until they save it in Settings. Let go of on Apps' own icon it is
   * in Apps still. Nobody else can: which apps are in Apps is not theirs to change. */
  const carryOut = (e: ReactPointerEvent<HTMLButtonElement>, id: InApps) => {
    if (id === ONE_PAGER_FILE || e.pointerType === 'touch' || e.button !== 0 || !isTeam(account.get())) return
    const el = e.currentTarget
    const start = { x: e.clientX, y: e.clientY }
    let lifted: Carry | null = null
    const move = (ev: PointerEvent) => {
      if (!lifted && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return
      if (!lifted) {
        lifted = pickUp(el, id, start, { fromDock: false, dockable: true })
        document.documentElement.setAttribute('data-wm-busy', '')
        // (the panel goes, as a Mac's does when something is dragged out of it; the keyboard is not given back to
        // what had it, since the desk is being worked now)
        chose.current = true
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
      // (nothing else on the desk moves for it as it comes out: os/layout.ts, settleDesk)
      settleDesk()
      setPlace(id, 'desk')
      if (!lifted.drop(ev)) {
        // On the desk, where it was let go: kept on the screen, under the menu bar and over the Dock
        const wide = 92
        const tall = 88
        const dockTop = document.querySelector<HTMLElement>('.dock__shelf')?.getBoundingClientRect().top ?? window.innerHeight - 96
        const left = Math.max(8, Math.min(window.innerWidth - wide - 8, ev.clientX - wide / 2))
        const top = Math.max(34, Math.min(dockTop - tall - 8, ev.clientY - tall / 2))
        dropOnDesk(id, { r: Math.round(window.innerWidth - left - wide), t: Math.round(top) }, wide, tall)
      }
      // (it is theirs alone until it is saved, in Settings: it is said so, in the corner where a notification lands, and
      // Settings is not opened for it. Dom, 8 Dec: "If I drag something out of the Apps folder it shouldn't force load
      // settings". os/Surface.tsx, Moved)
      if (placeOf(id) === 'desk') window.dispatchEvent(new CustomEvent('shrug:moved', { detail: { app: id, to: 'desk' } }))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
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
                <button type="button" className="appsp__app" data-apps={app.id} data-top={(q && i === 0) || undefined} aria-label={`${app.name}${app.id === 'updates' && locked ? ', locked' : ''}`} onPointerDown={(e) => carryOut(e, app.id)} onClick={() => choose(app.id)}>
                  <span className="appsp__icon">
                    {icon(app.id)}
                    {app.id === 'myvip' && <CartBadge className="appsp__badge" />}
                  </span>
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
