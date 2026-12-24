import type { Conversation } from '../../apps/state'
import { COMPANIES } from '../../data/portfolio'

// The names of the screens inside each app, as they are kept in the app's
// stack (`sys.stacks`). They are written here so that what opens an app at a
// place (a notification, a widget, search) and the app itself agree on them.

/** Messages: a conversation. `c:group` is the group chat (Testimonials); `c:drops` is one of the others, by its id. */
export const conversationView = (conversation: Conversation) => `c:${conversation}`
export const GROUP_VIEW = conversationView('group')

/** Messages: a message to Shrug, started with the compose button. */
export const NEW_MESSAGE = 'new'

/** Contacts: a company's card, pushed over the list of them (`co:Varda`). It is named by the company's
 * key: its name, for all but the one that shares a name (`co:Atoms (atoms.co)`). */
export const companyView = (key: string) => `co:${key}`

/** The company whose card a screen of Contacts is, by its key; null where it is no company's (or none that is there). */
export function companyOf(view: string | null | undefined) {
  const key = view?.startsWith('co:') ? view.slice(3) : null
  return key && COMPANIES.some((company) => company.key === key) ? key : null
}

/** Contacts: Shrug's own card, where an iPhone keeps My Card. */
export const MY_CARD = 'me'

/** The screens Contacts is on for a company that is come to from outside the app (search, the Home
 * Screen's folder, a link, the desktop's window): its card, over the list, so that Back leads to the
 * company among its own. For no company, the list by itself, which is how the app opens. */
export function contactsFor(key: string | null): string[] {
  return key && COMPANIES.some((company) => company.key === key) ? [companyView(key)] : []
}

/** Own: a piece's own page, over the shelf (`p:art-2`). Read: a book's, over the Book Store (`b:chromatic`).
 * Workspace: the studio, in whichever color is picked (os/workspace.ts). They are written here so that an
 * address that names a thing of a store's (`?open=artstore&at=art-2`: os/place.ts) opens the app on it. */
export const pieceView = (id: string) => `p:${id}`
export const bookView = (id: string) => `b:${id}`
export const STUDIO = 'studio'

/** A thing's page: one of its photographs shown whole over it (`whole:2`, by its place among them), where a sheet's
 * name goes (`sys.sheet`): a step in the browser's history, so that its Back closes the picture. */
export const WHOLE = 'whole:'

/** .VIP: a thing's own page inside it, over its front (`t:art-2`: a book's or a piece's, by the name the store
 * has it under); its checkout, which is the cart (cart.tsx); and the screen behind its cog, for what is a
 * member's (Member.tsx). */
export const thingView = (id: string) => `t:${id}`
export const VIP_CART = 'cart'
export const VIP_SETTINGS = 'settings'

/** ModRetro: a thing's own page over the shelf (`m:m64`), by the name the desk's window has it under in an address
 * (`?open=modretro&at=m64`): one of ModRetro's by its handle, or Shrug's book about the Chromatic by the store's id. */
export const wareView = (at: string) => `m:${at}`

/** YouTube: a video, in the player, over the list (`v:PUv66718DII`), by its id on YouTube. */
export const videoView = (id: string) => `v:${id}`

/** Hall of Fame: one company's posts, over everyone's (`hf:modretro`), by its name as an address writes it. */
export const hallView = (at: string) => `hf:${at}`

/** Write: one of Shrug's essays, open to read (`?open=write&at=tech-cultural-infrastructure`: os/place.ts). */
export const essayView = (id: string) => `e:${id}`

/** Wallpapers: one of its pictures, by the name the desk knows it by (os/walls.ts). */
export const wallView = (key: string) => `w:${key}`

/** Mail: one of its conversations, open to read (`?open=mail&at=exchange-3`: os/place.ts). */
export const exchangeView = (id: string) => `m:${id}`

/** Notes: the folder the questions are kept in, and one of them as a note inside it (`['f:faqs', 'n:3']`). */
export const FAQS_FOLDER = 'f:faqs'
export const noteView = (index: number) => `n:${index}`
