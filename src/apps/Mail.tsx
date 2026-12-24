import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { ArrowLeft, ArrowUpRight, Check, ChevronDown, ChevronUp, CircleHelp, CornerDownLeft, Eye, EyeOff, Flame, Inbox, Keyboard, Lightbulb, Link2, Lock, Mail as MailGlyph, MailOpen, Menu, MessageCircle, Reply, Search, Share, Sparkles, SquarePen, Star, Trash2, Undo2, X, Zap } from 'lucide-react'
import { SPLITS, ZERO_LINE, type Exchange } from '../data/mail'
import { Window } from '../kit/window'
import { DEMO, SITE } from '../data/site'
import { LogoDisc } from '../os/icons'
import { launchApp, showCompany } from '../os/launch'
import { mail, mailAsks, mailLock, markDone, markUnread, openExchange, pickSplit, star, unlockMail, type MailSplit } from '../os/mail'
import { linkTo } from '../os/place'
import { useStore } from '../os/store'
import { track } from '../os/track'
import { account, askLogIn, isTeam, logIn } from '../os/account'
import { readable } from '../os/held'
import { CAN_POST, mailtoShrug, postToShrug, SHRUG_MAIL } from '../phone/apps/outbox'
import '../styles/desk/mail.css'
import { useThen } from '../os/era'
import { EraMailApp } from './EraMailApp'

// Mail (design/v1, "Mail", and Dom's notes after testing it): email exchanges, Niv's own and the Hall of Fame's
// (data/mail.ts: the Human Studio's forty-six, since 23 Dec), in a window that looks and is driven as Superhuman is. The emails cannot be changed and nothing is sent
// from here; what a visitor can do is what is theirs to do with them: mark one done (it goes to Done, in the
// bar), star it, mark it unread, share it (a link that opens it on this site), search, and compose (a new
// message to Shrug, in Messages). Those are kept in their browser (src/os/mail.ts).
//
// Every one of Superhuman's shortcuts is answered. The ones that move about, open, search and ask for the
// command palette do what they do there; so do the ones above; the ones that would send, snooze, label or
// delete say that nothing of the kind happens here. Mail is public, except the exchanges that are for someone
// logged in (data/mail.ts, `locked`; Dom, 27 Nov): to anyone else one of those is a row with a lock on it,
// who it was from and its subject and none of what it says, and opening it asks them to log in.
//
// The shortcuts are COMMANDS, below: each has its name, its keys as Superhuman has them, and what it does
// here. The sheet that ? opens lists them all; the command palette (Cmd K, or the lightning bolt) lists only
// what can be done.

/** The splits along the bar: All, Niv’s Emails and Hall of Fame, then Done, and Starred once anything is. */
type Split = MailSplit

/** What a command does here. A string is what a read-only one says instead of doing anything. */
type Does = 'next' | 'previous' | 'open' | 'back' | 'next-split' | 'previous-split' | 'top' | 'bottom' | 'inbox' | 'search' | 'command' | 'shortcuts' | 'reply' | 'led' | 'next-message' | 'previous-message' | 'expand' | 'zero' | 'undo' | 'done' | 'not-done' | 'star' | 'unread' | 'read' | 'share' | 'go-done' | 'go-starred' | 'compose' | { says: string }

interface Command {
  id: string
  name: string
  /** Its keys, as they are drawn: one string to a key. */
  keys: string[]
  /** What a press must be to be it (see `pressed`): any of these. A pair after G is written "g i". */
  when: string[]
  group: 'Move about' | 'In a conversation' | 'Yours to do' | 'Find and ask' | 'Not here'
  does: Does
}

const nothing = (done: string): Does => ({ says: `Not here. Nothing is ${done}.` })
const elsewhere: Does = { says: 'There is the inbox, Done and Starred here.' }

const COMMANDS: Command[] = [
  { id: 'zero', name: 'Achieve Inbox Zero', keys: ['⌘', '⇧', 'E'], when: ['mod+shift+e'], group: 'Find and ask', does: 'zero' },
  { id: 'inbox', name: 'Go to Inbox', keys: ['G', 'I'], when: ['g i'], group: 'Move about', does: 'inbox' },
  { id: 'reply', name: 'Reply to Shrug', keys: ['R'], when: ['r'], group: 'In a conversation', does: 'reply' },
  { id: 'led', name: 'Open what this led to', keys: ['O'], when: [], group: 'In a conversation', does: 'led' },
  { id: 'search', name: 'Search Mail', keys: ['/'], when: ['/'], group: 'Find and ask', does: 'search' },
  { id: 'shortcuts', name: 'Show keyboard shortcuts', keys: ['?'], when: ['?', 'mod+/'], group: 'Find and ask', does: 'shortcuts' },
  { id: 'command', name: 'Command', keys: ['⌘', 'K'], when: ['mod+k'], group: 'Find and ask', does: 'command' },
  { id: 'next', name: 'Next conversation', keys: ['J'], when: ['j', 'ArrowDown'], group: 'Move about', does: 'next' },
  { id: 'previous', name: 'Previous conversation', keys: ['K'], when: ['k', 'ArrowUp'], group: 'Move about', does: 'previous' },
  { id: 'open', name: 'Open conversation', keys: ['↵'], when: [], group: 'Move about', does: 'open' },
  { id: 'back', name: 'Back to inbox', keys: ['esc'], when: ['Escape'], group: 'Move about', does: 'back' },
  { id: 'next-split', name: 'Next split', keys: ['⇥'], when: ['Tab'], group: 'Move about', does: 'next-split' },
  { id: 'previous-split', name: 'Previous split', keys: ['⇧', '⇥'], when: ['shift+Tab'], group: 'Move about', does: 'previous-split' },
  { id: 'top', name: 'Go to top', keys: ['⌘', '↑'], when: ['mod+ArrowUp', 'Home'], group: 'Move about', does: 'top' },
  { id: 'bottom', name: 'Go to bottom', keys: ['⌘', '↓'], when: ['mod+ArrowDown', 'End'], group: 'Move about', does: 'bottom' },
  { id: 'next-message', name: 'Next message', keys: ['N'], when: ['n'], group: 'In a conversation', does: 'next-message' },
  { id: 'previous-message', name: 'Previous message', keys: ['P'], when: ['p'], group: 'In a conversation', does: 'previous-message' },
  { id: 'expand', name: 'Expand all messages', keys: ['⇧', 'O'], when: ['shift+o'], group: 'In a conversation', does: 'expand' },
  { id: 'reply-all', name: 'Reply to Shrug', keys: ['↵'], when: [], group: 'In a conversation', does: 'reply' },
  { id: 'undo', name: 'Undo', keys: ['Z'], when: ['z'], group: 'Find and ask', does: 'undo' },
  // ---- what a visitor can do with the exchanges: kept in their own browser
  { id: 'done', name: 'Mark Done', keys: ['E'], when: ['e'], group: 'Yours to do', does: 'done' },
  { id: 'not-done', name: 'Mark Not Done', keys: ['⇧', 'E'], when: ['shift+e'], group: 'Yours to do', does: 'not-done' },
  { id: 'star', name: 'Star', keys: ['S'], when: ['s'], group: 'Yours to do', does: 'star' },
  { id: 'unread', name: 'Mark Unread', keys: ['U'], when: ['u'], group: 'Yours to do', does: 'unread' },
  { id: 'read', name: 'Mark Read', keys: ['⇧', 'U'], when: ['shift+u'], group: 'Yours to do', does: 'read' },
  { id: 'share', name: 'Share Conversation', keys: ['⌘', 'S'], when: ['mod+s'], group: 'Yours to do', does: 'share' },
  { id: 'compose', name: 'Write to Shrug', keys: ['C'], when: ['c'], group: 'Yours to do', does: 'compose' },
  // (in a message being written, Command Return sends it; anywhere else there is nothing to send)
  { id: 'send', name: 'Send, in a new message', keys: ['⌘', '↵'], when: ['mod+Enter', 'mod+shift+Enter'], group: 'Yours to do', does: { says: 'Nothing is being written. C starts a message to Shrug.' } },
  { id: 'done-folder', name: 'Go to Done', keys: ['G', 'E'], when: ['g e'], group: 'Move about', does: 'go-done' },
  { id: 'starred', name: 'Go to Starred', keys: ['G', 'S'], when: ['g s'], group: 'Move about', does: 'go-starred' },
  // ---- what would send, file or delete mail: said, and not done
  { id: 'remind', name: 'Remind me', keys: ['H'], when: ['h'], group: 'Not here', does: nothing('snoozed') },
  { id: 'trash', name: 'Trash', keys: ['#'], when: ['#'], group: 'Not here', does: nothing('deleted') },
  { id: 'spam', name: 'Mark as spam', keys: ['!'], when: ['!'], group: 'Not here', does: nothing('marked as spam') },
  { id: 'label', name: 'Add or remove label', keys: ['L'], when: ['l'], group: 'Not here', does: nothing('labeled') },
  { id: 'unlabel', name: 'Remove label', keys: ['Y'], when: ['y'], group: 'Not here', does: nothing('unlabeled') },
  { id: 'move', name: 'Move', keys: ['V'], when: ['v'], group: 'Not here', does: nothing('moved') },
  { id: 'mute', name: 'Mute', keys: ['⇧', 'M'], when: ['shift+m'], group: 'Not here', does: nothing('muted') },
  { id: 'unsubscribe', name: 'Unsubscribe', keys: ['⌘', 'U'], when: ['mod+u'], group: 'Not here', does: nothing('unsubscribed from') },
  { id: 'select', name: 'Select conversation', keys: ['X'], when: ['x'], group: 'Not here', does: nothing('selected') },
  { id: 'select-more', name: 'Add to selection', keys: ['⇧', 'J'], when: ['shift+j', 'shift+k', 'shift+ArrowDown', 'shift+ArrowUp'], group: 'Not here', does: nothing('selected') },
  { id: 'forward', name: 'Forward', keys: ['F'], when: ['f'], group: 'Not here', does: nothing('forwarded') },
  { id: 'send-later', name: 'Send later', keys: ['⌘', '⇧', 'L'], when: ['mod+shift+l'], group: 'Not here', does: nothing('scheduled') },
  { id: 'snippet', name: 'Use snippet', keys: [';'], when: [';', 'mod+;'], group: 'Not here', does: nothing('written') },
  { id: 'intro', name: 'Instant intro', keys: ['⌘', '⇧', 'I'], when: ['mod+shift+i'], group: 'Not here', does: nothing('sent') },
  { id: 'redo', name: 'Redo', keys: ['⇧', 'Z'], when: ['shift+z'], group: 'Not here', does: nothing('redone') },
  { id: 'drafts', name: 'Go to Drafts', keys: ['G', 'D'], when: ['g d'], group: 'Not here', does: elsewhere },
  { id: 'sent', name: 'Go to Sent', keys: ['G', 'T'], when: ['g t'], group: 'Not here', does: elsewhere },
  { id: 'reminders', name: 'Go to Reminders', keys: ['G', 'H'], when: ['g h'], group: 'Not here', does: elsewhere },
  { id: 'all-mail', name: 'Go to All Mail', keys: ['G', 'A'], when: ['g a'], group: 'Not here', does: elsewhere },
  { id: 'trash-folder', name: 'Go to Trash', keys: ['G', '#'], when: ['g #'], group: 'Not here', does: elsewhere },
  { id: 'spam-folder', name: 'Go to Spam', keys: ['G', '!'], when: ['g !'], group: 'Not here', does: elsewhere },
  { id: 'label-folder', name: 'Go to label', keys: ['G', 'L'], when: ['g l'], group: 'Not here', does: elsewhere },
]

