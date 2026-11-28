import { asked } from './address'
import { createStore } from './store'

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

export function setEra(is: Era) {
  era.set({ is })
  try {
    window.localStorage.setItem(KEPT, is)
  } catch {
    // No storage: it is as chosen for as long as the page is open
  }
}

/** The other one: the button that changes era has two to go between, so far. */
export const changeEra = () => setEra(era.get().is === 'now' ? '2002' : 'now')
