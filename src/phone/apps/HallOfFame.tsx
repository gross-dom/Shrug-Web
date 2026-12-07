import { useEffect, useId, useMemo, useState } from 'react'
import { Check, Users } from 'lucide-react'
import { COMPANIES, FAMED, HALL_DRAWN, isPost, PARTS, VOICES, type Thing } from '../../data/halloffame'
import { Badge, Card, companyOf, Mark, NEW_TAB, out, postsOf, SaidCard, SHRUG_ON_X } from '../../apps/hall-posts'
import type { HallTab } from '../../apps/hall-door'
import { CompanyLogo } from '../../apps/portfolio-ui'
import { isOn } from '../../os/address'
import { LogoDisc } from '../../os/icons'
import { slug } from '../../os/place'
import { createStore, useStore } from '../../os/store'
import { closeSheet, launchAt, openSheet, sys, topOf } from '../system'
import { Cell, GlassButton, List, NavStack, Screen, Section, Sheet, SheetHost, useApp } from '../ui'
import { hallView } from './routes'
import '../../styles/phone/hall.css'

// Hall of Fame, on the phone (Dom, 3 Dec: "Add ModRetro, Hall of Fame, YouTube… on the second page"). On the desk it
// is X with its lights out (apps/HallOfFame.tsx): the portfolio's posts as a feed under two tabs, For You (all of
// them, in an order of their own each visit) and Portfolio (all of them in a kept order, the brands' each under its
// name), and beside it what this is, the companies to narrow the posts to, and who is talking. Here it is X for
// iPhone: black, X's mark in the bar, the two tabs under it, the posts in one column at X's own measures (a picture
// of 40, words at 15 on 20, pictures in X's rounded frames), each set out as the desk sets it out (the same parts:
// apps/hall-posts.tsx). Everything in a post that can be pressed goes where it goes on the desk, on X, in a tab of
// its own; a video plays where it is.
//
// The companies are where the desk puts them in a window too narrow for its column: behind a button in the head (the
// bar's), as a sheet, with who is talking under them. A company picked is a screen of its own over everyone's posts,
// with its name and how many in the bar and the way back, as X opens an account's page: it is a step, so the
// address names it (`?open=hall-of-fame&at=modretro`) and a reload comes back to it. The tab is kept for the visit.
// The same things, in the same order, as the desk; the desk's field that searches them is not here (X keeps search
// in a tab of its own, which this has no room for).

const HALL = hallView('')

/** The tab showing, kept for the visit: a reload comes back to it. */
const TAB_KEPT = 'shrug:hall-tab'
const tabs = createStore<HallTab>(
  (() => {
    try {
      return window.sessionStorage.getItem(TAB_KEPT) === 'portfolio' ? 'portfolio' : 'foryou'
    } catch {
      return 'foryou'
    }
  })(),
)
const showTab = (tab: HallTab) => {
  tabs.set(tab)
  try {
    window.sessionStorage.setItem(TAB_KEPT, tab)
  } catch {
    // (nowhere to keep it: a reload is on For You)
  }
}
const TABS: { id: HallTab; label: string }[] = [
  { id: 'foryou', label: 'For You' },
  { id: 'portfolio', label: 'Portfolio' },
]

/** For You's order for this visit (Dom, 30 Nov: "Keep For You as a randomised view of all of them"), made once, as
 * the desk's is; a phone asked to keep still (`?still`) has them as saved. */
let order: Thing[] | null = null
/** (made again where Settings has set the things anew since) */
let orderAt = HALL_DRAWN
const forYou = () => {
  if (order && orderAt === HALL_DRAWN) return order
  orderAt = HALL_DRAWN
  order = [...FAMED]
  if (!isOn('still'))
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[order[i], order[j]] = [order[j]!, order[i]!]
    }
  return order
}

/** A company, by its name as an address writes it; null for what is not one of them. */
const companyAt = (at: string | null) => (at ? (COMPANIES.find((company) => slug(company.name) === at) ?? null) : null)

