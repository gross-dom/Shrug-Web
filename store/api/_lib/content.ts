import { database, noTable } from './events.js'

// Where what Shrug's team sets in Settings is kept (api/settings.ts): the same small Postgres the site's
// events are in (_lib/events.ts; Dom, 2 Dec), and not Airtable, which holds people and money. It is the
// scope's "content store" (Dom's voice note of 4 Dec, and the scope written from it): each thing that can be
// set is one piece of content under a name, with every version it has had.
//
// Two tables.
//   content   what stands now: a row to a piece, its name (`key`), what it holds (`value`, as JSON), and how
//             many times it has been saved (`version`).
//   changes   every save there has been, and so every past version: when, who saved it (their name as it
//             was then, and their row in Members), which piece, and what it held before and after.
//
// A save says which version it was made from. It is kept only if that is still the version that stands, in
// the one statement that also writes it into `changes`: so two people who save at the same moment cannot
// both be kept, and the second is told (the scope: "If two people edit the same item, the second to save is
// told, and shown the other's change first"). Nothing is ever taken out of `changes`: putting a version back
// is a new save.
//
// With no database (DATABASE_URL is not set: README.md, "What the real site needs") nothing is kept and
// nothing is set: every reader is told there is none, and says what follows from that.

/** The tables, and the one index History's question needs. (content.sql is these statements, and the tests
 * hold the two alike.) */
export const TABLES = [
  `CREATE TABLE IF NOT EXISTS content (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  version integer NOT NULL,
  at timestamptz NOT NULL,
  saved_by text NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL,
  saved_by text NOT NULL,
  member text NOT NULL,
  key text NOT NULL,
  version integer NOT NULL,
  was jsonb NOT NULL,
  became jsonb NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS changes_key ON changes (key, id DESC)`,
]

/** What a piece holds now, and which version that is. */
const NOW = `SELECT value, version FROM content WHERE key = $1::text`

/** A save: $1 the piece, $2 what it is to hold, $3 the version it was made from (0: it has never been saved),
 * $4 and $5 who is saving it, $6 what it held. The row is written if there is none, and changed only if the
 * version that stands is still the one it was made from; and only then is the change written down. One row
 * comes back either way: the version it now is, or null where somebody else's save came first. */
const SAVE = `WITH put AS (
  INSERT INTO content (key, value, version, at, saved_by)
  SELECT $1::text, $2::jsonb, 1, now(), $4::text
  WHERE $3::integer = 0
  ON CONFLICT (key) DO NOTHING
  RETURNING version
), changed AS (
  UPDATE content SET value = $2::jsonb, version = content.version + 1, at = now(), saved_by = $4::text
  WHERE key = $1::text AND version = $3::integer AND $3::integer > 0
  RETURNING version
), saved AS (
  SELECT version FROM put UNION ALL SELECT version FROM changed
), noted AS (
  INSERT INTO changes (at, saved_by, member, key, version, was, became)
  SELECT now(), $4::text, $5::text, $1::text, saved.version, $6::jsonb, $2::jsonb FROM saved
  RETURNING id
)
SELECT (SELECT version FROM saved) AS version, (SELECT id FROM noted) AS change`

/** The saves of a piece, the newest first, so many. */
const PAST = `SELECT id, (extract(epoch FROM at) * 1000)::float8 AS ms, saved_by, version, was, became
FROM changes
WHERE key = $1::text
ORDER BY id DESC
LIMIT $2::integer`

/** Every piece whose name is like $1, as it stands: the lists of things Settings edits are kept a list to a
 * piece, under names that begin alike (shared/content.ts, `keyOf`), and are read together. */
const ALL = `SELECT key, value, version FROM content WHERE key LIKE $1::text`

/** The saves of every piece whose name is like $1, the newest first, so many. */
const LATEST = `SELECT id, (extract(epoch FROM at) * 1000)::float8 AS ms, saved_by, key, version, was, became
FROM changes
WHERE key LIKE $1::text
ORDER BY id DESC
LIMIT $2::integer`

/** One save, by its number: which piece it was of, and what that held before it. */
const ONE = `SELECT key, was FROM changes WHERE id = $1::bigint`

