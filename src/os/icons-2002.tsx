import type { ReactNode } from 'react'
import type { AppId } from './apps'

// The icons of 2002 (Change Era). They are that system's own (Dom, 29 Nov: "Apple's actual icon files", and
// then: "Favour Apple assets … Only use a drawing if we have exhausted options to find the actual accurate
// version of that thing"). Each is a picture in public/icons/2002: most from Dom's pack of that system's icons
// (SOURCES.md there says where each came from), and three cut from pictures of that system's own windows where
// the pack had only a later drawing or none (CUTS.md there). Nothing here is drawn.
//
// Shrug's own applications have no icon of that year, there having been no such applications. Each takes the
// icon of the application of that year nearest to what it is (the table at the foot of this file): they are
// Dom's to change, one line each.

/** One of that system's own pictures, 128 across. */
export function Own({ name, kind = 'app-icon' }: { name: string; kind?: 'app-icon' | 'folder-icon' }) {
  return (
    <svg viewBox="0 0 128 128" className={kind} data-own={name} aria-hidden>
      <image href={`/icons/2002/${name}.png`} width="128" height="128" />
    </svg>
  )
}

const own = (name: string) => () => <Own name={name} />

/** What a folder on that desk is drawn as: a plain one, one of the kinds that system gave a picture to, or the disk. */
export type FolderKind = 'plain' | 'documents' | 'pictures' | 'disk'

const FOLDERS: Record<FolderKind, string> = { plain: 'folder', documents: 'folder-documents', pictures: 'folder-pictures', disk: 'hard-disk' }

/** A folder, as that year's were. One that is locked has that system's padlock at its lower left, where it put a mark on an icon. */
export function FolderThen({ locked = false, kind = 'plain' }: { locked?: boolean; kind?: FolderKind }) {
  return (
    <svg viewBox="0 0 128 128" className="folder-icon" data-own={FOLDERS[kind]} aria-hidden>
      <image href={`/icons/2002/${FOLDERS[kind]}.png`} width="128" height="128" />
      {locked && <image data-lock href="/icons/2002/emblem-lock.png" x="0" y="62" width="64" height="64" />}
    </svg>
  )
}

/** What each window's icon is in 2002. */
export const ICONS_2002: Partial<Record<AppId, () => ReactNode>> = {
  // What that system had, and is here under another name
  finder: own('finder-128'), // Portfolio: it is the Finder's window
  messages: own('ichat'), // Group Chat
  notes: own('help-viewer'), // FAQs: questions and their answers
  terminal: own('terminal'), // Case Studies
  mail: own('mail'),
  spotify: own('itunes-3-cut'), // Jukebox: the player of that year (its note is purple; the pack's has the blue of 2005)
  quicktime: own('quicktime-player'),
  preview: own('preview'),
  trash: own('trash-empty'),
  // Shrug's own: the nearest thing that year had
  workspace: own('internet-explorer-cut'), // a shop on the web
  store: own('iphoto'), // ArtStore: pictures
  books: own('address-book'), // the one book
  myvip: own('system-preferences'), // your account
  arcade: own('chess'), // the one game that system came with
  weather: own('network-utility-cut'), // reads as a radar
  investors: own('setup-assistant'), // an assistant, a question to a page
  // The folders that are windows
  wallpapers: () => <FolderThen kind="pictures" />,
  updates: () => <FolderThen kind="documents" />,
  portal: () => <FolderThen />,
  room: () => <FolderThen />,
}
