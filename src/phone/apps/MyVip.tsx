import { useEffect, useState } from 'react'
import { ChevronRight, Settings } from 'lucide-react'
import { colorOfChair } from '../../../store/shared/colors'
import { CartView } from '../../../store/src/Cart'
import { catalogOf } from '../../../store/src/pictures'
import { ESSAYS } from '../../data/essays'
import { chairIn, paintsOf } from '../../data/workspace'
import { account, askLogIn, refreshAccount } from '../../os/account'
import { APPS } from '../../os/apps'
import { formatter } from '../../os/dates'
import { forget, forWhom, giveAddress, wellFormed } from '../../os/forwhom'
import { backend, loadShop, useShelf, useShop, useTailored, wantShop } from '../../os/shop'
import { createStore, useStore } from '../../os/store'
import { pick } from '../../os/workspace'
import { haptic } from '../native'
import { launchAt, leaveFor, pop, push, sys } from '../system'
import { BackButton, GlassButton, NavStack, Screen, useApp } from '../ui'
import { BookShelf } from './Books'
import { StoreSheets } from './Buying'
import { cameFrom, CartButton } from './cart'
import { Me, VipBody } from './Member'
import { ProductPage } from './Product'
import { essayView, STUDIO, thingView, VIP_CART, VIP_SETTINGS } from './routes'
import { Pieces } from './Shop'
import { Pic, StoreCard } from './storebits'
import '../../styles/phone/shop.css'
import '../../styles/phone/login.css'
import '../../styles/phone/vip.css'

// .VIP, on the phone (Dom, 3 Dec, of the phone: "Create the VIP app for iOS"; "Log in shouldn't show on every page,
// just inside the VIP app"; "Pay with card should open the VIP checkout and host checkout there. We don't need
// sign in on this screen as we want to drive them to checkout. We also don't need the store/VIP toggle, we'll
// need a cart button top right if they keep shopping, and VIP (once it's an app) needs to have back buttons/etc
// so that it functions properly as a checkout but also as an app").
//
// It is the desk's .VIP (src/apps/MyVip.tsx) as an iPhone app: a store of everything sold and read in ShrugOS,
// for whoever is looking. The desk's one rule holds (Dom, 2 Dec: "Never let them view this experience without an
// email"): someone logged in is their own address; someone who is not gives one (which is not logging in:
// os/forwhom.ts) before there is a store to look at. Its screens:
//
// - The pane, for someone not logged in who has given no address: "Welcome to .VIP", "Enter your email to get
//   started." (9 Dec; .VIP's letters over "Enter your email" until then), one field,
//   and Continue once what is typed is an address (the desk's pane, after Family's; set as the phone's own Log In
//   is: LogIn.tsx).
// - Its front: Read | Write | Own in one control under its name, which changes what the screen holds. Read is the
//   Book Store's shelf (Shrug's books, then "Books we love") and Own is Own's (each piece once), the very lists
//   those apps show (Books.tsx, Shop.tsx); Write is the essays, each opening Write on itself (Write.tsx). At its foot it says
//   who it is "Viewing as"; someone not logged in can "Reset View", and is asked for an address again.
//   Where the address is at a whitelisted domain that has a view (Dom, 9 Dec; store/shared/views.ts), what is
//   tailored to it comes first, as on the desk and with no heading: in Read the books that have to do with the
//   company; in Own the chairs in its colours, each opening WS on that chair, then the pieces that do.
// - A thing's own page, inside (`t:art-2`): the page Read or Own shows (Product.tsx), with the way back to .VIP
//   and the same tray to buy from.
// - Checkout (`cart`): the store's own cart, which is its checkout (store/src/Cart.tsx: Stripe Checkout's page in
//   the store's dress), drawn here as a screen of the app, not in a frame and not in a tab of its own. It asks
//   nobody to log in, and it is shown whoever is or is not known (its Email field asks). Its way back is to the
//   store it was come to from, as that was left (cart.tsx, `cameFrom`), or to the screen of .VIP's under it (the
//   thing's page, or the front). Paid for, its
//   receipt's "Go to my VIP" is .VIP's front, viewing as the address that paid.
// - Behind the cog, for someone logged in only: what is a member's (Member.tsx: their card, orders, address,
//   emails, support), the one dark screen, as their card is.
//
// At the end of its bar: the cart's button while there is anything in the cart; then, for someone logged in, the
// cog, and for anyone else Log In, which is offered here and nowhere else in a bar. Log In is the phone's full
// screen (LogIn.tsx), and closes back onto the screen it was asked from.
//
// What the desk's has that this has not: looking at .VIP as another address while logged in (its "Viewing as"
// popover), and the locks on a price that an address's domain would bring. Neither is drawn on the phone yet.

