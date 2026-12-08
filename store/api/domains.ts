import { add, all, change, F, lately, list, one, str, T, type Fields, type Row } from './_lib/airtable.js'
import { rowOfView, viewOfRow } from './_lib/domains.js'
import { json, read } from './_lib/http.js'
import { isOwner } from './_lib/members.js'
import { teamAsking } from './_lib/team.js'
import { domainNoteIn, domainRoleIn, domainRoleOf, isAddressListed, isPublicMail, listedIn, sameDomain, type EditableDomain } from '../shared/domains.js'
import { DOMAIN_ROLE } from '../shared/rules.js'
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

const D = F.domain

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
      return json({ domain: domainOf(await add(T.domains, { [D.domain]: named.domain, [D.role]: role, [D.active]: true, ...(note ? { [D.note]: note } : {}), ...kept })) })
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
      if (!Object.keys(fields).length) return json({ domain: domainOf(row) })
      return json({ domain: domainOf(await change(T.domains, id, fields)) })
    }

    return json({ error: 'asked' }, { status: 400 })
  } catch (error) {
    console.error('domains', error)
    return json({ error: 'server' }, { status: 503 })
  }
}
