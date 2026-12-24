import { finder, inbox, notes, openConversation, pickCompany, showInGroup, showNote } from '../apps/state'
import { FAQS } from '../data/faqs'
import { companyOf, contactsFor, conversationView, essayView, exchangeView, FAQS_FOLDER, noteView, wareView } from '../phone/apps/routes'
import { arriveIn, onPhone, sys, topOf, unlock } from '../phone/system'
import { APP_IDS } from './apps'
import { hasDoor, knock, showing } from './doors'
import { dockPoint } from './dom'
import { atCompany, atConversation, atQuestion, companyAt, conversationAt, essayAt, personAt, questionAt, type Spot } from './place'
import { shownFolder, showFolderIn } from './folder-window'
import { isFolder, layout } from './layout'
import { exchangeAt, mail, openExchange, pickSplit, splitAddress, splitAt } from './mail'
import { paperNamed, preview } from './papers'
import { activeApp, openApp, wm } from './wm'
import { readEssay } from './essay-paper'
import { openEssay, showBrowser, writeDocs } from './write-docs'

// The site changes layout under a visit that is already going: a tablet is
// turned, a window is dragged across the line, a split view opens. The visitor
// stays where they were. The desktop's front window becomes the iPhone's open
// app (unlocked: nobody who is already in gets a Lock Screen), on the same
// conversation, company or question; and the other way about.

/** The desktop's front window, as the screens the iPhone's app would be on. */
function fromDesk(app: (typeof APP_IDS)[number]): { stack?: string[]; sheet?: string | null } {
  if (app === 'messages') return { stack: [conversationView(inbox.get().open)] }
  if (app === 'notes') return { stack: [FAQS_FOLDER, noteView(notes.get().note)] }
  if (app === 'finder') {
    const { picked } = finder.get()
    return { stack: contactsFor(picked) }
  }
  // (Write, on the essay it has open; on the list or a document of the visitor's own, which the phone has none of: the list)
  if (app === 'write') {
    const showing = writeDocs.get().showing
    return { stack: showing.kind === 'essay' ? [essayView(showing.id)] : [] }
  }
  // (ModRetro, on a thing's page)
  const ware = app === 'modretro' ? showing.get().modretro : null
  if (ware) return { stack: [wareView(ware)] }
  // (Mail, on the conversation it has open; its split is kept where both read it: os/mail.ts)
  if (app === 'mail') {
    const open = mail.get().open
    return { stack: open ? [exchangeView(open)] : [] }
  }
  return {}
}

/** Now the iPhone: its app is the window that was in front, at the same place. */
function toPhone() {
  const front = activeApp(wm.get())
  // No window in front, or one the phone has no app for (About Shrug): the Home Screen. The same app
  // already open on the phone: as the phone left it
  if (!front || !onPhone(front) || sys.get().app === front) return unlock()
  const { stack, sheet } = fromDesk(front)
  arriveIn(front, stack, sheet ?? null)
}

/** Now the desktop: the window in front is the app that was open on the iPhone, at the same place. */
function toDesk() {
  const s = sys.get()
  const app = s.app
  if (app) {
    const top = topOf(s, app)
    if (app === 'messages' && top?.startsWith('c:')) openConversation(top.slice(2))
    if (app === 'notes' && top?.startsWith('n:')) {
      const note = Number(top.slice(2))
      if (Number.isInteger(note) && note >= 0 && note < FAQS.length) showNote(note)
    }
    // The company whose card is open in Contacts is the one picked in the window
    const company = app === 'finder' ? companyOf(top) : null
    if (company) pickCompany(company)
    // (the essay open on the phone is the one Write's window has open; the phone's list of them is the window's)
    if (app === 'write') {
      const essay = top?.startsWith(essayView('')) ? essayAt(top.slice(essayView('').length)) : null
      if (!essay || !openEssay(essay)) showBrowser()
    }
    // (ModRetro's window opens on the thing whose page the phone was on)
    if (app === 'modretro' && top?.startsWith(wareView(''))) knock('modretro', top.slice(wareView('').length))
    // (and the conversation open on the phone is the one Mail's window has open; on the phone's list, none is)
    if (app === 'mail') openExchange(top?.startsWith(exchangeView('')) ? exchangeAt(top.slice(exchangeView('').length)) : null)
    return openApp(app, dockPoint(app))
  }
  // A desktop that has never had a window opens the conversation, as an arrival does
  const { wins } = wm.get()
  if (!APP_IDS.some((id) => wins[id].mounted)) openApp('messages', dockPoint('messages'))
}

