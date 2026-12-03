import { useState } from 'react'
import { awardFor, cardFoot, onFile, POINTS, stockName, stockOf, totalPoints, vipLine, type Order } from '../shared/rules'
import { CARD, type Backend, type Shop } from './backend'
import { Points, Wordmark } from './brand'
import { CardName } from './cardname'
import { DESK, onDesk, type Room } from './desk'
import { DocIcon } from './icons'
import { Lines, Paid, Picture, tookOf } from './Product'
import { ownTab } from './room'
import { editionOf, shipsOf } from './words'

// My VIP (the section the address still calls "yours"): the member's card as the card page draws it (pressed,
// it goes to the card page), their account at a glance (what kind of member they are, their balance, how
// long they have been one, what they have bought and which funds they are in: a word and a figure each,
// and no more), then the history behind each: purchases and where each stands; apart from those, what they
// have only asked for or had kept for them; investments; the points that have been awarded and spent; and
// the cards at the side: where things are sent, emails, whose account this is, and where to write for help.
// What points are is said in one line, where the balance is (under the pointer, or the keyboard on it).
// Everything here is what the server says of them: nothing is worked out that it does not know.
//
// With points off (shared/rules.ts, `POINTS`: Dom, 1 Dec, "Remove points within the product entirely") there
// is no Balance at a glance and no Points section, the emails are "New arrivals", and the card prints the
// member's number where its points were (or the year they joined, where they have no number).

/** What points are, in the one line there is of it for now (Dom, 26 Nov). */
const POINTS_EXPLAINED = 'Earn points and use them across the Shrug VIP experience.'
/** Where a member writes for help (Dom, 26 Nov). */
const SUPPORT = 'support@vip.labs'

const WHEN = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const when = (iso: string) => (Number.isFinite(Date.parse(iso)) ? WHEN.format(Date.parse(iso)) : '')

/** Where an order stands, as its badge says it. A request for an update that has since been opened to them says Open. */
function standOf(order: Order, shop: Shop): string {
  const update = shop.updates.some((u) => u.id === order.productId)
  if (order.status === 'Requested') return shop.updates.some((u) => u.id === order.productId && u.state === 'open') ? 'Open' : 'Requested'
  if (update && (order.status === 'Points' || order.status === 'Paid')) return 'Unlocked'
  if (order.status === 'Pre-order' && (order.points || order.paid)) return 'Pre-ordered'
  return ({ Paid: 'Ordered', Points: 'Ordered', Sent: 'Sent', 'Pre-order': 'Reserved', Ready: 'Ready', 'Needs review': 'Being checked', Refunded: 'Refunded' } as Record<string, string>)[order.status] ?? order.status
}

