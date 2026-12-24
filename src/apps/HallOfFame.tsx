import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowLeft, Check, Search, X } from 'lucide-react'
import { COMPANIES, FAMED, isPost, PARTS, VOICES, type Thing } from '../data/halloffame'
import type { Quoted } from '../data/modretro'
import { Window } from '../kit/window'
import { isOn } from '../os/address'
import { shows, useDoor } from '../os/doors'
import { LogoDisc } from '../os/icons'
import { useThen } from '../os/era'
import { slug } from '../os/place'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { hallDoor, type HallTab } from './hall-door'
import { CompanyLogo } from './portfolio-ui'
// (a post as X sets one out, and what goes with it: lifted to hall-posts.tsx for the phone's Hall of Fame too, Dom, 3 Dec)
import { Badge, Card, companyOf, Face, Mark, NEW_TAB, out, postsOf, SaidCard, SHRUG_ON_X } from './hall-posts'
import '../styles/desk/hall.css'

export { hallDoor, openHall } from './hall-door'
export { short } from './hall-posts'

// Hall of Fame (Dom, 30 Nov: "Create a new app called 'Hall of Fame', with the Twitter (X) logo. This is an
// experience very similar to what we currently have for the ModRetro app. We have lists of tweets already
// celebrating these companies that are being built as group chat messages so re-use these tweets here. Keep
// For You as a randomised view of all of them. Remove Videos as a tab. Find a simple way to display switchers
// between the different companies that fits into the feed view that Twitter has. Add a tab next to For You
// called Calendar which features all of the tweets inside the Shrug calendar.")
//
// It was ModRetro's window, which is a shop now (apps/ModRetro.tsx): the same page, set out as X's own is with
// its lights out. Black, a column of posts with its tabs along the head, and beside it, past a hairline, what
// this is, the companies, and who is speaking. (The posts begin at the window's left edge and take all the room
// the column beside leaves: Dom, 2 Dec, "Remove the left line and use that space for the for you/portfolio/tweets
// entirely". They were 600 wide between two hairlines, in the middle of an empty band.) A post is as X shows one: the person's picture,
// their name and its mark, their handle and the day; what they said, with the people, tags and pages in it in
// blue; its photographs in X's grids and its video; a post it quotes, or the one it answers; and under it how
// many answered and liked it.
//
// It is a simplified one, and nothing in it is pretend. Everything that looks as if it can be pressed goes
// somewhere real, in a tab of its own: a post to itself on X (where its replies are), a person to their page
// there, a link to its page, and the row under a post to X's own ways to answer, repost and like it. A video
// is the one thing that stays here: it plays where it is, from X's own address.
//
// Its two tabs hold the same things (Dom, 1 Dec: "Remove Calendar from Hall of Fame, Portfolio (in messages)
// should replace it, using actual tweets and content from the 'Creator Products' group chat to fill"). For You
// is all of them, in an order of its own each visit. Portfolio is all of them in a kept order: the posts that
// were the Portfolio conversation in Messages, as they stood there, and then what was the Creator Brands
// conversation, each thing under its brand's name (data/halloffame.ts, PARTS). Some of the brands' are not
// posts on X: words Shrug kept as a screenshot, or from a wall of their own. Those are set out as a post is
// with what is known of them, say which page they are from, and have nothing under them.
//
// The companies are the list in the column beside, and that list is the one way to narrow the posts to a
// company (Dom, 1 Dec: "Remove top horizontal scroll and keep the right sided Companies list inside Hall of
// Fame — make it clear which one I'm clicked on"): the one chosen is the row with a white tick at its end, and
// the posts' own head says whose they are, with the way back to everyone's. A window too narrow for the
// column has the list behind a button in that head. The field searches whichever tab is showing. It is on
// today's desk only: in 2002 (Change Era) there is no such window, and one asked for by an address says so.

type Tab = HallTab
const TABS: { id: Tab; label: string }[] = [
  { id: 'foryou', label: 'For You' },
  { id: 'portfolio', label: 'Portfolio' },
]