/** Each, by name: for the tests, which hold that the database is asked nothing else. */
export const ASKS = { now: NOW, save: SAVE, past: PAST, all: ALL, latest: LATEST, one: ONE }

/** A piece as it stands: what it holds (null: it has never been saved) and its version (0 then). */
export interface Standing {
  value: unknown
  version: number
}

/** One save of a piece. */
export interface Past {
  id: string
  at: number
  by: string
  version: number
  was: unknown
  became: unknown
}

/** What a JSON column holds, however the driver hands it over: as what it is, or as its text. */
function fromJson(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

/** Whether there is anywhere to keep anything. */
export const kept = (): boolean => !!database()

/** A piece as it stands, read now. Null where there is no database. Where there is one and it cannot be
 * read, this throws. */
export async function standing(key: string): Promise<Standing | null> {
  const ask = database()
  if (!ask) return null
  try {
    const row = (await ask(NOW, [key]))[0]
    return row ? { value: fromJson(row.value), version: Number(row.version) } : { value: null, version: 0 }
  } catch (error) {
    // (no table yet: nothing has ever been saved)
    if (noTable(error)) return { value: null, version: 0 }
    throw error
  }
}

/** Saves a piece, made from the version `from` (which held `was`), under whoever is saving it. It answers
 * with the version it now is; or 'changed' where another save came first and this one was not kept; or null
 * where there is no database. Where the database cannot be written to, this throws: nothing was kept. */
export async function save(key: string, value: unknown, from: Standing, who: { by: string; member: string }): Promise<number | 'changed' | null> {
  const ask = database()
  if (!ask) return null
  const values = [key, JSON.stringify(value), from.version, who.by, who.member, JSON.stringify(from.value)]
  let rows: Record<string, unknown>[]
  try {
    rows = await ask(SAVE, values)
  } catch (error) {
    if (!noTable(error)) throw error
    // The first thing ever saved: the tables are made, and then it is kept
    for (const statement of TABLES) await ask(statement, [])
    rows = await ask(SAVE, values)
  }
  const version = rows[0]?.version
  return version === null || version === undefined ? 'changed' : Number(version)
}

/** The saves of a piece, the newest first. Null where there is no database; and it throws where there is one
 * that cannot be read. */
export async function pastOf(key: string, most: number): Promise<Past[] | null> {
  const ask = database()
  if (!ask) return null
  try {
    return (await ask(PAST, [key, most])).map((row) => ({ id: String(row.id), at: Number(row.ms), by: String(row.saved_by), version: Number(row.version), was: fromJson(row.was), became: fromJson(row.became) }))
  } catch (error) {
    if (noTable(error)) return []
    throw error
  }
}

/** Every piece whose name is like `like`, as it stands, read now. Null where there is no database; and it
 * throws where there is one that cannot be read. */
export async function standingAll(like: string): Promise<({ key: string } & Standing)[] | null> {
  const ask = database()
  if (!ask) return null
  try {
    return (await ask(ALL, [like])).map((row) => ({ key: String(row.key), value: fromJson(row.value), version: Number(row.version) }))
  } catch (error) {
    if (noTable(error)) return []
    throw error
  }
}

/** The saves of every piece whose name is like `like`, the newest first. Null where there is no database; and
 * it throws where there is one that cannot be read. */
export async function latest(like: string, most: number): Promise<(Past & { key: string })[] | null> {
  const ask = database()
  if (!ask) return null
  try {
    return (await ask(LATEST, [like, most])).map((row) => ({ id: String(row.id), at: Number(row.ms), by: String(row.saved_by), key: String(row.key), version: Number(row.version), was: fromJson(row.was), became: fromJson(row.became) }))
  } catch (error) {
    if (noTable(error)) return []
    throw error
  }
}

/** One save, by its number: the piece it was of and what that held before it. Null where there is no such
 * save, or no database; and it throws where there is one that cannot be read. */
export async function saveOf(id: string): Promise<{ key: string; was: unknown } | null> {
  const ask = database()
  if (!ask || !/^\d{1,15}$/.test(id)) return null
  try {
    const row = (await ask(ONE, [id]))[0]
    return row ? { key: String(row.key), was: fromJson(row.was) } : null
  } catch (error) {
    if (noTable(error)) return null
    throw error
  }
}
