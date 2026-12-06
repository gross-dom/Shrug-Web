import { useContext } from 'react'
import { LIBRARY, type Update } from '../../store/shared/rules'
import { catalogueName } from '../data/editions'
import { account, askLogIn, refreshAccount } from './account'
import { backend, loadShop, shop, ShopSource } from './shop'
import { useStore } from './store'

// What a book of the Library costs to open (Dom, 30 Nov: "Some digital books / PDFs are 5,10,20 points inside
// that part of the books app, so build in that system logic").
//
// A book that is read on screen is one of the reader's own editions (data/editions.ts). One that costs points
// is also a document in Shrug's catalogue, in the group "Library", by the same name, with what it costs in
// its Points: the store says of it what it says of an update that is unlocked with points (store/shared/
// rules.ts, `updateOf`): locked, at so many points, or open once it has been unlocked. It is unlocked as an
// update is: an order of the document, paid in points, which the store keeps, so that it is theirs from then
// on, on any device. A book with no such document is free to read, as every book was.
//
// With points off (store/shared/rules.ts, `POINTS`; Dom, 1 Dec: "Some of these are going to be locked behind
// the log-in flow") such a book costs nothing and is for someone logged in instead: the store says so of it
// (`members`), locked to a visitor and open to a member. A visitor who presses one is asked to log in, and it
// opens once they are in; someone logged in opens it straight away. Nothing is ordered, and nothing is taken.

export interface Reading {
  /** free: anyone may read it. locked: it costs points, and has not been unlocked (or, where it is for
   * members, nobody is logged in). open: it has been (or somebody is). */
  state: 'free' | 'locked' | 'open'
  /** What it costs to unlock, in points. */
  points: number
  /** It is for someone logged in: what opens it is logging in, and no points. */
  members?: boolean
  /** The document it is in the catalogue. */
  id?: string
}

const FREE: Reading = { state: 'free', points: 0 }

const readingOf = (updates: Update[], title: string): Reading => {
  // (by the title it has now, or the one it was built with, should the team have renamed it in Settings)
  const names = [title, catalogueName(title)].map((name) => name.trim().toLowerCase())
  const doc = updates.find((update) => update.group === LIBRARY && names.includes(update.name.trim().toLowerCase()))
  if (!doc || doc.state === 'soon') return FREE
  if (doc.members) return { state: doc.state === 'open' ? 'open' : 'locked', points: 0, members: true, id: doc.id }
  if (doc.points <= 0) return FREE
  return { state: doc.state === 'open' ? 'open' : 'locked', points: doc.points, id: doc.id }
}

/** What each book of the Library costs whoever is looking, by its title. */
export function useLibrary(): (title: string) => Reading {
  // (inside My VIP, looked at as somebody else, what that somebody would be told: os/shop.ts, `ShopSource`)
  const updates = useStore(useContext(ShopSource)?.store ?? shop, (s) => (s.status === 'ready' ? s.updates : null))
  return (title) => (updates ? readingOf(updates, title) : FREE)
}

/** Unlocks a book with their points. Someone not logged in is asked to log in first (it needs an account for
 * the points to come from, and for the book to be theirs). */
export async function unlock(reading: Reading): Promise<'ok' | 'anon' | 'points' | 'failed'> {
  if (!reading.id) return 'ok'
  const who = account.get()
  if (who.status !== 'member') return (askLogIn(null), 'anon')
  // (one that is for members is theirs for being logged in: there is nothing to order)
  if (reading.members) return 'ok'
  if (who.points < reading.points) return 'points'
  const placed = await backend.order({ product: reading.id, points: reading.points })
  if ('error' in placed) return placed.error === 'points' ? 'points' : placed.error === 'already' ? 'ok' : 'failed'
  // (the balance and what is theirs are the same ones everywhere: both are asked for again)
  void refreshAccount()
  await loadShop()
  return 'ok'
}
