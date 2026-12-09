import { emailIn, folderOf, hiddenIn, lineIn, MOST, wordsIn, type DataroomFile, type DataroomFolder, type DataroomPerson } from '../../store/shared/dataroom'
import { SAID_OF } from '../../store/shared/noted'
import { hidden as hiddenAddress } from '../../store/shared/rules'
import { samplePdf } from '../../store/shared/sample'
import { ACCOUNT_DEMO, account, isTeam, type NotHere } from './account'
import { demoPeople, writeDemoPeople } from './demo-dataroom'
import { addNoted, noteHere, type KeptBack } from './noted'
import { openPaper, type Paper } from './papers'
import { DATAROOM } from './room'
import { createStore } from './store'
import { isPdf, uploadFile, type Sending } from './upload'

// The dataroom's list, as Settings → Dataroom Access reads and changes it (Dom, 7 Dec: "a new section on the left
// called 'Dataroom Access' - where we can add new desktop experiences that are tailored to the user (and view
// the desktop as them)"). On the real site the list is Airtable's Dataroom table, read and changed through the
// server's door for it (store/api/dataroom.ts), on the public site's Settings and the dataroom's alike. A change
// is sent at once: like a product or a whitelisted domain, a person's home is Airtable, where somebody may
// change them too, so they are not among the changes the window keeps until Save.
//
// In the demo there is no server: the list is the demo's own (os/demo-dataroom.ts), kept in this browser, and
// it is what the demo's dataroom lets someone in by.
//
// It is also where a file of someone's folder is read from, by them (apps/Room.tsx) and by the team looking at
// their desk.

export interface Dataroom {
  people: DataroomPerson[]
  /** Whether an invitation can be emailed from here (the server can send mail, and knows where the dataroom is). */
  mail: boolean
  /** Where the dataroom is: https://… ('' where the server has not been told). */
  url: string
  status: 'idle' | 'loading' | 'ready' | 'down'
}
export const dataroom = createStore<Dataroom>({ people: [], mail: false, url: '', status: 'idle' })

/** (`there`: the address was on the list already, and this is its row. `sent`: an invitation was emailed.) */
export type PersonOutcome = { ok: true; person: DataroomPerson; there?: boolean; sent?: boolean } | { ok: false; said: string; person?: DataroomPerson }
export type PersonChange = Partial<Pick<DataroomPerson, 'email' | 'name' | 'hidden' | 'folder' | 'readme'>> & { access?: 'Invited' | 'Off' }

const SAID: Record<string, string> = {
  forbidden: 'You are not signed in as one of the team.',
  gone: 'This person could not be read from Airtable. They may have been deleted there.',
  email: 'That doesn’t look like an email address.',
  there: 'That address is on the list already.',
  access: 'Choose Invited or Off.',
  file: 'That file could not be added. Try again.',
  full: `A folder holds ${MOST.files} PDFs at most.`,
  unset: 'This is not set up on the server yet.',
  mail: 'The invitation could not be emailed. They are invited all the same: copy the invitation and send it yourself.',
  server: 'Airtable did not answer. Try again in a moment.',
}
const NOT_SAVED = 'That didn’t save. Try again.'
const no = (said: string, person?: DataroomPerson): PersonOutcome => ({ ok: false, said, ...(person ? { person } : {}) })

/** The list in the order Settings shows it: by name, and by address where there is none. */
const inOrder = (people: DataroomPerson[]) => [...people].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email))

/** A person saved or made: put in their place in the list. */
function keep(person: DataroomPerson, more: { there?: boolean; sent?: boolean } = {}): PersonOutcome {
  dataroom.set((s) => ({ ...s, people: inOrder([...s.people.filter((each) => each.id !== person.id), person]) }))
  return { ok: true, person, ...more }
}

// ---- The real site

