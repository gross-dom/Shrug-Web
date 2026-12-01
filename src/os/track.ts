import { soundEvent, type EventName, type Layout, type Level, type PropsOf, type Tracked } from '../../store/shared/events'
import { createStore } from './store'

// What people do on the site, counted (Dom, 1 Dec: "How are we tracking people using the product? What are
// they doing? How do we look at this?"). One function, `track`, called at the one place each thing happens,
// and a short, fixed list of the things it counts (store/shared/events.ts: a visit begun, an app opened, a
// product looked at, checkout begun, an order placed, and so on). The Dashboard is where it is looked at
// (src/apps/Dashboard.tsx), and is Shrug's own.
//
// Privacy, by design:
//   - No outside service, and no cookie. Nothing here loads anyone else's script or talks to anyone else.
//   - An event carries no email address, name, phone number, address or anything typed. It has the event's
//     name, the time, the level of whoever did it (visitor, member, whitelisted, LP), the layout (desktop or
//     phone), and at most a few small things from fixed lists: which app, which kind of product, a rounded
//     dollar amount, a number of points. The list is checked as the site is built, and again as each event
//     is kept (`soundEvent`), so nothing else can be put in one.
//   - A browser that says Do Not Track, or sends the Global Privacy Control signal, switches all of it off:
//     nothing is recorded and nothing is sent.
//   - The demo (which is what is deployed today) sends nothing anywhere. Its events are kept in this
//     browser's own storage, the newest few thousand, so that the Dashboard has something real to show of
//     one's own use. `?reset` forgets them with the rest of what the demo keeps (os/fresh.ts).
//   - The real site (a build with VITE_ACCOUNT=live) keeps nothing in the browser: it posts events to its own
//     server, at /api/event, a few at a time (store/api/event.ts). They say no more there than they do here,
//     and the server counts nobody who is not logged in as anything but a visitor. It keeps them in a small
//     Postgres of its own, a row to an event with nothing of who sent it (store/README.md, "The events
//     store"), and sums them for the Dashboard, for Shrug's team alone.

const LIVE = import.meta.env.VITE_ACCOUNT === 'live'

/** Where the demo keeps its events, in this browser. */
const KEPT = 'shrug:events.v1'
/** How many it keeps: the newest of them. (A browser's storage is small, and the wall's photos are kept there too.) */
export const MOST = 3000

/** Where the real site sends them, how many go at once, and how long the first of a batch waits for the rest. */
const INBOX = '/api/event'
const BATCH = 20
const SOON = 5000

/** Whether this browser has asked not to be tracked: Do Not Track, or the Global Privacy Control. */
export function optedOut(): boolean {
  if (typeof window === 'undefined') return true
  const nav = navigator as Navigator & { doNotTrack?: string | null; msDoNotTrack?: string | null; globalPrivacyControl?: boolean }
  const said = [nav.doNotTrack, (window as Window & { doNotTrack?: string | null }).doNotTrack, nav.msDoNotTrack]
  return nav.globalPrivacyControl === true || said.some((value) => value === '1' || value === 'yes')
}

// ---- Who did it, and on which layout. This file asks nothing of the rest of the site: what knows tells it
// (the account, os/account.ts; the windows, os/wm.ts), as the windows are told when to pile (wm.ts, pileWhen).

let level: Level | null = null
let layout: () => Layout = () => 'desktop'
/** What happened before it was known who is here (as a page loads, it is being asked): kept once it is. */
let waiting: Omit<Tracked, 'level'>[] = []

/** The level of whoever is here, said whenever it changes; null while it is not known yet. */
export function levelIs(now: Level | null) {
  level = now
  if (!now || !waiting.length) return
  const held = waiting
  waiting = []
  for (const made of held) keep({ ...made, level: now })
}

/** How to ask which layout the site is showing. */
export const layoutBy = (ask: () => Layout) => void (layout = ask)

// ---- Recording

/** Counts up as events are kept: what shows them (the Dashboard) reads them again when it does. */
export const tracked = createStore(0)

type Says<E extends EventName> = keyof PropsOf<E> extends never ? [] : [says: PropsOf<E>]

/** Records that something happened: one of the events on the list, with what that event says and no more. */
export function track<E extends EventName>(event: E, ...[says]: Says<E>) {
  if (optedOut()) return
  const made = { event, at: Date.now(), layout: layout(), ...(says ? { props: says as Record<string, string | number | boolean> } : {}) }
  if (level) keep({ ...made, level })
  else if (waiting.length < 50) waiting.push(made)
}

function keep(made: Tracked) {
  // (read as anything kept is read: only what the list names goes any further)
  const sound = soundEvent(made)
  if (!sound) return
  if (LIVE) return post(sound)
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEPT) ?? '[]') as unknown
    window.localStorage.setItem(KEPT, JSON.stringify([...(Array.isArray(kept) ? kept : []), sound].slice(-MOST)))
  } catch {
    // No storage, or no room in it: this one is not kept, and nothing else is disturbed
  }
  tracked.set((n) => n + 1)
}

/** The events this browser has kept, oldest first. (The demo's: the real site keeps none here.) */
export function readEvents(): Tracked[] {
  if (LIVE || typeof window === 'undefined') return []
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEPT) ?? '[]') as unknown
    return Array.isArray(kept) ? kept.map((one) => soundEvent(one)).filter((one): one is Tracked => !!one) : []
  } catch {
    return []
  }
}

// ---- The real site: to its own server, a few at a time

const queue: Tracked[] = []
let timer: ReturnType<typeof setTimeout> | undefined

function post(made: Tracked) {
  queue.push(made)
  if (queue.length >= BATCH) return send()
  timer ??= setTimeout(send, SOON)
}

/** Sends what is waiting. `leaving`: the page is going, and a beacon gets there where a request would be dropped. */
function send(leaving = false) {
  clearTimeout(timer)
  timer = undefined
  while (queue.length) {
    const body = JSON.stringify({ events: queue.splice(0, BATCH) })
    if (leaving && navigator.sendBeacon?.(INBOX, new Blob([body], { type: 'application/json' }))) continue
    void fetch(INBOX, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, credentials: 'same-origin', keepalive: true }).catch(() => {
      // Not delivered: a count is not worth a second try, or anything said to the visitor
    })
  }
}

if (LIVE && typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => send(true))
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && send(true))
}
