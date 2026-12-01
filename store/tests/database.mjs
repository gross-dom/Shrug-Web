// A stand-in for the Postgres the site's events are kept in (api/_lib/events.ts), for the tests: a table in
// memory that takes the statements the server sends, as it sends them, and nothing else. Neon is never called.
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
// statement begins, and would not notice.)

export function database() {
  const db = {
    /** The table's rows, or null where it has not been made. */
    rows: null,
    index: false,
    /** Every statement asked, with its values, in order. */
    asked: [],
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
      throw new Error(`a statement the events store is not known to make: ${statement.slice(0, 80)}`)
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
