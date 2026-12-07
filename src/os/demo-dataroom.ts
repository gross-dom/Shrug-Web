import type { DataroomPerson } from '../../store/shared/dataroom'

// The demo's own list for the dataroom, as Settings → Dataroom Access changes it (src/os/dataroom.ts). The demo
// has no server and no Airtable: the people it is built with, and whatever is changed or added, are kept in this
// browser, and it is what the demo lets someone in to the dataroom by (src/os/account.ts).
//
// It is a file of its own, and asks nothing of the account, so that the account can read it.

const KEPT = 'shrug:dataroom-demo.v1'

const nobody: Omit<DataroomPerson, 'id' | 'email'> = { name: '', access: 'Invited', hidden: [], folder: '', readme: '', files: [], note: '', invited: '', invitedBy: '', requested: '', lastSeen: '', level: 'member' }

/** The people the demo is built with: someone invited who has a folder of their own, someone invited with the
 * desk as it comes, and someone who has asked and is waiting. (The demo's team, team@example.com, is let in as
 * the team is anywhere, and need not be on the list.) */
const BUILT: DataroomPerson[] = [
  {
    ...nobody,
    id: 'demo-invited',
    email: 'invited@example.com',
    name: 'Riley Example',
    hidden: ['mail', 'investors'],
    folder: 'For Riley',
    readme: 'This is an example README.\n\nWrite anything here: what is in this folder, and what to read first.',
    files: [{ id: 'demo-overview', name: 'Example Overview.pdf', size: 482_000 }],
    invited: '2026-12-01T10:00:00.000Z',
    invitedBy: 'Team',
  },
  { ...nobody, id: 'demo-guest', email: 'guest@example.com', invited: '2026-12-03T15:30:00.000Z', invitedBy: 'Team' },
  { ...nobody, id: 'demo-waiting', email: 'waiting@example.com', name: 'Casey Example', access: 'Requested', note: 'An example note, written with the request.', requested: '2026-12-06T09:12:00.000Z' },
]

const isPerson = (one: unknown): one is DataroomPerson => !!one && typeof one === 'object' && typeof (one as DataroomPerson).id === 'string' && typeof (one as DataroomPerson).email === 'string' && Array.isArray((one as DataroomPerson).files) && Array.isArray((one as DataroomPerson).hidden)

/** The demo's list as it stands: what was last kept in this browser, or the people it is built with. */
export function demoPeople(): DataroomPerson[] {
  try {
    const kept = JSON.parse(window.localStorage.getItem(KEPT) ?? 'null') as unknown
    if (Array.isArray(kept) && kept.every(isPerson)) return kept
  } catch {
    // No storage, or nothing kept
  }
  return BUILT
}

export function writeDemoPeople(next: DataroomPerson[]) {
  try {
    window.localStorage.setItem(KEPT, JSON.stringify(next))
  } catch {
    // No storage: the change lasts as long as the page does not
  }
}

/** The person an address is, on the demo's list; or none. */
export const demoPerson = (email: string): DataroomPerson | null => demoPeople().find((one) => one.email === email.trim().toLowerCase()) ?? null
