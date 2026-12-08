import type { ComponentType } from 'react'
import { looks, nameOf } from '../../os/looks'
import type { Ground, Tone } from '../chrome'
import type { PhoneApp } from '../system'
import { BooksApp } from './Books'
import { ContactsApp, contactsFirst } from './Contacts'
import { HallOfFameApp } from './HallOfFame'
import { MessagesApp } from './Messages'
import { NotesApp } from './Notes'
import { OnePagerApp, UpdatesApp } from './Papers'
import { RoomApp } from './Room'
import { MyVipApp } from './MyVip'
import { ArtStoreApp } from './Shop'
import { WorkspaceApp, workspaceFirst } from './Workspace'
import { MailApp } from './Mail'
import { ModRetroApp } from './ModRetro'
import { WallpapersApp } from './Wallpapers'
import { WriteApp } from './Write'
import { YouTubeApp } from './YouTube'

// The apps on the phone: each of the desktop's windows, as the iPhone app it
// corresponds to, under that app's own name. What is in each (the portfolio,
// the FAQs) is named on its widget: the portfolio is kept in Contacts, a
// company to a row and a section to a vertical. (Case Studies is the desk's
// alone since 3 Dec: Dom, "Remove the Case Studies app", of the phone.)

/** What a screen is drawn on, as the status bar and the browser's bars are told it (src/phone/chrome.ts). */
export interface FirstScreen {
  tone: Tone
  ground?: Ground
  over?: Tone
}

export interface PhoneAppSpec {
  /** Under its icon on the Home Screen. */
  label: string
  Root: ComponentType
  /** What the app is drawn on at the screen it is opening at (`top` is that screen, null for its first):
   * the colour of its launch screen, shown while its own screens are put together (Springboard.tsx). */
  first?: (top: string | null) => FirstScreen
  /** Its screens are put together with it, not a moment after on a launch screen: it takes typing the
   * instant it opens, and whatever was typed before its screens were there would be lost. */
  eager?: boolean
}

export const PHONE: Record<PhoneApp, PhoneAppSpec> = {
  messages: { label: 'Messages', Root: MessagesApp },
  finder: { label: 'Contacts', Root: ContactsApp, first: contactsFirst },
  // A note is a white page; the lists of them are on the gray that inset lists sit on
  notes: { label: 'Notes', Root: NotesApp, first: (top) => ({ tone: top && /^[nu]:/.test(top) ? 'plain' : 'grouped' }) },
  // WS (it was called Workspace until 1 Dec) is the studio: paper, then whichever color is picked (apps/Workspace.tsx)
  workspace: { label: 'WS', Root: WorkspaceApp, first: workspaceFirst },
  // The stores are set on the pale gray Apple's own store is (apps/Shop.tsx, Product.tsx, Books.tsx)
  store: { label: 'Own', Root: ArtStoreApp, first: () => ({ tone: 'grouped' }) },
  // (the reader's pages are dark; the shelf and a book's page are the stores' pale gray)
  books: { label: 'Read', Root: BooksApp, first: (top) => ({ tone: top?.startsWith('r:') ? 'dark' : 'grouped' }) },
  // (.VIP is a store of everything, pale as the stores are; its checkout and its pane are white pages; what is a
  // member's, behind its cog, is the one dark screen, as their card is: apps/MyVip.tsx, Member.tsx)
  myvip: { label: '.VIP', Root: MyVipApp, first: (top) => ({ tone: top === 'settings' ? 'dark' : top === 'cart' ? 'plain' : 'grouped' }) },
  // Documents, on the gray they lie on: the one-pager (the desk's Preview: here the app is the document), and
  // the folder kept for Shrug's LPs (apps/Papers.tsx)
  preview: { label: 'One-pager', Root: OnePagerApp, first: () => ({ tone: 'grouped' }) },
  updates: { label: 'Updates', Root: UpdatesApp, first: () => ({ tone: 'grouped' }) },
  // Write is Pages for iPhone: the essays as documents to browse, and one opened to read (apps/Write.tsx)
  write: { label: 'Write', Root: WriteApp, first: (top) => ({ tone: top ? 'plain' : 'grouped' }) },
  // Mail asks for its passcode first, as an iPhone's own lock does; its lists are white (apps/Mail.tsx)
  mail: { label: 'Mail', Root: MailApp, first: () => ({ tone: 'plain' }), eager: true },
  // ModRetro is a store, on the stores' pale gray; Hall of Fame is X with its lights out, and YouTube is on the
  // black its window is on the desk (apps/ModRetro.tsx, HallOfFame.tsx, YouTube.tsx)
  modretro: { label: 'Chromatic', Root: ModRetroApp, first: () => ({ tone: 'grouped' }) },
  halloffame: { label: 'Hall of Fame', Root: HallOfFameApp, first: () => ({ tone: 'dark' }) },
  youtube: { label: 'YouTube', Root: YouTubeApp, first: () => ({ tone: 'dark' }) },
  // Wallpapers is set out as the stores are, on their pale gray; one picture is on black (apps/Wallpapers.tsx)
  wallpapers: { label: 'Wallpapers', Root: WallpapersApp, first: (top) => ({ tone: top ? 'dark' : 'grouped' }) },
  // Files is someone's own folder in the dataroom: a list on the gray lists lie on, and its README a white page
  // (apps/Room.tsx). It is on the Home Screen of whoever has a folder, and nobody else's
  room: { label: 'Files', Root: RoomApp, first: (top) => ({ tone: top === 'readme' ? 'plain' : 'grouped' }) },
}

/** In the Dock, left to right (Dom, 3 Dec: "Tray should be Messages, Notes, WS, VIP"). VIP is .VIP, under its
 * icon from the desk's Dock; a Dock shows no names. Contacts is on the second page now. */
export const DOCKED: PhoneApp[] = ['messages', 'notes', 'workspace', 'myvip']

/** On the Home Screen's first page, under the widgets, the row of four (Dom, 3 Dec: "At the bottom the four apps
 * should be Read, Write, Own + One-pager"), in his order. */
export const ON_HOME: PhoneApp[] = ['books', 'write', 'store', 'preview']

/** The Home Screen's second page, a swipe away, from the top of the grid (Dom, 3 Dec: "Add ModRetro, Hall of
 * Fame, YouTube, Mail, Contacts on the second page"), in his order. */
// (Wallpapers after them, since it became an app: Dom, 8 Dec, "This app needs to work on iPhone too")
export const SECOND_PAGE: PhoneApp[] = ['modretro', 'halloffame', 'youtube', 'mail', 'finder', 'wallpapers']

/** The one app with no icon on the Home Screen: Updates, the folder kept for Shrug's LPs. It is opened from
 * where it is wanted: search, which has every app at its head as an iPhone's does, and the account's sheet. */
export const OFF_HOME: PhoneApp[] = ['updates']

// An app's name as Shrug's team has set it in Settings (Dom, 9 Dec: os/looks.ts) is its name under its icon here too, and
// wherever the phone names it; left empty, it is the name above. (The Home Screen reads `looks` to be drawn again.)
const BUILT_LABELS = Object.fromEntries(Object.entries(PHONE).map(([id, spec]) => [id, spec.label])) as Record<PhoneApp, string>
const relabel = () => {
  for (const id of Object.keys(PHONE) as PhoneApp[]) PHONE[id].label = nameOf(id) ?? BUILT_LABELS[id]
}
relabel()
looks.subscribe(relabel)
