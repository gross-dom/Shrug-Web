import type { DataroomFolder } from '../../store/shared/dataroom'
import { account, isTeam } from './account'
import { settings } from './settings'
import { useStore } from './store'

// The folder on someone's desk that is theirs alone (Dom, 7 Dec: "We may build a folder specific to who they are
// so that they can log in, access the folder. Maybe it's a README, or maybe it contains a PDF that's specific to
// them"). It is what Shrug's team has put on their row of the dataroom's list (Settings → Dataroom Access): on
// the desk of whoever is logged in to the dataroom, which the server tells them with who they are; and on the
// desk of one of the team who is looking at it as that person would have it (os/settings.ts, `asPerson`), where
// it is the same folder, read as the team.

export interface RoomFolder {
  folder: DataroomFolder
  /** Whose it is, where it is not whoever is logged in's own: the team is looking at their desk. */
  as: string | null
}

/** The folder the desk has for whoever is here, as it stands; or none. */
export function roomFolder(): RoomFolder | null {
  const who = account.get()
  const seen = settings.get().asPerson
  if (isTeam(who) && seen) return seen.folder ? { folder: seen.folder, as: seen.email } : null
  const own = who.status === 'member' ? (who.dataroom?.folder ?? null) : null
  return own ? { folder: own, as: null } : null
}

/** The same, to draw by. (It is told as one line, so that a desk is not drawn again for a folder that is the same.) */
export function useRoomFolder(): RoomFolder | null {
  const own = useStore(account, (a) => (a.status === 'member' && a.dataroom?.folder ? JSON.stringify(a.dataroom.folder) : ''))
  const team = useStore(account, isTeam)
  const seen = useStore(settings, (s) => (s.asPerson ? JSON.stringify({ folder: s.asPerson.folder, as: s.asPerson.email }) : ''))
  if (team && seen) {
    const is = JSON.parse(seen) as { folder: DataroomFolder | null; as: string }
    return is.folder ? { folder: is.folder, as: is.as } : null
  }
  return own ? { folder: JSON.parse(own) as DataroomFolder, as: null } : null
}
