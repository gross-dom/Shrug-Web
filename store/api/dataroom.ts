import { del } from '@vercel/blob'
import { add, all, change, F, files, one, str, T, type Fields, type Row } from './_lib/airtable.js'
import { blockedAddress } from './_lib/blocked.js'
import { accessOf, ask, entering, listNow, personOf, rowIn } from './_lib/dataroom.js'
import { inviteEmail } from './_lib/emails/write.js'
import { env } from './_lib/env.js'
import { json, read } from './_lib/http.js'
import { deliver } from './_lib/mail.js'
import { displayNameOf, onTeam, sameAddress } from './_lib/members.js'
import { provedOf } from './_lib/session.js'
import { teamAsking } from './_lib/team.js'
import { memberAsking } from './_lib/who.js'
import { emailIn, hiddenIn, lineIn, MOST, wordsIn, type DataroomList, type DataroomPerson } from '../shared/dataroom.js'
import { UPLOADS } from '../shared/uploads.js'

// The dataroom's list, asked of from outside (Dom, 7 Dec). What the list is and who it lets in is
// _lib/dataroom.ts; what its words mean is shared/dataroom.ts. Three kinds of people ask here.
//
// Someone who has proved an address and is not invited (the logged-out screen; only on the dataroom itself):
//   POST { op: 'request', name?, note? }    asks for access. The address is the one their browser proved by six
//                                           digits a moment ago (the cookie api/verify.ts gave it): nothing is
//                                           taken on their word. It is put on the list as Requested.
//
// Someone who is in the dataroom:
//   GET ?file=<id>[&view=1]                 a PDF of their own folder, fetched from Airtable for them and handed
//                                           over: it has no address of its own that could be passed on.
//                                           (One of the team may add &as=<address>, to see another's as they would.)
//
// One of Shrug's team, in Settings → Dataroom Access (on either site):
//   GET                                     { people, mail, url }: everyone on the list, the requests among them
//   POST { op: 'save', id?, email?, name?, access?, hidden?, folder?, readme? }
//                                           a new person (no id: an address, invited unless said otherwise), or
//                                           what is changed of one. Access is Invited or Off: nobody is taken
//                                           off the list, and nothing here deletes a row.
//        { op: 'file', id, url, filename }  a PDF just uploaded, added to their folder (see The file, below)
//        { op: 'unfile', id, file }         one taken out of it
//        { op: 'invite', id }               invites them, if they are not, and emails the invitation: where
//                                           email is switched on and the dataroom's address is known (`mail`)
//
// The file. As a document of Updates (api/documents.ts): a PDF goes from the team member's browser to the site's
// file store (api/upload.ts, the folder documents/), and its address there is what is sent here. It is handed to
// Airtable, which fetches it and keeps its own copy in Dataroom → Files; once it has, the one in the file store
// is deleted (and whatever is left there is swept out by api/documents.ts as its list is next read).
//
// Anyone else is refused, each the same way.

const D = F.dataroom

// ---- The file store (as api/documents.ts has it)

