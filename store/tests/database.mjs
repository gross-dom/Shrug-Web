// A stand-in for the Postgres the site's events are kept in (api/_lib/events.ts), and what Shrug's team sets
// in Settings (api/_lib/content.ts), for the tests: tables in memory that take the statements the server
// sends, as it sends them, and nothing else. Neon is never called.
//
// It is put where the database is in two ways. `ask` is handed to the server in the database's place
// (`standIn`, api/_lib/events.ts): most checks go that way. `fetch` answers as Neon's own address does, over
// HTTP, so that a check can go through the real driver and see that it is called the way this version of it
// wants (it changed at 1.0) without anything leaving the machine.
//
// Everything asked is kept in `asked`, as it was asked: the statement and its values. What a check says is
// written to the database is read from there, because that is exactly what left the server for it.
// (Whether Postgres takes the statements is not something a stand-in can say. They were run against a real
// PostgreSQL 16 as they were written, and never against Neon: store/README.md, "Not done yet". Whoever
// changes one of them should run it against a real Postgres again: the stand-in below goes by how each
// statement begins, and would not notice. For the content store's, tests/postgres.mjs does exactly that,
// wherever there is a Postgres to run them on.)

export function database() {
  const db = {
    /** The table's rows, or null where it has not been made. */
    rows: null,
    index: false,
    /** Every statement asked, with its values, in order. */
    asked: [],
    /** What the team has set (the table `content`: a piece to a name, with its version), and every save of it
     * (the table `changes`); or null where either has not been made. */
    content: null,
    changes: null,
    /** Called as a save arrives, before it is weighed: for a check to put somebody else's save in first. */
    between: null,
    /** Made to fail: every statement is refused, as a database that is down would. */
    down: false,
    /** Made slow: a statement asked over HTTP is not answered until whoever asked gives up. */
    hangs: false,
    made: 0,
    async ask(statement, values = []) {
      db.asked.push({ statement, values })
      if (db.down) throw new Error('the database is down')
      const noTable = () => Object.assign(new Error('relation "events" does not exist'), { code: '42P01' })
      if (/^CREATE TABLE IF NOT EXISTS events \(/.test(statement)) {
        db.rows ??= []
        return []
      }
      if (/^CREATE INDEX IF NOT EXISTS events_at ON events \(at\)$/.test(statement)) {
        if (!db.rows) throw noTable()
        db.index = true
        return []
      }
      if (/^INSERT INTO events \(at, event, level, layout, props\)\s/.test(statement) && /jsonb_to_recordset\(\$1::jsonb\)/.test(statement)) {
        if (!db.rows) throw noTable()
        // (one value: the batch, as JSON in text. Handed anything else, Postgres would not read it as JSON)
        if (values.length !== 1 || typeof values[0] !== 'string') throw new Error('the batch is not one piece of JSON')
        // A row is the columns the statement names, as Postgres would make it of each thing in the batch
        for (const one of JSON.parse(values[0])) db.rows.push({ id: ++db.made, at: one.at, event: one.event, level: one.level, layout: one.layout, props: one.props ?? {} })
        return []
      }
      if (/^SELECT id, \(extract\(epoch FROM at\) \* 1000\)::float8 AS ms, event, level, layout, props\s+FROM events\s+WHERE at >= /.test(statement) && /\sORDER BY at, id\s+LIMIT \$4$/.test(statement)) {
        if (!db.rows) throw noTable()
        // (between two moments, after the last one read, oldest first, so many at a time)
        const [from, to, after, most] = values.map(Number)
        if (values.length !== 4 || ![from, to, after, most].every(Number.isFinite)) throw new Error('the range is not four numbers')
        return db.rows.filter((row) => row.at >= from && row.at <= to && (row.at > from || row.id > after)).sort((a, b) => a.at - b.at || a.id - b.id).slice(0, most).map(({ id, at, event, level, layout, props }) => ({ id, ms: at, event, level, layout, props }))
      }
      // ---- What the team sets in Settings (api/_lib/content.ts)
      const none = (table) => Object.assign(new Error(`relation "${table}" does not exist`), { code: '42P01' })
      if (/^CREATE TABLE IF NOT EXISTS content \(/.test(statement)) {
        db.content ??= new Map()
        return []
      }
      if (/^CREATE TABLE IF NOT EXISTS changes \(/.test(statement)) {
        db.changes ??= []
        return []
      }
      if (/^CREATE INDEX IF NOT EXISTS changes_key ON changes \(key, id DESC\)$/.test(statement)) {
        if (!db.changes) throw none('changes')
        return []
      }
      if (/^SELECT value, version FROM content WHERE key = \$1::text$/.test(statement)) {
        if (!db.content) throw none('content')
        if (values.length !== 1 || typeof values[0] !== 'string') throw new Error('a piece is asked for by its name')
        const row = db.content.get(values[0])
        return row ? [{ value: row.value, version: row.version }] : []
      }
      if (/^WITH put AS \(\s+INSERT INTO content \(key, value, version, at, saved_by\)/.test(statement) && /\sUPDATE content SET value = \$2::jsonb, version = content\.version \+ 1/.test(statement) && /\sINSERT INTO changes \(at, saved_by, member, key, version, was, became\)/.test(statement)) {
        if (!db.content) throw none('content')
        if (!db.changes) throw none('changes')
        const [key, value, from, by, member, was] = values
        // (what it is to hold and what it held, each as JSON in text; the version it was made from, a whole number)
        if (values.length !== 6 || ![key, value, by, member, was].every((one) => typeof one === 'string') || !Number.isInteger(from) || from < 0) throw new Error('a save is not the six things it is made of')
        db.between?.()
        const row = db.content.get(key)
        // Kept only if the version that stands is the one it was made from (none, for a first save)
        if (from === 0 ? !!row : row?.version !== from) return [{ version: null, change: null }]
        const version = from + 1
        db.content.set(key, { value: JSON.parse(value), version, at: Date.now(), saved_by: by })
        db.changes.push({ id: ++db.made, at: Date.now(), saved_by: by, member, key, version, was: JSON.parse(was), became: JSON.parse(value) })
        return [{ version, change: db.made }]
      }
      if (/^SELECT id, \(extract\(epoch FROM at\) \* 1000\)::float8 AS ms, saved_by, version, was, became\s+FROM changes\s+WHERE key = \$1::text\s+ORDER BY id DESC\s+LIMIT \$2::integer$/.test(statement)) {
        if (!db.changes) throw none('changes')
        if (values.length !== 2 || typeof values[0] !== 'string' || !Number.isInteger(values[1])) throw new Error('History is asked for by a name and how many')
        return db.changes.filter((row) => row.key === values[0]).sort((a, b) => b.id - a.id).slice(0, values[1]).map(({ id, at, saved_by, version, was, became }) => ({ id, ms: at, saved_by, version, was, became }))
      }
      // ---- A line for History that is not a save of a piece (api/_lib/content.ts, `note`): what was done to a product
      if (/^INSERT INTO changes \(at, saved_by, member, key, version, was, became\)\s+VALUES \(now\(\), \$2::text, \$3::text, \$1::text, 0, 'null'::jsonb, \$4::jsonb\)\s+RETURNING id, \(extract\(epoch FROM at\) \* 1000\)::float8 AS ms$/.test(statement)) {
        if (!db.changes) throw none('changes')
        const [key, by, member, became] = values
        if (values.length !== 4 || ![key, by, member, became].every((one) => typeof one === 'string')) throw new Error('a note is not the four things it is made of')
        db.changes.push({ id: ++db.made, at: Date.now(), saved_by: by, member, key, version: 0, was: null, became: JSON.parse(became) })
        return [{ id: db.made, ms: Date.now() }]
      }
      // ---- The lists of things Settings edits (api/_lib/items.ts): pieces whose names begin alike, read together
      /** LIKE, as Postgres reads it: % is any run of characters, _ any one. */
      const like = (pattern) => new RegExp(`^${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.')}$`, 's')
      if (/^SELECT key, value, version FROM content WHERE key LIKE \$1::text$/.test(statement)) {
        if (!db.content) throw none('content')
        if (values.length !== 1 || typeof values[0] !== 'string') throw new Error('pieces are asked for by what their names are like')
        return [...db.content].filter(([key]) => like(values[0]).test(key)).map(([key, row]) => ({ key, value: row.value, version: row.version }))
      }
      if (/^SELECT id, \(extract\(epoch FROM at\) \* 1000\)::float8 AS ms, saved_by, key, version, was, became\s+FROM changes\s+WHERE key LIKE \$1::text\s+ORDER BY id DESC\s+LIMIT \$2::integer$/.test(statement)) {
        if (!db.changes) throw none('changes')
        if (values.length !== 2 || typeof values[0] !== 'string' || !Number.isInteger(values[1])) throw new Error('History is asked for by what the names are like and how many')
        return db.changes.filter((row) => like(values[0]).test(row.key)).sort((a, b) => b.id - a.id).slice(0, values[1]).map(({ id, at, saved_by, key, version, was, became }) => ({ id, ms: at, saved_by, key, version, was, became }))
      }
      if (/^SELECT key, was FROM changes WHERE id = \$1::bigint$/.test(statement)) {
        if (!db.changes) throw none('changes')
        // (a save's number, as the digits it is: anything else Postgres would not read as a bigint)
        if (values.length !== 1 || typeof values[0] !== 'string' || !/^\d+$/.test(values[0])) throw new Error('a save is asked for by its number')
        return db.changes.filter((row) => String(row.id) === values[0]).map(({ key, was }) => ({ key, was }))
      }
      // ---- History's earlier pages, and one line by its number (api/_lib/content.ts, `earlier` and `lineOf`)
      if (/^SELECT id, \(extract\(epoch FROM at\) \* 1000\)::float8 AS ms, saved_by, key, version, was, became\s+FROM changes\s+WHERE key LIKE \$1::text AND id < \$3::bigint\s+ORDER BY id DESC\s+LIMIT \$2::integer$/.test(statement)) {
        if (!db.changes) throw none('changes')
        if (values.length !== 3 || typeof values[0] !== 'string' || !Number.isInteger(values[1]) || typeof values[2] !== 'string' || !/^\d+$/.test(values[2])) throw new Error('earlier History is asked for by what the names are like, how many, and the number it comes before')
        return db.changes.filter((row) => like(values[0]).test(row.key) && row.id < Number(values[2])).sort((a, b) => b.id - a.id).slice(0, values[1]).map(({ id, at, saved_by, key, version, was, became }) => ({ id, ms: at, saved_by, key, version, was, became }))
      }
      if (/^SELECT key, became FROM changes WHERE id = \$1::bigint AND version = 0$/.test(statement)) {
        if (!db.changes) throw none('changes')
        if (values.length !== 1 || typeof values[0] !== 'string' || !/^\d+$/.test(values[0])) throw new Error('a line is asked for by its number')
        return db.changes.filter((row) => String(row.id) === values[0] && row.version === 0).map(({ key, became }) => ({ key, became }))
      }
      throw new Error(`a statement the server is not known to make: ${statement.slice(0, 80)}`)
    },
    /** What Neon's address answers, over HTTP, to its own driver: the rows as text with what type each column is, or Postgres's refusal. */
    async fetch(input, init = {}) {
      const url = new URL(typeof input === 'string' ? input : input.url)
      db.http.push({ url: url.href, headers: init.headers, body: init.body, signal: init.signal })
      if (db.hangs) return new Promise((_, refuse) => init.signal?.addEventListener('abort', () => refuse(init.signal.reason)))
      const { query, params } = JSON.parse(init.body)
      try {
        const rows = await db.ask(query, params)
        // (bigint is type 20, float8 701, text 25, jsonb 3802: the driver reads each value by its column's type)
        const fields = rows[0] ? Object.keys(rows[0]).map((name) => ({ name, dataTypeID: name === 'id' ? 20 : name === 'ms' ? 701 : name === 'props' ? 3802 : 25 })) : []
        return new Response(JSON.stringify({ command: query.split(' ')[0], rowCount: rows.length, fields, rows: rows.map((row) => Object.values(row).map((value) => (typeof value === 'object' ? JSON.stringify(value) : String(value)))) }), { status: 200, headers: { 'content-type': 'application/json' } })
      } catch (error) {
        return new Response(JSON.stringify({ message: error.message, code: error.code }), { status: error.code ? 400 : 500, headers: { 'content-type': 'application/json' } })
      }
    },
    /** Every request made of Neon's address. */
    http: [],
  }
  return db
}
