import { domainOf } from '../../store/shared/rules'
import { account } from './account'
import { onClosed } from './reopen'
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
// the address in Log In's field (os/Account.tsx). "Not Now" is kept the same way: someone who would rather look
// round as a visitor is not asked again each time the window is opened.
//
// Once there is an address, or a visitor, My VIP says at its top right who it is "Viewing as", and that is
// pressed to give another (Dom, 1 Dec: "This can be clicked to switch, and they can enter a new email. This is
// important because they can view the half-logged in state as a range of different users and they'll see
// different price points and different products based on the personalisation that we've set up. They can do
// this all logged out"). Giving one is `giveAddress` again; "View as a visitor" is `notNow`.
//
// Someone logged in may look at My VIP as another address would, or as a visitor (`as`: an address, or '' for
// a visitor; null for themselves). That is My VIP's view and nothing else: it proves nothing, logs nobody in
// or out, and changes nothing of what they buy or what any store's window shows them (os/shop.ts, `lens`).

export interface ForWhom {
  /** The address they gave, in small letters; none, where they gave none. */
  email: string | null
  /** They would rather look round as a visitor: "Not Now". */
  later: boolean
  /** Someone logged in, looking at My VIP as another would: that address, or '' for a visitor; null for themselves. */
  as: string | null
  /** The window was closed with nobody logged in: it opens again on its pane, with the address they gave (if
   * they gave one) in its field, until they give one or say Not Now again (Dom, 2 Dec; below). */
  again: boolean
}

const KEPT = 'shrug:myvip-for.v1'
const NOBODY: ForWhom = { email: null, later: false, as: null, again: false }

/** Whether what was typed is an address, by its shape: a name, an @, and a domain with a dot in it. It is the
 * shape Log In asks of one (os/account.ts), and no more is known of it than that. */
export const wellFormed = (typed: string): boolean => typed.trim().length <= 254 && !!domainOf(typed)

function kept(): ForWhom {
  try {
    const was = JSON.parse(window.sessionStorage.getItem(KEPT) ?? 'null') as Partial<ForWhom> | null
    const as = typeof was?.as === 'string' && (was.as === '' || wellFormed(was.as)) ? was.as.trim().toLowerCase() : null
    const again = was?.again === true
    if (was && typeof was.email === 'string' && wellFormed(was.email)) return { email: was.email.trim().toLowerCase(), later: false, as, again }
    if (was?.later === true) return { email: null, later: true, as, again }
    if (as !== null) return { ...NOBODY, as }
  } catch {
    // No storage, or nothing kept: nobody yet
  }
  return NOBODY
}

export const forWhom = createStore<ForWhom>(typeof window === 'undefined' ? NOBODY : kept())

function keep(next: ForWhom) {
  forWhom.set(next)
  try {
    if (next.email || next.later || next.as !== null) window.sessionStorage.setItem(KEPT, JSON.stringify(next))
    else window.sessionStorage.removeItem(KEPT)
  } catch {
    // No storage: kept for as long as the page is open
  }
}

/** An address given to My VIP. Says whether it was one. */
export function giveAddress(typed: string): boolean {
  if (!wellFormed(typed)) return false
  keep({ ...forWhom.get(), email: typed.trim().toLowerCase(), later: false, again: false })
  return true
}

/** "Not Now", and "View as a visitor": they look round as a visitor (what they gave is forgotten), and are not
 * asked again on this visit. */
export const notNow = () => keep({ ...forWhom.get(), email: null, later: true, again: false })

/** The way back to being asked: what was given is forgotten, and My VIP asks again. */
export const forget = () => keep(NOBODY)

/** Someone logged in looks at My VIP as another address would ('' for a visitor), or as themselves (null). Says
 * whether it was an address. Their own address is themselves. */
export function lookAs(typed: string | null, mine = ''): boolean {
  if (typed === null || typed === '') return (keep({ ...forWhom.get(), as: typed }), true)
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

// .VIP closed opens again at its beginning (Dom, 2 Dec: "Reopening an app after closing it should open at the
// beginning step"; os/reopen.ts). For someone not logged in that is its pane, even where they gave an address
// before: the address is still theirs, and is in the pane's field, chosen, so that Return takes them straight back
// in as it and another can be typed over it. (So is someone who said Not Now asked again: the pane is where .VIP
// begins.) For someone logged in it is Read, as themselves: looking at it as another address ends with the window.
onClosed('myvip', () => {
  const now = forWhom.get()
  if (account.get().status === 'member') {
    if (now.as !== null) keep({ ...now, as: null })
  } else if ((now.email || now.later) && !now.again) keep({ ...now, again: true })
})
