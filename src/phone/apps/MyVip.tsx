import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { CartView } from '../../../store/src/Cart'
import { account, ACCOUNT_DEMO, askLogIn, refreshAccount } from '../../os/account'
import { APPS } from '../../os/apps'
import { giveEmailOrCode, useGiven } from '../../os/emailorcode'
import { clearView, giveAddress } from '../../os/forwhom'
import { backend, loadShop, useShop, wantShop } from '../../os/shop'
import { useStore } from '../../os/store'
import { cartPricing, useCartCount } from '../../os/vipcart'
import { haptic } from '../native'
import { PhoneIcon } from '../icons'
import { PHONE } from '../apps'
import { launchAt, pop, push, sys, type PhoneApp } from '../system'
import { BackButton, GlassButton, NavStack, Screen, useApp, useAsking } from '../ui'
import { StoreSheets } from './Buying'
import { VipBody, Me } from './Member'
import { ProductPage } from './Product'
import { thingView, VIP_CART, VIP_SETTINGS } from './routes'
import '../../styles/phone/shop.css'
import '../../styles/phone/login.css'
import '../../styles/phone/vip.css'

// .VIP, on the phone (Dom, 3 Dec, of the phone: "Create the VIP app for iOS"; and his notes of 8 Dec: "No longer
// browse products inside the VIP app. Landing page (nothing in cart) is just Welcome to .VIP. Visit our stores to get
// started. (three apps displayed below). No email/continue button here. Email goes into the top right… It becomes
// Email or Code… If you add something to your cart from anywhere, a notification button pops up on the VIP app icon
// instead of opening the app. Clicking on this loads a singular 'cart' page… At the bottom of this page is Check Out
// with Apple Pay and Check Out buttons. Check out takes you to the previously designed right side of the page (with
// checkout information), Apple Pay just verifies and checks out on this page").
//
// It is the desk's .VIP (src/apps/MyVip.tsx) as an iPhone app. Its screens:
//
// - Its front, with nothing in the cart: "Welcome to .VIP", "Visit our stores to get started.", and the three
//   stores' icons, Read, Own and Write (Dom, 9 Dec: "This should be read/own/write, as before"), as the Home Screen draws them, each opening its app (`Welcome`).
// - Its front, with something in the cart: the cart (store/src/Cart.tsx, drawn here as a screen of the app, in no
//   frame): each thing large, the sums, and "Check Out with Apple Pay" and "Check Out" at its foot. Apple Pay pays
//   there and then, and the receipt is drawn where the cart was.
// - Check Out (`cart`): the form, a screen of its own over the cart, with the way back to it in its bar.
// - My Profile, for someone logged in only: what is a member's (Member.tsx: their card, orders, address, emails,
//   support), the one dark screen, as their card is. It was behind a cog in the bar until Dom's note of 9 Dec; it is
//   a row of the account's sheet now, under Name and Picture (LogIn.tsx: their picture at the bar's end lets it
//   down), and where "Go to my VIP" leads.
//
// At the end of its bar, "Email or Code" (`EmailOrCode`): its words on the bar's glass, and pressed, a card let
// down under the bar with one field and Continue, as the desk's is. An email is who .VIP views as and a code is a
// code (os/emailorcode.ts); either prices the cart at once (os/vipcart.ts, `cartPricing`), and given on the welcome
// page it opens Own. Once one is given the bar says it, with a chevron. For
// someone not logged in, Log In is in that card, under the field: the bar has room for one thing of words.
//
// A thing put in the cart from a store's tray ("Add to Cart", Buying.tsx) opens nothing: the count is on .VIP's icon
// on the Home Screen and in the Dock (Springboard.tsx).

const NAME = APPS.myvip.name
/** A thing's page, which an old address of .VIP's may still name: it is shown as it was. */
const THING = thingView('')
/** The stores the welcome page leads to. */
const STORES: PhoneApp[] = ['books', 'store', 'write']