/** What the palette opens on: the five things there are to do (Dom's list). */
const FIRST = ['done', 'star', 'unread', 'search', 'compose']

/** `?mail=open` in the demo's address: none is locked, so that what the inbox itself does can be
 *  gone through by someone not logged in (tests/checks/mail.cjs). The site with real accounts takes no notice. */
const ALL_OPEN = DEMO && typeof window !== 'undefined' && /[?&]mail=open\b/.test(window.location.search)
const GROUPS: Command['group'][] = ['Move about', 'In a conversation', 'Yours to do', 'Find and ask', 'Not here']

/** A press, as COMMANDS write one: "j", "shift+o", "mod+k", "Escape". (Shift is said for a letter and a named
 * key; a sign that needs it to be typed, as ? and # do, is the sign alone.) */
function pressed(e: KeyboardEvent | globalThis.KeyboardEvent) {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
  const parts: string[] = []
  if (e.metaKey || e.ctrlKey) parts.push('mod')
  if (e.shiftKey && (/^[a-z]$/.test(key) || key.length > 1)) parts.push('shift')
  parts.push(key)
  return parts.join('+')
}

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short' })
const MONTH_LONG = new Intl.DateTimeFormat('en-US', { month: 'long' })
const noon = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`)
/** A day as Superhuman's list writes one on a Mac set to the United States, month first: NOV 18. */
const dayOf = (date: string) => `${MONTH.format(noon(date)).toUpperCase()} ${noon(date).getDate()}`
/** A day with its year, where it is not this year's: SEP 22, 2007. What an email in a conversation is dated by,
 * where it does not say when in its own words. */
const dayAndYear = (date: string, now = new Date()) => (noon(date).getFullYear() === now.getFullYear() ? dayOf(date) : `${dayOf(date)}, ${noon(date).getFullYear()}`)
/** The day on an exchange's row. Its year is the heading it is under (groupOf), so the row has the day alone:
 * SEP 22; and the month alone, where no more is known of it (data/mail.ts, `when`: "Feb 2022" is FEB). */
const rowDay = (x: Exchange) => (x.when ? x.when.replace(/,? \d{4}$/, '').toUpperCase() : dayOf(x.date))
/** When an email was sent, as a conversation heads it: in its own words where it has them (which may be none: then
 * nothing is said), or its day. */
const sentOf = (email: Exchange['emails'][number]) => email.when ?? dayAndYear(email.at)
/** The heading a day's exchanges are listed under: the last week, the rest of this month, then a month at a time;
 * and a year at a time for the years before this one (the Hall of Fame's go back to 1985). */
function groupOf(date: string, now = new Date()): string {
  const day = noon(date)
  const ago = (now.getTime() - day.getTime()) / 86_400_000
  if (ago >= 0 && ago < 8) return 'Last 7 days'
  if (day.getFullYear() === now.getFullYear() && day.getMonth() === now.getMonth()) return 'Earlier this month'
  return day.getFullYear() === now.getFullYear() ? MONTH_LONG.format(day) : String(day.getFullYear())
}
/** What a search looks through, of an exchange that is theirs to read: who was in it, what it is about, and every word of it. */
const wordsOf = (x: Exchange) => [x.first, x.ledTo ?? '', ...x.people.map((person) => person.name), ...x.emails.flatMap((email) => [email.from, email.to, ...email.body])]

/** Names in a row, as a sentence has them: "Greg Brockman and Ilya Sutskever". */
const LIST = new Intl.ListFormat('en-US', { style: 'long', type: 'conjunction' })

const K = ({ children }: { children: ReactNode }) => <kbd className="k">{children}</kbd>
const Keys = ({ keys }: { keys: string[] }) => (
  <span className="ml-keys">
    {keys.map((key, i) => (
      <K key={i}>{key}</K>
    ))}
  </span>
)

const ICON: Partial<Record<string, ReactNode>> = {
  zero: <Sparkles size={16} strokeWidth={1.9} aria-hidden />,
  inbox: <Inbox size={16} strokeWidth={1.9} aria-hidden />,
  reply: <MessageCircle size={16} strokeWidth={1.9} aria-hidden />,
  led: <CornerDownLeft size={16} strokeWidth={1.9} aria-hidden />,
  search: <Search size={16} strokeWidth={1.9} aria-hidden />,
  shortcuts: <Keyboard size={16} strokeWidth={1.9} aria-hidden />,
  undo: <Undo2 size={16} strokeWidth={1.9} aria-hidden />,
  done: <Check size={16} strokeWidth={1.9} aria-hidden />,
  'not-done': <Inbox size={16} strokeWidth={1.9} aria-hidden />,
  star: <Star size={16} strokeWidth={1.9} aria-hidden />,
  unread: <MailGlyph size={16} strokeWidth={1.9} aria-hidden />,
  read: <MailOpen size={16} strokeWidth={1.9} aria-hidden />,
  compose: <SquarePen size={16} strokeWidth={1.9} aria-hidden />,
  share: <Share size={16} strokeWidth={1.9} aria-hidden />,
}

export function MailApp() {
  const then = useThen()
  // Nothing of Mail is shown until its password is given (os/mail.ts, the lock), whichever way it was opened;
  // unless the team has said in Settings that Mail asks for none
  const open = useStore(mailLock, (s) => s.open)
  const asks = useStore(mailAsks, (on) => on)
  if (!open && asks) return <MailLocked />
  // (in 2002, Change Era, it is drawn as that year would have had it)
  return then ? <EraMailApp /> : <MailToday />
}

/** Mail, locked (Dom, 2 Dec: "Superhuman app should be password protected"): one quiet page in its window in
 * place of the inbox. A lock, what this is, the password's field (its letters hidden, and the eye at its end to
 * show them), and Unlock; Return unlocks too. A wrong one says so in one line, and the field is emptied with the
 * keyboard still in it: no count of tries, and no hint. The right one shows Mail where the way in was going (the
 * inbox, or the conversation an address named, which is kept outside the window: os/mail.ts). */
function MailLocked() {
  const [typed, setTyped] = useState('')
  const [shown, setShown] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  // The field has the keyboard as the window is opened, and only while Mail is the window in front: a reload draws every
  // window that was open, and one that took the keyboard from behind would come to the front with it. Brought forward
  // later, it is given the keyboard as any window is (os/WindowFrame.tsx, by the field's data-autofocus)
  useEffect(() => {
    if (field.current?.closest('.wf')?.hasAttribute('data-active')) field.current.focus()
  }, [])
  const unlock = async () => {
    if (busy || !typed) return
    setBusy(true)
    const right = await unlockMail(typed)
    if (right) return
    setBusy(false)
    setWrong(true)
    setTyped('')
    field.current?.focus()
  }
  return (
    <Window className="app mailwin mailwin--locked" lightsSize="large" lead={<div className="mlbar"><span className="mlbar__pill"><i aria-hidden />Mail</span></div>} body={{ className: 'mailwin__body' }}>
      <form className="ml-gate" noValidate onSubmit={(e) => (e.preventDefault(), void unlock())}>
        <Lock className="ml-gate__mark" size={30} strokeWidth={1.6} aria-hidden />
        <h1>Mail is locked</h1>
        <label className="ml-gate__field" data-bad={wrong || undefined}>
          <span className="sr-only">Password</span>
          <input ref={field} data-autofocus type={shown ? 'text' : 'password'} value={typed} placeholder="Password" autoComplete="current-password" spellCheck={false} autoCapitalize="none" aria-invalid={wrong || undefined} aria-describedby={wrong ? 'ml-gate-said' : undefined} onChange={(e) => (setTyped(e.target.value), setWrong(false))} />
          <button type="button" className="ml-gate__eye" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => (setShown((on) => !on), field.current?.focus())}>
            {shown ? <EyeOff size={15} strokeWidth={1.8} aria-hidden /> : <Eye size={15} strokeWidth={1.8} aria-hidden />}
          </button>
        </label>
        <button type="submit" className="ml-gate__go" disabled={!typed || busy}>
          Unlock
        </button>
        <p className="ml-gate__said" id="ml-gate-said" role="alert">
          {wrong ? 'That password isn’t right.' : ''}
        </p>
      </form>
    </Window>
  )
}

function MailToday() {
  const root = useRef<HTMLDivElement>(null)
  // (which split the list is on is kept where the desk can reach it: the address names Niv’s Emails or Hall of Fame)
  const split = useStore(mail, (s) => s.split)
  const setSplit = pickSplit
  const [query, setQuery] = useState<string | null>(null)
  const [at, setAt] = useState(0)
  // Which conversation is open, and what has been done with the exchanges, are kept where the desk can reach
  // them (src/os/mail.ts): the address says which is open, and a link that names one opens it
  const { open, done, starred, unread } = useStore(mail, (s) => s)
  const setOpen = openExchange
  const [over, setOver] = useState<'command' | 'shortcuts' | null>(null)
  const [zero, setZero] = useState(false)
  /** A new message to Shrug, being written here: what it has in it so far. It is kept while it is put by (Escape, the way back), and gone once it is sent or discarded. */
  const [letter, setLetter] = useState<Letter>(keptLetter)
  const [composing, setComposing] = useState(false)
  /** The subject a reply was given by the conversation it answers: one the visitor has not written over. */
  const given = useRef<string | null>(null)
  useEffect(() => {
    try {
      if (letter.from || letter.subject || letter.text) window.sessionStorage.setItem(LETTER, JSON.stringify(letter))
      else window.sessionStorage.removeItem(LETTER)
    } catch {
      // No storage: it is kept for as long as the window is
    }
  }, [letter])
  /** In a conversation: the message the keyboard is on, and the ones that are open (the rest are a line each). */
  const [message, setMessage] = useState(0)
  const [unfolded, setUnfolded] = useState<number[]>([])
  /** The last thing marked done, which Z brings back. */
  const undone = useRef<string | null>(null)
  const [lit, setLit] = useState(false)
  const [said, setSaid] = useState<{ text: string; n: number } | null>(null)
  /** The hint under a search opened with the pointer: there is a key for it. */
  const [hint, setHint] = useState(false)
  const [tip, setTip] = useState(true)
  const g = useRef(0)
  /** Whether it was the pointer that last moved the row it is on (and where the pointer is), not the keyboard. */
  const swept = useRef(false)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  /** The row the pane is about while the pointer crosses the list: the last one it rested on. */
  const [rested, setRested] = useState<string | null>(null)

  const q = (query ?? '').trim().toLowerCase()
  /** Which split an exchange is under: Done once it is marked done (it has left the inbox), Starred if it is starred, or its own. */
  const under = (x: Exchange, id: Split) => (id === 'done' ? done.includes(x.id) : id === 'starred' ? starred.includes(x.id) : !done.includes(x.id) && (id === 'all' || x.shelf === id))
  // An exchange can be for someone logged in (data/mail.ts, `locked`). To anyone else one of those is a
  // row with a lock on it: who it was from and its subject, and none of what it says. Opened, it asks them to
  // log in, and is there to read once they have.
  const member = useStore(account, (s) => s.status === 'member')
  // (on the live site, an exchange that is still a placeholder is Shrug's team's alone to see: os/held.ts)
  const team = useStore(account, isTeam)
  const exchanges = useMemo(() => readable(team), [team])
  /** What a search is offered before anything is typed: the tags most of the exchanges carry, and the people most
   * of them are with. They are read from the exchanges themselves, so they are never words that find nothing. */
  const tips = useMemo(() => {
    const most = (values: string[]) => [...new Set(values)].map((value) => [value, values.filter((other) => other === value).length] as const).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([value]) => value)
    const led = most(exchanges.flatMap((x) => (x.led ? [x.led] : [])))
    const topics = most(exchanges.flatMap((x) => (!x.led && x.topic ? [x.topic] : [])))
    const people = most(exchanges.flatMap((x) => x.people.map((person) => person.name)))
    return [
      ...led.map((tag) => [tag.toLowerCase(), `led to ${/^[aeiou]/i.test(tag) ? 'an' : 'a'} ${tag.toLowerCase()}`] as const),
      ...topics.map((tag) => [tag.toLowerCase(), `tagged ${tag.toLowerCase()}`] as const),
      ...people.map((name) => [name.toLowerCase(), `with ${name}`] as const),
    ].slice(0, 8)
  }, [exchanges])
  const shut = (x: Exchange) => !!x.locked && !member && !ALL_OPEN
  const rows = useMemo(
    // (a search looks through every exchange, wherever it is, and every word of it; and through no more of a locked one than its row shows)
    () => exchanges.filter((x) => (q ? [x.from, x.subject, x.led ?? '', x.topic ?? '', ...(shut(x) ? [] : wordsOf(x))].some((text) => text.toLowerCase().includes(q)) : under(x, split))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [split, q, done, starred, member, exchanges],
  )
  const cursor = Math.min(at, Math.max(0, rows.length - 1))
  const opened = open ? (exchanges.find((x) => x.id === open) ?? null) : null
  /** The conversation that is open to read; and the one that is asked for and is not theirs to read until they log in. */
  const thread = opened && !shut(opened) ? opened : null
  const kept = opened && shut(opened) ? opened : null
  const count = (id: Split) => exchanges.filter((x) => under(x, id)).length
  /** The splits along the bar: the inbox's, and Starred once something is starred. Done is not among them: it
   * is somewhere G then E goes (and the command palette's Go to Done), as it is in Superhuman, and while it is
   * where this is the bar says so in the splits' place. */
  const splits: { id: Split; label: string }[] = [...SPLITS, ...(starred.length || split === 'starred' ? [{ id: 'starred' as const, label: 'Starred' }] : [])]
  // (the last of Done brought back to the inbox: Done is no longer a place to be)
  useEffect(() => {
    if (split === 'done' && !done.length) setSplit('all')
  }, [split, done.length])

  const say = (text: string) => setSaid((s) => ({ text, n: (s?.n ?? 0) + 1 }))
  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(null), 2600)
    return () => clearTimeout(timer)
  }, [said])
  // The keyboard is the window's own whenever nothing in it is being typed into. (Not while Log In is let down,
  // as it is by a locked exchange being opened: the sheet's field has the keyboard then, to be typed into)
  const back = () => root.current?.focus()
  useEffect(() => {
    if (!over && query === null && !composing && !logIn.get().open) back()
  }, [over, query, open, zero, unfolded, composing])
  // The row the keyboard is on is kept in sight. (One the pointer brought it to is in sight already, and a
  // list that moved under the pointer would put a different row under it.)
  useEffect(() => {
    if (swept.current) return
    root.current?.querySelector('.ml-row.on')?.scrollIntoView({ block: 'nearest' })
  }, [cursor, split, q, open])
  // The pane at the right is about the row it is on. Under the keyboard that is at once; under a pointer
  // crossing the list it is the row the pointer comes to rest on, so that the pane is not a different person
  // for every row on the way.
  const onRow = rows[cursor]?.id ?? null
  useEffect(() => {
    if (!swept.current) return setRested(onRow)
    const timer = setTimeout(() => setRested(onRow), 90)
    return () => clearTimeout(timer)
  }, [onRow])
  // And so is the split that is picked, where there are more splits than the bar is wide
  useEffect(() => {
    root.current?.querySelector('.ml-tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [split, done.length, starred.length])

  /** Opens a conversation. One that is locked to them is asked for: Log In is let down, and it opens when they are in. */
  const show = (x: Exchange) => {
    setOpen(x.id)
    if (shut(x)) askLogIn('mail')
  }
  // A conversation opens on its newest email: the earlier ones are a line each until they are asked for.
  // (Whatever opened it: a row, a key, or a link that named it)
  useEffect(() => {
    if (!thread) return
    setUnfolded([thread.emails.length - 1])
    setMessage(thread.emails.length - 1)
    setLit(false)
    setZero(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  /** What a command acts on: the conversation that is open, or the row the keyboard is on. */
  const target = () => thread ?? rows[cursor] ?? null
  const stepThread = (by: number) => {
    // (the one that is open may have left the list, marked done from inside it: the row that took its place
    // is then the next one, and the row before that the previous)
    const now = rows.findIndex((x) => x.id === open)
    const from = now >= 0 ? now : by > 0 ? cursor - 1 : cursor
    const to = rows[Math.max(0, Math.min(rows.length - 1, from + by))]
    if (to) show(to), setAt(Math.max(0, rows.indexOf(to)))
  }

  const run = (does: Does) => {
    if (typeof does !== 'string') return say(does.says)
    if (zero && ['done', 'not-done', 'star', 'unread', 'read', 'share', 'led', 'open', 'next', 'previous', 'next-message', 'previous-message', 'expand'].includes(does)) return say('Nothing is selected. Z brings the inbox back.')
    switch (does) {
      case 'next':
        return thread ? stepThread(1) : setAt(Math.min(rows.length - 1, cursor + 1))
      case 'previous':
        return thread ? stepThread(-1) : setAt(Math.max(0, cursor - 1))
      case 'open':
        return void (!thread && rows[cursor] && show(rows[cursor]!))
      case 'back':
        if (zero) return setZero(false)
        if (thread || kept) return setOpen(null)
        if (query !== null) return setQuery(null)
        return
      case 'next-split':
      case 'previous-split': {
        const now = splits.findIndex((s) => s.id === split)
        setSplit(splits[(now + (does === 'next-split' ? 1 : -1) + splits.length) % splits.length]!.id)
        setOpen(null)
        return setAt(0)
      }
      case 'go-done':
      case 'go-starred':
        // (Done is somewhere to go once something has been marked done)
        if (does === 'go-done' && !done.length) return say('Nothing is marked done yet.')
        setZero(false)
        setOpen(null)
        setQuery(null)
        setSplit(does === 'go-done' ? 'done' : 'starred')
        return setAt(0)
      case 'done':
      case 'not-done': {
        const x = target()
        if (!x) return
        const on = does === 'done'
        if (on === done.includes(x.id)) return say(on ? 'It is in Done already.' : 'It is in the inbox already.')
        markDone(x.id, on)
        undone.current = on ? x.id : null
        // Done with from inside it, the next conversation is what is read next, as in Superhuman: the one that
        // was under it in the list or, from the last of them, the one over it. Only with none left is it the list.
        if (thread) {
          const now = rows.findIndex((r) => r.id === x.id)
          const next = now < 0 ? null : (rows[now + 1] ?? rows[now - 1] ?? null)
          // (it leaves the list it was in, unless that list is a search's or Starred, which keep what is done)
          const leaves = !q && split !== 'starred'
          if (next) show(next), setAt(Math.max(0, rows.indexOf(next) - (leaves && rows.indexOf(next) > now ? 1 : 0)))
          else setOpen(null)
        }
        return say(on ? 'Marked Done. Z brings it back.' : 'Moved back to the inbox.')
      }
      case 'star': {
        const x = target()
        if (!x) return
        const on = !starred.includes(x.id)
        star(x.id, on)
        return say(on ? 'Starred.' : 'Star removed.')
      }
      case 'unread':
      case 'read': {
        const x = target()
        if (!x) return
        markUnread(x.id, does === 'unread')
        // (unread, it is back in the list as it was before it was opened)
        if (does === 'unread' && thread) setOpen(null)
        return say(does === 'unread' ? 'Marked Unread.' : 'Marked Read.')
      }
      case 'share': {
        const x = target()
        if (!x) return
        // A link to this conversation on this site: whoever opens it lands in Mail, on it
        const link = linkTo({ app: 'mail', at: x.id })
        const copied = () => say('Link copied. It opens this conversation here.')
        if (navigator.clipboard?.writeText) return void navigator.clipboard.writeText(link).then(copied, () => say(link))
        return say(link)
      }
      case 'top':
        return thread ? setMessage(0) : setAt(0)
      case 'bottom':
        return thread ? setMessage(thread.emails.length - 1) : setAt(rows.length - 1)
      case 'inbox':
        setZero(false)
        setOpen(null)
        setQuery(null)
        setSplit('all')
        return setAt(0)
      case 'search':
        setZero(false)
        setOpen(null)
        // (already searching, with the keyboard in what was found: back to the field)
        if (query !== null) return root.current?.querySelector<HTMLInputElement>('.ml-search input')?.focus()
        return setQuery('')
      case 'command':
        return setOver('command')
      case 'shortcuts':
        return setOver('shortcuts')
      case 'reply':
      case 'compose': {
        // A new message, written here, to Shrug: a reply to a conversation takes its subject
        // (a subject the visitor has written themselves is left as they wrote it)
        const re = does === 'reply' && thread ? (/^re:/i.test(thread.subject) ? thread.subject : `Re: ${thread.subject}`) : null
        if (re && (!letter.subject.trim() || letter.subject === given.current)) setLetter((was) => ({ ...was, subject: re })), (given.current = re)
        setZero(false)
        return setComposing(true)
      }
      case 'led': {
        const x = thread ?? rows[cursor]
        if (!x) return
        if (!thread) show(x)
        // (an email of the Hall of Fame's led to nothing here: where it was made public is under its subject)
        if (!x.led) return
        // Where the desktop has what it led to, that opens: the company in the Portfolio, or the store
        if (x.opens && 'company' in x.opens) return showCompany(x.opens.company)
        if (x.opens) return launchApp('store')
        return setLit(true)
      }
      case 'next-message':
      case 'previous-message': {
        if (!thread) return
        const to = Math.max(0, Math.min(thread.emails.length - 1, message + (does === 'next-message' ? 1 : -1)))
        setMessage(to)
        return setUnfolded((u) => (u.includes(to) ? u : [...u, to]))
      }
      case 'expand':
        return void (thread && setUnfolded(thread.emails.map((_, i) => i)))
      case 'zero':
        setOpen(null)
        setQuery(null)
        return setZero(true)
      case 'undo':
        if (zero) return setZero(false)
        if (undone.current) {
          markDone(undone.current, false)
          undone.current = null
          return say('Moved back to the inbox.')
        }
        return say('Nothing to undo.')
    }
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    // What is typed into a field is the field's, a sheet over the window answers its own keys, and so does a message being written
    if (over || composing || (e.target as HTMLElement).closest('input, textarea')) return
    if (e.altKey) return
    const press = pressed(e)
    // G, and then where to go
    if (g.current && Date.now() - g.current < 1500 && !e.metaKey && !e.ctrlKey && e.key.length === 1) {
      g.current = 0
      const pair = COMMANDS.find((c) => c.when.includes(`g ${press}`))
      e.preventDefault()
      return pair ? run(pair.does) : undefined
    }
    if (press === 'g') {
      g.current = Date.now()
      return e.preventDefault()
    }
    // Return and O say different things in the inbox and in a conversation
    let does: Does | undefined
    if (press === 'Enter' || press === 'o') does = zero ? undefined : thread ? (press === 'o' ? 'led' : 'reply') : 'open'
    else {
      does = COMMANDS.find((c) => c.when.includes(press))?.does
      // At Inbox Zero there is nothing to move through or act on: what answers is what leaves it, finds, or asks
      if (zero && !(typeof does === 'string' && ['undo', 'back', 'inbox', 'search', 'command', 'shortcuts', 'reply', 'compose'].includes(does))) does = undefined
    }
    if (!does) return
    e.preventDefault()
    e.stopPropagation()
    // (the keyboard has the list now: the row the pointer happens to be lying on is not lit for it)
    swept.current = false
    root.current?.setAttribute('data-keys', '')
    run(does)
  }
  /** The pointer has moved: the list is its own again, and the row under it is the row it is on. */
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return
    pointer.current = { x: e.clientX, y: e.clientY }
    root.current?.removeAttribute('data-keys')
  }
  /** The row under the pointer becomes the row it is on. */
  const sweepTo = (i: number) => {
    swept.current = true
    if (i !== cursor) setAt(i)
  }
  /** The list has been scrolled under a pointer that is lying still: the row now under it is the row it is on. */
  const onListScroll = () => {
    const where = pointer.current
    if (!where || !swept.current) return
    const row = document.elementFromPoint(where.x, where.y)?.closest<HTMLElement>('.ml-row')
    const i = row?.parentElement ? [...row.parentElement.querySelectorAll('.ml-row')].indexOf(row) : -1
    if (i >= 0) sweepTo(i)
  }

  // A message the keyboard has moved to is opened out, and brought into sight
  useEffect(() => {
    if (!thread) return
    root.current?.querySelector(`[data-email="${message}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [message, thread])

  const splitName = split === 'done' ? 'Done' : (splits.find((s) => s.id === split)?.label ?? 'All')
  /** Who the pane at the right is about: whoever the conversation open, or the row it is on, is from. */
  const about = thread ?? (swept.current ? rows.find((x) => x.id === rested) : undefined) ?? rows[cursor] ?? null
  // (who its row names may be more than one person: "Palmer Luckey, Casey Neistat")
  const aboutFrom = about ? about.from.split(/,\s*/) : []
  const aboutOf = about?.people.find((person) => aboutFrom.includes(person.name) && person.of)?.of ?? ''
  const aboutWith = about ? about.people.filter((person) => !aboutFrom.includes(person.name)).map((person) => person.name) : []

  // The title bar: one long pill, as a browser's tab would be, saying where this is
  const bar = (
    <div className="mlbar" data-zero={zero || undefined}>
      <span className="mlbar__pill">
        <i aria-hidden />
        {composing ? 'New Message' : query !== null ? 'Search' : `${splitName} (${count(split)})`} - Mail
      </span>
      <span className="mlbar__plus" aria-hidden>
        +
      </span>
    </div>
  )

  const tabs =
    split === 'done' ? (
      // Done is not one of the splits: gone to (G then E), the bar says that this is Done, and has the way back
      <div className="ml-tabs ml-tabs--place">
        <button type="button" className="ml-tabs__back" aria-label="Back to the inbox" data-tip="Inbox" data-keys="G I" onClick={() => (run('inbox'), back())}>
          <ArrowLeft size={14} strokeWidth={1.8} aria-hidden />
        </button>
        <h2 className="on">
          Done
          <span className="sr-only">, </span>
          <small>{count('done')}</small>
        </h2>
      </div>
    ) : (
    <div className="ml-tabs" role="tablist" aria-label="Splits">
      {splits.map((s) => (
        <button key={s.id} type="button" role="tab" aria-selected={split === s.id} className={split === s.id ? 'on' : undefined} onClick={() => (setSplit(s.id), setOpen(null), setZero(false), setAt(0), back())}>
          {/* (the count sits close against its split's name, as Superhuman sets it; read aloud, a comma is between them) */}
          {s.label}
          <span className="sr-only">, </span>
          <small>{count(s.id)}</small>
        </button>
      ))}
    </div>
  )
  const tools = (
    <span className="ml-tools">
      <button type="button" aria-label="New message to Shrug" onClick={() => run('compose')}>
        <SquarePen size={15} strokeWidth={1.7} aria-hidden />
      </button>
      <button type="button" aria-label="Search Mail" onClick={() => (setHint(true), run('search'))}>
        <Search size={15} strokeWidth={1.7} aria-hidden />
      </button>
    </span>
  )

  /** The list: each exchange a line, under the heading its day falls under. */
  const list = (found: Exchange[]) => {
    let under = ''
    return (
      <ol className="ml-list" tabIndex={0} role="listbox" onScroll={onListScroll} aria-label={`${splitName}: ${found.length === 1 ? 'one exchange' : `${found.length} exchanges`}`} aria-activedescendant={found[cursor] ? `mail-${found[cursor]!.id}` : undefined}>
        {found.map((x, i) => {
          const group = groupOf(x.date)
          const head = group !== under
          under = group
          return (
            <li
              key={x.id}
              id={`mail-${x.id}`}
              role="option"
              aria-selected={i === cursor}
              className={`ml-row${i === cursor ? ' on' : ''}${unread.includes(x.id) ? ' unread' : ''}${shut(x) ? ' locked' : ''}`}
              data-group={head ? group : undefined}
              // (a year over the first of the list is said, as the ones under it are: its rows give the day alone)
              data-year={head && /^\d{4}$/.test(group) ? '' : undefined}
              onPointerMove={(e) => e.pointerType === 'mouse' && sweepTo(i)}
              onClick={() => (setAt(i), show(x))}
            >
              <b>
                {unread.includes(x.id) && <i className="ml-dot" aria-label="Unread" role="img" />}
                {x.from}
              </b>
              <span className="s">
                {starred.includes(x.id) && <Star className="ml-star" size={12} strokeWidth={0} fill="currentColor" aria-label="Starred" role="img" />}
                {x.led ? <span className={`ml-chip ${x.led.toLowerCase()}`}>{x.led.toLowerCase()}</span> : x.topic && <span className="ml-chip topic">{x.topic.toLowerCase()}</span>}
                <em>
                  {shut(x) && <Lock className="ml-lock" size={11} strokeWidth={2.4} aria-label="Locked" role="img" />}
                  {x.subject}
                </em>
                {shut(x) ? 'Log in to read' : x.first}
              </span>
              {i === cursor ? (
                // (what there is to do with the row it is on, as Superhuman sets it there: done, and the command palette.
                // The keys are E and Command K; these are the pointer's way to the same)
                <span className="ml-acts" aria-hidden>
                  <span data-tip={done.includes(x.id) ? 'Mark Not Done' : 'Mark Done'} data-keys={done.includes(x.id) ? '⇧ E' : 'E'} onClick={(e) => (e.stopPropagation(), setAt(i), markDone(x.id, !done.includes(x.id)), (undone.current = done.includes(x.id) ? null : x.id), say(done.includes(x.id) ? 'Moved back to the inbox.' : 'Marked Done. Z brings it back.'))}>
                    <Check size={15} strokeWidth={1.7} />
                  </span>
                  <span data-tip="Mail Command" data-keys="⌘ K" onClick={(e) => (e.stopPropagation(), setAt(i), setOver('command'))}>
                    <Zap size={14} strokeWidth={1.7} />
                  </span>
                </span>
              ) : (
                <span className="d">{rowDay(x)}</span>
              )}
            </li>
          )
        })}
      </ol>
    )
  }

  /** The pane at the right: who it is from, what else they wrote about, and where it led. */
  const pane = (
    <aside className="ml-pane" aria-label={composing ? `About ${SITE.name}` : query !== null && !thread ? 'Search tips' : 'About the sender'}>
      {composing ? (
        // A new message has one recipient, and the pane is about them, as Superhuman's is about whoever a
        // message is to: Shrug, its address, what it is in its own line, and the one-pager
        <>
          <h2>{SITE.name}</h2>
          <div className="ml-who">
            <span className="ml-face ml-face--shrug" aria-hidden>
              <LogoDisc size="100%" />
            </span>
            <span>
              <b>{SHRUG_MAIL}</b>
              <small>{SITE.line}</small>
            </span>
          </div>
          <p className="ml-link">
            <Link2 size={13} strokeWidth={1.7} aria-hidden />
            <a href={SITE.onePager} target="_blank" rel="noopener noreferrer">
              One-pager<span className="sr-only">, opens in a new tab</span>
            </a>
          </p>
        </>
      ) : query !== null && !thread ? (
        <>
          <h2>Tips</h2>
          <dl className="ml-tips">
            {tips.map(([term, means]) => (
              <div key={term}>
                <dt>
                  <button type="button" onClick={() => (setQuery(term), setAt(0))}>
                    {term}
                  </button>
                </dt>
                <dd>{means}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : about ? (
        <>
          <h2>{about.from}</h2>
          <div className="ml-who">
            <span className="ml-face" aria-hidden>
              <svg viewBox="0 0 50 50">
                <circle cx="25" cy="19" r="9" />
                <path d="M7 50c0-12 8-19 18-19s18 7 18 19z" />
              </svg>
            </span>
            <span>
              {/* (where the people it is from are from, if that is said; and who else was in it, if anyone) */}
              {aboutOf && <b>{aboutOf}</b>}
              {aboutWith.length > 0 && <small>With {LIST.format(aboutWith)}</small>}
            </span>
          </div>
          {about.led && (
            <div className="ml-refer">
              <button type="button" className="ml-outline" onClick={() => run('led')}>
                {about.led}
              </button>
              <span>What it led to</span>
            </div>
          )}
          <h3>
            <MailGlyph size={13} strokeWidth={1.7} aria-hidden />
            Mail
          </h3>
          <ul className="ml-more">
            {/* (more of its kind: of what it led to, or of its tag first, then the rest of its split) */}
            {exchanges
              .filter((x) => x.shelf === about.shelf && (about.led ? x.led === about.led : true) && x.id !== about.id)
              .sort((a, b) => Number(!!about.topic && b.topic === about.topic) - Number(!!about.topic && a.topic === about.topic))
              .slice(0, 4)
              .map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => (setQuery(null), setSplit('all'), setAt(exchanges.indexOf(x)), show(x))}>{x.subject}</button>
                </li>
              ))}
          </ul>
          {about.people[1]?.of && (
            <p className="ml-link">
              <Link2 size={13} strokeWidth={1.7} aria-hidden />
              <b>{about.people[1].of}</b>
            </p>
          )}
        </>
      ) : (
        <h2>Mail</h2>
      )}
      <div className="ml-end">
        {tip && (
          <div className="ml-tip">
            <Lightbulb size={13} strokeWidth={1.8} aria-hidden />
            <button type="button" onClick={() => setOver('shortcuts')}>
              Learn every shortcut
            </button>
            <button type="button" aria-label="Put this away" onClick={() => setTip(false)}>
              <X size={14} strokeWidth={1.7} aria-hidden />
            </button>
          </div>
        )}
        <p className="ml-readonly">
          <span>
            <K>C</K> writes to Shrug
          </span>
          <button type="button" aria-label="Keyboard shortcuts" onClick={() => setOver('shortcuts')}>
            <CircleHelp size={14} strokeWidth={1.7} aria-hidden />
          </button>
        </p>
      </div>
    </aside>
  )

  return (
    <Window className={`app mailwin${zero ? ' zero' : ''}`} lightsSize="large" lead={bar} body={{ className: 'mailwin__body' }}>
      <div ref={root} className="ml" data-zero={zero || undefined} data-autofocus tabIndex={0} role="application" aria-label="Mail: Niv’s emails and the Hall of Fame. Press ? for its keys." onKeyDown={onKey} onPointerMove={onPointer}>
        {zero && <img className="ml-photo" src="/wallpapers/lagoon.webp" alt="" />}
        {zero ? (
          <div className="ml-main ml-zero">
            <header className="ml-top">
              <span className="ml-menu" aria-hidden>
                <Menu size={15} strokeWidth={1.7} />
              </span>
              {tabs}
              {tools}
            </header>
            <p className="ml-hit">
              <b>
                You’ve hit Inbox Zero! <Flame size={13} strokeWidth={1.8} aria-hidden />
              </b>
              {ZERO_LINE && (
                <span>
                  “{ZERO_LINE.words.replace(/^[“"]|[”"]$/g, '')}” {ZERO_LINE.by}
                </span>
              )}
              <button type="button" onClick={() => setZero(false)}>
                Press <K>Z</K> to bring them back
              </button>
            </p>
          </div>
        ) : composing ? (
          <Compose
            letter={letter}
            onChange={setLetter}
            onPutBy={() => (setComposing(false), back())}
            onDiscard={() => (setLetter(BLANK), setComposing(false), back())}
            onSent={(how) => {
              setLetter(BLANK)
              setComposing(false)
              say(how === 'demo' ? 'Message sent. (Demo: nothing was sent.)' : 'Message sent.')
              back()
            }}
          />
        ) : kept ? (
          // One that is for someone logged in, asked for by someone who is not: what it is, and the way in
          <div className="ml-main ml-thread ml-shut" role="group" aria-label={`${kept.subject}: locked`}>
            <button type="button" className="ml-back" aria-label="Back to inbox" onClick={() => setOpen(null)}>
              <ArrowLeft size={15} strokeWidth={1.7} aria-hidden />
            </button>
            <div className="ml-shut__in">
              <Lock size={30} strokeWidth={1.6} aria-hidden />
              <h1>{kept.subject}</h1>
              <p>From {kept.from}. This one is for people who are logged in.</p>
              <button type="button" className="ml-shut__go" onClick={() => askLogIn('mail')}>
                Log In to Read
              </button>
            </div>
          </div>
        ) : thread ? (
          <Thread
            x={thread}
            message={message}
            unfolded={unfolded}
            lit={lit}
            done={done.includes(thread.id)}
            starred={starred.includes(thread.id)}
            onFold={(i) => {
              // An email is opened, or closed back to its one line; the keyboard is on whichever was pressed
              setUnfolded((u) => (u.includes(i) ? u.filter((n) => n !== i) : [...u, i]))
              setMessage(i)
            }}
            onBack={() => setOpen(null)}
            onReply={() => run('reply')}
            onStep={(by) => stepThread(by)}
            onRun={run}
          />
        ) : query !== null ? (
          <div className="ml-main ml-finding">
            <header className="ml-top">
              <label className="ml-search">
                <span className="sr-only">Search Mail</span>
                <input
                  autoFocus
                  type="text"
                  value={query}
                  placeholder="Search Mail"
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(e) => (setQuery(e.target.value), setAt(0))}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') return e.preventDefault(), e.stopPropagation(), setQuery(null), setHint(false)
                    // Return, or the down arrow, goes into what was found
                    if (e.key === 'Enter' || e.key === 'ArrowDown') e.preventDefault(), back()
                  }}
                />
              </label>
              <span className="ml-tools">
                <button type="button" aria-label="Close search" onClick={() => (setQuery(null), setHint(false))}>
                  <X size={16} strokeWidth={1.6} aria-hidden />
                </button>
              </span>
            </header>
            {rows.length ? (
              list(rows)
            ) : (
              <div className="ml-none" role="status">
                Nothing in Mail says “{query}”.
              </div>
            )}
            {hint && (
              <p className="ml-hint" role="status">
                Next time, hit <K>/</K> to search instantly!
                <button type="button" aria-label="Put this away" onClick={() => setHint(false)}>
                  <X size={13} strokeWidth={1.8} aria-hidden />
                </button>
              </p>
            )}
          </div>
        ) : (
          <div className="ml-main">
            <header className="ml-top">
              <button type="button" className="ml-menu" aria-label="Keyboard shortcuts" onClick={() => setOver('shortcuts')}>
                <Menu size={15} strokeWidth={1.7} aria-hidden />
              </button>
              {tabs}
              {tools}
            </header>
            {rows.length ? (
              list(rows)
            ) : (
              <div className="ml-none" role="status">
                {split === 'done' ? 'Nothing is marked done. Press E on a conversation and it comes here.' : split === 'starred' ? 'Nothing is starred. Press S on a conversation and it is.' : split === 'fame' && !exchanges.some((x) => x.shelf === 'fame') ? 'Nothing here yet.' : 'Nothing here: every one of these is in Done.'}
              </div>
            )}
          </div>
        )}
        {!zero && pane}
        {said && (
          <div className="ml-said" role="status" key={said.n}>
            {said.text}
          </div>
        )}
      </div>
      {over === 'command' && <Palette thread={!!thread} onClose={() => setOver(null)} onRun={(does) => (setOver(null), run(does))} />}
      {over === 'shortcuts' && <Shortcuts onClose={() => setOver(null)} />}
    </Window>
  )
}