async function ask(method: 'GET' | 'POST', body?: unknown): Promise<{ status: number; answer: Record<string, unknown> } | null> {
  try {
    const res = await fetch('/api/dataroom', { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', cache: 'no-store' })
    const answer: unknown = await res.json().catch(() => null)
    return { status: res.status, answer: answer && typeof answer === 'object' ? (answer as Record<string, unknown>) : {} }
  } catch {
    return null
  }
}
const isPerson = (value: unknown): value is DataroomPerson => !!value && typeof value === 'object' && typeof (value as DataroomPerson).id === 'string' && typeof (value as DataroomPerson).email === 'string' && Array.isArray((value as DataroomPerson).files) && Array.isArray((value as DataroomPerson).hidden)

async function sent(body: Record<string, unknown>): Promise<PersonOutcome> {
  const got = await ask('POST', body)
  if (!got) return no(NOT_SAVED)
  const person = isPerson(got.answer.person) ? got.answer.person : undefined
  // (History's line of it, where it changed anything)
  addNoted(got.answer.noted)
  if (got.status === 200 && person) return keep(person, { ...(got.answer.there === true ? { there: true } : {}), ...(got.answer.sent === true ? { sent: true } : {}) })
  // (an invitation that could not be emailed has still invited them: the list shows it)
  if (person) keep(person)
  return no(SAID[String(got.answer.error ?? '')] ?? NOT_SAVED, person)
}

// ---- The demo

/** How History names someone: by their name, or by their address never said whole (shared/rules.ts, `hidden`). */
const nameOf = (person: Pick<DataroomPerson, 'name' | 'email'>) => person.name || hiddenAddress(person.email)

/** A change kept in this browser, and History's line of it (`what`: from them as they were and as they are; null
 * where nothing changed), with them as they were, so that the line can be put back. */
function demoSave(id: string, change: Partial<DataroomPerson>, what: (now: DataroomPerson, was: DataroomPerson) => string | null): PersonOutcome {
  const people = demoPeople()
  const had = people.find((each) => each.id === id)
  if (!had) return no(SAID.gone!)
  const person = { ...had, ...change }
  writeDemoPeople(people.map((each) => (each.id === id ? person : each)))
  const line = what(person, had)
  if (line) noteHere('dataroom', line, { table: 'dataroom', rows: [{ id, was: had }] })
  return keep(person)
}

/** History's line of a change to someone's row, in the demo: their access, or what of them was changed. */
function saidOf(now: DataroomPerson, was: DataroomPerson): string | null {
  const name = nameOf(was)
  const parts = [
    ...(now.name !== was.name ? [{ name: 'Name', was: was.name, now: now.name }] : []),
    ...(now.email !== was.email ? [{ name: 'Email' }] : []),
    ...(now.hidden.join() !== was.hidden.join() ? [{ name: 'Apps on Their Desktop' }] : []),
    ...(now.folder !== was.folder ? [{ name: 'Folder', was: was.folder, now: now.folder }] : []),
    ...(now.readme !== was.readme ? [{ name: 'README' }] : []),
  ]
  if (now.access !== was.access && !parts.length) return now.access === 'Off' ? SAID_OF.accessOff(name) : SAID_OF.invited(name)
  if (now.access !== was.access) parts.push({ name: 'Access', was: was.access, now: now.access })
  return parts.length ? SAID_OF.changed(name, parts) : null
}

/** The demo's Put Back (os/history.ts): each person as they were. It answers with what it wrote over; or null
 * where none of them is on the list any more. */
export function putBackHere(back: KeptBack): KeptBack | null {
  let people = demoPeople()
  const over: KeptBack = { table: 'dataroom', rows: [] }
  for (const { id, was } of back.rows) {
    const now = people.find((each) => each.id === id)
    if (!now || !isPerson(was) || was.id !== id) continue
    over.rows.push({ id, was: now })
    people = people.map((each) => (each.id === id ? was : each))
  }
  if (!over.rows.length) return null
  writeDemoPeople(people)
  dataroom.set((s) => (s.status === 'idle' ? s : { ...s, people: inOrder(people) }))
  return over
}
const demoTeam = () => (isTeam(account.get()) ? null : no(SAID.forbidden!))
const who = () => {
  const now = account.get()
  return now.status === 'member' ? now.name || now.email : ''
}

// ---- Asked of either

/** Reads the list: everyone on it, whether an invitation can be emailed from here, and where the dataroom is. */
export async function loadPeople(): Promise<void> {
  dataroom.set((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'loading' }))
  // (the demo emails nothing: an invitation is copied. Its dataroom is wherever this page is, where it is one)
  if (ACCOUNT_DEMO) return dataroom.set(() => ({ people: inOrder(demoPeople()), mail: false, url: DATAROOM ? window.location.origin : '', status: 'ready' }))
  const got = await ask('GET')
  const people = got?.status === 200 && Array.isArray(got.answer.people) ? got.answer.people.filter(isPerson) : null
  if (!people) return dataroom.set((s) => ({ ...s, status: s.status === 'ready' ? 'ready' : 'down' }))
  dataroom.set(() => ({ people: inOrder(people), mail: got!.answer.mail === true, url: typeof got!.answer.url === 'string' ? got!.answer.url : '', status: 'ready' }))
}

/** Someone added to the list, invited. An address that is there already is not added twice: its row is answered (`there`). */
export async function addPerson(typed: string, more: { name?: string } = {}): Promise<PersonOutcome> {
  const email = emailIn(typed)
  if (!email) return no(SAID.email!)
  if (!ACCOUNT_DEMO) return sent({ op: 'save', email, ...(more.name ? { name: more.name } : {}) })
  const refused = demoTeam()
  if (refused) return refused
  const people = demoPeople()
  const there = people.find((each) => each.email === email)
  if (there) return keep(there, { there: true })
  const person: DataroomPerson = { id: `demo-${Date.now().toString(36)}`, email, name: lineIn(more.name ?? '', MOST.name), access: 'Invited', hidden: [], folder: '', readme: '', files: [], note: '', invited: new Date().toISOString(), invitedBy: who(), requested: '', lastSeen: '', level: 'member' }
  writeDemoPeople([...people, person])
  noteHere('dataroom', SAID_OF.invited(nameOf(person)))
  return keep(person)
}

/** Someone's address, name, whether they may log in, the apps that are not on their desk, or their folder's name and README. */
export async function savePerson(id: string, change: PersonChange): Promise<PersonOutcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'save', id, ...change })
  const refused = demoTeam()
  if (refused) return refused
  const next: Partial<DataroomPerson> = {}
  if (change.email !== undefined) {
    const email = emailIn(change.email)
    if (!email) return no(SAID.email!)
    if (demoPeople().some((each) => each.id !== id && each.email === email)) return no(SAID.there!)
    next.email = email
  }
  if (change.name !== undefined) next.name = lineIn(change.name, MOST.name)
  if (change.hidden !== undefined) next.hidden = hiddenIn(change.hidden)
  if (change.folder !== undefined) next.folder = lineIn(change.folder, MOST.folder)
  if (change.readme !== undefined) next.readme = wordsIn(change.readme, MOST.readme)
  if (change.access !== undefined) {
    next.access = change.access
    // (let in, by whom and when: as the server notes it)
    if (change.access === 'Invited' && demoPeople().find((each) => each.id === id)?.access !== 'Invited') Object.assign(next, { invited: new Date().toISOString(), invitedBy: who() })
  }
  return demoSave(id, next, saidOf)
}