type Part = 'read' | 'write' | 'own'
const NAME = APPS.myvip.name
const THING = thingView('')

const PARTS: { id: Part; name: string }[] = [
  { id: 'read', name: 'Read' },
  { id: 'write', name: 'Write' },
  { id: 'own', name: 'Own' },
]

/** Which part the front is on: kept while a thing's page or the checkout is over it, and while another app is in front. */
const partAt = createStore<Part>('read')

/** Who is logged in: their address; nobody (''); or not known yet (null). */
const useWho = () => useStore(account, (s) => (s.status === 'member' ? s.email : s.status === 'checking' ? null : ''))

/** A date as a list of documents says it: Dec 1, 2026. */
let dayFormat: Intl.DateTimeFormat | undefined
const dayOf = (date: string) => {
  const day = new Date(`${date}T12:00:00`)
  return Number.isNaN(day.getTime()) ? '' : (dayFormat ??= formatter({ day: 'numeric', month: 'short', year: 'numeric' })).format(day)
}

/** The end of .VIP's bar: the cart, and then the cog (someone logged in) or Log In (anyone else). */
function BarEnd() {
  const who = useWho()
  return (
    <>
      <CartButton />
      {who ? (
        <GlassButton label="Settings: your card, orders and address" onClick={() => push(VIP_SETTINGS)}>
          <Settings size={22} strokeWidth={1.9} aria-hidden />
        </GlassButton>
      ) : who === '' ? (
        <GlassButton label="Log In" wide onClick={() => askLogIn()}>
          <span className="shop-ios__login">Log In</span>
        </GlassButton>
      ) : null}
    </>
  )
}

/** The pane: one address asked for, and nothing else. Giving one is not logging in, and goes straight to that
 * address's .VIP. */
function Ask() {
  const [typed, setTyped] = useState('')
  const [told, setTold] = useState('')
  const go = () => {
    if (!giveAddress(typed)) setTold(typed.trim() ? 'That doesn’t look like an email address.' : 'Enter your email address.')
  }
  return (
    <form className="lt vx-ask" noValidate aria-labelledby="vx-ask-head" onSubmit={(e) => (e.preventDefault(), go())}>
      {/* (Dom, 9 Dec: "Welcome to .VIP / Enter your email to get started… Remove VIP logo." The letters of .VIP's
          icon stood over "Enter your email" alone. The sizes are the phone's own, as its Log In sheet has them) */}
      <h3 className="lt-head" id="vx-ask-head">
        Welcome to .VIP
      </h3>
      <p className="lt-lead">Enter your email to get started.</p>
      <label className="lt-field" data-bad={told ? '' : undefined}>
        <span className="sr-only">Email</span>
        <input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" enterKeyHint="go" spellCheck={false} placeholder="Email" value={typed} aria-invalid={told ? true : undefined} aria-describedby={told ? 'vx-ask-told' : undefined} onChange={(e) => (setTyped(e.target.value), setTold(''))} />
      </label>
      {told && (
        <p className="lt-said" id="vx-ask-told" role="alert">
          {told}
        </p>
      )}
      <div className="lt-acts">
        <button type="submit" className="lt-go" disabled={!wellFormed(typed)}>
          Continue
        </button>
      </div>
    </form>
  )
}