/** Who is logged in: their address; nobody (''); or not known yet (null). */
const useWho = () => useStore(account, (s) => (s.status === 'member' ? s.email : s.status === 'checking' ? null : ''))

/** The end of .VIP's bar: Email or Code, and then, for someone logged in, their picture, which is their account's
 * sheet (LogIn.tsx), as at the end of My Profile's bar. It was a cog until Dom's note of 9 Dec: what was behind it is
 * My Profile, a row of that sheet under Name and Picture, as it is under the name at the desk's menu bar. */
function BarEnd({ onGiven }: { onGiven?: () => void }) {
  return (
    <>
      <EmailOrCode onGiven={onGiven} />
      <Me />
    </>
  )
}

/** "Email or Code": the bar's words, and the card let down under the bar. */
function EmailOrCode({ onGiven }: { onGiven?: () => void }) {
  const given = useGiven()
  const who = useWho()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [told, setTold] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  // (nothing drops over the field while it is being typed in: a press on it would open Messages instead)
  useAsking(open)
  useEffect(() => {
    if (open) field.current?.focus()
  }, [open])
  const go = async (e: { preventDefault(): void }) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setTold('')
    const got = await giveEmailOrCode(typed)
    setBusy(false)
    if ('said' in got) return setTold(got.said)
    haptic()
    setOpen(false)
    onGiven?.()
  }
  return (
    <>
      <GlassButton label={given ? `Email or Code: ${given.text}` : 'Email or Code'} wide pressed={open} className="vx-eoc" onClick={() => (haptic(), open ? setOpen(false) : (setTyped(given?.text ?? ''), setTold(''), setOpen(true)))}>
        <span className="vx-eoc__text">{given ? given.text : 'Email or Code'}</span>
        {given && <ChevronDown size={15} strokeWidth={2.4} aria-hidden />}
      </GlassButton>
      {open && (
        <>
          <button type="button" className="vx-eoc__veil" aria-label="Close" tabIndex={-1} onClick={() => setOpen(false)} />
          <div className="vx-eoc__card" role="dialog" aria-label="Email or Code">
            <form className="vx-eoc__form" noValidate onSubmit={(e) => void go(e)}>
              <label className="lt-field" data-bad={told ? '' : undefined}>
                <span className="sr-only">Email or code</span>
                <input ref={field} type="text" inputMode="email" autoComplete="email" autoCapitalize="none" enterKeyHint="go" spellCheck={false} placeholder="Email or code" value={typed} aria-invalid={told ? true : undefined} aria-describedby={told ? 'vx-eoc-told' : undefined} onChange={(e) => (setTyped(e.target.value), setTold(''))} />
              </label>
              {told && (
                <p className="lt-said" id="vx-eoc-told" role="alert">
                  {told}
                </p>
              )}
              <button type="submit" className="lt-go" disabled={busy || !typed.trim()}>
                {busy ? 'One moment…' : 'Continue'}
              </button>
              <div className="vx-eoc__more">
                {given && (
                  <button type="button" onClick={() => (clearView(), setTyped(''), setOpen(false))}>
                    Clear
                  </button>
                )}
                {who === '' && (
                  <button type="button" onClick={() => (setOpen(false), askLogIn())}>
                    Log In
                  </button>
                )}
              </div>
              {ACCOUNT_DEMO && <p className="vx-eoc__note">Demo: nothing is sent.</p>}
            </form>
          </div>
        </>
      )}
    </>
  )
}

