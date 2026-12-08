import { createStore } from './store'

// The dataroom (Dom, 7 Dec: "we're going to launch a private version of the website on a domain called
// dataroom.vip … The key thing here is that the front end on load will bring up that logged out screen").
// It is this site, built with VITE_DATAROOM=1 and served by a server that has DATAROOM=1 (store/api/_lib/
// dataroom.ts): on load there is the logged-out screen (os/Lock.tsx) and nothing else, and the desk is drawn
// once someone who is on its list has logged in. Every other build is the site as it has always been, and
// nothing here is in its way.
//
// This file asks nothing of anything, so that everything can ask it.

/** Whether this build is the dataroom. */
export const DATAROOM = import.meta.env.VITE_DATAROOM === '1'

/** Whether someone is in: logged in, on the list, and named. The desk is drawn only while they are
 * (os/Desktop.tsx); until then the logged-out screen is all there is. Anywhere but the dataroom, always. */
export const room = createStore<{ in: boolean }>({ in: !DATAROOM })

/** Runs once someone is in: at once if they are, and otherwise when they are. Gives back how to stop waiting. */
export function whenIn(then: () => void): () => void {
  if (room.get().in) return then(), () => {}
  const stop = room.subscribe(() => {
    if (!room.get().in) return
    stop()
    then()
  })
  return stop
}

/** Where it is kept that this browser was in when the page was last up: a mark, and nothing of who. */
const WAS_IN = 'shrug:room.in'

/** Notes that someone is in on this browser, or is in no longer. */
export function markIn(yes: boolean): void {
  try {
    if (yes) window.localStorage.setItem(WAS_IN, '1')
    else window.localStorage.removeItem(WAS_IN)
  } catch {
    // Nowhere to keep it: the page comes back at the logged-out screen, as it always did
  }
}

/** Whether someone was in on this browser when the page was last up, and has not logged out or been put out
 * since: the page has been loaded again under them (by them, or by itself for a new build: os/rebuilt.ts). The
 * logged-out screen is not put in front of them while the server is asked who they are (os/Lock.tsx; Dom, 9 Dec:
 * "threw me out of the ShrugOS and into the logged out screen again briefly before reloading into the
 * experience"). It lets nobody in: what is drawn, and when, is still the server's to say. */
export function cameBack(): boolean {
  try {
    return DATAROOM && window.localStorage.getItem(WAS_IN) === '1'
  } catch {
    return false
  }
}

let again = false
/** Begins the page again, at the logged-out screen with nothing drawn under it. Asked for by more than one
 * thing at once (whoever logs out, and the screen that sees them gone), it happens once. */
export function beginAgain(): void {
  if (again) return
  again = true
  markIn(false)
  window.location.reload()
}