/** A conversation: its subject, what there is to do with it, one line on what it led to, and its emails. An
 * email is a line (who, how it begins, the day) until it is opened; opened, it is a card of its own, and its
 * head closes it again. The one the keyboard is on has a violet edge, as in Superhuman. */
function Thread({ x, message, unfolded, lit, done, starred, onFold, onBack, onReply, onStep, onRun }: { x: Exchange; message: number; unfolded: number[]; lit: boolean; done: boolean; starred: boolean; onFold: (i: number) => void; onBack: () => void; onReply: () => void; onStep: (by: number) => void; onRun: (does: Does) => void }) {
  return (
    <div className="ml-main ml-thread">
      <button type="button" className="ml-back" aria-label="Back to inbox" onClick={onBack}>
        <ArrowLeft size={15} strokeWidth={1.7} aria-hidden />
      </button>
      <div className="ml-col">
        <header className="ml-head">
          <h1>
            {x.subject}
            {starred && <Star className="ml-star" size={14} strokeWidth={0} fill="currentColor" aria-label="Starred" role="img" />}
          </h1>
          {/* What there is to do with a conversation here: share it, mark it done, ask for the rest (the
              command palette), and step to the one before or after */}
          <span className="ml-does">
            <button type="button" className="t" data-tip="Share Conversation" data-keys="⌘ S" onClick={() => onRun('share')}>
              Share
            </button>
            <button type="button" aria-label={done ? 'Mark not done' : 'Mark done'} aria-pressed={done} data-tip={done ? 'Mark Not Done' : 'Mark Done'} data-keys={done ? '⇧ E' : 'E'} onClick={() => onRun(done ? 'not-done' : 'done')}>
              <Check size={15} strokeWidth={done ? 2.6 : 1.7} aria-hidden />
            </button>
            <button type="button" aria-label="Command" data-tip="Mail Command" data-keys="⌘ K" onClick={() => onRun('command')}>
              <Zap size={14} strokeWidth={1.7} aria-hidden />
            </button>
            <button type="button" aria-label="Previous conversation" data-tip="Previous Conversation" data-keys="K" onClick={() => onStep(-1)}>
              <ChevronUp size={16} strokeWidth={1.6} aria-hidden />
            </button>
            <button type="button" aria-label="Next conversation" data-tip="Next Conversation" data-keys="J" onClick={() => onStep(1)}>
              <ChevronDown size={16} strokeWidth={1.6} aria-hidden />
            </button>
          </span>
        </header>
        {/* One line on what it led to, where Superhuman sets its one line on what a conversation is; for one of
            the Hall of Fame's, where it was made public, and the page */}
        {x.led && (
          <p className="ml-led" data-lit={lit || undefined}>
            <span className={`ml-chip ${x.led.toLowerCase()}`}>{x.led.toLowerCase()}</span>
            <span>{x.ledTo}</span>
          </p>
        )}
        {x.source && (
          <p className="ml-led ml-source">
            <span>{x.source.says}</span>
            <a href={x.source.url} target="_blank" rel="noopener noreferrer">
              Where it was published
              <ArrowUpRight size={12} strokeWidth={2} aria-hidden />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        )}
        <div className="ml-msgs">
          {x.emails.map((email, i) =>
            !unfolded.includes(i) ? (
              <button key={i} type="button" className="ml-msg fold" data-email={i} data-at={i === message || undefined} aria-expanded={false} onClick={() => onFold(i)}>
                <b>{email.from}</b>
                <span>{email.body[0]}</span>
                <time>{sentOf(email)}</time>
                <i className="sr-only">. Open this email</i>
              </button>
            ) : (
              <article key={i} className="ml-msg" data-email={i} data-at={i === message || undefined}>
                {/* (its head is the way to close it again: pressed, the email is its one line) */}
                <header>
                  <button type="button" className="ml-fold" aria-expanded onClick={() => onFold(i)}>
                    <b>{email.to ? `${email.from} to ${email.to}` : email.from}</b>
                    <i className="sr-only">. Close this email</i>
                  </button>
                  <button type="button" className="ml-mini" aria-label="Reply to Shrug" data-tip="Reply" data-keys="R" onClick={onReply}>
                    <Reply size={14} strokeWidth={1.6} aria-hidden />
                  </button>
                  <time>{sentOf(email)}</time>
                </header>
                {email.body.map((paragraph, n) => (
                  <p key={n}>{paragraph}</p>
                ))}
              </article>
            ),
          )}
        </div>
      </div>
    </div>
  )
}

