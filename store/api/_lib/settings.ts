import type { Row } from './airtable.js'
import { pastOf, standing, type Past } from './content.js'
import { memberOf, onTeam } from './members.js'
import { changesBetween, chosenOf, hiddenFrom, HISTORY, type Change, type Chosen, type Settable, type Whose } from '../../shared/settings.js'

// Who sees each app, as Shrug's team has set it in Settings (api/settings.ts; the rule is shared/settings.ts,
// which the demo runs in the browser too). It is one piece of content (_lib/content.ts) under the name
// "apps": the apps that are not as they come, each with who it is there for.
//
// Everybody's desk depends on it, so it is what the store's own answer carries (api/store.ts, `hidden`: the
// apps that are not there for whoever is asking, and nothing of who they are there for). It is read from the
// database once in half a minute and kept in between, as the tables only Shrug changes are (_lib/airtable.ts,
// `lately`): a save is everybody's within a minute, which is what the scope promised, and a visitor arriving
// costs the database nothing. Where it cannot be read, what was last read stands; and where nothing ever was,
// nothing is set and every app is there, which is the site as it comes.

/** The piece of content it is kept under. */
export const APPS = 'apps'

/** What that piece holds, read with care. */
export const seesIn = (value: unknown): Chosen => chosenOf((value as { sees?: unknown } | null)?.sees)

/** How long what was read is kept, and how long a database that did not answer is left alone. */
const KEEP = 30_000
let had: { at: number; sees: Promise<Chosen> } | null = null
let last: Chosen = {}

/** Who sees each app, as it was read within the last half minute. It never throws. */
export function seesLately(): Promise<Chosen> {
  const now = Date.now()
  if (had && now - had.at < KEEP) return had.sees
  const sees = standing(APPS)
    .then((stands) => (last = stands ? seesIn(stands.value) : {}))
    .catch((error: unknown) => {
      console.error('settings: not read', error)
      return last
    })
  had = { at: now, sees }
  return sees
}

/** What was read is forgotten: this instance has just saved, and the next to ask reads again. */
export const forget = () => void (had = null)

/** Whose desk a member's is, for the rule: one of the team's, or someone's at their level. (Their level is
 * what the page works out for itself from their card: an LP, or on Shrug's list, or logged in.) */
export function whoseOf(row: Row | null): Whose {
  if (!row) return 'visitor'
  if (onTeam(row)) return 'team'
  const { roles } = memberOf(row)
  return roles.includes('LP') ? 'lp' : roles.length ? 'whitelisted' : 'member'
}

/** The apps that are not there for whoever is asking (null: nobody is signed in). */
export const hiddenFor = async (row: Row | null): Promise<Settable[]> => hiddenFrom(await seesLately(), whoseOf(row))

/** History, as the window lists it: a line to each app a save changed, the newest first. */
export const historyOf = (past: Past[]): Change[] =>
  past
    .flatMap((one) => changesBetween(seesIn(one.was), seesIn(one.became)).map((change): Change => ({ id: `${one.id}-${change.app}`, at: one.at, by: one.by, ...change })))
    .slice(0, HISTORY)

/** What the team's window is told: what is set, read now, the version that is, and History. Null where there
 * is no database to keep it in. Where there is one and it cannot be read, this throws. */
export async function settingsNow(): Promise<{ sees: Chosen; version: number; history: Change[] } | null> {
  const [stands, past] = await Promise.all([standing(APPS), pastOf(APPS, HISTORY)])
  if (!stands || !past) return null
  return { sees: seesIn(stands.value), version: stands.version, history: historyOf(past) }
}
