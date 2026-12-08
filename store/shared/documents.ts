import { LIBRARY, PUBLIC, UPDATE_GROUPS } from './rules.js'

// Updates' documents as Settings edits them (Dom, 8 Dec: "there is an uploader inside updates with the files +
// their visibility. People in Airtable should have the following roles. They may have multiple roles, so build
// it in the simplest way possible … The file type is likely to be a document, such as a PDF.").
//
// A document is a row of Airtable's Products whose Kind is Document, as it always was: its Name, its File (the
// PDF), where it is filed (Group: Funds or SPVs) and who is shown it (Visible to). What is new is who that can
// be. A person holds roles (Members → Roles, as many as apply), a document is ticked for roles, and a person is
// shown a document that is ticked for any role they hold. That is the whole rule (rules.ts, `groupsOf`), and it
// sits beside the older one, which still works: a document ticked "Shrug 1 LPs" is still an LP of Shrug 1's.
//
// The roles are a list of names, and the list is Airtable's: the choices of Members → Roles, read by the server
// where its token may read the base's columns, so that a role added there is offered here. Where it may not,
// the list is the one below, which is the list as Dom gave it.

/** The roles, as Dom listed them (8 Dec), with the fourth fund once: his list had it as "Shrug IIII" and as
 * "Shrug IV" ("Shrug IIII and IV is one fund. It's called Shrug IV", later that day). */
export const DOC_ROLES: readonly string[] = ['Admin', 'Key People', 'Shrug I', 'Shrug II', 'Shrug III', 'Shrug IV', 'LP Updates', 'SPVs', 'Shrug Family', 'Non Shrug']

/** A name a role went by, and the role it is. Airtable may still have the old name as a choice, and a person or
 * a document may still be ticked for it: wherever a role's name is read or written it is the role's own. */
const ROLE_NOW: Record<string, string> = { 'Shrug IIII': 'Shrug IV' }
export const roleNow = (name: string): string => ROLE_NOW[name] ?? name
/** Names of roles, each as it is called now and once each. */
export const rolesNow = (names: readonly string[]): string[] => [...new Set(names.map(roleNow))]

/** What Settings calls the tick that is anyone at all, logged in or not (Products → Visible to: Public). */
export const ANYONE = 'Everyone'

/** Where a document is filed in the Updates window. */
export const DOC_GROUPS: readonly string[] = UPDATE_GROUPS

export const MOST_DOC_NAME = 120
/** How many a document can be ticked for: more than there are roles, and still a list. */
export const MOST_DOC_ROLES = 40

/** A document as Settings shows it. */
export interface EditableDoc {
  id: string
  name: string
  /** Funds, or SPVs. */
  group: string
  /** Who is shown it, as Products → Visible to has it: roles, "Public", and whatever was ticked before there were roles. */
  visibleTo: string[]
  /** The name of its file, or '' where it has none yet. */
  file: string
  /** Its Status is Hidden: it is in Airtable, and in nobody's Updates. */
  hidden: boolean
  /** When it was added. */
  added: string | null
}

/** A document's name as typed, or null where it is not one. */
export const docNameIn = (typed: unknown): string | null => {
  const name = typeof typed === 'string' ? typed.replace(/\s+/g, ' ').trim() : ''
  return name && name.length <= MOST_DOC_NAME ? name : null
}

/** Where a document is filed, or null where it is nowhere Updates has. */
export const docGroupIn = (typed: unknown): string | null => (typeof typed === 'string' && DOC_GROUPS.includes(typed) ? typed : null)

/** Who a document is for, as sent: each a name that could be a choice in Airtable, once each; or null. */
export const docVisibleIn = (typed: unknown): string[] | null => {
  if (!Array.isArray(typed) || typed.length > MOST_DOC_ROLES) return null
  const names: string[] = []
  for (const each of typed) {
    const typedName = typeof each === 'string' ? each.trim() : ''
    if (!typedName || typedName.length > 60 || /[\n\r,"]/.test(typedName)) return null
    const name = roleNow(typedName)
    if (!names.includes(name)) names.push(name)
  }
  return names
}

/** Whether a row's group makes it one of Updates' (and not a book of the Library, which is Netflix's). */
export const isUpdatesGroup = (group: string) => group !== LIBRARY

/** Who a document is for, in a few words, for its row in the list. */
export const docSeenBy = (visibleTo: readonly string[]): string => (visibleTo.length ? visibleTo.map((name) => (name === PUBLIC ? ANYONE : name)).join(', ') : 'Nobody yet')

/** A file's name as a document's: "Shrug-II_Q3 update.pdf" is "Shrug II Q3 update". */
export const docNameOf = (file: string): string =>
  file
    .replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MOST_DOC_NAME) || 'Untitled'