/** What a new message has in it. */
interface Letter {
  from: string
  subject: string
  text: string
}
const BLANK: Letter = { from: '', subject: '', text: '' }

/** Where a message that is being written is kept: the tab's own storage, which goes when the tab does. */
const LETTER = 'shrug:mail.letter'
function keptLetter(): Letter {
  try {
    const was = JSON.parse(window.sessionStorage.getItem(LETTER) ?? 'null') as Partial<Letter> | null
    const text = (value: unknown) => (typeof value === 'string' ? value : '')
    return was ? { from: text(was.from), subject: text(was.subject), text: text(was.text) } : BLANK
  } catch {
    return BLANK
  }
}

/** A new message, as Superhuman sets one out (Dom's screenshot of it): the way back at the left, "New
 * Message", and a card: who it is to, who it is from, its subject, what it says, and along its foot Send
 * and the bin. It has one recipient, Shrug. ⌘ Return sends it; Escape puts it by, as it was, for later.
 *
 * It goes where a message to Shrug goes (src/phone/apps/outbox.ts): to Shrug's inbox where the site has
 * one; in the demo it is shown as sent, and says nothing was; and on a live site with no inbox yet, Send
 * hands the letter to the visitor's own mail app. */
function Compose({ letter, onChange, onPutBy, onDiscard, onSent }: { letter: Letter; onChange: (next: Letter) => void; onPutBy: () => void; onDiscard: () => void; onSent: (how: 'sent' | 'demo') => void }) {
  const who = useStore(account, (s) => s)
  const mine = who.status === 'member' ? who.email : ''
  const [state, setState] = useState<'writing' | 'sending' | 'failed'>('writing')
  const [asked, setAsked] = useState(false)
  const from = letter.from || mine
  const first = useRef<HTMLInputElement>(null)
  const words = useRef<HTMLTextAreaElement>(null)
  // The keyboard goes to the first thing still to be filled in
  useEffect(() => {
    if (!from) first.current?.focus()
    else words.current?.focus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const set = (part: Partial<Letter>) => (setState('writing'), onChange({ ...letter, ...part }))
  // The room for the words grows with them, as Superhuman's does, and the column scrolls
  useLayoutEffect(() => {
    const el = words.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [letter.text])
  const address = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from.trim())
  const ready = letter.text.trim().length > 0 && address
  const send = () => {
    setAsked(true)
    if (!ready || state === 'sending') return
    setState('sending')
    // (a letter that went is counted, os/track.ts: that one was sent from Mail, and nothing of what it said)
    void postToShrug({ via: 'mail', from: from.trim(), email: from.trim(), subject: letter.subject.trim(), text: letter.text.trim() }).then((how) => (how === 'failed' ? setState('failed') : (track('message_sent', { via: 'mail' }), onSent(how))))
  }
  return (
    <div
      className="ml-main ml-thread ml-compose"
      onKeyDown={(e) => {
        if (e.key === 'Escape') return e.preventDefault(), e.stopPropagation(), onPutBy()
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) return e.preventDefault(), e.stopPropagation(), send()
        // Return in a line of the head goes on to the next thing to fill in: it does not send
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
          e.preventDefault()
          const fields = [...e.currentTarget.querySelectorAll<HTMLElement>('input, textarea')]
          fields[fields.indexOf(e.target) + 1]?.focus()
        }
      }}
    >
      <button type="button" className="ml-back" aria-label="Back to inbox" onClick={onPutBy}>
        <ArrowLeft size={15} strokeWidth={1.7} aria-hidden />
      </button>
      <div className="ml-col">
        <header className="ml-head">
          <h1>New Message</h1>
        </header>
        <form
          className="ml-card"
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <div className="ml-line">
            <span>To</span>
            <output>
              <b>Shrug</b> {SHRUG_MAIL}
            </output>
          </div>
          <label className="ml-line">
            <span>From</span>
            <input ref={first} type="email" value={from} placeholder="Your email, for the reply" autoComplete="email" spellCheck={false} aria-invalid={(asked && !address) || undefined} onChange={(e) => set({ from: e.target.value })} />
          </label>
          <label className="ml-line">
            <span className="sr-only">Subject</span>
            <input type="text" value={letter.subject} placeholder="Subject" autoComplete="off" onChange={(e) => set({ subject: e.target.value })} />
          </label>
          <textarea ref={words} value={letter.text} placeholder="Write to Shrug" aria-label="Message" rows={9} onChange={(e) => set({ text: e.target.value })} />
          <footer>
            {CAN_POST ? (
              <button type="submit" className="ml-send" aria-disabled={!ready || state === 'sending' || undefined}>
                {state === 'sending' ? 'Sending…' : 'Send'}
              </button>
            ) : (
              // No inbox on this site yet: the letter is handed to the visitor's own mail app, which sends it
              <a className="ml-send" href={mailtoShrug(letter.subject, letter.text)}>
                Send from your mail app
              </a>
            )}
            {CAN_POST && (
              <small aria-hidden>
                <K>⌘</K> <K>↵</K>
              </small>
            )}
            <span role="status" className="ml-says">
              {state === 'failed' ? 'Not sent. Check your connection and try again.' : asked && !from.trim() ? 'Add your email, so Shrug can reply.' : asked && !address ? 'That email address doesn’t look right.' : asked && !letter.text.trim() ? 'Write something first.' : ''}
            </span>
            <button type="button" className="ml-bin" aria-label="Discard this message" data-tip="Discard" onClick={onDiscard}>
              <Trash2 size={15} strokeWidth={1.6} aria-hidden />
            </button>
          </footer>
        </form>
      </div>
    </div>
  )
}