/** For You and Portfolio, under the bar, as X has its two. */
function Tabs({ panel }: { panel: string }) {
  const tab = useStore(tabs, (s) => s)
  return (
    <div className="hfi-tabs" role="tablist" aria-label="Hall of Fame">
      {TABS.map((item) => (
        <button key={item.id} type="button" role="tab" id={`${panel}-${item.id}`} aria-selected={tab === item.id} aria-controls={panel} onClick={() => showTab(item.id)}>
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  )
}

/** The posts: everyone's, or one company's. */
function Feed({ about }: { about: string | null }) {
  const { active } = useApp()
  const front = useStore(sys, (s) => s.app === 'halloffame' && !s.sheet)
  const tab = useStore(tabs, (s) => s)
  const panel = useId().replace(/:/g, '')
  /** The one video that is playing, by its post and which of the post's it is. */
  const [playing, setPlaying] = useState<string | null>(null)
  // A video plays for as long as it can be seen: the app put away, another screen over this one, or the companies
  // over it, and it stops
  useEffect(() => {
    if (!active || !front) setPlaying(null)
  }, [active, front])
  useEffect(() => setPlaying(null), [tab])
  // As the desk has them: For You, everything in this visit's order; Portfolio, the kept order, a part at a time,
  // each of the brands' under its name (and on one company's screen the bar says whose they are, so the parts' names stand down)
  const parts = useMemo(() => {
    const wanted = (thing: Thing) => !about || thing.about === about
    const all = tab === 'foryou' ? [{ key: 'all', name: null as string | null, things: forYou().filter(wanted) }] : PARTS.map((part, n) => ({ key: String(n), name: about ? null : part.name, things: part.things.filter(wanted) }))
    return all.filter((part) => part.things.length > 0)
  }, [tab, about])
  const card = (thing: Thing) => (isPost(thing) ? <Card key={thing.id} post={thing} playing={playing} onPlay={setPlaying} /> : <SaidCard key={thing.said} said={thing} />)
  const chosen = about ? COMPANIES.find((company) => company.name === about) : null

  return (
    <Screen
      title={about ?? 'Hall of Fame'}
      subtitle={about ? postsOf(chosen?.posts ?? 0) : undefined}
      tone="dark"
      className="hfi"
      // (X's own mark in the bar, over everyone's; over one company's, its name and how many posts it has, as X's bar over an account's page)
      center={
        about ? undefined : (
          <span className="hfi-mark">
            <Mark />
          </span>
        )
      }
      trailing={
        <GlassButton label="Companies" onClick={() => openSheet('companies')}>
          <Users size={21} strokeWidth={2} aria-hidden />
        </GlassButton>
      }
      header={
        <>
          {/* (what the desk says beside the posts of what this is, over everyone's) */}
          {!about && (
            <section className="hfi-about" aria-label="About the Hall of Fame">
              <span className="hfi-about__mark" aria-hidden>
                <LogoDisc size="100%" />
              </span>
              <p>
                <b>Hall of Fame</b>
                Welcome to the Hall of Fame, celebrating the companies and founders Shrug has backed. A post opens on X, where its replies are.
              </p>
              <a className="hfi-pill" href={SHRUG_ON_X} {...out}>
                Follow Shrug on X<span className="sr-only"> (opens in a new tab)</span>
              </a>
            </section>
          )}
          <Tabs panel={panel} />
        </>
      }
    >
      <div id={panel} role="tabpanel" aria-labelledby={`${panel}-${tab}`} className="hfi-feed">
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
        {!parts.length && <p className="hfi-none">No posts about that company here.</p>}
      </div>
    </Screen>
  )
}

/** The companies, as the desk's list has them (All at its head, then the most spoken of first, each with its logo and
 * how many posts it has, the one being looked at ticked), and who is talking: in a sheet over the posts. */
function CompaniesSheet() {
  const at = useStore(sys, (s) => topOf(s, 'halloffame'))
  const about = at?.startsWith(HALL) ? (companyAt(at.slice(HALL.length))?.name ?? null) : null
  /** A company picked: its posts, over everyone's, in place of what was there; picked again, or All where All is, the sheet goes. */
  const pick = (name: string | null) => (name === about ? closeSheet() : launchAt('halloffame', name ? [HALL + slug(name)] : []))
  // (the one showing is ticked, and said to be showing)
  const tick = (on: boolean) =>
    on ? (
      <>
        <Check className="hfi-tick" size={18} strokeWidth={2.6} aria-hidden />
        <span className="sr-only">, showing</span>
      </>
    ) : undefined
  return (
    <Sheet label="Companies" title="Companies" ground="#1c1c1e" black className="ios-sheet--dark hfi-sheet">
      <List>
        <Section header="Companies">
          <Cell
            lead={
              <span className="hfi-all" aria-hidden>
                <LogoDisc size={40} />
              </span>
            }
            title="All"
            subtitle={postsOf(FAMED.length)}
            trailing={tick(about === null)}
            onClick={() => pick(null)}
          />
          {COMPANIES.map((company) => (
            <Cell key={company.name} lead={<CompanyLogo company={companyOf(company.name)} size={40} />} title={company.name} subtitle={postsOf(company.posts)} trailing={tick(about === company.name)} onClick={() => pick(company.name)} />
          ))}
        </Section>
        {VOICES.length > 0 && (
          <Section header="Who’s talking">
            {VOICES.slice(0, 5).map((voice) => (
              <Cell
                key={voice.handle}
                lead={<img className="hfi-face" src={voice.picture} alt="" width={40} height={40} loading="lazy" draggable={false} data-square={voice.square || undefined} />}
                title={
                  <span className="hfi-voice">
                    {voice.name}
                    {voice.badge && <Badge kind={voice.badge} />}
                  </span>
                }
                subtitle={`@${voice.handle}`}
                href={`https://x.com/${voice.handle}`}
                label={`${voice.name}, @${voice.handle}${NEW_TAB}`}
              />
            ))}
          </Section>
        )}
      </List>
    </Sheet>
  )
}

export function HallOfFameApp() {
  return (
    <>
      <NavStack>
        {(view) => {
          if (!view?.startsWith(HALL)) return <Feed about={null} />
          const company = companyAt(view.slice(HALL.length))
          return company ? <Feed about={company.name} /> : <Missing />
        }}
      </NavStack>
      <SheetHost>{(name) => (name === 'companies' ? <CompaniesSheet /> : null)}</SheetHost>
    </>
  )
}

/** An address that names a company with no posts here (or none at all). */
function Missing() {
  return (
    <Screen title="Hall of Fame" tone="dark" className="hfi">
      <p className="hfi-none">No posts about that company here.</p>
    </Screen>
  )
}