/** A PDF from the computer, put in someone's folder. */
export async function addFile(id: string, file: File, sending: Sending = {}): Promise<PersonOutcome> {
  if (!isPdf(file)) return no('That is not a PDF.')
  if (ACCOUNT_DEMO) {
    const refused = demoTeam()
    if (refused) return refused
    const had = demoPeople().find((each) => each.id === id)
    if (!had) return no(SAID.gone!)
    if (had.files.length >= MOST.files) return no(SAID.full!)
    return demoSave(id, { files: [...had.files, { id: `file-${Date.now().toString(36)}`, name: file.name, size: file.size }] }, (now) => SAID_OF.fileAdded(nameOf(now), file.name))
  }
  const up = await uploadFile(file, { ...sending, as: 'document' })
  if (!up.ok) return no(up.said)
  return sent({ op: 'file', id, url: up.url, filename: file.name })
}

/** A PDF taken out of someone's folder. */
export async function removeFile(id: string, file: string): Promise<PersonOutcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'unfile', id, file })
  const refused = demoTeam()
  if (refused) return refused
  const had = demoPeople().find((each) => each.id === id)
  const gone = had?.files.find((each) => each.id === file)
  return had ? demoSave(id, { files: had.files.filter((each) => each.id !== file) }, (now) => (gone ? SAID_OF.fileRemoved(nameOf(now), gone.name) : null)) : no(SAID.gone!)
}