/** The command palette: what there is to do, by name, found as it is typed. It opens on the five things a
 * visitor can do with the exchanges (mark done, star, mark unread, search, compose); typed into, it finds any
 * command that does something here. What would send, file or delete is not offered. Return runs the one it is on. */
function Palette({ thread, onClose, onRun }: { thread: boolean; onClose: () => void; onRun: (does: Does) => void }) {
  const [typed, setTyped] = useState('')
  const [at, setAt] = useState(0)
  const q = typed.trim().toLowerCase()
  const found = useMemo(() => {
    // (Open conversation is the inbox's; Open what this led to and Reply all are a conversation's)
    const all = COMMANDS.filter((c) => typeof c.does === 'string' && c.id !== 'command' && (thread ? c.id !== 'open' : c.id !== 'reply-all'))
    if (!q) return FIRST.map((id) => all.find((c) => c.id === id)!).filter(Boolean)
    const words = q.split(/\s+/)
    return all.filter((c) => words.every((word) => c.name.toLowerCase().includes(word) || c.keys.join('').toLowerCase() === word)).slice(0, 9)
  }, [q, thread])
  const on = Math.min(at, Math.max(0, found.length - 1))
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) return e.preventDefault(), e.stopPropagation(), onClose()
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') return e.preventDefault(), setAt(Math.max(0, Math.min(found.length - 1, on + (e.key === 'ArrowDown' ? 1 : -1))))
    if (e.key === 'Enter') return e.preventDefault(), e.stopPropagation(), found[on] ? onRun(found[on]!.does) : undefined
    // (the keyboard stays in the palette until it is put away)
    if (e.key === 'Tab') e.preventDefault()
    e.stopPropagation()
  }
  return (
    <>
      <div className="ml-dim" onPointerDown={onClose} />
      <div className="ml-pal" role="dialog" aria-label="Command" onKeyDown={onKey}>
        <h2>
          <Zap size={15} strokeWidth={1.7} aria-hidden />
          Mail Command
        </h2>
        <label className="in">
          <span className="sr-only">Command</span>
          <input autoFocus type="text" role="combobox" aria-expanded aria-controls="mail-commands" aria-activedescendant={found[on] ? `mail-command-${found[on]!.id}` : undefined} value={typed} spellCheck={false} autoComplete="off" onChange={(e) => (setTyped(e.target.value), setAt(0))} />
        </label>
        <ul id="mail-commands" role="listbox" aria-label="Commands">
          {found.map((c, i) => (
            <li key={c.id} id={`mail-command-${c.id}`} role="option" aria-selected={i === on} className={i === on ? 'on' : undefined} onPointerMove={() => i !== on && setAt(i)} onClick={() => onRun(c.does)}>
              {ICON[c.id] ?? <CornerDownLeft size={16} strokeWidth={1.7} aria-hidden />}
              <span>{c.name}</span>
              <Keys keys={c.keys} />
            </li>
          ))}
          {!found.length && <li className="none">No command is called that.</li>}
        </ul>
      </div>
    </>
  )
}