/** The welcome page: the words, and the three stores' icons, each opening its app. */
function Welcome() {
  return (
    <section className="vx-hello" aria-labelledby="vx-hello-head">
      <h3 className="lt-head" id="vx-hello-head">
        Welcome to .VIP
      </h3>
      <p className="lt-lead">Visit our stores to get started.</p>
      <ul className="vx-hello__apps" aria-label="Our stores">
        {STORES.map((id) => (
          <li key={id}>
            <button type="button" className="vx-hello__app" data-app={id} onClick={() => (haptic(), launchAt(id, []))}>
              <span className="vx-hello__icon" aria-hidden>
                <PhoneIcon id={id} />
              </span>
              <span className="vx-hello__name">{PHONE[id].label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The cart, as a screen of the app: the bag (on the front) or the form (Check Out), and the receipt where it was paid. */
function Cart({ step, onStep }: { step: 'bag' | 'checkout'; onStep: (step: 'bag' | 'checkout' | 'done') => void }) {
  const got = useShop()
  const pricing = useStore(cartPricing, (s) => s)
  const who = useWho()
  /** "Go to my VIP", once it is paid for: what is theirs, My Profile, for someone logged in; the front otherwise. */
  const toYours = () => launchAt('myvip', who || account.get().status === 'member' ? [VIP_SETTINGS] : [])
  if (!got) return <div className="vx-wait" aria-busy="true" aria-label="Opening the cart" />
  return (
    <div className="co vx-cart" data-step={step}>
      <CartView
        shop={got.shop}
        visiting={got.visiting}
        backend={backend}
        pricing={pricing}
        step={step}
        onStep={onStep}
        onLogIn={() => askLogIn()}
        onPlaced={() => (void refreshAccount(), void loadShop())}
        onVip={toYours}
        host={{
          pale: true,
          // (.VIP views as the address that paid from now on, for someone who is not logged in: Dom, 2 Dec)
          onPaidAs: (email) => void (got.visiting && giveAddress(email)),
        }}
      />
    </div>
  )
}

function Front() {
  const who = useWho()
  const inCart = useCartCount()
  // (paid for here with Apple Pay, the cart is empty and its receipt stays where it was until .VIP is left)
  const [paid, setPaid] = useState(false)
  const { active } = useApp()
  useEffect(() => {
    if (!active) setPaid(false)
  }, [active])
  const carting = inCart > 0 || paid
  if (who === null && !carting)
    return (
      <Screen title={NAME} tone="plain" className="vx">
        <div className="vx-wait" aria-busy="true" aria-label={`Opening ${NAME}`} />
      </Screen>
    )
  return (
    <Screen title={NAME} large={carting} tone="plain" trailing={<BarEnd onGiven={carting ? undefined : () => launchAt('store', [])} />} className={`vx${carting ? ' vx-bag' : ''}`}>
      {carting ? <Cart step="bag" onStep={(next) => (next === 'checkout' ? push(VIP_CART) : next === 'done' ? setPaid(true) : undefined)} /> : <Welcome />}
    </Screen>
  )
}

/** Check Out: the form, over the cart, with the way back to it. */
function CheckOut() {
  return (
    <Screen title="Checkout" large tone="plain" leading={<BackButton label="Cart" />} className="vx vx-checkout">
      <Cart step="checkout" onStep={(next) => next === 'bag' && pop()} />
    </Screen>
  )
}

/** My Profile: what is a member's (it was behind .VIP's cog until Dom's note of 9 Dec). */
function Yours() {
  const out = useStore(account, (s) => s.status === 'anon')
  const top = useStore(sys, (s) => s.app === 'myvip' && !s.sheet && s.stacks.myvip[s.stacks.myvip.length - 1] === VIP_SETTINGS)
  // Logged out from here (Log Out is in the account's cover, which is over this screen): nothing on it is theirs any
  // more, and .VIP is at its front again, asking for an address. (The cover has gone by then: one move at a time.)
  useEffect(() => {
    if (out && top) pop()
  }, [out, top])
  return (
    <Screen title="My Profile" large tone="dark" leading={<BackButton label={NAME} />} trailing={<Me />} className="vp-screen">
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
      <NavStack>{(view) => (view === VIP_CART ? <CheckOut /> : view === VIP_SETTINGS ? <Yours /> : view?.startsWith(THING) ? <ProductPage id={view.slice(THING.length)} back={NAME} /> : <Front />)}</NavStack>
      <StoreSheets />
    </>
  )
}

// (Workspace's sheets still ask for it by this file's name)
export { MyVipSheet } from './Member'
