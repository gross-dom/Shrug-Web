import { neon } from '@neondatabase/serverless'
import { soundEvent, type Tracked } from '../../shared/events.js'

// Where the site's events are kept (api/event.ts takes them; the Dashboard, api/dashboard.ts, reads them).
// Dom chose on 2 Dec: a small Postgres through Vercel (Neon's), and not Airtable, so that what people do on
// the site, which may be a great deal, is never traffic on the base the store depends on.
//
// One table, `events`, a row to an event: when it happened, its name, the level it was done at, the layout,
// and the few things it says, as JSON. That is all there is of an event (shared/events.ts), and it is all
// that is written: no address, no IP, no user agent, no cookie, nothing of the request that brought it. The
// row is written out by name below, so nothing else can ride along.
//
// The database is the one whose address is DATABASE_URL, which Vercel sets when Neon is added to the project
// (README.md, "What the real site needs"). Until it is set there is nowhere to keep anything: events are
// taken and counted as before and kept nowhere, and nothing here fails. The table is made the first time an
// event arrives and finds none (`TABLE`, which is also events.sql, to be run by hand).
//
// It is asked over HTTPS, a statement at a time (Neon's driver, `neon()`: one request, no connection held
// open, which is what a function that lives for one request wants).

/** The table, and the one index the Dashboard's questions need: each of them is "what happened between then
 * and now", so each is a walk along `at`. (events.sql is these two statements, and the tests hold the two alike.) */
export const TABLE = [
  `CREATE TABLE IF NOT EXISTS events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL,
  event text NOT NULL,
  level text NOT NULL,
  layout text NOT NULL,
  props jsonb NOT NULL DEFAULT '{}'::jsonb
)`,
  `CREATE INDEX IF NOT EXISTS events_at ON events (at)`,
]

/** A batch, kept in one statement: it is handed over as one piece of JSON, and the database makes a row of
 * each event in it. (An event's time is in milliseconds since 1970, as the page has it.) */
const KEEP = `INSERT INTO events (at, event, level, layout, props)
SELECT to_timestamp(sent.at / 1000), sent.event, sent.level, sent.layout, COALESCE(sent.props, '{}'::jsonb)
FROM jsonb_to_recordset($1::jsonb) AS sent(at float8, event text, level text, layout text, props jsonb)`

/** The events between two moments (milliseconds since 1970), oldest first, so many at a time: those after
 * the last one read, which is known by when it was ($1) and its id ($3). To begin with, $1 is where the
 * range begins and $3 is 0. (When each happened is handed back as `ms`, and not under the column's own name:
 * `ORDER BY at` would then mean the figure handed back and not the column, and Postgres would sort the whole
 * range each time in place of walking the index. It was tried against a real Postgres, which is how that
 * was found.) */
const BETWEEN = `SELECT id, (extract(epoch FROM at) * 1000)::float8 AS ms, event, level, layout, props
FROM events
WHERE at >= to_timestamp($1::float8 / 1000) AND at <= to_timestamp($2::float8 / 1000)
  AND (at > to_timestamp($1::float8 / 1000) OR id > $3)
ORDER BY at, id
LIMIT $4`
/** How many are read at a time. One answer over HTTPS may only be so large (Neon sets a limit on it), and
 * twenty thousand events are about two megabytes. So a range with more than that in it is read in several
 * goes, and what it costs to read grows evenly with what there is: there is no size at which it stops working. */
const AT_A_TIME = 20_000

/** What is asked of the database: one statement, with its values apart, and its rows back. */
export type Ask = (statement: string, values: unknown[]) => Promise<Record<string, unknown>[]>

/** How long the database is waited for. An event is not worth holding a visitor's request open for. */
const PATIENCE = 5000

let stood: Ask | null | undefined
/** For the tests, which never call Neon: what stands where the database does (null: there is none), or
 * undefined to go by DATABASE_URL again. */
export const standIn = (ask: Ask | null | undefined) => void (stood = ask)

let made: { url: string; ask: Ask } | null = null
/** The database, or null where there is none. (What the team sets in Settings is kept in it too: _lib/content.ts.) */
export function database(): Ask | null {
  if (stood !== undefined) return stood
  const url = process.env.DATABASE_URL
  if (!url) return null
  if (made?.url !== url) {
    const sql = neon(url)
    // (this version of the driver is called as `sql.query(statement, values)`: called as a plain function, it refuses)
    made = { url, ask: (statement, values) => sql.query(statement, values, { fetchOptions: { signal: AbortSignal.timeout(PATIENCE) } }) as Promise<Record<string, unknown>[]> }
  }
  return made.ask
}

/** Postgres's word for "there is no such table" (undefined_table). */
export const noTable = (error: unknown) => (error as { code?: unknown } | null)?.code === '42P01'

/** Keeps a batch of events, and says how many were kept. With no database that is none, and so it is where
 * the database is down or slow: what went wrong goes to the log, and whoever sent the events is not kept
 * waiting or told of it. It never throws. */
export async function keepEvents(events: Tracked[]): Promise<number> {
  if (!events.length) return 0
  try {
    const ask = database()
    if (!ask) return 0
    // A row is these five things and nothing else, whatever else the event or its request carried
    const rows = JSON.stringify(events.map((event) => ({ at: event.at, event: event.event, level: event.level, layout: event.layout, props: event.props ?? {} })))
    try {
      await ask(KEEP, [rows])
    } catch (error) {
      if (!noTable(error)) throw error
      // The first events there have ever been: the table is made, and then they are kept
      for (const statement of TABLE) await ask(statement, [])
      await ask(KEEP, [rows])
    }
    return events.length
  } catch (error) {
    console.error('events: not kept', error)
    return 0
  }
}

/** The events kept between two moments, oldest first, each read as anything kept is read (`soundEvent`: one
 * that is no longer on the list is left out). Null where there is no database. Where there is one and it
 * cannot be read, this throws: whoever asked is told the figures cannot be had, and is not shown noughts. */
export async function eventsBetween(from: number, to: number): Promise<Tracked[] | null> {
  const ask = database()
  if (!ask) return null
  const events: Tracked[] = []
  /** The last one read: when it was, and its id. */
  let after: { at: number; id: unknown } = { at: from, id: 0 }
  for (;;) {
    let rows: Record<string, unknown>[]
    try {
      rows = await ask(BETWEEN, [after.at, to, after.id, AT_A_TIME])
    } catch (error) {
      // (no table yet: nothing has ever been kept, which is not the same as not knowing)
      if (noTable(error)) return []
      throw error
    }
    for (const row of rows) {
      const props = typeof row.props === 'string' ? (JSON.parse(row.props) as unknown) : row.props
      const sound = soundEvent({ event: row.event, at: Number(row.ms), level: row.level, layout: row.layout, props })
      if (sound) events.push(sound)
    }
    const last = rows[rows.length - 1]
    if (!last || rows.length < AT_A_TIME) return events
    after = { at: Number(last.ms), id: last.id }
  }
}