/** Every key Mail answers to, as Superhuman has them: what each does here, and which only say that Mail is read-only. */
function Shortcuts({ onClose }: { onClose: () => void }) {
  const sheet = useRef<HTMLDivElement>(null)
  useEffect(() => sheet.current?.focus(), [])
  return (
    <>
      <div className="ml-dim" onPointerDown={onClose} />
      <div
        ref={sheet}
        className="ml-pal ml-sheet"
        role="dialog"
        aria-label="Keyboard shortcuts"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === '?') e.preventDefault(), onClose()
          if (e.key === 'Tab') e.preventDefault()
          e.stopPropagation()
        }}
      >
        <h2>
          <Keyboard size={15} strokeWidth={1.7} aria-hidden />
          Keyboard shortcuts
          <button type="button" aria-label="Close: esc" onClick={onClose}>
            <K>esc</K>
          </button>
        </h2>
        <p className="ml-leave">
          Tab moves between splits here, as it does in Superhuman. <K>F6</K> leaves Mail for the Dock or the menu bar.
        </p>
        <div className="ml-groups" tabIndex={0} role="group" aria-label="Every key">
          {GROUPS.map((group) => (
            <section key={group}>
              <h3>{group}</h3>
              <ul>
                {COMMANDS.filter((c) => c.group === group).map((c) => (
                  <li key={c.id}>
                    <span>{c.name}</span>
                    <Keys keys={c.keys} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  )
}