/** Everything a post says, in plain words: what the field searches. */
const said = (post: Quoted) => [post.by.name, post.by.handle, ...post.text.map((run) => run.t), post.article?.title ?? ''].join(' ').toLowerCase()
/** Each thing, as the field searches it: worked out as it is first looked for (Settings can change what a thing is filed under). */
const SAID = new WeakMap<Thing, string>()
const saidOf = (thing: Thing) => SAID.get(thing) ?? SAID.set(thing, (isPost(thing) ? [said(thing), thing.about, thing.quoted ? said(thing.quoted) : ''] : [thing.by.name, ...thing.text.map((run) => run.t), thing.about, thing.re?.by.name ?? '', thing.re?.text ?? '']).join(' ').toLowerCase()).get(thing)!

/** The posts, put in an order of their own for this visit: "For You" is all of them, shuffled (Dom, 30 Nov:
 * "Keep For You as a randomised view of all of them"). A desk asked to keep still (?still) has them as saved. */
function shuffled<T>(all: T[]): T[] {
  const out = [...all]
  if (isOn('still')) return out
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** The companies, as a list to choose from: All at its head, then each company that has a post, the most
 * spoken of first, with its logo and how many posts it has. It is the one way to narrow the posts to a
 * company (Dom, 1 Dec), so every company is in it, all of it showing (Dom, 2 Dec: "Remove the scroll inside,
 * just display all of the companies"), and the one chosen is the row with a white tick at its end, the row
 * the list says is current (Dom, 2 Dec: "Remove the white background, just use a white check"). Pressed again, the
 * chosen row gives way to All. From the keyboard the list is one stop, on the chosen row; the arrows go along
 * it, Home and End to its ends, and Return or the space bar chooses. */
function Companies({ about, onPick }: { about: string | null; onPick: (name: string | null) => void }) {
  const onKey = (e: KeyboardEvent<HTMLUListElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('button')]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    e.preventDefault()
    rows[e.key === 'Home' ? 0 : e.key === 'End' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
  }
  const row = (name: string | null, posts: number, logo: ReactNode) => {
    const on = about === name
    return (
      <li key={name ?? ''}>
        <button type="button" aria-current={on ? 'true' : undefined} tabIndex={on ? 0 : -1} data-company={name ?? ''} onClick={() => onPick(on ? null : name)}>
          {logo}
          <span className="mr-trends__name">
            <b>{name ?? 'All'}</b>
            <span>{postsOf(posts)}</span>
          </span>
          {on && <Check className="mr-trends__on" size={18} strokeWidth={2.6} aria-hidden />}
        </button>
      </li>
    )
  }
  return (
    <ul className="mr-trends" onKeyDown={onKey}>
      {/* (All is under Shrug's own mark, as the box over this one is) */}
      {row(
        null,
        FAMED.length,
        <span className="mr-trends__all" aria-hidden>
          <LogoDisc size={40} />
        </span>,
      )}
      {COMPANIES.map((company) => row(company.name, company.posts, <CompanyLogo company={companyOf(company.name)} size={40} />))}
    </ul>
  )
}

export function HallOfFameApp() {
  // (in 2002, Change Era, there is no such thing: it is today's alone)
  return useThen() ? <EraNotYet name="Hall of Fame" /> : <HallToday />
}

function HallToday() {
  const shown = useStore(wm, (s) => s.wins.halloffame.open && !s.wins.halloffame.minimized)
  const [tab, setTab] = useState<Tab>(hallDoor.get().tab)
  /** The one company being looked at; none, for all of them. */
  const [about, setAbout] = useState<string | null>(hallDoor.get().about)
  const [query, setQuery] = useState('')
  /** In a window too narrow for the column beside: the list of companies is showing where the posts are. */
  const [listing, setListing] = useState(false)
  /** The one video that is playing, by its post and which of the post's it is. */
  const [playing, setPlaying] = useState<string | null>(null)
  // A video plays for as long as its window can be seen: closed or minimized, it stops
  useEffect(() => {
    if (!shown) setPlaying(null)
  }, [shown])
  const toTop = () => document.querySelector('.hfwin .mr')?.scrollTo({ top: 0 })
  // The column beside has no scroll of its own: the window has one, and the column goes along with the posts
  // until its foot is in sight, then holds there while the posts go on, as X's own column does (Dom, 2 Dec: "The
  // entire right sided section should scroll with the user as they scroll through the tweets"). It holds by
  // sticking at a top as far above the window's as it is taller than the window (styles/desk/hall.css), so
  // how tall it is is told to the page as it changes
  const side = useRef<HTMLElement>(null)
  useEffect(() => {
    const aside = side.current
    if (!aside) return
    const tell = () => aside.parentElement?.style.setProperty('--hf-side', `${aside.offsetHeight}px`)
    tell()
    const watch = new ResizeObserver(tell)
    watch.observe(aside)
    return () => watch.disconnect()
  }, [])
  // Asked for by another app: the posts about that company, under the tab it names
  const door = useStore(hallDoor, (s) => s)
  const knocked = useRef(door.n)
  useEffect(() => {
    if (door.n === knocked.current) return
    knocked.current = door.n
    setTab(door.tab)
    setAbout(door.about)
    setQuery('')
    setListing(false)
    toTop()
  }, [door.n, door.about, door.tab])

  // And by an address that names a company, as a phone's does (os/doors.ts): its posts; a name that is none of these
  // leaves everyone's. Whose posts are showing is said, for the desk's address to follow
  useDoor('halloffame', (at) => {
    const company = COMPANIES.find((one) => slug(one.name) === slug(at))
    if (company) setAbout(company.name)
  })
  useEffect(() => shows('halloffame', about ? slug(about) : null), [about])

  const order = useMemo(() => shuffled(FAMED), [])
  const q = query.trim().toLowerCase()
  // For You: everything, in this visit's order. Portfolio: the kept order, a part at a time, each of the
  // brands' under its name. With one company chosen the head over the posts says whose they are, so the
  // parts' names stand down
  const parts = useMemo(() => {
    const wanted = (thing: Thing) => (!about || thing.about === about) && (!q || saidOf(thing).includes(q))
    const all = tab === 'foryou' ? [{ key: 'all', name: null, things: order.filter(wanted) }] : PARTS.map((part, n) => ({ key: String(n), name: about ? null : part.name, things: part.things.filter(wanted) }))
    return all.filter((part) => part.things.length > 0)
  }, [tab, order, about, q])
  const none = parts.length === 0
  const pick = (name: string | null) => (setAbout(name), setPlaying(null), setListing(false), toTop())
  const chosen = about ? COMPANIES.find((company) => company.name === about) : null
  const card = (thing: Thing) => (isPost(thing) ? <Card key={thing.id} post={thing} playing={playing} onPlay={setPlaying} /> : <SaidCard key={thing.said} said={thing} />)

  const bar = (
    <div className="mr-bar">
      <a className="mr-logo mr-logo--x" href={SHRUG_ON_X} {...out} aria-label="Shrug on X">
        <Mark />
      </a>
      <label className="mr-search">
        <Search size={16} strokeWidth={2} aria-hidden />
        <input type="text" value={query} placeholder="Search" aria-label="Search these posts" spellCheck={false} autoComplete="off" onChange={(e) => setQuery(e.target.value)} />
        {query && (
          <button type="button" aria-label="Clear" onClick={(e) => (setQuery(''), e.currentTarget.parentElement?.querySelector('input')?.focus())}>
            <X size={13} strokeWidth={2.6} aria-hidden />
          </button>
        )}
      </label>
    </div>
  )

  return (
    <Window className="app mrwin hfwin" lightsSize="large" lead={bar} body={{ className: 'mrwin__body' }}>
      <div className="mr scrolls" data-autofocus tabIndex={-1}>
        {/* The column beside comes first for the keyboard, though it is drawn at the right: the companies are the
            way to narrow the posts, and nobody should have to go through every post to reach them */}
        <aside className="mr-side" ref={side} aria-label="About these posts">
          <section className="mr-box mr-about">
            {/* (Shrug's own mark, as it is its face in Messages: the feed is Shrug's, where X's mark stood. Dom, 2 Dec) */}
            <span className="mr-about__mark" aria-hidden>
              <LogoDisc size="100%" />
            </span>
            <h2>Hall of Fame</h2>
            <p>
              {/* (Dom, 2 Dec: "Remove the first sentence in the subtitle below 'Hall of Fame' replace with. Welcome to
                  the Hall of Fame, celebrating the companies and founders Shrug has backed." It said how many posts) */}
              Welcome to the Hall of Fame, celebrating the companies and founders Shrug has backed. A post opens on X, where its replies are.
            </p>
            <p className="mr-ways">
              <a className="mr-pill" href={SHRUG_ON_X} {...out}>
                Follow Shrug on X
              </a>
            </p>
          </section>
          <section className="mr-box mr-firms" aria-labelledby="mr-firms">
            <h2 id="mr-firms">Companies</h2>
            <Companies about={about} onPick={pick} />
          </section>
          {VOICES.length > 0 && (
            <section className="mr-box">
              <h2>Who’s talking</h2>
              <ul className="mr-voices">
                {VOICES.slice(0, 5).map((voice) => (
                  <li key={voice.handle}>
                    <a href={`https://x.com/${voice.handle}`} {...out} aria-label={`${voice.name}, @${voice.handle}${NEW_TAB}`}>
                      <Face by={voice} size={40} />
                      <span>
                        <span className="mr-name">
                          <b>{voice.name}</b>
                          {voice.badge && <Badge kind={voice.badge} />}
                        </span>
                        <span className="mr-handle">@{voice.handle}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
        <div className="mr-feed">
          <div className="mr-tabs" role="tablist" aria-label="Hall of Fame">
            {TABS.map((item) => (
              <button key={item.id} type="button" role="tab" id={`mr-tab-${item.id}`} aria-selected={tab === item.id} aria-controls="mr-posts" onClick={() => (setTab(item.id), setPlaying(null), setListing(false))}>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          {/* Whose posts these are, as X heads a page that is one account's: the way back, the name, and how
              many. It is there once a company is chosen. In a window too narrow for the column beside it is
              always there, and has the way to the list of companies at its end */}
          <div className="mr-head" data-chosen={about ? '' : undefined}>
            {about && (
              <button type="button" className="mr-head__back" aria-label="All companies" title="All companies" onClick={() => pick(null)}>
                <ArrowLeft size={20} strokeWidth={2.2} aria-hidden />
              </button>
            )}
            <div className="mr-head__who" role="status">
              <b>{about ?? 'All companies'}</b>
              <span>{postsOf(chosen?.posts ?? FAMED.length)}</span>
            </div>
            <button type="button" className="mr-head__list" aria-expanded={listing} onClick={() => setListing((on) => !on)}>
              Companies
            </button>
          </div>
          <div id="mr-posts" role="tabpanel" aria-labelledby={`mr-tab-${tab}`}>
            {listing && (
              <div className="mr-pick">
                <Companies about={about} onPick={pick} />
              </div>
            )}
            <div className="mr-things">
              {parts.map((part) => (
                <section key={part.key} className="mr-part" aria-label={part.name ?? undefined}>
                  {part.name && (
                    <h3 className="mr-part__name">
                      <CompanyLogo company={companyOf(part.name)} size={28} />
                      <span>{part.name}</span>
                      <small>{postsOf(part.things.length)}</small>
                    </h3>
                  )}
                  {part.things.map(card)}
                </section>
              ))}
              {none && (
                <p className="mr-none" role="status">
                  <b>No results for “{query.trim()}”</b>
                  Try another name or word.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </Window>
  )
}
