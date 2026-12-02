import type { AppId } from './apps'

// A window that was closed opens again at its beginning (Dom, 2 Dec: "Reopening an app after closing it should
// open at the beginning step").
//
// Closing a window ends what it was doing. It is done in two halves, by one rule, wherever the window was
// closed from (its red light, Quit in its menu or the Dock's: every one of them is `closeApp`, os/wm.ts):
//
// - what is drawn in it goes: once it has closed, its contents are taken out of the page (os/WindowFrame.tsx),
//   so that everything a window keeps for itself (the step it is on, what was typed in it, a store's pages in
//   their frame, a film playing) is gone, and it is drawn afresh when it is opened again, as on a first visit;
// - and what it keeps outside itself, where other things can reach it (the question Notes is on, the company
//   picked in Portfolio, what a store's door was last asked for), is put back by whoever keeps it: each says
//   here, once, what putting it back is (`onClosed`), and is told when the window has closed (`closed`).
//
// What is the visitor's and not the window's is never put back by this: who is logged in, the appearance, the
// wallpaper, a document they wrote, what they bought, the color WS wears in the Dock, and Mail let in by its
// password (os/mail.ts: closed and opened again, Mail does not ask again; a reload does).
//
// .VIP is the one window with something more kept over a close: the address it is viewing as, whether given by
// someone not logged in or looked as by someone who is (os/forwhom.ts). Closed and opened again it is still
// viewing as that address, on its first part, Read, and not on its pane (Dom, 2 Dec: "Closing the app and
// re-opening it should keep them 'viewing' as the email user, rather than resetting to the home page. This is the
// only app with this interaction"). Everything else in it begins again, as in any window.
//
// And nothing else is closing: a window put in the Dock, hidden, behind another, under the screen saver, or
// brought back by a reload (os/deskmemory.ts) is where it was left.
//
// A way in that names a place in the window (a piece, a book, a question, a document) still goes there: it says
// so after the window was closed, and is answered by the window as it is drawn afresh.

const resets = new Map<AppId, (() => void)[]>()

/** Says what putting a window's kept place back is, for when that window has closed. */
export function onClosed(id: AppId, reset: () => void) {
  resets.set(id, [...(resets.get(id) ?? []), reset])
}

/** The window has closed (os/wm.ts, `closeApp`, once its closing has played): what it kept is put back. */
export function closed(id: AppId) {
  for (const reset of resets.get(id) ?? []) reset()
}