const FOLDER = `${UPLOADS.document.folder}/`
function ours(asked: unknown): string | null {
  if (typeof asked !== 'string' || asked.length > 600) return null
  try {
    const url = new URL(asked)
    return url.protocol === 'https:' && url.hostname.endsWith('.public.blob.vercel-storage.com') && url.pathname.startsWith(`/${FOLDER}`) && /\.pdf$/i.test(url.pathname) && !url.search && !url.hash ? url.href : null
  } catch {
    return null
  }
}
const fileNameIn = (asked: unknown): string => {
  const name = typeof asked === 'string' ? asked.replace(/[\\/\n\r"]+/g, ' ').trim().slice(0, 120) : ''
  return /\.pdf$/i.test(name) ? name : `${name || 'document'}.pdf`
}
const WAITS = [1200, 1800, 2500, 3500]
/** Waits until Airtable has its own copy of a file just handed to it, then deletes the store's. Answers the row as it then is. */
async function settle(id: string, url: string): Promise<Row | null> {
  let row: Row | null = null
  for (const wait of WAITS) {
    await new Promise((done) => setTimeout(done, wait))
    row = await one(T.dataroom, id)
    const waiting = row ? files(row.fields[D.files]).some((file) => file.url === url || (file.url ?? '').includes('.blob.vercel-storage.com')) : true
    if (row && !waiting) {
      await del(url, { token: env.blob }).catch((error) => console.error('dataroom: not deleted', error))
      return row
    }
  }
  return row
}

// ---- Answers

const refused = () => json({ error: 'forbidden' }, { status: 403 })
const idIn = (asked: unknown) => (typeof asked === 'string' && /^rec[A-Za-z0-9]{14}$/.test(asked) ? asked : '')

/** Everyone on the list as Settings is shown them: the requests first among those who wait, then by name. */
async function peopleNow(): Promise<DataroomPerson[]> {
  const [rows, members] = await Promise.all([listNow(), all(T.members)])
  return rows
    .filter((row) => emailIn(str(row.fields[D.email])))
    .map((row) => personOf(row, members.find((member) => sameAddress(str(member.fields[F.member.email]), str(row.fields[D.email]))) ?? null))
    .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email))
}
const onePerson = async (row: Row): Promise<DataroomPerson> => {
  const members = await all(T.members)
  return personOf(row, members.find((member) => sameAddress(str(member.fields[F.member.email]), str(row.fields[D.email]))) ?? null)
}

/** Whether an invitation can be emailed from here: email is switched on, and where the dataroom is is known. */
const canMail = () => env.mailOn && !!env.dataroomUrl

