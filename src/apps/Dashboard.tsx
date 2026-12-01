import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Layout, Sold } from '../../store/shared/events'
import { POINTS } from '../../store/shared/rules'
import { Window } from '../kit/window'
import { account, isTeam } from '../os/account'
import { isOn } from '../os/address'
import { askFigures, demoSource, FIGURES_LIVE, LEVEL_NAMES, named, RANGES, saidOf, summarise, type Bucket, type Funnel, type Range, type Source, type Summary } from '../os/dashboard'
import { useThen } from '../os/era'
import { shop, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { optedOut, tracked } from '../os/track'
import { readWall, readZooms, wall, zooms } from '../os/wall'
import { EraNotYet } from './EraNotYet'
import '../styles/desk/dashboard.css'

// Dashboard (Dom, 1 Dec: "How do we look at this? Can we build a basic dashboard for tracking all the
// important product bits?"). One screen of what people do on the site, counted (os/track.ts), set out as
// Apple sets out its own summaries (Screen Time, Health, Stocks): cards on a grey ground, a large number at
// the head of each, and small charts under them. A switch at its head chooses today, seven days or thirty,
// and every figure follows it.
//
// It is Shrug's own: the window opens for Shrug's team and for nobody else (os/wm.ts, TEAM_ONLY), and it is
// reached from the team's own sheet in the menu bar. It draws nothing until it is known that whoever is here
// is of the team.
//
// What it shows in the demo is this browser's own activity (os/dashboard.ts, demoSource), and its first line
// says so, so that nobody takes it for the site's real numbers. On the real site (a build with
// VITE_ACCOUNT=live) it shows everyone's: it asks the site's own server for the figures of the range chosen
// (os/dashboard.ts, askFigures), and again whenever a range is chosen, and its first line says whose they are.
// The sums are the same ones either way (store/shared/dashboard.ts): the demo runs them here, the real site
// on its server. Nothing is ever made up: where there is nothing yet, each card says what will appear in it,
// and while the server is being waited for, or cannot be had, a line says that and no figure is drawn. An
// address that says ?sample fills it with thirty days of sample figures (data/dashboard-sample.ts), labelled
// as sample at the head of the window, so that it can be seen full.
//
// The charts are drawn here, as SVG, with no library: columns for visits by day, bars for what is ranked or
// compared, and a line for what is followed over time. Every chart's figures are also written out (the
// number beside each bar, a table for whoever is not looking at the picture), and pointing at a column or
// moving along it with the arrow keys reads that day out in the line above it.

const SAMPLE = typeof window !== 'undefined' && isOn('sample')

const num = (n: number) => n.toLocaleString('en-US')
const so = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`
const share = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

/** The time, kept to the minute: "today" moves on with it. */
function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** What the window has to show of a range: its figures; or that they are being waited for; or that they cannot be had. */
type Shown = Summary | 'waiting' | 'none'

/** What there is to count: this browser's own, read again whenever something is counted or changes; or the sample. */
function useSource(now: number): Source | null {
  const counted = useStore(tracked, (n) => n)
  const catalogue = useStore(shop, (s) => s)
  const who = useStore(account, (s) => s)
  const posts = useStore(wall, (s) => s.posts)
  const shots = useStore(zooms, (s) => s.shots)
  const [sample, setSample] = useState<Source | null>(null)
  useEffect(() => {
    if (!SAMPLE) {
      // (the orders are counted by the catalogue's kinds, and the photos that wait are the wall's to say)
      wantShop()
      void readWall()
      void readZooms()
      return
    }
    let here = true
    void import('../data/dashboard-sample').then((made) => here && setSample(made.sampleSource(Date.now())))
    return () => {
      here = false
    }
  }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (SAMPLE ? sample : demoSource()), [counted, catalogue, who, posts, shots, sample, now])
}

/** The demo's figures, and the sample's: summed here, from what this browser has. */
function useOwn(range: Range, now: number): Shown {
  const source = useSource(now)
  // (up to this very moment, not the last minute's turn: what was done a second ago is in it)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (source ? named(summarise(source, range, Date.now())) : 'waiting'), [source, range, now])
}

/** The real site's figures: asked of its server for the range chosen, and again each time one is chosen
 * (`asked` counts the times). They are as they were when they were asked for. */
function useSite(range: Range, _now: number, asked: number): Shown {
  const [shown, setShown] = useState<Shown>('waiting')
  useEffect(() => {
    let here = true
    setShown('waiting')
    void askFigures(range).then((sums) => here && setShown(sums ? named(sums) : 'none'))
    return () => {
      here = false
    }
  }, [range, asked])
  return shown
}

/** (which of the two a build uses is settled as it is built, and the sample is this browser's own to make) */
const useShown: (range: Range, now: number, asked: number) => Shown = FIGURES_LIVE && !SAMPLE ? useSite : useOwn

/** How wide something is drawn, as it changes: a chart is drawn to the pixel. */
function useWidth<E extends HTMLElement>() {
  const ref = useRef<E>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // (its width as it is laid out, not as it is drawn: a window opens out of its icon, small, and grows)
    const measure = () => setWidth(el.clientWidth)
    measure()
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    watch?.observe(el)
    return () => watch?.disconnect()
  }, [])
  return [ref, width] as const
}

/** Which stretch of a chart is being read: the one under the pointer, or the one the arrow keys have come to. */
function useScrub(count: number) {
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => setAt(null), [count])
  const keys = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const to = e.key === 'ArrowRight' ? (at === null ? 0 : at + 1) : e.key === 'ArrowLeft' ? (at === null ? count - 1 : at - 1) : e.key === 'Home' ? 0 : e.key === 'End' ? count - 1 : null
    if (to === null) return
    e.preventDefault()
    e.stopPropagation()
    setAt(Math.max(0, Math.min(count - 1, to)))
  }
  return { at: at !== null && at < count ? at : null, to: setAt, keys }
}
type Scrub = ReturnType<typeof useScrub>

/** The top of a chart's scale: a round number at or over the most there is, whose half is a whole number too. */
function ceiling(most: number) {
  if (most <= 4) return 4
  const unit = 10 ** Math.floor(Math.log10(most))
  return [1, 2, 3, 4, 5, 6, 8, 10].map((m) => m * unit).find((top) => top >= most && top % 2 === 0) ?? most
}

/** A column that is square at its foot and round at its head, where the figure is. */
const column = (x: number, y: number, w: number, h: number) => {
  const r = Math.min(4, w / 2, h)
  return `M${x} ${y + h}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}Z`
}

const PLOT = 72
const AXIS = 18
const GUTTER = 28
const LAYOUTS: { id: Layout; name: string }[] = [
  { id: 'desktop', name: 'Desktop' },
  { id: 'phone', name: 'Phone' },
]

/** Visits, a column to a day (or to an hour of today): the desktop's under the phone's. */
function Columns({ buckets, by, scrub, says }: { buckets: Bucket[]; by: Record<Layout, number>[]; scrub: Scrub; says: string }) {
  const [box, width] = useWidth<HTMLDivElement>()
  const wide = Math.max(0, width - GUTTER)
  const slot = buckets.length ? wide / buckets.length : 0
  const bar = Math.max(2, Math.min(24, Math.round(slot * 0.62), Math.floor(slot - 2)))
  const top = ceiling(Math.max(...by.map((one) => one.desktop + one.phone), 1))
  const tall = (n: number) => (n > 0 ? Math.max(2, (n / top) * PLOT) : 0)
  return (
    <div ref={box} className="dash-plot" role="group" tabIndex={0} aria-label={`${says} The arrow keys read each one.`} onKeyDown={scrub.keys} onBlur={() => scrub.to(null)} onPointerLeave={() => scrub.to(null)}>
      {width > 0 && (
        <svg width={width} height={PLOT + AXIS} role="img" aria-label={says}>
          {[top, top / 2].map((line) => (
            <g key={line}>
              <path className="dash-grid-line" d={`M0 ${PLOT - (line / top) * PLOT + 0.5}H${wide}`} />
              <text className="dash-tick" x={width} y={PLOT - (line / top) * PLOT + 3.5} textAnchor="end">
                {num(line)}
              </text>
            </g>
          ))}
          <path className="dash-base-line" d={`M0 ${PLOT - 0.5}H${wide}`} />
          {buckets.map((bucket, i) => {
            const x = i * slot + (slot - bar) / 2
            const desk = tall(by[i]!.desktop)
            const phone = tall(by[i]!.phone)
            // (where both are there, the surface shows between them: two pixels of it)
            const gap = desk > 0 && phone > 2 ? 2 : 0
            return (
              <g key={bucket.from} className="dash-col" data-on={scrub.at === i || undefined} data-off={(scrub.at !== null && scrub.at !== i) || undefined}>
                {desk > 0 && (phone > 0 ? <rect data-bar="desktop" className="dash-s1" x={x} y={PLOT - desk} width={bar} height={desk} /> : <path data-bar="desktop" className="dash-s1" d={column(x, PLOT - desk, bar, desk)} />)}
                {phone > 0 && <path data-bar="phone" className="dash-s2" d={column(x, PLOT - desk - phone, bar, phone - gap)} />}
                {bucket.label && (
                  // (under the middle of its column; at the chart's very edge, from the edge, so that it is not cut off)
                  <text className="dash-tick" x={x + bar / 2 < 16 ? 0 : x + bar / 2} y={PLOT + 13} textAnchor={x + bar / 2 < 16 ? 'start' : 'middle'}>
                    {bucket.label}
                  </text>
                )}
                {/* (the whole height of its place takes the pointer, not only what is painted) */}
                <rect x={i * slot} y={0} width={slot} height={PLOT + AXIS} fill="transparent" onPointerEnter={() => scrub.to(i)} onPointerDown={() => scrub.to(i)} />
              </g>
            )
          })}
        </svg>
      )}
      {/* The same figures, for whoever is not looking at the picture */}
      <table className="sr-only">
        <caption>{says}</caption>
        <thead>
          <tr>
            <th scope="col">When</th>
            {LAYOUTS.map((layout) => (
              <th key={layout.id} scope="col">
                {layout.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {buckets.map((bucket, i) => (
            <tr key={bucket.from}>
              <th scope="row">{bucket.long}</th>
              {LAYOUTS.map((layout) => (
                <td key={layout.id}>{by[i]![layout.id]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const SPARK = 36

/** One count followed over the range: a line, with a dot where it has got to, or where it is being read. */
function Spark({ buckets, values, scrub, says }: { buckets: Bucket[]; values: number[]; scrub: Scrub; says: string }) {
  const [box, width] = useWidth<HTMLDivElement>()
  const top = Math.max(...values, 1)
  const pad = 5
  const x = (i: number) => pad + (values.length > 1 ? (i / (values.length - 1)) * (width - pad * 2) : 0)
  const y = (v: number) => pad + (1 - v / top) * (SPARK - pad * 2)
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  // (the dot rests on the newest stretch that has anything in it)
  const last = values.reduce((found, v, i) => (v > 0 ? i : found), -1)
  const dot = scrub.at ?? (last >= 0 ? last : null)
  const slot = values.length ? width / values.length : 0
  return (
    <div ref={box} className="dash-plot dash-plot--spark" role="group" tabIndex={0} aria-label={`${says} The arrow keys read each one.`} onKeyDown={scrub.keys} onBlur={() => scrub.to(null)} onPointerLeave={() => scrub.to(null)}>
      {width > 0 && (
        <svg width={width} height={SPARK} role="img" aria-label={says}>
          <path className="dash-base-line" d={`M0 ${SPARK - pad + 0.5}H${width}`} />
          <path className="dash-area" d={`${line}L${x(values.length - 1).toFixed(1)} ${SPARK - pad}L${x(0).toFixed(1)} ${SPARK - pad}Z`} />
          <path data-line className="dash-line" d={line} />
          {scrub.at !== null && <path className="dash-cross" d={`M${x(scrub.at).toFixed(1)} 0V${SPARK}`} />}
          {dot !== null && <circle className="dash-dot" cx={x(dot)} cy={y(values[dot]!)} r={4} />}
          {values.map((_, i) => (
            <rect key={buckets[i]!.from} x={i * slot} y={0} width={slot} height={SPARK} fill="transparent" onPointerEnter={() => scrub.to(i)} onPointerDown={() => scrub.to(i)} />
          ))}
        </svg>
      )}
      <table className="sr-only">
        <caption>{says}</caption>
        <tbody>
          {buckets.map((bucket, i) => (
            <tr key={bucket.from}>
              <th scope="row">{bucket.long}</th>
              <td>{values[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** A bar on a row of a list or a table: so much of the most there is, square where it begins and round where
 * it ends. `tone` is the step of the store's funnel it stands for, where it stands for one. */
function Bar({ part, of, tone }: { part: number; of: number; tone?: 1 | 2 | 3 }) {
  const wide = of > 0 ? Math.max(part > 0 ? 3 : 0, (part / of) * 100) : 0
  return (
    <svg className="dash-bar" width="100%" height="8" aria-hidden>
      {/* (drawn twice as long as it is and half of it cut off, so that only its far end is round) */}
      {wide > 0 && (
        <svg data-bar className={tone ? `dash-r${tone}` : undefined} width={`${wide}%`} height="8">
          <rect x="-100%" width="200%" height="8" rx="4" />
        </svg>
      )}
    </svg>
  )
}

/** A list of things and how many of each, a bar to a row: the apps opened; the members at each level. */
function Ranked({ rows, of, name }: { rows: { id: string; name: string; count: number }[]; of: number; name: string }) {
  return (
    <ul className="dash-ranked" aria-label={name}>
      {rows.map((row) => (
        <li key={row.id} data-row={row.id}>
          <span className="dash-ranked__name">{row.name}</span>
          <Bar part={row.count} of={of} />
          <b data-figure={row.id}>{num(row.count)}</b>
        </li>
      ))}
    </ul>
  )
}

function Card({ id, title, wide, children }: { id: string; title: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`dash-card dash-${id}`} data-card={id} data-wide={wide || undefined} aria-labelledby={`dash-${id}`}>
      <h2 id={`dash-${id}`}>{title}</h2>
      {children}
    </section>
  )
}

/** What a stretch of the range is called when there is more than one way to say "each": by the hour today, by the day otherwise. */
const each = (range: Range) => (range === 'today' ? 'by the hour' : 'by the day')

function Visits({ sum }: { sum: Summary }) {
  const scrub = useScrub(sum.buckets.length)
  const { total, phone, by } = sum.visits
  const one = scrub.at === null ? null : by[scrub.at]!
  return (
    <Card id="visits" title="Visits">
      <p className="dash-hero" data-figure="visits">
        {num(total)}
      </p>
      <p className="dash-sub" aria-live="polite">
        {one ? (
          `${sum.buckets[scrub.at!]!.long}: ${so(one.desktop + one.phone, 'visit')}, ${num(one.phone)} on a phone`
        ) : total ? (
          <>
            <b data-figure="phone">{num(phone)}</b> on a phone, {share(phone, total)}%
          </>
        ) : (
          'Each visit will be counted here as it begins, with how many were on a phone.'
        )}
      </p>
      {total > 0 ? (
        <>
          <Columns buckets={sum.buckets} by={by} scrub={scrub} says={`Visits ${each(sum.range)}, on the desktop and on a phone.`} />
          <ul className="dash-legend" aria-label="What the columns are">
            <li>
              <i className="dash-s1" />
              Desktop
            </li>
            <li>
              <i className="dash-s2" />
              Phone
            </li>
          </ul>
        </>
      ) : (
        <p className="dash-empty">A column for each {sum.range === 'today' ? 'hour' : 'day'} will be drawn here.</p>
      )}
    </Card>
  )
}

function Apps({ sum }: { sum: Summary }) {
  const SHOWN = 5
  const total = sum.apps.reduce((n, app) => n + app.count, 0)
  const rest = sum.apps.slice(SHOWN)
  return (
    <Card id="apps" title="Apps opened">
      <p className="dash-stat" data-figure="apps">
        {num(total)}
      </p>
      {total > 0 ? (
        <>
          <Ranked name="The apps opened, most first" rows={sum.apps.slice(0, SHOWN).map((app) => ({ id: app.app, name: app.name, count: app.count }))} of={sum.apps[0]!.count} />
          {rest.length > 0 && (
            <p className="dash-more">
              and {so(rest.length, 'other')}, opened{' '}
              {so(
                rest.reduce((n, app) => n + app.count, 0),
                'time',
              )}
            </p>
          )}
        </>
      ) : (
        <p className="dash-empty">The apps people open will be listed here, the most opened first.</p>
      )}
    </Card>
  )
}

function Accounts({ sum }: { sum: Summary }) {
  const scrub = useScrub(sum.buckets.length)
  const { made, by, members } = sum.accounts
  const rows = (['member', 'whitelisted', 'lp'] as const).map((level) => ({ id: level, name: level === 'lp' ? 'LPs' : level === 'member' ? 'Members' : LEVEL_NAMES[level], count: members[level] }))
  const all = rows.reduce((n, row) => n + row.count, 0)
  return (
    <Card id="accounts" title="Accounts made">
      <p className="dash-stat" data-figure="made">
        {num(made)}
      </p>
      <p className="dash-sub" aria-live="polite">
        {scrub.at !== null ? `${sum.buckets[scrub.at]!.long}: ${num(by[scrub.at]!)}` : made ? `and ${so(sum.accounts.logins, 'log-in')}` : 'Each account made will be counted here.'}
      </p>
      {made > 0 && <Spark buckets={sum.buckets} values={by} scrub={scrub} says={`Accounts made ${each(sum.range)}.`} />}
      <h3>Members now, by level</h3>
      {all > 0 ? <Ranked name="Members now, by level" rows={rows} of={Math.max(...rows.map((row) => row.count))} /> : <p className="dash-empty">Members, people on Shrug’s list and LPs will be counted here.</p>}
    </Card>
  )
}

const KINDS: Record<Sold | 'all', string> = { chair: 'Chairs', art: 'Art', book: 'Books', other: 'Other', all: 'All' }
const STEPS: { id: 'viewed' | 'checkout' | 'ordered'; name: string; tone: 1 | 2 | 3 }[] = [
  { id: 'viewed', name: 'Looked at', tone: 1 },
  { id: 'checkout', name: 'Checkout begun', tone: 2 },
  { id: 'ordered', name: 'Ordered', tone: 3 },
]

function Store({ sum }: { sum: Summary }) {
  const { rows, all } = sum.store
  const most = Math.max(...rows.flatMap((row) => [row.viewed, row.checkout, row.ordered]), 1)
  const any = all.viewed + all.checkout + all.ordered > 0
  const line = (row: Funnel, foot = false) => (
    <tr key={row.kind} data-row={row.kind}>
      <th scope="row">{KINDS[row.kind]}</th>
      {STEPS.map((step) => (
        <td key={step.id} data-figure={`${row.kind}-${step.id}`}>
          <span className="dash-cell">
            <b>{num(row[step.id])}</b>
            {!foot && <Bar part={row[step.id]} of={most} tone={step.tone} />}
          </span>
        </td>
      ))}
      <td className="dash-money" data-figure={`${row.kind}-dollars`}>
        ${num(row.dollars)}
      </td>
      {/* (with points off, store/shared/rules.ts, the store's card is money and orders: no figure of points, and no column for them) */}
      {POINTS && (
        <td className="dash-money" data-figure={`${row.kind}-points`}>
          {num(row.points)}
        </td>
      )}
    </tr>
  )
  return (
    <Card id="store" title="The store" wide>
      <p className="dash-stat">
        <span data-figure="dollars">${num(all.dollars)}</span> <small>taken</small>
        {POINTS && (
          <>
            <span data-figure="points">{num(all.points)}</span> <small>{all.points === 1 ? 'point' : 'points'} used</small>
          </>
        )}
        <span data-figure="orders">{num(all.ordered)}</span> <small>{all.ordered === 1 ? 'order' : 'orders'}</small>
      </p>
      {any ? (
        <table className="dash-table">
          <caption className="sr-only">{POINTS ? 'The store, by kind: looked at, checkout begun and ordered, with the dollars taken and the points used' : 'The store, by kind: looked at, checkout begun and ordered, with the dollars taken'}</caption>
          <thead>
            <tr>
              <td />
              {STEPS.map((step) => (
                <th key={step.id} scope="col">
                  <i className={`dash-r${step.tone}`} />
                  {step.name}
                </th>
              ))}
              <th scope="col" className="dash-money">
                Taken
              </th>
              {POINTS && (
                <th scope="col" className="dash-money">
                  Points used
                </th>
              )}
            </tr>
          </thead>
          <tbody>{rows.map((row) => line(row))}</tbody>
          <tfoot>{line(all, true)}</tfoot>
        </table>
      ) : (
        <p className="dash-empty">Chairs, art and books will each have a line here: how many were looked at, how many of those went to checkout, and how many were ordered.</p>
      )}
    </Card>
  )
}

function Promos({ sum }: { sum: Summary }) {
  const { codes, referrals } = sum.promos
  return (
    <Card id="promos" title="Codes and referrals">
      <p className="dash-pair">
        <span>
          <b data-figure="codes">{num(codes)}</b>
          <small>{codes === 1 ? 'code used' : 'codes used'}</small>
        </span>
        <span>
          <b data-figure="referrals">{num(referrals)}</b>
          <small>{referrals === 1 ? 'referral' : 'referrals'}</small>
        </span>
      </p>
      <p className="dash-sub">{codes + referrals ? `on ${share(codes + referrals, sum.store.all.ordered)}% of orders` : 'Orders placed with a code or a referral will be counted here.'}</p>
    </Card>
  )
}

function Survey({ sum }: { sum: Summary }) {
  const { begun, sent } = sum.survey
  return (
    <Card id="survey" title="Investor questions">
      <p className="dash-pair">
        <span>
          <b data-figure="begun">{num(begun)}</b>
          <small>begun</small>
        </span>
        <span>
          <b data-figure="sent">{num(sent)}</b>
          <small>sent</small>
        </span>
      </p>
      {begun > 0 ? (
        <>
          <svg className="dash-meter" width="100%" height="8" role="img" aria-label={`${share(sent, begun)}% of those begun were sent`}>
            <rect className="dash-meter__track" width="100%" height="8" rx="4" />
            {sent > 0 && <rect data-bar className="dash-r2" width={`${Math.min(100, Math.max(3, share(sent, begun)))}%`} height="8" rx="4" />}
          </svg>
          <p className="dash-sub">{share(sent, begun)}% of those begun were sent</p>
        </>
      ) : (
        <p className="dash-sub">Accredited Investors Only: each time its questions are begun, and each time they are sent.</p>
      )}
    </Card>
  )
}

function Updates({ sum }: { sum: Summary }) {
  const scrub = useScrub(sum.buckets.length)
  const { opened, by, unlocked } = sum.updates
  return (
    <Card id="updates" title="Updates opened">
      <p className="dash-stat" data-figure="updates">
        {num(opened)}
      </p>
      {opened > 0 && <Spark buckets={sum.buckets} values={by} scrub={scrub} says={`Updates opened ${each(sum.range)}.`} />}
      <p className="dash-sub" aria-live="polite">
        {/* (a Library book unlocked is no longer a thing that happens, and is not counted: Dom, 1 Dec. The line says where these are opened from) */}
        {scrub.at !== null ? `${sum.buckets[scrub.at]!.long}: ${num(by[scrub.at]!)}` : POINTS && opened + unlocked ? `${so(unlocked, 'Library book')} unlocked` : opened ? 'From the Updates folder' : 'Each document opened from the Updates folder will be counted here.'}
      </p>
    </Card>
  )
}

function Photos({ sum }: { sum: Summary }) {
  const { posted, waiting } = sum.photos
  return (
    <Card id="photos" title="Photos">
      <p className="dash-pair">
        <span>
          <b data-figure="posted">{num(posted)}</b>
          <small>posted</small>
        </span>
        <span>
          <b data-figure="waiting">{num(waiting)}</b>
          <small>{waiting === 1 ? 'awaits approval' : 'await approval'}</small>
        </span>
      </p>
      <p className="dash-sub">{posted + waiting ? 'Photo Booth and its Zoom wall' : 'Photos and Zoom screenshots posted in Photo Booth will be counted here, with how many await approval now.'}</p>
    </Card>
  )
}

const CLOCK = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const DAY = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short' })
/** When something happened: the time if it was today, and the day before it if it was not. */
const when = (at: number, now: number) => (new Date(at).toDateString() === new Date(now).toDateString() ? CLOCK.format(at) : `${DAY.format(at)}, ${CLOCK.format(at)}`)

function Latest({ sum, now }: { sum: Summary; now: number }) {
  return (
    <Card id="latest" title="Latest">
      {sum.latest.length ? (
        <ol className="dash-events" aria-label="The latest things done, newest first">
          {sum.latest.map((event, i) => (
            <li key={`${event.at}-${i}`} data-event={event.event}>
              <span>{saidOf(event)}</span>
              <small>
                <time dateTime={new Date(event.at).toISOString()}>{when(event.at, now)}</time> · {LEVEL_NAMES[event.level]} · {event.layout === 'phone' ? 'Phone' : 'Desktop'}
              </small>
            </li>
          ))}
        </ol>
      ) : (
        <p className="dash-empty">The last few things people did will be listed here as they happen: what was done, when, at what level and on which layout. Never who.</p>
      )}
      <p className="dash-more" data-figure="events">
        {so(sum.events, 'thing')} counted {sum.range === 'today' ? 'today' : `in ${RANGES.find((r) => r.id === sum.range)!.name}`}
      </p>
    </Card>
  )
}

/** The window's contents, for someone on Shrug's team. */
function Figures() {
  const [range, setRange] = useState<Range>('week')
  // (how many times a range has been chosen: the real site asks its server again each time, the same range or another)
  const [asked, setAsked] = useState(0)
  const now = useNow()
  const shown = useShown(range, now, asked)
  const sum = typeof shown === 'string' ? null : shown
  return (
    <div className="dash__scroll scrolls" data-autofocus tabIndex={-1} data-sample={SAMPLE || undefined}>
      <header className="dash-head">
        <p className="dash-says">
          {SAMPLE ? (
            <>
              <b>Sample data.</b> Made up, to show the Dashboard full. None of these numbers is real.
            </>
          ) : FIGURES_LIVE ? (
            <>
              Everyone’s activity on the site, the team’s own included.
              {optedOut() && ' This browser asks not to be tracked, so what is done in it is not counted.'}
            </>
          ) : (
            <>
              This browser’s own activity. The live site will show everyone’s.
              {optedOut() && ' This browser asks not to be tracked, so nothing is being recorded in it.'}
            </>
          )}
        </p>
        <div className="dash-range" role="group" aria-label="Range">
          {RANGES.map((one) => (
            <button key={one.id} type="button" aria-pressed={range === one.id} onClick={() => (setRange(one.id), setAsked((n) => n + 1))}>
              {one.name}
            </button>
          ))}
        </div>
      </header>
      {sum ? (
        <div className="dash-grid" data-range={range}>
          <Visits sum={sum} />
          <Apps sum={sum} />
          <Accounts sum={sum} />
          <Store sum={sum} />
          <Latest sum={sum} now={now} />
          <Promos sum={sum} />
          <Survey sum={sum} />
          <Updates sum={sum} />
          <Photos sum={sum} />
        </div>
      ) : (
        <p className="dash-wait" role="status" data-figures={shown === 'none' ? 'none' : 'waiting'}>
          {shown === 'none' ? 'The figures cannot be had just now. Choosing a range asks for them again.' : 'One moment…'}
        </p>
      )}
    </div>
  )
}

function DashboardToday() {
  // (it opens only for the team, os/wm.ts: this is what a reload shows until it is known who is here, and
  // what anyone else would be shown of it, which is nothing)
  const team = useStore(account, isTeam)
  return (
    <Window className="app dash" title="Dashboard" lightsSize="large" body={{ className: 'dash__body' }}>
      {team ? (
        <Figures />
      ) : (
        <p className="dash-wait" role="status">
          One moment…
        </p>
      )}
    </Window>
  )
}

/** (2002 has none: asked for there by its address, it says so as that system would) */
export function DashboardApp() {
  return useThen() ? <EraNotYet name="Dashboard" /> : <DashboardToday />
}
