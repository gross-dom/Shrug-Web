import { domainOf, type Promo } from '../../store/shared/rules'
import { account } from './account'
import { createStore } from './store'

// Who My VIP is picked for, where nobody is logged in (Dom, 1 Dec: "First step is enter your email in a classic
// apple way… so My VIP becomes a morphing store of products that are curated to you").
//
// Someone the desk does not know is asked one thing by My VIP: an email address (apps/MyVip.tsx). Giving one
// is NOT logging in, and proves nothing: it only tells the store who to pick for, which today is what the
// address's domain brings, where it is at a domain on Shrug's list (store/shared/rules.ts, `priceFor`). So
// nothing is unlocked by it, and nothing in a checkout reads it: a price it brings is to be seen, and is paid
// only by someone who has logged in.
//
// It is kept for the page's life, in memory, and nowhere else: not in any storage, so a reload begins again at
// the pane (Dom, 2 Dec: "Hard refresh should clear who I'm viewing as in the VIP store". A page cannot tell a hard
// reload from a soft one, so any reload forgets it; until then it was kept in the tab's storage). The demo sends
// it nowhere. Logging out forgets it. When they go on to log in, it is offered as
// the address in Log In's field (os/Account.tsx).
//
// There is no looking round without one (Dom, 2 Dec: "Never let them view this experience without an email"):
// "Not Now" and "View as a visitor", and the state that stood behind them, are gone. Once there is an address
// My VIP says at its top right who it is "Viewing as", and that is pressed to give another (Dom, 1 Dec: "This
// can be clicked to switch, and they can enter a new email. This is important because they can view the
// half-logged in state as a range of different users and they'll see different price points and different
// products based on the personalisation that we've set up. They can do this all logged out"). Giving one is
// `giveAddress` again; "Reset View" is `forget`, and My VIP asks for one again.
//
// Someone logged in may look at My VIP as another address would (`as`: an address; null for themselves). That
// is My VIP's view and nothing else: it proves nothing, logs nobody in or out, and changes nothing of what they
// buy or what any store's window shows them (os/shop.ts, `lens`). Their "Reset View" is the pane too (Dom, 3 Dec:
// "I should be able to reset this view, even when logged in"; until then it was themselves again, and was not
// offered to someone looking as themselves): `askAgain`, which logs nobody out. An address given there is looked
// as, and their own is themselves; a reload is themselves again, since none of this is kept.
//
// Both are kept when .VIP is closed and opened again: it is the one window that does not begin again (Dom, 2
// Dec: "Closing the app and re-opening it should keep them 'viewing' as the email user, rather than resetting
// to the home page. This is the only app with this interaction"; os/reopen.ts).

export interface ForWhom {
  /** The address they gave, in small letters; none, where they gave none. */
  email: string | null
  /** Someone logged in, looking at My VIP as another would: that address; null for themselves. */
  as: string | null
  /** Someone logged in who pressed "Reset View": My VIP asks for an address again, as it does of anyone, until one is given. */
  afresh: boolean
  /** A code, or a referral email, given to .VIP's "Email or Code" (Dom, 8 Dec), as the store took it: what it takes
   * off the cart's prices (store/shared/rules.ts, `discounted`), and goes with the cart's payment, which the store
   * reads again. None, where none was given. */
  code: Promo | null
  /** Which of the two was given last, which is what .VIP's bar shows: the address, or the code. */
  last: 'email' | 'code' | null
}

const NOBODY: ForWhom = { email: null, as: null, afresh: false, code: null, last: null }
/** Where it was kept across a reload until Dom's note of 2 Dec: a tab that still has it from then has it taken out,
 * so that nothing of an address is left behind in the tab's storage. */
const KEPT_BEFORE = 'shrug:myvip-for.v1'

/** Whether what was typed is an address, by its shape: a name, an @, and a domain with a dot in it. It is the
 * shape Log In asks of one (os/account.ts), and no more is known of it than that. */
export const wellFormed = (typed: string): boolean => typed.trim().length <= 254 && !!domainOf(typed)

if (typeof window !== 'undefined') {
  try {
    window.sessionStorage.removeItem(KEPT_BEFORE)
  } catch {
    // No storage: nothing was kept in it
  }
}

export const forWhom = createStore<ForWhom>(NOBODY)

const keep = (next: ForWhom) => forWhom.set(next)

/** An address given to My VIP. Says whether it was one. */
export function giveAddress(typed: string): boolean {
  if (!wellFormed(typed)) return false
  keep({ ...forWhom.get(), email: typed.trim().toLowerCase(), last: 'email' })
  return true
}

/** A code (or a referral email) the store has taken, given to .VIP's "Email or Code": the cart is priced by it from
 * now on. `shown`: it is what the bar shows (an address that is also a referral shows as the address it is). */
export const giveCode = (promo: Promo, shown = true) => keep({ ...forWhom.get(), code: promo, ...(shown ? { last: 'code' as const } : {}) })

/** "Reset View", for someone not logged in: what was given is forgotten, and My VIP asks for an address again. */
export const forget = () => keep(NOBODY)

/** "Reset View", for someone logged in: whoever it was looked at as is forgotten, and My VIP asks for an address
 * again. They are still logged in. */
export const askAgain = () => keep({ ...forWhom.get(), as: null, afresh: true, code: null, last: null })

/** Someone logged in looks at My VIP as another address would, or as themselves (null). Says whether it was an
 * address. Their own address is themselves. Either way the pane, if it was asking, has its answer. */
export function lookAs(typed: string | null, mine = ''): boolean {
  if (typed === null) return (keep({ ...forWhom.get(), as: null, afresh: false }), true)
  if (!wellFormed(typed)) return false
  const as = typed.trim().toLowerCase()
  keep({ ...forWhom.get(), as: as === mine.trim().toLowerCase() ? null : as, afresh: false, last: 'email' })
  return true
}

/** The address given on this visit, if one was: what Log In offers in its field. */
export const givenAddress = (): string => forWhom.get().email ?? ''

// Logging out forgets it: whoever was here has gone, and the next person is nobody the desk knows. (And someone
// who logs in is shown My VIP as themselves: whoever it was looked at as before is not kept for them)
// (null: not known yet, as the page opens. Someone found to be logged in then has not just logged in)
let wasIn: boolean | null = account.get().status === 'checking' ? null : account.get().status === 'member'
account.subscribe(() => {
  const now = account.get().status
  if (now === 'checking') return
  if (wasIn === true && now !== 'member') forget()
  else if (wasIn === false && now === 'member' && (forWhom.get().as !== null || forWhom.get().afresh)) keep({ ...forWhom.get(), as: null, afresh: false })
  wasIn = now === 'member'
})

// (.VIP closed is not put back, as every other window is: os/reopen.ts. Until 2 Dec it opened again on its pane;
// now the address it was viewing as, given or looked as, is kept over a close, Dom's words above.)

/** "Clear", in .VIP's "Email or Code" (Dom, 8 Dec): the address and the code are both forgotten. Someone logged in
 * is themselves again (and still logged in); anyone else is nobody .VIP knows, as on a first visit. */
export const clearView = () => keep(account.get().status === 'member' ? { ...forWhom.get(), as: null, afresh: false, code: null, last: null } : NOBODY)