export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams
  if (asked.has('file')) return await handFile(request, asked)
  const who = await teamAsking(request, 'dataroom')
  if ('refuse' in who) return who.refuse
  try {
    const list: DataroomList = { people: await peopleNow(), mail: canMail(), url: env.dataroomUrl }
    return json(list)
  } catch (error) {
    console.error('dataroom', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

/** A PDF of someone's folder, to whoever it is theirs: the person, logged in and still invited; or one of the
 * team, who may name whose (`as`). */
async function handFile(request: Request, asked: URLSearchParams): Promise<Response> {
  try {
    const who = await memberAsking(request)
    if ('refuse' in who) return who.refuse
    const team = onTeam(who.row)
    const whose = team && asked.get('as') ? emailIn(asked.get('as')) : who.email
    const now = await entering(who.email, { member: who.row })
    if (!now.may || !whose) return refused()
    const person = whose === who.email ? now.person : rowIn(await listNow(), whose)
    const file = person ? files(person.fields[D.files]).find((one, at) => (one.id ?? `at-${at}`) === asked.get('file')) : undefined
    if (!file?.url) return json({ error: 'no-file' }, { status: 404 })
    const got = await fetch(file.url)
    if (!got.ok || !got.body) return json({ error: 'no-file' }, { status: 502 })
    const name = (file.filename || 'document.pdf').replace(/[^\w .()-]+/g, '_')
    return new Response(got.body, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `${asked.get('view') === '1' ? 'inline' : 'attachment'}; filename="${name}"`, 'Cache-Control': 'private, no-store' } })
  } catch (error) {
    console.error('dataroom: file', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const body = await read(request)
  if (body.op === 'request') return await requested(request, body)
  const who = await teamAsking(request, 'dataroom')
  if ('refuse' in who) return who.refuse
  try {
    const by = displayNameOf(who.row) || str(who.row.fields[F.member.email]).trim().toLowerCase()
    const op = body.op

    if (op === 'save' && !body.id) {
      const email = emailIn(body.email)
      if (!email) return json({ error: 'email' }, { status: 400 })
      const access = body.access === 'Off' ? 'Off' : 'Invited'
      const there = rowIn(await listNow(), email)
      const fields = { ...typed(body), [D.access]: access, ...(access === 'Invited' && (!there || accessOf(there) !== 'Invited') ? { [D.invited]: new Date().toISOString(), [D.invitedBy]: by } : {}) }
      // (an address that is on the list already is that person: what was typed is theirs, and no second row is made)
      const row = there ? await change(T.dataroom, there.id, fields) : await add(T.dataroom, { [D.email]: email, ...fields })
      return json({ person: await onePerson(row), ...(there ? { there: true } : {}) })
    }

    const id = idIn(body.id)
    const row = id ? await one(T.dataroom, id) : null
    if (!row) return json({ error: 'gone' }, { status: 404 })

    if (op === 'save') {
      const fields: Fields = typed(body)
      if (body.email !== undefined) {
        const email = emailIn(body.email)
        if (!email) return json({ error: 'email' }, { status: 400 })
        if (!sameAddress(email, str(row.fields[D.email]))) {
          if (rowIn(await listNow(), email)) return json({ error: 'there' }, { status: 409 })
          fields[D.email] = email
        }
      }
      if (body.access !== undefined) {
        if (body.access !== 'Invited' && body.access !== 'Off') return json({ error: 'access' }, { status: 400 })
        fields[D.access] = body.access
        if (body.access === 'Invited' && accessOf(row) !== 'Invited') Object.assign(fields, { [D.invited]: new Date().toISOString(), [D.invitedBy]: by })
      }
      if (!Object.keys(fields).length) return json({ person: await onePerson(row) })
      return json({ person: await onePerson(await change(T.dataroom, id, fields)) })
    }

    if (op === 'file') {
      const url = ours(body.url)
      if (!url) return json({ error: 'file' }, { status: 400 })
      if (!env.blobOn) return json({ error: 'unset' }, { status: 503 })
      const had = files(row.fields[D.files])
      if (had.length >= MOST.files) return json({ error: 'full', most: MOST.files }, { status: 400 })
      const filename = fileNameIn(body.filename)
      const changed = await change(T.dataroom, id, { [D.files]: [...had.map((file) => ({ id: file.id })), { url, filename }] })
      return json({ person: await onePerson((await settle(id, url)) ?? changed) })
    }

    if (op === 'unfile') {
      const had = files(row.fields[D.files])
      const kept = had.filter((file, at) => (file.id ?? `at-${at}`) !== body.file)
      if (kept.length === had.length) return json({ person: await onePerson(row) })
      return json({ person: await onePerson(await change(T.dataroom, id, { [D.files]: kept.map((file) => ({ id: file.id })) })) })
    }

    if (op === 'invite') {
      if (!canMail()) return json({ error: 'unset' }, { status: 503 })
      const email = emailIn(str(row.fields[D.email]))
      if (!email || (await blockedAddress(email))) return json({ error: 'email' }, { status: 400 })
      const invited = accessOf(row) === 'Invited' ? row : await change(T.dataroom, id, { [D.access]: 'Invited', [D.invited]: new Date().toISOString(), [D.invitedBy]: by })
      const sent = await deliver(email, inviteEmail({ name: str(row.fields[D.name]), email, site: env.dataroomUrl }), { wait: 8000 }).catch(() => false)
      if (!sent) return json({ error: 'mail', person: await onePerson(invited) }, { status: 502 })
      return json({ person: await onePerson(invited), sent: true })
    }

    return json({ error: 'asked' }, { status: 400 })
  } catch (error) {
    console.error('dataroom', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

/** What Settings typed of a person, as it is kept: only what was sent, each as its rule reads it. */
function typed(body: Record<string, unknown>): Fields {
  const fields: Fields = {}
  if (body.name !== undefined) fields[D.name] = lineIn(body.name, MOST.name)
  if (body.hidden !== undefined) fields[D.hidden] = hiddenIn(body.hidden).join(' ')
  if (body.folder !== undefined) fields[D.folder] = lineIn(body.folder, MOST.folder)
  if (body.readme !== undefined) fields[D.readme] = wordsIn(body.readme, MOST.readme)
  return fields
}

/** A request for access, from the logged-out screen. It is the dataroom's alone, and is taken only from a
 * browser that has just proved the address it is for. */
async function requested(request: Request, body: Record<string, unknown>): Promise<Response> {
  try {
    const proved = env.dataroom ? provedOf(request) : null
    if (!proved) return json({ error: 'proof' }, { status: 401 })
    if (await blockedAddress(proved.email)) return refused()
    await ask(proved.email, { name: lineIn(body.name, MOST.name), note: wordsIn(body.note, MOST.note) })
    return json({ ok: true, step: 'requested' })
  } catch (error) {
    console.error('dataroom: request', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