// ---- The desktop as a spot (src/os/place.ts): what its address says, and what a link to it opens ----

/** Where the desktop is: the window in front and what it is showing. The desk as a visit finds it
 * (the conversation in front, or nothing open) is nowhere in particular: the site's plain address. */
export function spotOfDesk(): Spot | null {
  const front = activeApp(wm.get())
  if (!front) return null
  if (front === 'messages') {
    const at = atConversation(inbox.get().open)
    return at ? { app: front, at } : null
  }
  if (front === 'finder') return { app: front, at: atCompany(finder.get().picked) }
  // A folder's window: the folder it shows, which is this browser's or this member's (os/folder-window.ts)
  if (front === 'folder') return { app: front, at: shownFolder() }
  // The FAQs window always shows a question; the first is where it opens anyway
  if (front === 'notes') return { app: front, at: notes.get().note > 0 ? atQuestion(notes.get().note) : null }
  // Mail, on a conversation: the address names it, which is the link Share hands on; on one of its two
  // splits with nothing open, the address names the split
  if (front === 'mail') return { app: front, at: mail.get().open ?? splitAddress(mail.get().split) }
  // A store, on a thing of its own (a piece, a book, a chair's page; My VIP on the card's), YouTube on a video,
  // Hall of Fame on one company's posts: the address names it, as the links in the store's own pages do (os/doors.ts)
  if (hasDoor(front)) return { app: front, at: showing.get()[front] ?? null }
  // Preview, on a document that is kept with the site and is anyone's (Workspace's Notable Owners): the address
  // names it. The one-pager is what Preview has when nothing is named; a document of someone's own is never named
  if (front === 'preview') return { app: front, at: paperNamed(preview.get().paper?.id ?? null)?.id ?? null }
  // Write, on one of Shrug's essays: the address names it (Dom, 3 Dec). A document of the visitor's own is never named
  if (front === 'write') {
    const showing = writeDocs.get().showing
    return { app: front, at: showing.kind === 'essay' ? essayAt(showing.id) : null }
  }
  return { app: front, at: null }
}

/** Has a window show what a link names (the window is opened by whoever calls this). */
export function showOnDesk(spot: Spot) {
  if (spot.app === 'messages') {
    openConversation(conversationAt(spot.at) ?? 'group')
    // One person's reply: the group, at what they said
    const who = personAt(spot.at)
    if (who !== null) showInGroup(who)
  }
  if (spot.app === 'finder' && companyAt(spot.at)) pickCompany(companyAt(spot.at))
  // (a folder's window, on a folder that is on this desk; with none named, or one that is not here, it shows none,
  // and so does not open: os/wm.ts)
  if (spot.app === 'folder' && spot.at && isFolder(spot.at) && layout.get().folders.some((f) => f.id === spot.at)) showFolderIn(spot.at)
  if (spot.app === 'notes' && questionAt(spot.at) !== null) showNote(questionAt(spot.at)!)
  if (spot.app === 'mail' && exchangeAt(spot.at)) openExchange(exchangeAt(spot.at))
  if (spot.app === 'mail' && splitAt(spot.at)) (pickSplit(splitAt(spot.at)!), openExchange(null))
  // A store's window opens on the thing the address names: it is asked at its door (os/doors.ts), and shows
  // its front where it has no such thing
  if (hasDoor(spot.app) && spot.at) knock(spot.app, spot.at)
  // Preview opens on the document the address names, where it names one that is anyone's (`?open=preview&at=notable-owners`)
  const paper = spot.app === 'preview' ? paperNamed(spot.at) : null
  if (paper) preview.set({ paper, wanted: null })
  // Write opens on the essay the address names (`?open=write&at=tech-cultural-infrastructure`); one that is a PDF opens in Preview, over it
  if (spot.app === 'write' && essayAt(spot.at)) readEssay(essayAt(spot.at)!)
}

/** The layout has just changed to the iPhone (`compact`) or to the desktop. */
export const cross = (compact: boolean) => (compact ? toPhone() : toDesk())
