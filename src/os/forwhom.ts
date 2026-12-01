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
// nowhere else: the demo sends it nowhere. "Not you?" in My VIP's head forgets it, and so does logging out.
// When they go on to log in, it is offered as the address in Log In's field (os/Account.tsx). "Not Now" is
// kept the same way: someone who would rather look round as a visitor is not asked again each time the
// window is opened.

export interface ForWhom {
  /** The address they gave, in small letters; none, where they gave none. */
  email: string | null
  /** They would rather look round as a visitor: "Not Now". */
  later: boolean
}

const KEPT = 'shrug:myvip-for.v1'
const NOBODY: ForWhom = { email: null, later: false }

/** Whether what was typed is an address, by its shape: a name, an @, and a domain with a dot in it. It is the
 * shape Log In asks of one (os/account.ts), and no more is known of it than that. */
export const wellFormed = (typed: string): boolean => typed.trim().length <= 254 && !!domainOf(typed)

function kept(): ForWhom {
  try {
    const was = JSON.parse(window.sessionStorage.getItem(KEPT) ?? 'null') as Partial<ForWhom> | null
    if (was && typeof was.email === 'string' && wellFormed(was.email)) return { email: was.email.trim().toLowerCase(), later: false }
    if (was?.later === true) return { email: null, later: true }
  } catch {
    // No storage, or nothing kept: nobody yet
  }
  return NOBODY
}

export const forWhom = createStore<ForWhom>(typeof window === 'undefined' ? NOBODY : kept())

function keep(next: ForWhom) {
  forWhom.set(next)
  try {
    if (next.email || next.later) window.sessionStorage.setItem(KEPT, JSON.stringify(next))
    else window.sessionStorage.removeItem(KEPT)
  } catch {
    // No storage: kept for as long as the page is open
  }
}

/** An address given to My VIP. Says whether it was one. */
export function giveAddress(typed: string): boolean {
  if (!wellFormed(typed)) return false
  keep({ email: typed.trim().toLowerCase(), later: false })
  return true
}

/** "Not Now": they look round as a visitor, and are not asked again on this visit. */
export const notNow = () => keep({ email: null, later: true })

/** "Not you?", and the way back to being asked: what was given is forgotten, and My VIP asks again. */
export const forget = () => keep(NOBODY)

/** The address given on this visit, if one was: what Log In offers in its field. */
export const givenAddress = (): string => forWhom.get().email ?? ''

// Logging out forgets it: whoever was here has gone, and the next person is nobody the desk knows
let wasIn = account.get().status === 'member'
account.subscribe(() => {
  const now = account.get().status
  if (now === 'checking') return
  if (wasIn && now !== 'member') forget()
  wasIn = now === 'member'
})
