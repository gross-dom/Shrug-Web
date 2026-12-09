import { add, all, change, F, lately, list, one, str, T, type Fields, type Row } from './_lib/airtable.js'
import { rowOfView, viewOfRow } from './_lib/domains.js'
import { json, read } from './_lib/http.js'
import { isOwner } from './_lib/members.js'
import { changes, heldIn, noteIt } from './_lib/noted.js'
import { teamAsking } from './_lib/team.js'
import { domainNoteIn, domainRoleIn, domainRoleOf, isAddressListed, isPublicMail, listedIn, sameDomain, type EditableDomain } from '../shared/domains.js'
import { NOTED_ROWS, SAID_OF } from '../shared/noted.js'
import { DOMAIN_ROLE, hidden } from '../shared/rules.js'
import { coloursIn, hasView, picksIn, viewNameIn, wordsIn, type ViewOf } from '../shared/views.js'

// The whitelist's domains, added and changed in Settings (the desktop site's src/apps/settings-domains.tsx, in
// .VIP's pane; Dom, 8 Dec: "This is where changes to whitelisted domains/specific views should be made … This
// should link to Airtable."). What a whitelisted domain is, is shared/domains.ts.
//
// Airtable's Domains is where they are, and stays so: this door reads its rows and writes to them, and keeps
// nothing of its own. A domain changed in Airtable is what the next read here shows; one changed here is in
// Airtable at once, and is what an address is placed by within the half minute the list is kept
// (_lib/domains.ts, `domainsNow`).
//
//   GET                                        one of Shrug's team: { domains, owner }. Every row that has a
//                                              domain, on or off, by name.
//   POST { op: 'add', domain, role?, note? }   a new row, on. `domain` is a domain, or one whole address (Dom,
//                                              9 Dec: "Domain or Email"). Refused where it is listed already
//                                              (on or off: it is switched on, not listed twice), or is a
//                                              mailbox anyone can have an address at (one address at one is
//                                              taken: it is one person's).
//        { op: 'update', id, domain?, role?, active?, note? }
//
// Either may carry `view` (Dom, 9 Dec: "specific views in the VIP app … for the whitelisted domains";
// shared/views.ts): any of the company's name, its brand colours, words about it, and the products picked by
// hand, `{ name?, colours?, words?, picks? }`. What is given is kept, in the row's Company, Brand colours,
// Keywords and Shown first; what is left out is left as it was. A colour that is not one, a word that is too
// long, and a pick that is no product of the store's are refused, and nothing is written.
//
// Who may. The team reads it. Changing who is on Shrug's list is an Owner's (Members → Role has "Owner" beside
// "Team", read as this is asked), as changing who sees an app is: an Editor is told so, and anyone else is
// refused as Settings' other doors refuse them. Nothing here deletes a row: a domain that is not wanted is
// switched off, and stays in Airtable.
//
// History (Dom, 11 Dec: "can we please make sure that we can revert accidental changes and that we're tracking
// change history accurately?"). Each change that is written is a line in Settings' History, in .VIP's pane,
// under whoever made it (_lib/noted.ts; the words, shared/noted.ts), and the answer carries it (`noted`). With
// it is kept what the change wrote over, so that it can be put back (api/history.ts), and only by an Owner, as
// only an Owner could make it: the columns it wrote, as they were (a domain added: switched off, as it would be
// had it not been added). A row that lists one address is said by it hidden (j•••••@example.com), never whole;
// the address itself is kept with the line only where it was the address that was changed, to be put back.
// A change to what is already so writes nothing and has no line.

const D = F.domain

/** A row as History names it: its domain, or its one address, hidden. */
const nameOf = (listed: string) => (isAddressListed(listed) ? hidden(listed) : listed)
/** What History calls each column a change to a row writes, and its value in the words History says it with. */
const PART: Record<string, string> = { [D.domain]: 'Domain', [D.role]: 'Role', [D.active]: 'On', [D.note]: 'Note', [D.company]: 'Company', [D.colours]: 'Brand colours', [D.words]: 'Keywords', [D.picks]: 'Shown first' }
const saidOf = (row: Row, column: string): string | undefined => {
  const one = domainOf(row)
  if (column === D.domain) return nameOf(one.domain)
  if (column === D.role) return one.role
  if (column === D.active) return one.active ? 'on' : 'off'
  if (column === D.note) return one.note
  // (a view's parts are said by their names alone)
  return undefined
}
/** History's words for a change to a row: switched on or off, where that is all it was; or what of it changed. */
const saying = (was: Row, now: Row, columns: string[]): string => {
  const name = nameOf(domainOf(now).domain)
  if (columns.length === 1 && columns[0] === D.active) return now.fields[D.active] === true ? SAID_OF.on(name) : SAID_OF.off(name)
  return SAID_OF.changed(name, columns.map((column) => ({ name: PART[column] ?? 'View', was: saidOf(was, column), now: saidOf(now, column) })))
}

const domainOf = (row: Row): EditableDomain => ({
  id: row.id,
  domain: str(row.fields[D.domain]).trim().toLowerCase().replace(/^@/, ''),
  // (Role is one choice; read as one whether Airtable gives it as a word or as a list of one)
  role: domainRoleOf(str(row.fields[D.role]) || list(row.fields[D.role])[0]),
  active: row.fields[D.active] === true,
  note: str(row.fields[D.note]).trim(),
  ...(hasView(viewOfRow(row)) ? { view: viewOfRow(row) } : {}),
})