/** Write's essays, as a list: each opens Write on itself. */
function Essays() {
  if (!ESSAYS.length) return <p className="st-none">No essays yet. When Shrug publishes one, it will be here to read.</p>
  return (
    <ol className="vx-essays">
      {ESSAYS.map((essay) => (
        <li key={essay.id}>
          <button type="button" className="vx-essay" onClick={() => (haptic(), launchAt('write', [essayView(essay.id)]))}>
            <span className="vx-essay__words">
              <b>{essay.title}</b>
              <small>{[essay.by, dayOf(essay.date)].filter(Boolean).join(' · ')}</small>
            </span>
            <ChevronRight size={17} strokeWidth={2.6} aria-hidden />
          </button>
        </li>
      ))}
    </ol>
  )
}

/** Own, in .VIP: Own's pieces, with what is tailored to whoever is looking first: the chairs in their company's
 * colours, each by its colour's own photograph and opening WS on that chair (it is sold there), then the pieces
 * that have to do with the company, and the rest after them. */
function OwnPart() {
  const tailored = useTailored()
  const chairs = useShelf('chairs')
  const ids = tailored?.chairs ?? []
  // (the colours as WS has them, by the store's chairs: worked out only where there is a chair to put first)
  const paints = ids.length && chairs ? paintsOf(chairs.products).all : []
  const lead = ids.flatMap((id) => {
    const chair = chairs?.products.find((product) => product.id === id)
    const paint = chair ? paints.find((one) => chairIn(chairs!.products, one)?.id === chair.id) : null
    if (!chair || !paint) return []
    const shot = catalogOf(paint.id)
    const name = `WS chair in ${paint.name}`
    const open = () => {
      haptic()
      pick({ id: paint.id, color: paint.color, shift: paint.shift })
      launchAt('workspace', [STUDIO])
    }
    return [
      <li key={chair.id} data-chair={chair.id}>
        <StoreCard
          pic={
            shot ? (
              <Pic src={shot.small} srcSet={shot.set} sizes="92vw" alt="" loading="lazy" decoding="async" draggable={false} style={shot.at ? { objectPosition: shot.at } : undefined} />
            ) : (
              <span className="st-drawn" style={{ background: colorOfChair(chair) ?? paint.color }} aria-hidden>
                {paint.name}
              </span>
            )
          }
          name={name}
          more=". Opens WS"
          onOpen={open}
        />
      </li>,
    ]
  })
  return <Pieces onOpen={(id) => push(THING + id)} first={tailored?.art} lead={lead} />
}

function Front() {
  const who = useWho()
  const tailored = useTailored()
  const given = useStore(forWhom, (s) => s.email)
  const part = useStore(partAt, (s) => s)
  const at = PARTS.some((one) => one.id === part) ? part : 'read'
  // (who is logged in is not known yet: nothing is asked of them, and nothing is shown, until it is)
  if (who === null)
    return (
      <Screen title={NAME} tone="plain" className="vx">
        <div className="vx-wait" aria-busy="true" aria-label={`Opening ${NAME}`} />
      </Screen>
    )
  if (who === '' && !given)
    return (
      <Screen title={NAME} tone="plain" trailing={<BarEnd />} className="vx">
        <Ask />
      </Screen>
    )
  const as = who || given || ''
  return (
    <Screen
      title={NAME}
      large
      tone="grouped"
      trailing={<BarEnd />}
      className="st vx"
      header={
        // (the stores' capsule of equal parts, shop.css: the white pane under the part chosen slides to the next)
        <div className="pd-ways vx-parts" role="tablist" aria-label={`What ${NAME} shows`} style={{ ['--ways' as string]: PARTS.length, ['--at' as string]: PARTS.findIndex((one) => one.id === at) }}>
          {PARTS.map((one) => (
            <button key={one.id} type="button" role="tab" id={`vx-tab-${one.id}`} aria-selected={one.id === at} aria-controls="vx-panel" onClick={() => (haptic(), partAt.set(one.id))}>
              {one.name}
            </button>
          ))}
        </div>
      }
    >
      <div id="vx-panel" role="tabpanel" aria-labelledby={`vx-tab-${at}`} data-part={at}>
        {at === 'read' ? <BookShelf onOpen={(id) => push(THING + id)} first={tailored?.books} /> : at === 'own' ? <OwnPart /> : <Essays />}
      </div>
      <p className="vx-as">
        Viewing as <b>{as}</b>
        {!who && (
          <button type="button" onClick={() => (haptic(), forget())}>
            Reset View
          </button>
        )}
      </p>
    </Screen>
  )
}

