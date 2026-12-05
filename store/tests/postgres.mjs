// The content store's statements (api/_lib/content.ts), run against a real Postgres. The other tests put a
// stand-in where the database is (tests/database.mjs), which goes by how each statement begins and cannot say
// whether Postgres takes it, nor what Postgres does when two saves arrive at once. This can: it makes a
// database, runs the very statements the server sends through psql, and drops it again. Held here: the tables
// are made, and making them twice does nothing; a piece is saved, read and saved again; a save made from a
// version that no longer stands is not kept; two saves in the same moment, from the same version, are never
// both kept (the second waits for the first, and is then refused); and History has what was kept and nothing else.
//
// It is not part of `npm test`, because it needs a Postgres to run on (16 or later: psql's \bind) and somebody
// who may make a database there. Whoever changes one of the statements should run it:
//   node tests/postgres.mjs
//   PSQL="runuser -u postgres -- psql" node tests/postgres.mjs     (where psql has to be run as somebody else)
// It has been run against PostgreSQL 16, and never against Neon.
import { build } from 'esbuild'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'shrug-postgres-'))
await build({ entryPoints: [resolve(here, '../api/_lib/content.ts')], outdir: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' } })
const { TABLES, ASKS } = await import(pathToFileURL(join(out, 'content.mjs')).href)
const DB = 'shrug_content_test'
const [PSQL, ...BEFORE] = (process.env.PSQL || 'psql').split(' ')
const ARGS = (db) => [...BEFORE, '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-d', db]
const psql = (sql, db = DB) => execFileSync(PSQL, ARGS(db), { input: sql, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim()
/** A session of its own, which is handed what to run and says what came back once it has ended. */
const session = (sql) => {
  const one = spawn(PSQL, ARGS(DB))
  let said = ''
  one.stdout.on('data', (d) => (said += d))
  one.stdin.end(sql)
  return new Promise((done) => one.on('close', () => done(said.trim())))
}
/** A statement with its values beside it, as psql is handed them (\\bind), each as text in quotes. */
const q = (v) => `'${String(v).replace(/'/g, "''")}'`
const bound = (statement, values) => `${statement} \\bind ${values.map(q).join(' ')} \\g\n`
let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : '  ' + detail}`)
}
psql(`DROP DATABASE IF EXISTS ${DB};`, 'postgres')
psql(`CREATE DATABASE ${DB};`, 'postgres')
// (no table yet)
let err = ''
try {
  psql(bound(ASKS.now, ['apps']))
} catch (e) {
  err = String(e.stderr)
}
check('with no table, reading says so by Postgres’s own word for it', /relation "content" does not exist/.test(err), err)
for (const t of TABLES) psql(t + ';')
for (const t of TABLES) psql(t + ';')
check('the tables are made, and making them again does nothing', psql(`SELECT count(*) FROM information_schema.tables WHERE table_name IN ('content','changes');`) === '2')
check('a piece never saved reads as no row', psql(bound(ASKS.now, ['apps'])) === '')
const save = (value, from, was, by = 'Olive', member = 'rec1') => psql(bound(ASKS.save, ['apps', JSON.stringify(value), from, by, member, JSON.stringify(was)]))
let got = save({ sees: { modretro: 'nobody' } }, 0, null)
check('a first save is version 1, and is written down', /^1\|\d+$/.test(got), got)
got = save({ sees: {} }, 0, null)
check('a second first save is not kept', got === '|', got)
got = save({ sees: { modretro: 'team' } }, 1, { sees: { modretro: 'nobody' } }, "O'Neil")
check('a save from the version that stands is version 2', /^2\|\d+$/.test(got), got)
got = save({ sees: { modretro: 'lps' } }, 1, { sees: { modretro: 'nobody' } })
check('a save from a version that no longer stands is not kept', got === '|', got)
got = save({ sees: { modretro: 'lps' } }, 7, {})
check('nor one from a version there never was', got === '|', got)
check('what stands is the last save kept', psql(bound(ASKS.now, ['apps'])) === '{"sees": {"modretro": "team"}}|2', psql(bound(ASKS.now, ['apps'])))
const past = psql(bound(ASKS.past, ['apps', 200])).split('\n')
check('History is the two saves kept, newest first, with who and what before and after', past.length === 2 && /^\d+\|\d+(\.\d+)?\|O'Neil\|2\|\{"sees": \{"modretro": "nobody"\}\}\|\{"sees": \{"modretro": "team"\}\}$/.test(past[0]) && /\|Olive\|1\|null\|/.test(past[1]), JSON.stringify(past))
check('and only so many are read', psql(bound(ASKS.past, ['apps', 1])).split('\n').length === 1)
check('another piece is its own', psql(bound(ASKS.save, ['other', '"x"', 0, 'Olive', 'rec1', 'null'])).startsWith('1|') && psql(bound(ASKS.now, ['apps'])).endsWith('|2'))
// Two saves at the same moment, from the same version: the first holds its transaction open; the second waits, and is then not kept
const held = (name, value, from, by) => `BEGIN;\n${bound(ASKS.save, [name, value, from, by, 'rec1', from ? '{}' : 'null'])}SELECT pg_sleep(2);\nCOMMIT;\n`
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
let first = session(held('apps', '{"sees":{"mail":"nobody"}}', 2, 'First'))
await wait(700)
const began = Date.now()
const second = psql(bound(ASKS.save, ['apps', '{"sees":{"notes":"nobody"}}', 2, 'Second', 'rec2', '{}']))
const waited = Date.now() - began
let firstSaid = await first
check('two saves at once from one version: the second waits for the first, and is not kept', second === '|' && waited > 800 && /^3\|\d+/.test(firstSaid), JSON.stringify({ second, waited, firstSaid }))
check('…what stands is the first’s, and History has it and not the other', psql(bound(ASKS.now, ['apps'])) === '{"sees": {"mail": "nobody"}}|3' && psql(`SELECT count(*) FROM changes WHERE key = 'apps';`) === '3' && psql(`SELECT count(*) FROM changes WHERE saved_by = 'Second';`) === '0')
// Two first saves at once
first = session(held('new', '"a"', 0, 'First'))
await wait(700)
const other = psql(bound(ASKS.save, ['new', '"b"', 0, 'Second', 'rec2', 'null']))
firstSaid = await first
check('two first saves at once: one is kept', other === '|' && /^1\|\d+/.test(firstSaid) && psql(bound(ASKS.now, ['new'])) === '"a"|1', JSON.stringify({ other, firstSaid }))
psql(`DROP DATABASE ${DB};`, 'postgres')
rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
