import { isSettable, type Settable, type Whose } from './settings.js'

// The dataroom (Dom, 7 Dec: "we're going to launch a private version of the website on a domain called
// dataroom.vip, which is going to be used to send very specific people invitations who are whitelisted in our
// backend to have accounts. The people who don't have accounts will see a request access button"). It is this
// site, built and served in a mode of its own (README.md, The dataroom): on load there is a logged-out screen
// and nothing else; whoever is on its list logs in with their address and six digits from their inbox, and is
// shown the desk Shrug's team has set for them, with a folder of their own if they have one.
//
// This is what the server, the demo and the pages all mean by its words: who is on the list and how, what a
// person's desk is, and how what is typed in Settings → Dataroom Access is read. Where the list is kept is the
// server's business (api/_lib/dataroom.ts: the table Dataroom, in Airtable).

/** How someone stands on the list.
 *   Invited    may log in
 *   Requested  asked for access from the logged-out screen, by an address that is not proved to be theirs, and
 *              is waiting for the team
 *   Off        may not log in. Nobody is taken off the list: they are switched off */
export type Access = 'Invited' | 'Requested' | 'Off'
export const ACCESSES: Access[] = ['Invited', 'Requested', 'Off']
export const isAccess = (said: unknown): said is Access => ACCESSES.includes(said as Access)

/** A PDF in someone's folder: which of the row's files it is, its name, and how large it is in bytes (0 where that is not known). */
export interface DataroomFile {
  id: string
  name: string
  size: number
}

/** The folder on someone's desk that is theirs alone: its name, the words of its README (empty: none), and its PDFs. */
export interface DataroomFolder {
  name: string
  readme: string
  files: DataroomFile[]
}

/** What someone logged in to the dataroom is told is theirs, besides their account: their folder, or none. */
export interface DataroomDesk {
  folder: DataroomFolder | null
}

/** A person on the list, as Settings → Dataroom Access is shown them. */
export interface DataroomPerson {
  /** The row's own name for itself: what a change is made by. */
  id: string
  email: string
  name: string
  access: Access
  /** The apps that are not on their desk, besides whatever is hidden from everyone at their level. */
  hidden: Settable[]
  /** Their folder's name ('' where none has been given), its README and its PDFs. */
  folder: string
  readme: string
  files: DataroomFile[]
  /** What they wrote when they asked for access. */
  note: string
  /** When they were given access, by whom, when they asked, and when they last logged in: dates as the server writes them, or ''. */
  invited: string
  invitedBy: string
  requested: string
  lastSeen: string
  /** The level their desk is drawn at: what they are to Shrug besides (an LP, on the list, one of the team), or
   * a member, which is what anyone who logs in to the dataroom is. */
  level: Exclude<Whose, 'visitor'>
}

/** What Settings is told: everyone on the list (the requests among them), whether an invitation can be emailed
 * from here, and where the dataroom is. */
export interface DataroomList {
  people: DataroomPerson[]
  mail: boolean
  url: string
}

// ---- What is typed, as it is kept

export const MOST = { name: 80, folder: 60, readme: 20_000, note: 600, files: 12 } as const

/** An address as it is kept: in small letters, and an address at all; '' where it is not one. */
export function emailIn(typed: unknown): string {
  const email = typeof typed === 'string' ? typed.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : ''
}

/** One line of words: nothing that is not text, runs of space made one, and no longer than it may be. */
export const lineIn = (typed: unknown, most: number): string =>
  typeof typed === 'string'
    ? typed
        .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, most)
    : ''

/** Several lines of words: as typed, with its line breaks, nothing that is not text, and no longer than it may be. */
export const wordsIn = (typed: unknown, most: number): string =>
  typeof typed === 'string'
    ? typed
        .replace(/\r\n?/g, '\n')
        .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '')
        .replace(/[ \t]+\n/g, '\n')
        .trim()
        .slice(0, most)
    : ''

/** The apps that are not on a desk, as they are kept: the names of apps Settings can set, each once, in the site's own order of them. */
export function hiddenIn(said: unknown): Settable[] {
  const names = typeof said === 'string' ? said.split(/[\s,]+/) : Array.isArray(said) ? said : []
  return [...new Set(names.filter(isSettable))]
}

// ---- What a person's desk is

/** What a folder is called where no name has been given it: it is theirs, and is called so. */
export const FOLDER_UNNAMED = 'Your Folder'

/** The folder a person's desk has: none unless it has been given a name, a README or a PDF. */
export function folderOf(person: Pick<DataroomPerson, 'folder' | 'readme' | 'files'>): DataroomFolder | null {
  if (!person.folder && !person.readme && !person.files.length) return null
  return { name: person.folder || FOLDER_UNNAMED, readme: person.readme, files: person.files }
}

/** How many things a folder holds: its README, if it has one, and its PDFs. */
export const holds = (folder: DataroomFolder) => (folder.readme ? 1 : 0) + folder.files.length

/** A file's size in words: "240 KB", "1.2 MB"; '' where it is not known. */
export function sizeOf(bytes: number): string {
  if (!(bytes > 0)) return ''
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  const mb = bytes / 1024 / 1024
  return `${mb >= 10 ? Math.round(mb) : Math.round(mb * 10) / 10} MB`
}

/** The first of someone's names, for a greeting; '' where they have none. */
export const firstOf = (name: string) => name.trim().split(/\s+/)[0] ?? ''