/** Checkout: the store's cart, drawn as a screen of the app. */
function Checkout() {
  const got = useShop()
  const from = useStore(cameFrom, (s) => s)
  /** "Go to my VIP", once the thing is paid for: .VIP's front. */
  const toFront = () => (cameFrom.set(null), launchAt('myvip', []))
  return (
    <Screen
      title="Checkout"
      large
      tone="plain"
      className="vx vx-checkout"
      // (from a store, the way back is to that store as it was left, and .VIP is then at its beginning again; come
      // to inside .VIP, it is the screen under this one: the thing's page, or the front)
      leading={from && from !== 'myvip' ? <BackButton label={APPS[from].name} onClick={() => (cameFrom.set(null), leaveFor(from))} /> : <BackButton label={NAME} />}
    >
      {!got ? (
        <div className="vx-wait" aria-busy="true" aria-label="Opening checkout" />
      ) : (
        <div className="co vx-cart">
          <CartView
            shop={got.shop}
            visiting={got.visiting}
            backend={backend}
            onPlaced={() => (void refreshAccount(), void loadShop())}
            onVip={toFront}
            host={{
              pale: true,
              // (.VIP is viewing as the address that paid from now on, for someone who is not logged in: Dom, 2 Dec)
              onPaidAs: (email) => void (got.visiting && giveAddress(email)),
            }}
          />
        </div>
      )}
    </Screen>
  )
}

/** Behind the cog: what is a member's. */
function Yours() {
  const out = useStore(account, (s) => s.status === 'anon')
  const top = useStore(sys, (s) => s.app === 'myvip' && !s.sheet && s.stacks.myvip[s.stacks.myvip.length - 1] === VIP_SETTINGS)
  // Logged out from here (Log Out is in the account's cover, which is over this screen): nothing on it is theirs any
  // more, and .VIP is at its front again, asking for an address. (The cover has gone by then: one move at a time.)
  useEffect(() => {
    if (out && top) pop()
  }, [out, top])
  return (
    <Screen title="Settings" large tone="dark" leading={<BackButton label={NAME} />} trailing={<Me />} className="vp-screen">
      <VipBody />
    </Screen>
  )
}

export function MyVipApp() {
  const { active } = useApp()
  // A card has a name on it: someone logged in who has not yet said what they are called is asked as it opens
  const nameless = useStore(account, (s) => s.status === 'member' && !s.name.trim())
  useEffect(() => {
    if (active) wantShop()
  }, [active])
  useEffect(() => {
    if (active && nameless) askLogIn('name')
  }, [active, nameless])
  return (
    <>
      <NavStack>{(view) => (view === VIP_CART ? <Checkout /> : view === VIP_SETTINGS ? <Yours /> : view?.startsWith(THING) ? <ProductPage id={view.slice(THING.length)} back={NAME} /> : <Front />)}</NavStack>
      <StoreSheets />
    </>
  )
}

// (Workspace's sheets still ask for it by this file's name)
export { MyVipSheet } from './Member'
