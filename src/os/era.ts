import { asked } from './address'
import type { AppId } from './apps'
import { createStore, useStore } from './store'
import { track } from './track'
import { fitToYear, pileWhen, wm } from './wm'

// Change Era (Beta): the desk as it would have been drawn in another year (Dom, 28 Nov). There is one other
// year so far, 2002: Mac OS X 10.2, the Aqua of pinstripes, gel buttons and a flat glass Dock. It is a dress
// for the desk's own parts (the menu bar, the Dock, the desk's icons, a window's bar and controls) and for
// the windows that are a Mac's own, a few at a time; a window that is something else's (Mail, the stores,
// Workspace) keeps the look it has. Nothing in it is Apple's artwork: every part is drawn here, in CSS, after
// Apple's own guidelines of June 2002 and screenshots of that system (styles/era-2002.css says where from).
//
// It is chosen in the sheet at the menu bar's right and in the Shrug menu, and kept in this browser.
// `?era=2002` in the address sets it for that visit without keeping it, and `?era=now` puts today's back.
// Only the desktop has it: a phone's screen is drawn after iOS.

export type Era = 'now' | '2002'
const KEPT = 'shrug:era.v1'

function kept(): Era {
  const said = asked('era')
  if (said === '2002') return '2002'
  if (said === 'now' || said === 'today') return 'now'
  try {
    return window.localStorage.getItem(KEPT) === '2002' ? '2002' : 'now'
  } catch {
    return 'now'
  }
}

export const era = createStore<{ is: Era }>({ is: typeof window === 'undefined' ? 'now' : kept() })

// (in 2002 a window opens a step from the last, as that system's did: wm.ts, piled)
pileWhen(() => era.get().is === '2002')

export function setEra(is: Era) {
  // (counted, os/track.ts: the year the desk was changed to)
  if (era.get().is !== is) track('era_changed', { era: is })
  era.set({ is })
  // (a window that was sized as what it is in the other year is made a size it can be in this one: wm.ts)
  fitToYear()
  try {
    window.localStorage.setItem(KEPT, is)
  } catch {
    // No storage: it is as chosen for as long as the page is open
  }
}

/** The other one: the button that changes era has two to go between, so far. */
export const changeEra = () => setEra(era.get().is === 'now' ? '2002' : 'now')

/** What an app is called in 2002, where what it is called today is a name of a later year. (Spotify began in
 * 2008: the player it is drawn as then is a jukebox, as such players were called.) */
// (the shops keep the names a shop of that year had over its door: today they are Own and Read. And that desk
// keeps the names it was drawn with for those renamed since, FAQs, Workspace and My VIP, which are Notes, WS
// and .VIP today: design on 2002 is paused, and nothing of it is changed)
const NAMES_2002: Record<string, string> = { spotify: 'Jukebox', store: 'ArtStore', books: 'Books', notes: 'FAQs', workspace: 'Workspace', myvip: 'My VIP' }
/** Whether the desk is 2002's just now: the year is, and it is a desktop (a phone has no era). */
export function useThen() {
  const year = useStore(era, (e) => e.is)
  const compact = useStore(wm, (s) => s.compact)
  return year === '2002' && !compact
}

/** What stands in an app's place in 2002, on the desk and in the Dock: the game where Photo Booth is (which
 * did not exist), and nothing where YouTube is (nor did it), nor where ModRetro and Wallpapers are (that
 * year's desk wears its own picture and no other: Dom, 30 Nov). Everything else is itself. */
// (nor where Notepad, Write, Hall of Fame, Netflix and the Dashboard are: each is today's alone)
export const appThen = (id: AppId, then: boolean): AppId | null => (!then ? id : id === 'photobooth' ? 'arcade' : id === 'youtube' || id === 'netflix' || id === 'figma' || id === 'modretro' || id === 'wallpapers' || id === 'notepad' || id === 'write' || id === 'halloffame' || id === 'dashboard' || id === 'folder' || id === 'room' || id === 'made' ? null : id)

export const nameThen = (id: string, name: string, then: boolean) => (then ? (NAMES_2002[id] ?? name) : name)

/** What is written in a window's bar in 2002, where that is not the app's name: Terminal's bar there named
 * the program and the terminal it was on, whatever was being done in it (Dom's picture of one, 30 Nov). The
 * app is still called what it is called (Case Studies) in the Dock and the menus. */
const TITLES_2002: Record<string, string> = { terminal: 'Terminal — ttyp1' }
export const titleThen = (id: string, name: string) => TITLES_2002[id] ?? nameThen(id, name, true)

/** And what a window itself has to say there in place of that, while it has it: that system's Mail had in its
 * bar the name of the mailbox that was open ("In"), not the program's (apps/EraMailApp.tsx). */
export const barSaid = createStore<Record<string, string>>({})
export function barSays(id: string, words: string | null) {
  barSaid.set((said) => {
    if ((said[id] ?? null) === words) return said
    const next = { ...said }
    if (words === null) delete next[id]
    else next[id] = words
    return next
  })
}
