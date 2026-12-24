import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from 'react'
import { startChat } from '../apps/chat'
import { openHall } from '../apps/hall-door'
import { finder, inbox, notes, showInGroup } from '../apps/state'
import { MY_CARD } from '../phone/apps/routes'
import { arriveIn, onPhone, startSystem, unlock, watchHistory } from '../phone/system'
import { asked, isOn, opens, says } from './address'
import { DESK_ONLY } from './apps'
import { Boundary } from './Boundary'
import { cross, showOnDesk, spotOfDesk } from './crossing'
import { keepDesk, restoreDesk, returning } from './deskmemory'
import { mail } from './mail'
import { showing as storesShowing } from './doors'
import { dockPoint } from './dom'
import { preview } from './papers'
import { DATAROOM, room, whenIn } from './room'
import { addressable, addressOf, chairAt, movedAt, personAt, placeOfSpot } from './place'
import { saver, startSaver } from './saver'
import { Arriving, Stalled, unfetched } from './Stalled'
import { useStore } from './store'
import { era } from './era'
import { theme } from './theme'
import { track } from './track'
import { WALLPAPERS } from '../data/wallpapers'
import { DeskWallpaper } from './DeskWallpaper'
import { wallpaper } from './wallpaper'
import { pick } from './workspace'
import { openApp, PHONE_UNDER, setViewport, wm } from './wm'

// The site's root: the wallpaper, and over it either the desktop (the menu
// bar, the desk, the windows, the Dock) or, on a phone-sized screen or when
// the address asks with `?phone`, an iPhone with the same apps, each redrawn as
// its iOS counterpart (src/phone). The root carries the kit's stage class, so
// every kit part inside reads the same look.
//
// The two are separate downloads: a visitor gets the one their screen shows.
// Whichever that is starts loading at once, alongside this file.

const load = {
  surface: () => import('./Surface'),
  phone: () => import('../phone/Phone').then((m) => ({ default: m.Phone })),
}

type Half = keyof typeof load

/** Each half is asked for once and that one asking is what everything waits on: asked for twice, the
 * second would not wait for its stylesheet (it counts as seen) and the phone would be drawn bare. A
 * half that did not arrive is forgotten, so that another go asks afresh. */
const asking: { [H in Half]?: Promise<{ default: ComponentType }> } = {}
function fetchHalf(half: Half): Promise<{ default: ComponentType }> {
  const going =
    asking[half] ??
    (load[half]() as Promise<{ default: ComponentType }>).catch((error: unknown) => {
      delete asking[half]
      throw error
    })
  asking[half] = going
  return going
}

/** The dataroom's logged-out screen (os/Lock.tsx, os/room.ts): asked for by the dataroom alone, where it is
 * what a visit begins with, and the desk is not fetched until someone is about to be let in to it. */
const fetchLock = DATAROOM ? import('./Lock') : null
const Lock = fetchLock ? lazy(() => fetchLock) : null

/** What this screen shows first, already on its way. */
const first: Promise<unknown> = fetchLock ?? fetchHalf(wm.get().compact ? 'phone' : 'surface')

/** The half this screen shows, asked for. Its failing is not said here: where it is drawn says so. */
const fetchShown = () => void fetchHalf(wm.get().compact ? 'phone' : 'surface').catch(() => {})

/** The two as React draws them. Made afresh for another go, when one would not arrive. */
const parts = () => ({ Surface: lazy(() => fetchHalf('surface')), Phone: lazy(() => fetchHalf('phone')) })

/** The half this screen is not showing, fetched once the one it is showing has settled: a window dragged
 * narrow or a tablet turned then has it to hand, connection or none. Not on a screen that could never show it
 * (a phone has no desktop), nor for a visitor who has asked their browser to save data. */
const fetchOther = () => {
  const { compact } = wm.get()
  const long = Math.max(window.screen.width, window.screen.height)
  const short = Math.min(window.screen.width, window.screen.height)
  if (compact && (long < PHONE_UNDER.w || short < PHONE_UNDER.h)) return
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
  void fetchHalf(compact ? 'surface' : 'phone').catch(() => {})
}

/** What the address this visit arrived on asks for: the apps it names, and what is open in the last of
 * them (`?open=portfolio&at=varda`: src/os/place.ts). Read once, as the page loads, because the address
 * is rewritten from then on to follow the visitor. */
const LINKED = { apps: opens(), at: asked('at'), about: says('about') }

interface Boot {
  done(): void
  styled(then: () => void): void
}
const boot = () => (window as { __shrugBoot?: Boot }).__shrugBoot

