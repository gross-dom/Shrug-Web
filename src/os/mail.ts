import { EXCHANGES, type Shelf } from '../data/mail'
import { onClosed } from './reopen'
import { createStore } from './store'

// Mail's own state, kept where the desk can reach it.
//
// Which conversation is open, and which split it is on, are part of where the desk is: its address says them
// (`?open=mail&at=<id>` for a conversation, `?open=mail&at=nivs-emails` or `&at=hall-of-fame` for a split;
// src/os/crossing.ts), which is what Share hands on, and a link that names one opens Mail on it.
//
// What a visitor has done to the exchanges (marked done, starred, marked unread) is theirs and nobody else's:
// it is kept in their browser, and changes nothing for anyone. The emails themselves cannot be changed.

/** Where the list is: All, one of the two splits, or Done or Starred (which are gone to, and are not splits). */
export type MailSplit = 'all' | Shelf | 'done' | 'starred'

export interface MailState {
  /** The conversation that is open, by its id; none, in the list. */
  open: string | null
  split: MailSplit
  /** Marked done: out of the inbox, and under Done. */
  done: string[]
  starred: string[]
  unread: string[]
}

const KEPT = 'shrug:mail.v1'
const known = (ids: unknown): string[] => (Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string' && EXCHANGES.some((x) => x.id === id)) : [])

function kept(): Pick<MailState, 'done' | 'starred' | 'unread'> {
  try {
    const was = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as Partial<MailState> | null
    return { done: known(was?.done), starred: known(was?.starred), unread: known(was?.unread) }
  } catch {
    return { done: [], starred: [], unread: [] }
  }
}

export const mail = createStore<MailState>({ open: null, split: 'all', ...(typeof window === 'undefined' ? { done: [], starred: [], unread: [] } : kept()) })
// Closed, it opens again on All with nothing open (os/reopen.ts). What was done to the exchanges is the visitor's, and kept
onClosed('mail', () => mail.set((s) => (s.open === null && s.split === 'all' ? s : { ...s, open: null, split: 'all' })))

function keep() {
  const { done, starred, unread } = mail.get()
  try {
    window.localStorage.setItem(KEPT, JSON.stringify({ done, starred, unread }))
  } catch {
    // No storage: kept for as long as the page is open
  }
}

/** Opens a conversation (or, with null, goes back to the list). Opened, it is read. */
export function openExchange(id: string | null) {
  mail.set((s) => ({ ...s, open: id && EXCHANGES.some((x) => x.id === id) ? id : null, unread: id ? s.unread.filter((u) => u !== id) : s.unread }))
  if (id) keep()
}

/** Turns the list to a split (or to Done, or Starred). */
export const pickSplit = (split: MailSplit) => mail.set((s) => (s.split === split ? s : { ...s, split }))

/** How an address names a split. All is Mail's plain address. */
const SPLIT_AT: Record<Shelf, string> = { niv: 'nivs-emails', fame: 'hall-of-fame' }
/** The address of the split the list is on, if it is one of the two. */
export const splitAddress = (split: MailSplit) => (split === 'niv' || split === 'fame' ? SPLIT_AT[split] : null)
/** The split an address names, or none. */
export const splitAt = (at: string | null): Shelf | null => (Object.keys(SPLIT_AT) as Shelf[]).find((shelf) => SPLIT_AT[shelf] === at?.toLowerCase()) ?? null

/** The conversation an address names, or none. */
export const exchangeAt = (at: string | null) => (at && EXCHANGES.some((x) => x.id === at.toLowerCase()) ? at.toLowerCase() : null)

const toggled = (list: string[], id: string, on: boolean) => (on ? [...list.filter((x) => x !== id), id] : list.filter((x) => x !== id))

export function markDone(id: string, on = true) {
  mail.set((s) => ({ ...s, done: toggled(s.done, id, on) }))
  keep()
}
export function star(id: string, on: boolean) {
  mail.set((s) => ({ ...s, starred: toggled(s.starred, id, on) }))
  keep()
}
export function markUnread(id: string, on = true) {
  mail.set((s) => ({ ...s, unread: toggled(s.unread, id, on) }))
  keep()
}

// ---- The lock (Dom, 2 Dec: "Superhuman app should be password protected")
//
// Mail asks for a password before it shows anything. The password is not here: this site's files are anyone's
// to read, so what is kept is a salted SHA-256 of it, and what is typed is hashed the same way and compared.
// That is a door on the window and no more: the emails themselves are in the site's own files, where anyone who
// looks can read them. Keeping them from someone without the password would need a server that holds them back
// until it has checked it.
//
// Unlocked is for the page's life: it is written to no storage, so a reload asks again. A window closed and
// opened again does not ask again (os/reopen.ts: being let in is the visitor's, as being logged in is).

/** What the typed password is put after, before it is hashed. */
const SALT = 'shrug-mail-v1:'
/** sha256(SALT + the password), in lower-case hex. */
const HASH = 'd44420f02821bd6dc56adff856933cb7edc74c464e9d7acf2f8066ab587ac7cf'
/** The hash to compare with: the site's, or one a check hands the page before it starts (`window.__shrugMailLock`),
 * so that the checks have a password of their own and never need the real one. */
const lockHash = () => {
  const handed = (window as unknown as { __shrugMailLock?: { hash?: unknown } }).__shrugMailLock?.hash
  return typeof handed === 'string' && /^[0-9a-f]{64}$/.test(handed) ? handed : HASH
}

export const mailLock = createStore<{ open: boolean }>({ open: false })

/** Whether Mail asks for its password at all: Shrug's team can turn it off in Settings (Mail's "Password", drawn by
 * src/content/mail.ts; Dom, 8 Dec: "Mail has a password. Add an option to remove it."). Off, Mail opens straight
 * to the inbox, with no door. */
export const mailAsks = createStore<boolean>(true)

/** Tries a password: lets Mail open if it is the one, and says whether it was. */
export async function unlockMail(typed: string): Promise<boolean> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + typed))
  const hex = [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('')
  const right = hex === lockHash()
  if (right) mailLock.set({ open: true })
  return right
}
