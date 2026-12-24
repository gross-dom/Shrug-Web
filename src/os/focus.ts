import { useLayoutEffect, useRef } from 'react'

// Where the keyboard is, kept sensible as things open and close. Whatever
// opens over the page (a menu, a popover, a sheet, a folder, an app) takes
// the keyboard in; when it closes, the keyboard goes back to what opened it,
// so the next Tab carries on from there and a screen reader has something to
// read. Without this it falls to the page itself, which is nowhere.

// Whose hand is on the page. The site gives the keyboard to things itself (the first thing on the
// Home Screen as the phone opens, a screen that has just been pushed), and a browser draws a ring
// round whatever is given it that way. That ring is for someone using a keyboard: after a touch or
// a press of the mouse there is nobody to show it to, and a ring round a widget nobody tabbed to
// is only a mark on the screen. A browser does not always tell the two apart itself: what the site
// focuses after a click on bare wallpaper, or before anything has been pressed at all (a reload),
// it rings as if a key had been used. So the page says which it was last (`data-input` on the
// root: "touch" for a hand on the page itself, a finger's or a mouse's, and from the start, when
// nothing has been used yet), and the stylesheets leave the ring off then (base.css). The next key
// pressed brings it back.
//
// Not a key that only types, though. Whoever has clicked in a field and is writing an address or a code in it, and
// presses Return at its end, has not used the keyboard to go from one thing to another: what the site opens next (the
// dataroom's desk after its code, Own after .VIP's Email or Code) came up ringed whole, for nobody. So a key pressed in
// a field leaves the page saying what it said, unless it is one that moves about (Tab, Escape, up and down a list, F6)
// or a shortcut that is not the field's own. Someone who came to the field with Tab is at the keyboard already, and stays so.

/** Somewhere words are typed. */
const typedIn = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || el.matches('textarea, input:not(:is([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="reset"], [type="color"], [type="file"]))'))
/** The keys that go somewhere, from a field too. */
const MOVES = /^(Tab|Escape|ArrowUp|ArrowDown|PageUp|PageDown|ContextMenu|F\d+)$/
/** The letters that are a field's own with Command or Control: all of it, copy, paste, cut, and undo. */
const FIELDS_OWN = /^[acvxyz]$/i
const types = (e: KeyboardEvent) => typedIn(e.target) && !MOVES.test(e.key) && !((e.metaKey || e.ctrlKey) && e.key.length === 1 && !FIELDS_OWN.test(e.key))

if (typeof window !== 'undefined') {
  const root = document.documentElement
  const pointed = () => root.setAttribute('data-input', 'touch')
  pointed()
  window.addEventListener('touchstart', pointed, { passive: true, capture: true })
  window.addEventListener('pointerdown', pointed, { passive: true, capture: true })
  window.addEventListener('keydown', (e) => !types(e) && root.removeAttribute('data-input'), true)
}

/** Can take the keyboard: on the page, drawn, and not shut off. */
export const takesFocus = (el: Element | null | undefined): el is HTMLElement =>
  el instanceof HTMLElement && el.isConnected && !el.closest('[inert]') && el.getClientRects().length > 0

/** The keyboard is nowhere useful: on the page itself, on something that has gone or been shut off, or inside `closing`. */
export function focusLost(closing?: Element | null) {
  const el = document.activeElement
  return !el || el === document.body || !takesFocus(el) || (!!closing && closing.contains(el))
}

const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** The first control inside `root` that Tab would stop on. */
export const firstControl = (root: Element | null | undefined) => [...(root?.querySelectorAll<HTMLElement>(TABBABLE) ?? [])].find(takesFocus) ?? null

/** Puts the keyboard on the first of these that can take it. Says whether one did. */
export function focusFirst(...candidates: (Element | null | undefined)[]) {
  for (const el of candidates) {
    if (!takesFocus(el)) continue
    el.focus({ preventScroll: true })
    if (document.activeElement === el) return true
  }
  return false
}

/** Remembers what has the keyboard now. The function it returns gives the keyboard back there, or
 * failing that to the first of `otherwise` that can take it. */
export function holdFocus() {
  const was = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null
  return (...otherwise: (Element | null | undefined)[]) => focusFirst(was, ...otherwise)
}

/** For something that opens and closes (`open`): what had the keyboard when it opened gets it back when
 * it closes, unless the keyboard has already gone somewhere of its own accord (a press on another
 * control). `otherwise` names where it goes if what opened this is no longer there. */
export function useReturnFocus(open: boolean, otherwise?: () => Element | null | undefined) {
  const giveBack = useRef<ReturnType<typeof holdFocus> | null>(null)
  useLayoutEffect(() => {
    if (open) {
      giveBack.current = holdFocus()
      return
    }
    const give = giveBack.current
    giveBack.current = null
    if (!give) return
    // Once what closed has left the page (or been shut off) the keyboard is with nothing: now it can be told
    const frame = requestAnimationFrame(() => {
      if (focusLost()) give(otherwise?.())
    })
    return () => cancelAnimationFrame(frame)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
}
