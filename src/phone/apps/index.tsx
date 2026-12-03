import type { ComponentType } from 'react'
import type { Ground, Tone } from '../chrome'
import type { PhoneApp } from '../system'
import { BooksApp } from './Books'
import { ContactsApp, contactsFirst } from './Contacts'
import { MessagesApp } from './Messages'
import { NotesApp } from './Notes'
import { OnePagerApp, UpdatesApp } from './Papers'
import { MyVipApp } from './MyVip'
import { ArtStoreApp } from './Shop'
import { WorkspaceApp, workspaceFirst } from './Workspace'
import { MailApp } from './Mail'
import { WriteApp } from './Write'
import { Screen } from '../ui'

// The apps on the phone: each of the desktop's windows, as the iPhone app it
// corresponds to, under that app's own name. What is in each (the portfolio,
// the FAQs) is named on its widget: the portfolio is kept in Contacts, a
// company to a row and a section to a vertical. (Case Studies is the desk's
// alone since 3 Dec: Dom, "Remove the Case Studies app", of the phone.)

// ---- STAND-INS: ModRetro, Hall of Fame and YouTube ----
// Helper APPS is drawing these three as phone apps in another worktree (src/phone/apps/ModRetro.tsx,
// HallOfFame.tsx, YouTube.tsx: `ModRetroApp`, `HallOfFameApp`, `YouTubeApp`). Until theirs is merged each is
// a plain screen with its name and nothing more, so that the Home Screen's second page, search, the addresses
// and the crossing can be built and held now. AT MERGE: delete these three and import the real ones; the
// roster below names them in one line each.
const standIn = (title: string) =>
  function StandIn() {
    return (
      <Screen title={title} large>
        {null}
      </Screen>
    )
  }
const ModRetroApp = standIn('ModRetro')
const HallOfFameApp = standIn('Hall of Fame')
const YouTubeApp = standIn('YouTube')
// ---- end of the stand-ins ----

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
  // (the three helper APPS is drawing: names as the desk has them)
  modretro: { label: 'ModRetro', Root: ModRetroApp },
  halloffame: { label: 'Hall of Fame', Root: HallOfFameApp },
  youtube: { label: 'YouTube', Root: YouTubeApp },
}

/** In the Dock, left to right (Dom, 3 Dec: "Tray should be Messages, Notes, WS, VIP"). VIP is .VIP, under its
 * icon from the desk's Dock; a Dock shows no names. Contacts is on the second page now. */
export const DOCKED: PhoneApp[] = ['messages', 'notes', 'workspace', 'myvip']

/** On the Home Screen's first page, under the widgets, the row of four (Dom, 3 Dec: "At the bottom the four apps
 * should be Read, Write, Own + One-pager"), in his order. */
export const ON_HOME: PhoneApp[] = ['books', 'write', 'store', 'preview']

/** The Home Screen's second page, a swipe away, from the top of the grid (Dom, 3 Dec: "Add ModRetro, Hall of
 * Fame, YouTube, Mail, Contacts on the second page"), in his order. */
export const SECOND_PAGE: PhoneApp[] = ['modretro', 'halloffame', 'youtube', 'mail', 'finder']

/** The one app with no icon on the Home Screen: Updates, the folder kept for Shrug's LPs. It is opened from
 * where it is wanted: search, which has every app at its head as an iPhone's does, and the account's sheet. */
export const OFF_HOME: PhoneApp[] = ['updates']