/** Invites someone (if they were not) and emails them their invitation. Only where `dataroom.mail` says one can be
 * sent: where it cannot, they are invited by `savePerson(id, { access: 'Invited' })` and the invitation is copied. */
export async function invitePerson(id: string): Promise<PersonOutcome> {
  if (!ACCOUNT_DEMO) return sent({ op: 'invite', id })
  return no(SAID.unset!)
}

/** An invitation in words, for the team to send themselves: where the dataroom is and what to log in with. */
export const invitationWords = (person: Pick<DataroomPerson, 'email'>, url: string) => `You’re invited to Shrug’s dataroom${url ? `: ${url}` : '.'}\n\nLog in with ${person.email}. A six-digit code is emailed to you each time, and that is all you need.`

/** The folder someone's desk has, for the team looking at it (none where it has been given nothing). */
export const folderFor = (person: DataroomPerson): DataroomFolder | null => folderOf(person)

// ---- A file of someone's folder, read

/** A PDF of a folder, to be read here. Their own, for whoever is logged in; `as`, for the team, is whose folder
 * it is. The server hands it only to them or to the team (store/api/dataroom.ts), and nothing of it is in the
 * page until then. */
export async function readRoomFile(file: DataroomFile, as: string | null = null): Promise<Uint8Array | NotHere> {
  if (ACCOUNT_DEMO) {
    await new Promise((done) => setTimeout(done, 400))
    if (account.get().status !== 'member') return { error: 'anon' }
    // (the demo keeps no file: a sample stands for each)
    return Uint8Array.from(samplePdf(file.name.replace(/\.pdf$/i, ''), 2), (c) => c.charCodeAt(0) & 0xff)
  }
  try {
    const res = await fetch(`/api/dataroom?file=${encodeURIComponent(file.id)}&view=1${as ? `&as=${encodeURIComponent(as)}` : ''}`, { credentials: 'same-origin', cache: 'no-store' })
    if (res.status === 401) return { error: 'anon' }
    if (res.status === 403) return { error: 'not-yours' }
    if (!res.ok) return { error: 'missing' }
    return new Uint8Array(await res.arrayBuffer())
  } catch {
    return { error: 'offline' }
  }
}

/** Where a PDF of a folder is saved from. */
const hrefOf = (file: DataroomFile, as: string | null) => `/api/dataroom?file=${encodeURIComponent(file.id)}${as ? `&as=${encodeURIComponent(as)}` : ''}`

/** A PDF of a folder, as a paper: what the desk's Preview and the phone's reader are given to read. */
export const roomPaper = (file: DataroomFile, as: string | null = null): Paper => ({
  id: `room:${as ?? ''}:${file.id}`,
  name: /\.pdf$/i.test(file.name) ? file.name : `${file.name}.pdf`,
  preparedFor: null,
  pages: { kind: 'pdf', read: () => readRoomFile(file, as) },
  download: ACCOUNT_DEMO ? null : () => window.open(hrefOf(file, as), '_blank', 'noopener'),
})

/** Opens a PDF of a folder in Preview. */
export function openRoomFile(file: DataroomFile, as: string | null = null) {
  openPaper(roomPaper(file, as))
}