/** A view as asked for: what of it was given, read; or what is wrong with it. */
async function viewAsked(asked: unknown): Promise<{ view: Partial<ViewOf> } | { refuse: Response }> {
  const no = (error: string) => ({ refuse: json({ error }, { status: 400 }) })
  if (!asked || typeof asked !== 'object' || Array.isArray(asked)) return no('view')
  const given = asked as Record<string, unknown>
  const view: Partial<ViewOf> = {}
  if (given.name !== undefined) {
    const name = viewNameIn(given.name)
    if (name === null) return no('company')
    view.name = name
  }
  if (given.colours !== undefined) {
    const colours = coloursIn(given.colours)
    if (!colours) return no('colours')
    view.colours = colours
  }
  if (given.words !== undefined) {
    const words = wordsIn(given.words)
    if (!words) return no('words')
    view.words = words
  }
  if (given.picks !== undefined) {
    const picks = picksIn(given.picks)
    // (each is a product the store has: a link to a row that is not there is one Airtable would refuse)
    const products = picks?.length ? await lately(T.products) : []
    if (!picks || picks.some((id) => !products.some((row) => row.id === id))) return no('picks')
    view.picks = picks
  }
  return { view }
}
const inOrder = (rows: Row[]) =>
  rows
    .map(domainOf)
    .filter((each) => each.domain)
    .sort((a, b) => a.domain.localeCompare(b.domain))

export async function GET(request: Request) {
  const who = await teamAsking(request, 'domains')
  if ('refuse' in who) return who.refuse
  try {
    return json({ domains: inOrder(await all(T.domains)), owner: isOwner(who.row) })
  } catch (error) {
    console.error('domains', error)
    return json({ error: 'server' }, { status: 503 })
  }
}

export async function POST(request: Request) {
  const who = await teamAsking(request, 'domains')
  if ('refuse' in who) return who.refuse
  if (!isOwner(who.row)) return json({ error: 'owner' }, { status: 403 })
  const body = await read(request)
  /** History's line of what has just been written to a row, with what it wrote over: an Owner's to put back. */
  const noting = (what: string, id: string, fields: Fields) => noteIt(who.row, 'myvip', what, { table: 'domains', rows: [{ id, fields }], owner: true }, NOTED_ROWS)
  try {
    const rows = await all(T.domains)
    /** A domain, or one address, as asked for: one that can be listed, and that no other row has. */
    const asked = (typed: unknown, but = ''): { domain: string } | { refuse: Response } => {
      const domain = listedIn(typed)
      if (!domain) return { refuse: json({ error: 'domain' }, { status: 400 }) }
      if (!isAddressListed(domain) && isPublicMail(domain)) return { refuse: json({ error: 'public' }, { status: 400 }) }
      const has = rows.find((row) => row.id !== but && sameDomain(str(row.fields[D.domain]), domain))
      return has ? { refuse: json({ error: 'taken', id: has.id }, { status: 409 }) } : { domain }
    }

    if (body.op === 'add') {
      const named = asked(body.domain)
      if ('refuse' in named) return named.refuse
      const role = body.role === undefined ? DOMAIN_ROLE : domainRoleIn(body.role)
      if (!role) return json({ error: 'role' }, { status: 400 })
      const note = body.note === undefined ? '' : domainNoteIn(body.note)
      if (note === null) return json({ error: 'note' }, { status: 400 })
      const viewed = body.view === undefined ? { view: {} } : await viewAsked(body.view)
      if ('refuse' in viewed) return viewed.refuse
      // (what a new row's view does not say is not written: an empty line is no field)
      const kept = Object.fromEntries(Object.entries(rowOfView(viewed.view)).filter(([, value]) => (Array.isArray(value) ? value.length : value)))
      const made = await add(T.domains, { [D.domain]: named.domain, [D.role]: role, [D.active]: true, ...(note ? { [D.note]: note } : {}), ...kept })
      // (put back, it is switched off: it lists nobody, and stays in Airtable)
      const noted = await noting(SAID_OF.added(nameOf(named.domain)), made.id, { [D.active]: false })
      return json({ domain: domainOf(made), ...(noted ? { noted } : {}) })
    }

    if (body.op === 'update') {
      const id = typeof body.id === 'string' && /^rec[A-Za-z0-9]{14}$/.test(body.id) ? body.id : ''
      const row = id ? await one(T.domains, id) : null
      if (!row) return json({ error: 'gone' }, { status: 404 })
      const fields: Fields = {}
      if (body.domain !== undefined) {
        const named = asked(body.domain, id)
        if ('refuse' in named) return named.refuse
        fields[D.domain] = named.domain
      }
      if (body.role !== undefined) {
        const role = domainRoleIn(body.role)
        if (!role) return json({ error: 'role' }, { status: 400 })
        fields[D.role] = role
      }
      if (body.active !== undefined) {
        if (typeof body.active !== 'boolean') return json({ error: 'asked' }, { status: 400 })
        fields[D.active] = body.active
      }
      if (body.note !== undefined) {
        const note = domainNoteIn(body.note)
        if (note === null) return json({ error: 'note' }, { status: 400 })
        fields[D.note] = note
      }
      if (body.view !== undefined) {
        const viewed = await viewAsked(body.view)
        if ('refuse' in viewed) return viewed.refuse
        Object.assign(fields, rowOfView(viewed.view))
      }
      // (only what is not so already is written, and said)
      const writing = changes(row, fields)
      if (!writing.length) return json({ domain: domainOf(row) })
      const written = await change(T.domains, id, Object.fromEntries(writing.map((column) => [column, fields[column]])))
      const noted = await noting(saying(row, written, writing), id, heldIn(row, writing))
      return json({ domain: domainOf(written), ...(noted ? { noted } : {}) })
    }

    return json({ error: 'asked' }, { status: 400 })
  } catch (error) {
    console.error('domains', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
