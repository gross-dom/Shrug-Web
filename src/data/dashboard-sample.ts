import type { Layout, Level, Sold, Tracked } from '../../store/shared/events'
import { POINTS } from '../../store/shared/rules'
import type { Sale, Source } from '../os/dashboard'

// Sample figures for the Dashboard (src/apps/Dashboard.tsx), for an address that says ?sample: thirty days of
// made-up events and orders, so that the window can be seen full, by Shrug and by the checks. None of it is
// real, nothing here is kept or sent, and the window says so at its head for as long as it is showing them.
// The same thirty days are made every time (the numbers are drawn from a fixed seed, by how many days ago,
// not by the date), so what is seen today is what is seen tomorrow.

/** A small generator of numbers that look random and are the same every time (mulberry32). */
function seeded(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const APPS = ['finder', 'messages', 'notes', 'workspace', 'store', 'books', 'mail', 'terminal', 'myvip', 'photobooth', 'halloffame', 'spotify', 'updates', 'notepad'] as const
const PHONE_APPS = ['messages', 'finder', 'notes', 'workspace', 'store', 'books', 'myvip', 'terminal'] as const
/** What a thing of each kind costs in the sample, in dollars. (Made up, as all of this is.) */
const PRICES: Record<Sold, number[]> = { chair: [1100, 1000], art: [150, 220], book: [40, 45, 25, 55], other: [20] }

export function sampleSource(now: number): Source {
  const events: Tracked[] = []
  const sales: Sale[] = []
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  for (let ago = 29; ago >= 0; ago--) {
    const rand = seeded(1201 + ago * 97)
    const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)]!
    const day = new Date(today)
    day.setDate(today.getDate() - ago)
    // (two days in seven are quieter, as a weekend is, and the last fortnight busier than the one before. By
    // how many days ago and not by the calendar: the same days are quiet whenever it is looked at)
    const quiet = ago % 7 === 3 || ago % 7 === 4
    const visits = Math.round((quiet ? 9 : 16) * (ago < 14 ? 1.25 : 0.9) + rand() * 8)
    for (let v = 0; v < visits; v++) {
      // (through the day, mostly between nine and nine; today, in the hours there have been)
      let at = ago === 0 ? day.getTime() + Math.floor(rand() * Math.max(1, now - day.getTime() - 600_000)) : day.getTime() + Math.floor((9 + rand() * 12) * 3600_000)
      const layout: Layout = rand() < 0.42 ? 'phone' : 'desktop'
      const r = rand()
      let level: Level = r < 0.68 ? 'visitor' : r < 0.86 ? 'member' : r < 0.93 ? 'whitelisted' : 'lp'
      /** One more thing done on this visit, a little after the last. Nothing in the sample has happened later than now. */
      const add = (event: Tracked['event'], props?: Tracked['props']) => {
        at += Math.floor(15_000 + rand() * 60_000)
        if (at <= now) events.push({ event, at, level, layout, ...(props ? { props } : {}) })
        return at <= now
      }
      add('visit', { era: layout === 'desktop' && rand() < 0.06 ? '2002' : 'now' })
      for (let n = 1 + Math.floor(rand() * 4); n > 0; n--) add('app_opened', { app: layout === 'phone' ? pick(PHONE_APPS) : rand() < 0.5 ? pick(APPS.slice(0, 5)) : pick(APPS) })
      if (level === 'visitor' && rand() < 0.14) {
        add('login_begun')
        if (rand() < 0.55) {
          level = 'member'
          add('account_made')
        }
      } else if (level !== 'visitor' && rand() < 0.3) add('logged_in')
      if (rand() < 0.34) {
        const k = rand()
        const kind: Sold = k < 0.5 ? 'book' : k < 0.86 ? 'art' : 'chair'
        add('product_viewed', { kind })
        if (rand() < 0.4 && add('checkout_begun', { kind }) && rand() < 0.55) {
          const price = pick(PRICES[kind])
          // (with points off, store/shared/rules.ts, nobody uses any: the same numbers are drawn, so that the
          // rest of the sample is as it was, and what would have been points is paid in dollars)
          const some = level !== 'visitor' && rand() < 0.4 ? Math.min(price * 10, kind === 'chair' ? 2000 : 200) : 0
          const used = POINTS ? some : 0
          const p = rand()
          const promo = p < 0.12 ? 'code' : p < 0.2 ? 'referral' : 'none'
          const paid = Math.round((price - used / 10) * (promo === 'code' ? 0.9 : 1))
          if (add('order_placed', { kind, dollars: paid, points: used, promo })) sales.push({ at, kind, dollars: paid, points: used, promo })
        }
      }
      if (level !== 'visitor' && layout === 'desktop' && rand() < 0.1 && add('survey_begun') && rand() < 0.6) add('survey_sent')
      if (rand() < (level === 'lp' ? 0.5 : 0.06)) add('update_opened')
      // (a Library book unlocked with points: not a thing that happens with them off, so none is made. Its
      // numbers are drawn all the same, so that what comes after them in the sample is as it was)
      if (level !== 'visitor' && rand() < 0.05) {
        const cost = rand() < 0.5 ? 10 : 20
        if (POINTS) add('book_unlocked', { points: cost })
        else at += Math.floor(15_000 + rand() * 60_000)
      }
      if (level !== 'visitor' && layout === 'desktop' && rand() < 0.07) add('photo_posted', { what: rand() < 0.8 ? 'photo' : 'zoom', waits: level === 'member' })
      if (layout === 'desktop' && rand() < 0.05) add('wallpaper_set')
      if (layout === 'desktop' && rand() < 0.03) add('era_changed', { era: '2002' })
      if (layout === 'phone' && rand() < 0.12) add('search_made')
      if (rand() < 0.03) add('message_sent', { via: layout === 'desktop' && rand() < 0.4 ? 'mail' : 'messages' })
    }
  }
  events.sort((a, b) => a.at - b.at)
  return { events, sales, members: { member: 148, whitelisted: 23, lp: 31 }, waiting: 3 }
}
