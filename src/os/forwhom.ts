import { domainOf } from '../../store/shared/rules'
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
// It is kept for the visit, in this tab (it is still there after a reload, and gone with the tab), and
// nowhere else: the demo sends it nowhere. Logging out forgets it. When they go on to log in, it is offered as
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
// buy or what any store's window shows them (os/shop.ts, `lens`). Their "Reset View" is themselves again.
//
// Both are kept when .VIP is closed and opened again: it is the one window that does not begin again (Dom, 2
// Dec: "Closing the app and re-opening it should keep them 'viewing' as the email user, rather than resetting
// to the home page. This is the only app with this interaction"; os/reopen.ts).

export interface ForWhom {
  /** The address they gave, in small letters; none, where they gave none. */
  email: string | null
  /** Someone logged in, looking at My VIP as another would: that address; null for themselves. */
  as: string | null
}

const KEPT = 'shrug:myvip-for.v1'
const NOBODY: ForWhom = { email: null, as: null }

/** Whether what was typed is an address, by its shape: a name, an @, and a domain with a dot in it. It is the
 * shape Log In asks of one (os/account.ts), and no more is known of it than that. */
export const wellFormed = (typed: string): boolean => typed.trim().length <= 254 && !!domainOf(typed)

function kept(): ForWhom {
  try {
    const was = JSON.parse(window.sessionStorage.getItem(KEPT) ?? 'null') as Partial<ForWhom> | null
    // (a visitor's view, '', and "Not Now", which were kept until 2 Dec, are not kept now: there is none)
    const as = typeof was?.as === 'string' && wellFormed(was.as) ? was.as.trim().toLowerCase() : null
    const email = typeof was?.email === 'string' && wellFormed(was.email) ? was.email.trim().toLowerCase() : null
    return { email, as }
  } catch {
    // No storage, or nothing kept: nobody yet
  }
  return NOBODY
}

export const forWhom = createStore<ForWhom>(typeof window === 'undefined' ? NOBODY : kept())

function keep(next: ForWhom) {
  forWhom.set(next)
  try {
    if (next.email || next.as !== null) window.sessionStorage.setItem(KEPT, JSON.stringify(next))
    else window.sessionStorage.removeItem(KEPT)
  } catch {
    // No storage: kept for as long as the page is open
  }
}

/** An address given to My VIP. Says whether it was one. */
export function giveAddress(typed: string): boolean {
  if (!wellFormed(typed)) return false
  keep({ ...forWhom.get(), email: typed.trim().toLowerCase() })
  return true
}

/** "Reset View", for someone not logged in: what was given is forgotten, and My VIP asks for an address again. */
export const forget = () => keep(NOBODY)

/** Someone logged in looks at My VIP as another address would, or as themselves (null: "Reset View"). Says
 * whether it was an address. Their own address is themselves. */
export function lookAs(typed: string | null, mine = ''): boolean {
  if (typed === null) return (keep({ ...forWhom.get(), as: null }), true)
  if (!wellFormed(typed)) return false
  const as = typed.trim().toLowerCase()
  keep({ ...forWhom.get(), as: as === mine.trim().toLowerCase() ? null : as })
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
  else if (wasIn === false && now === 'member' && forWhom.get().as !== null) keep({ ...forWhom.get(), as: null })
  wasIn = now === 'member'
})

// (.VIP closed is not put back, as every other window is: os/reopen.ts. Until 2 Dec it opened again on its pane;
// now the address it was viewing as, given or looked as, is kept over a close, Dom's words above.)