const nothingOf = (order: Order) => (order.status === 'Pre-order' ? 'Nothing taken' : order.status === 'Requested' ? '' : 'Free')
const nameOf = (order: Order) => `${order.productName}${order.option ? `, ${order.option.replace(/\s#[0-9a-f]{3,8}$/i, '')}` : ''}`
/** A purchase: something was taken for it, points or dollars, or it was claimed for nothing. A request, and a
 * place kept with nothing taken, are not: they are listed apart, so that neither is read as something bought. */
const purchased = (order: Order) => order.status !== 'Requested' && order.status !== 'Ready' && !(order.status === 'Pre-order' && !order.points && !order.paid)
/** What was bought, and not since given back. */
const boughtOf = (orders: Order[]) => orders.filter((order) => purchased(order) && order.status !== 'Refunded')
const WORDS: Record<string, string> = { Founder: 'Founder', LP: 'Limited partner', Investor: 'Investor' }

/** Where things are sent: shown, and changed here. */
function Address({ shop, backend, onChange, style }: { shop: Shop; backend: Backend; onChange: () => void; style?: React.CSSProperties }) {
  const [typing, setTyping] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  const save = async () => {
    setBusy(true)
    setSaid('')
    const kept = await backend.address(typing ?? '')
    setBusy(false)
    if ('error' in kept) return setSaid(kept.error === 'address' ? 'A name and an address, on a line each.' : kept.error === 'offline' ? 'No connection.' : 'That did not save. Try again.')
    setTyping(null)
    onChange()
  }
  if (typing !== null)
    return (
      <div className="ui-card" style={style}>
        <label className="ui-field">
          <span className="t-sm t-2">Shipping address</span>
          <textarea className="ui-area" rows={4} autoFocus value={typing} placeholder={'Name\nStreet address\nCity, State ZIP'} autoComplete="street-address" onChange={(e) => setTyping(e.target.value)} />
        </label>
        {said && (
          <p className="t-sm" style={{ color: 'var(--red)', paddingTop: 8 }} role="alert">
            {said}
          </p>
        )}
        <div style={{ display: 'flex', gap: 8, paddingTop: 12 }}>
          <button type="button" className="ui-btn sm" data-busy={busy || undefined} disabled={busy || !onFile(typing)} onClick={save}>
            Save
          </button>
          <button type="button" className="ui-btn sec sm" disabled={busy} onClick={() => setTyping(null)}>
            Cancel
          </button>
        </div>
      </div>
    )
  return (
    <div className="ui-card" style={style}>
      <div className="ui-split">
        <div>
          <span className="t-sm t-2">Shipping address</span>
          <p>{onFile(shop.member.shipTo) ? <Lines text={shop.member.shipTo} /> : <span className="t-2">None yet</span>}</p>
        </div>
        <button type="button" className="ui-btn sec sm" onClick={() => (setSaid(''), setTyping(shop.member.shipTo))}>
          {onFile(shop.member.shipTo) ? 'Change' : 'Add'}
        </button>
      </div>
    </div>
  )
}

/** The three stores, as My VIP leads to them (the desk's window has the same three: src/apps/MyVip.tsx). */
const DOORS: { room: Room; name: string; says: string }[] = [
  { room: 'art', name: 'Own', says: 'Tech Culture art for your walls' },
  { room: 'books', name: 'Read', says: 'Beautifully designed reading material' },
  { room: 'chairs', name: 'WS', says: 'Your new daily driver' },
]

export function YoursView({ shop, phone, backend, onChange, onSignOut }: { shop: Shop; phone: boolean; backend: Backend; onChange: () => void; onSignOut: () => void }) {
  const me = shop.member
  const [emails, setEmails] = useState(me.emails)
  const stock = stockOf(me.tier)
  // What their card is called, on it and beside "Card": VIP, Silver VIP, Gold VIP (Dom, 1 Dec: shared/rules.ts)
  const Stock = stockName(stock)
  const spent = shop.orders.filter((order) => order.points > 0 && order.status !== 'Refunded')
  const bought = boughtOf(shop.orders)
  /** What each purchase awarded (shared/rules.ts says what buying a thing awards). */
  const awards = bought.map((order) => ({ order, points: awardFor(shop.products.find((p) => p.id === order.productId) ?? { kind: 'Other', status: 'Available', points: null }) })).filter((award) => award.points > 0)
  /** Every point they have been awarded: it is what their card shows, and it only goes up. */
  const total = totalPoints(me, shop.orders)
  // Airtable keeps the balance and the last reason, not each award: what was awarded apart from purchases is
  // said as the one line it comes to, which is everything they have had less what their purchases awarded
  const given = Math.max(0, total - awards.reduce((sum, award) => sum + award.points, 0))
  const flip = async () => {
    const next = !emails
    setEmails(next)
    const told = await backend.emails(next)
    if ('error' in told) setEmails(!next)
  }

  // The account at a glance: a word and a figure each. Each figure is one the lists below it account for
  // (Dom, 3 Dec: "Merge Account + Card, call it VIP, Member since, Purchases. Remove the other items from the
  // squares": three tiles, where there were Account, Card, Member since, Purchases and Investments. What they have
  // invested in is still said under them, in its own list)
  const stats = (
    <dl className="ui-stats">
      <div>
        <dt>VIP</dt>
        <dd>{vipLine(me.roles, stock)}</dd>
      </div>
      {/* What points are, said where the balance is: under the pointer, and to the keyboard and a reader
          (Dom, 26 Nov: this is all that is said of it for now, and it is said here and not in a section) */}
      {POINTS && (
        <div className="ui-explains" tabIndex={0} aria-describedby="points-explained">
          <dt>Balance</dt>
          <dd>
            <Points n={me.points} size={18} />
          </dd>
          <span className="ui-explain" id="points-explained" role="tooltip">
            {POINTS_EXPLAINED}
          </span>
        </div>
      )}
      <div>
        <dt>Member since</dt>
        <dd>{me.since ?? '—'}</dd>
      </div>
      <div>
        <dt>Purchases</dt>
        <dd>{bought.length}</dd>
      </div>
    </dl>
  )

  const rows = (list: Order[]) => (
        <ol className="ui-list">
          {list.map((order) => {
            const product = shop.products.find((p) => p.id === order.productId)
            // (a pre-order that has not been sent says when it will be, where Shrug has said)
            const ships = order.status === 'Pre-order' ? shipsOf(product, true) : null
            const facts = [editionOf(order.number), order.reference, when(order.placed), ships && `Ships ${ships}`].filter(Boolean).join(' · ')
            // (an order from when there were points, which took points and no dollars, was not free: with
            // points off nothing is said of what it took)
            const taken = tookOf(order) ? <Paid order={order} size={13} /> : !POINTS && order.points > 0 ? '' : nothingOf(order)
            return (
              <li key={order.id} className="ui-row ui-ord">
                {!phone && <span className="ui-thumb lg">{product ? <Picture product={product} size={20} /> : <DocIcon />}</span>}
                <span className="who">
                  <b>{nameOf(order)}</b>
                  <span>{phone ? <>{[editionOf(order.number), when(order.placed)].filter(Boolean).join(' · ')}</> : facts}</span>
                </span>
                <span className="ui-badge">{standOf(order, shop)}</span>
                {!phone && <span className="r t-sm t-2">{taken || ' '}</span>}
              </li>
            )
          })}
        </ol>
  )
  const purchases = shop.orders.filter(purchased)
  const asks = shop.orders.filter((order) => !purchased(order))
  // What has been bought, and then, under a heading of its own, what has only been asked for or kept
  const orders = (
    <>
      <h2 className="ui-sect ui-part">Purchase history</h2>
      {purchases.length > 0 ? rows(purchases) : <p className="ui-none">Nothing yet. What you buy in our stores is kept here.</p>}
      {asks.length > 0 && (
        <>
          <h2 className="ui-sect ui-part">Requests and reservations</h2>
          {rows(asks)}
        </>
      )}
    </>
  )
  const funds = me.funds.length > 0 && (
    <>
      <h2 className="ui-sect ui-part">Investment history</h2>
      <ol className="ui-list">
        {me.funds.map((fund) => (
          <li key={fund} className="ui-row ui-pts">
            <span className="who">
              <b>{fund}</b>
              <span>{me.roles.includes('LP') ? 'Limited partner' : (WORDS[me.roles[0] ?? ''] ?? 'Member')}</span>
            </span>
            <span className="r t-sm t-2">Fund</span>
          </li>
        ))}
      </ol>
    </>
  )
  const points = POINTS && (
    <>
      <div className="ui-part" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 className="ui-sect">Points</h2>
        <span className="t-sm t-2 pts-sum ui-explains" tabIndex={0} aria-describedby="points-explained-2">
          Balance <Points n={me.points} size={13} />
          <span className="ui-explain end" id="points-explained-2" role="tooltip">
            {POINTS_EXPLAINED}
          </span>
        </span>
      </div>
      <ol className="ui-list">
        {spent.map((order) => (
          <li key={order.id} className="ui-row ui-pts">
            <span className="who">
              <b>{nameOf(order)}</b>
              <span>{when(order.placed)}</span>
            </span>
            <span className="r">
              <Points n={order.points} size={14} sign="−" />
            </span>
          </li>
        ))}
        {awards.map(({ order, points }) => (
          <li key={`award-${order.id}`} className="ui-row ui-pts">
            <span className="who">
              <b>Awarded for {nameOf(order)}</b>
              <span>{when(order.placed)}</span>
            </span>
            <span className="r t-gold">
              <Points n={points} size={14} sign="+" />
            </span>
          </li>
        ))}
        {given > 0 && (
          <li className="ui-row ui-pts">
            <span className="who">
              <b>{me.reason ? `For ${me.reason}` : 'Points awarded'}</b>
              <span>{me.since ? `Member since ${me.since}` : ' '}</span>
            </span>
            <span className="r t-gold">
              <Points n={given} size={14} sign="+" />
            </span>
          </li>
        )}
      </ol>
    </>
  )
  // Where to write for help: it opens a message to Shrug in their own mail
  const help = (
    <div className="ui-card" style={phone ? { marginTop: 14 } : undefined}>
      <div className="ui-split" style={{ alignItems: 'center' }}>
        <div>
          <span className="t-sm t-2">Need help?</span>
          <p>We’ll write back.</p>
        </div>
        <a className="ui-btn sec sm" href={`mailto:${SUPPORT}`}>
          Contact Support
        </a>
      </div>
    </div>
  )
  const emailsCard = (
    <div className="ui-card" style={phone ? { marginTop: 14 } : undefined}>
      <div className="ui-split" style={{ alignItems: 'center' }}>
        <div>
          <span className="t-sm t-2">Emails</span>
          <p>{POINTS ? 'Points and new arrivals' : 'New arrivals'}</p>
        </div>
        <button type="button" className="ui-toggle" role="switch" aria-checked={emails} aria-label={POINTS ? 'Emails about points and new arrivals' : 'Emails about new arrivals'} onClick={flip} />
      </div>
    </div>
  )
  const account = (
    <div className="ui-card" style={phone ? { marginTop: 14 } : undefined}>
      <div className="ui-split" style={{ alignItems: 'center' }}>
        <div style={{ minWidth: 0 }}>
          {/* (in a window of the desk, in the desk's own words for it: Log In and Log Out) */}
          <span className="t-sm t-2">{DESK ? 'Logged in as' : 'Signed in as'}</span>
          <p style={{ overflowWrap: 'anywhere' }}>{me.email}</p>
        </div>
        {/* (in a window of the desk the way out is the menu bar's, and nowhere else) */}
        {!DESK && (
          <button type="button" className="ui-btn sec sm" onClick={onSignOut}>
            Sign out
          </button>
        )}
      </div>
    </div>
  )

  // What the card prints large at its foot, and the small words over it (shared/rules.ts, `cardFoot`: with
  // points off, their number, or the year they joined where they have none), which the card then says once
  const foot = cardFoot(me, total)
  // Their card, as the card page draws it. Pressed, it goes there
  const card = (
    // (in a window of the desk the link carries where it lands in a tab of its own: the desk, with My VIP open
    // on the card's page. A plain press takes this frame to the card's page, as it always did: desk.ts)
    <a className="mc-link" href={(DESK && onDesk('yours', 'card')) || CARD} onClick={(e) => ownTab(e) || !DESK || (e.preventDefault(), window.location.assign(CARD))}>
      {/* (said first, and what is on the card after it: a link's name holds the words it shows) */}
      <span className="sr">Your card. Open it. </span>
      <div className={`mc m-${stock}`}>
        <div className="mc-top">
          <Wordmark lockup="shrug" height={15} />
          <small>
            {Stock}
            {me.number && foot.at !== 'number' ? ` · No. ${me.number}` : ''}
          </small>
        </div>
        <div className="mc-win">
          {/* Their name, as large as the window holds with room round it; a member who has not given one yet (a
              standard one, newly made) has the card's own words there (cardname.tsx) */}
          <CardName name={me.name} />
        </div>
        <div className="mc-band">
          <b>{me.roles[0] ?? 'Member'}</b>
          <small>{me.since && foot.at !== 'since' ? `Member since ${me.since}` : ''}</small>
        </div>
        <div className="mc-pts">
          <div>
            <small>{foot.label}</small>
            <b>{foot.figure}</b>
          </div>
          <i>
            Series 01
            <br />1 of 1
          </i>
        </div>
      </div>
    </a>
  )

  // In the phone's My VIP (the desk's own app, these pages in its frame): the ways in to the three stores,
  // which are apps of their own there. (The desk's window draws them itself, along its head, however narrow it is)
  const doors = DESK?.phone && (
    <nav className="ui-card up-doors" aria-label="The stores" style={{ marginTop: 14 }}>
      {DOORS.map(({ room, name, says }) => (
        <button key={room} type="button" className="up-door" onClick={() => DESK!.open(room)}>
          <span>
            <b>{name}</b>
            <small>{says}</small>
          </span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M6 3.5 10.5 8 6 12.5" />
          </svg>
        </button>
      ))}
    </nav>
  )

  if (phone)
    return (
      <main className="up-body" style={{ gap: 0, paddingBottom: 28 }}>
        {/* (in the phone's app the bar over these pages says My VIP: here it is only read out) */}
        <h1 className={DESK ? 'sr-only' : 't-title'}>.VIP</h1>
        <div className="mc-row" style={DESK ? { marginTop: 6 } : undefined}>
          {card}
        </div>
        {stats}
        {doors}
        {orders}
        {funds}
        {points}
        <Address shop={shop} backend={backend} onChange={onChange} style={{ marginTop: 14 }} />
        {emailsCard}
        {account}
        {help}
      </main>
    )

  return (
    <main className={`ui-page mine${DESK ? ' in-window' : ''}`} style={{ gridTemplateColumns: '223px minmax(0, 1fr) minmax(260px, 320px)' }}>
      <div style={{ paddingTop: 6 }}>{card}</div>
      <div>
        {/* (in My VIP's window the window's own bar says what this is, as ArtStore's does: the page says it to a reader only) */}
        {DESK ? (
          <h1 className="sr-only">.VIP</h1>
        ) : (
          <div className="ui-head" style={{ paddingBottom: 14 }}>
            <h1 className="t-title">.VIP</h1>
          </div>
        )}
        {stats}
        {orders}
        {funds}
        {points}
      </div>
      <aside className="ui-side" style={{ paddingTop: DESK ? 6 : 58 }}>
        <Address shop={shop} backend={backend} onChange={onChange} />
        {emailsCard}
        {account}
        {help}
      </aside>
    </main>
  )
}