/** The site is drawn: the loading screen in index.html gives way to it. */
const landed = () => boot()?.done()

/** The site's stylesheet is on. The built page fetches it without holding up the loading screen
 * (tools/page.ts), so the site can be running before it is dressed: nothing is measured or shown until it is. */
const styled = () => new Promise<void>((resolve) => (boot() ? boot()!.styled(resolve) : resolve()))

/** A visit begun is counted, once (os/track.ts): on which layout, and in which year's dress. A reload, or a
 * way back to the page, is the visit that was already under way. (A phone has no era: it is today's.) */
let counted = false
function countVisit() {
  if (counted || returning()) return
  counted = true
  track('visit', { era: wm.get().compact ? 'now' : era.get().is })
}

export function Desktop() {
  const saving = useStore(saver, (s) => s.on)
  const compact = useStore(wm, (s) => s.compact)
  /** In the dataroom: someone is in, and the desk is drawn. (Anywhere else, always.) */
  const inside = useStore(room, (r) => r.in)
  // Light or dark, as chosen (os/theme.ts): the desktop's alone
  const appearance = useStore(theme, (t) => t.is)
  // The year the desk is drawn as (os/era.ts): today's, or 2002's, which is light whatever the appearance
  const year = useStore(era, (e) => e.is)
  const then = !compact && year !== 'now'
  const showing = useStore(wallpaper, (s) => (s.picked ? s.picked.id : WALLPAPERS[s.at]!.id))
  const [booted, setBooted] = useState(false)
  const [part, setPart] = useState(parts)
  /** Why there is nothing to draw: half of the site did not arrive, or it fell over. */
  const [failure, setFailure] = useState<'fetch' | 'crash'>('fetch')
  /** The opening has played: the chat is open and under way. */
  const started = useRef(false)
  /** The same, as something to draw on: the desk is as the visit found it, and can be kept from here on. */
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    const fit = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  // The phone's screens are steps in the browser's history
  useEffect(() => watchHistory(), [])

  // The desk arrives, then the group chat opens out of its icon and begins
  useEffect(() => {
    const { apps: extra, at } = LINKED
    const named = extra[extra.length - 1]
    const quiet = isOn('still')
    countVisit()
    // A phone picks up where a reload left it; a new visit starts on its Lock Screen. A link that names
    // an app arrives in it (the last one named) with the phone already unlocked: no Lock Screen first,
    // and for the chat, the conversation itself
    const resumed = startSystem()
    // (some windows are the desktop's alone, and an address that names one names nothing on a phone: the
    // visit begins as any does, and beside other names the others open)
    const wanted = wm.get().compact ? extra.filter((id) => !DESK_ONLY.includes(id)).pop() : named
    if (wm.get().compact && !resumed && wanted) {
      if (onPhone(wanted)) {
        // (a link that names a chair arrives in its studio: its color is picked, as a press on its slab picks it)
        const chair = wanted === 'workspace' ? chairAt(at) : null
        if (chair) pick({ id: chair.id, color: chair.color, shift: chair.shift })
        const { stack, sheet } = placeOfSpot({ app: wanted, at })
        arriveIn(wanted, stack, sheet)
        // A link to one person's reply: the conversation opens at what they said
        const who = wanted === 'messages' ? personAt(at) : null
        if (who !== null) showInGroup(who)
      }
      // An app the phone does not have. About Shrug is the desktop's: who Shrug is, on a phone, is on Shrug's
      // own card in Contacts, so that is where a link to it arrives. (Settings, which an old link may still
      // name, is nowhere on the phone: its Home Screen, unlocked)
      else if (LINKED.about) arriveIn('finder', [MY_CARD])
      else unlock()
    }
    let gone = false
    let t1: ReturnType<typeof setTimeout> | undefined
    let t2: ReturnType<typeof setTimeout> | undefined
    let t3: ReturnType<typeof setTimeout> | undefined
    let stopWaiting = () => {}
    const open = () => {
      if (gone) return
      landed()
      if (room.get().in) return arrive()
      // The dataroom: the logged-out screen is what is drawn. The desk arrives once someone is in, and a phone
      // is past its own Lock Screen by then: they have just unlocked it
      stopWaiting = whenIn(() => {
        if (wm.get().compact) unlock()
        const drawn = () => requestAnimationFrame(() => requestAnimationFrame(arrive))
        void fetchHalf(wm.get().compact ? 'phone' : 'surface').then(drawn, arrive)
      })
    }
    const arrive = () => {
      if (gone) return
      t1 = setTimeout(() => setBooted(true), 60)
      t2 = setTimeout(
        () => {
          started.current = true
          // A reload brings the desk back as it was left (src/os/deskmemory.ts). A visit beginning opens the
          // conversation, and the windows its link names, the last of them showing what the link says
          const restored = !wm.get().compact && returning() && restoreDesk()
          // (.VIP on a thing's page inside it is loaded again on that page: the address names it, Dom, 2 Dec,
          // "Users should be able to view products on the details page + checkout within My VIP")
          // (and YouTube on the video, Hall of Fame on the company: neither window keeps its own over a reload)
          if (restored && (named === 'myvip' || named === 'youtube' || named === 'halloffame') && at) showOnDesk({ app: named, at })
          if (!wm.get().compact && !restored) {
            if (!isOn('empty')) openApp('messages', dockPoint('messages'))
            if (named) showOnDesk({ app: named, at })
            extra.forEach((id) => openApp(id, dockPoint(id)))
            // A link that still names one of the two conversations whose posts are the Hall of Fame's now (Dom,
            // 1 Dec: os/place.ts, movedAt) opens them where they are: Hall of Fame, in front, under its Portfolio
            // tab. In 2002, which has no Hall of Fame, it is a link to Messages and no more
            if (named === 'messages' && movedAt(at) && era.get().is === 'now') (openHall(null, 'portfolio'), openApp('halloffame', dockPoint('halloffame')))
          }
          setSettled(true)
          // The group chat plays whichever is showing: on a phone its replies arrive as notifications
          startChat()
          if (isOn('saver') && !wm.get().compact) startSaver()
        },
        quiet ? 0 : 520,
      )
      t3 = setTimeout(fetchOther, 6000)
    }
    // Once what this screen shows has arrived and been drawn: the chat opens out of a Dock that is there
    void Promise.all([first, styled()]).then(
      () => requestAnimationFrame(() => requestAnimationFrame(open)),
      () => open(),
    )
    return () => {
      gone = true
      stopWaiting()
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
  }, [])

  // On the desktop the address names the window in front and what it is showing, so a link copied from it
  // opens there (the iPhone's does the same as it moves: src/phone/system.ts), and the desk is kept for a reload
  useEffect(() => {
    if (!settled || compact) return
    const stopKeeping = keepDesk()
    let last = ''
    const tell = () => {
      if (!addressable()) return
      const address = addressOf(spotOfDesk())
      if (address === last) return
      last = address
      try {
        history.replaceState(history.state, '', address)
      } catch {
        // An address the page may not write: it keeps the one it has
      }
    }
    const stops = [wm, finder, notes, inbox, mail, storesShowing, preview].map((store) => store.subscribe(tell))
    tell()
    return () => {
      stopKeeping()
      stops.forEach((stop) => stop())
    }
  }, [settled, compact])

  // The layout changed under a visit already going: the visitor is put where
  // they were in the other one, and its conversation starts too
  useEffect(() => {
    if (!started.current) return
    cross(compact)
    if (!compact) startChat()
  }, [compact])

  return (
    <div className="os ss-stage" data-theme={compact || then ? 'light' : appearance} data-era={then ? year : undefined} data-greys="cool" data-palette="accent" data-fidelity="standard" data-booted={booted || undefined} data-saving={saving || undefined} data-compact={compact || undefined} data-wallpaper={showing}>
      <div className="os__wallpaper" aria-hidden>
        <DeskWallpaper />
        <div className="os__grain" />
      </div>
      {/* The page's own heading: in a banner, so that nothing on the page sits outside a landmark */}
      <header className="sr-only">
        <h1>{DATAROOM ? 'Shrug Dataroom' : 'Shrug: what people say, the portfolio and FAQs'}</h1>
      </header>
      {/* The dataroom's logged-out screen: all there is until someone is in, when it lifts off the desk */}
      {Lock && (
        <Boundary fallback={() => <Stalled kind="fetch" onRetry={() => window.location.reload()} />}>
          <Suspense fallback={null}>
            <Lock onNear={fetchShown} />
          </Suspense>
        </Boundary>
      )}
      {/* One for each: a size change away from the half that failed puts the other back as it was */}
      {inside && (
        <Boundary
          key={compact ? 'phone' : 'desk'}
          onError={(error) => {
            const missing = unfetched(error)
            setFailure(missing ? 'fetch' : 'crash')
            // Asked for again the next time its turn comes, where the browser will ask again
            if (missing) setPart(parts())
          }}
          fallback={(retry) => <Stalled kind={failure} onRetry={retry} />}
        >
          <Suspense fallback={<Arriving />}>{compact ? <part.Phone /> : <part.Surface />}</Suspense>
        </Boundary>
      )}
    </div>
  )
}
