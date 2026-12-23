import { useEffect, useRef, useState } from 'react'
import { Check, Ellipsis, Eye, EyeOff, Inbox, Lock, Mail as MailGlyph, Star } from 'lucide-react'
import { SPLITS, type Exchange } from '../../data/mail'
import { DEMO } from '../../data/site'
import { account, askLogIn, isTeam } from '../../os/account'
import { readable } from '../../os/held'
import { formatter } from '../../os/dates'
import { mail, mailAsks, mailLock, markDone, markUnread, openExchange, pickSplit, star, unlockMail, type MailSplit } from '../../os/mail'
import { addressable, addressOf, linkTo, spotOfPlace } from '../../os/place'
import { useStore } from '../../os/store'
import { LOGIN, LogInSheet } from '../LogIn'
import { share } from '../native'
import { pop, push, sys } from '../system'
import { BackButton, Empty, GlassGroup, GroupButton, Menu, NavStack, Screen, ShareGlyph, SheetHost, usePageHeadingId } from '../ui'
import { exchangeView } from './routes'
import '../../styles/phone/mail.css'

// Mail on the phone (Dom, 3 Dec: Mail is on the Home Screen's second page). It is the desk's Mail (src/apps/Mail.tsx)
// as the iPhone's own Mail app shows mail, with the same emails (data/mail.ts) and the same rules, kept in the same
// place (os/mail.ts):
//
// - The lock first, through the desk's own code (os/mail.ts, `unlockMail`: the typed password, salted and hashed, is
//   compared with the hash; the password itself is nowhere here). As an iPhone app asks for a passcode: one field,
//   the keyboard up, Return or Unlock. Unlocked is for the page's life, on the phone and the desk alike.
// - The list, under the three splits (All | Niv’s Emails | Hall of Fame) as a segmented control under the title,
//   and Starred beside them once anything is, as the desk's bar has it. Done is gone to from the More menu, as the
//   desk's is gone to from its keys and its palette.
// - A conversation, opened to read, with the way back: its subject, what it led to, and its emails, oldest first.
//   At its foot what is the visitor's to do with it, as on the desk: Done, Star, Unread, Share (a link that opens it
//   here). It is kept in their browser and changes nothing for anyone.
// - Which exchanges need an account: the desk's rule (data/mail.ts, `locked`). To anyone not logged in one of those
//   is a row with a lock, who it was from and its subject; opened, it asks them to log in.
//
// Left out on the phone, which a first pass on a phone has no room for: the keyboard shortcuts, the command palette,
// search, Inbox Zero, the pane about the sender, and Compose (the phone writes to Shrug in Messages).

const VIEW = exchangeView('')

/** `?mail=open` in the demo's address: none is locked, as on the desk (src/apps/Mail.tsx, ALL_OPEN). */
const ALL_OPEN = DEMO && typeof window !== 'undefined' && /[?&]mail=open\b/.test(window.location.search)

/** A day as the iPhone's Mail lists one: Nov 18; with its year where that is not this one (the Hall of Fame's go
 * back to 1985): Sep 22, 2007. */
const DAY = formatter({ month: 'short', day: 'numeric' })
const DAY_AND_YEAR = formatter({ month: 'short', day: 'numeric', year: 'numeric' })
const dayOf = (date: string) => {
  const day = new Date(`${date.slice(0, 10)}T12:00:00`)
  return Number.isNaN(day.getTime()) ? '' : (day.getFullYear() === new Date().getFullYear() ? DAY : DAY_AND_YEAR).format(day)
}
/** When an email was sent, as an iPhone's Mail heads one: Nov 18 at 9:14 AM. */
const WHEN = formatter({ month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const whenOf = (at: string) => {
  const day = new Date(at)
  return Number.isNaN(day.getTime()) ? '' : WHEN.format(day)
}

/** Whether an exchange is shut to whoever is here: one that is for someone logged in, to someone who is not. */
function useShut() {
  const member = useStore(account, (s) => s.status === 'member')
  return (x: Exchange) => !!x.locked && !member && !ALL_OPEN
}

/** Which list an exchange is under: Done once it is marked done, Starred if it is starred, or its own split. (The desk's rule.) */
const under = (x: Exchange, id: MailSplit, done: string[], starred: string[]) => (id === 'done' ? done.includes(x.id) : id === 'starred' ? starred.includes(x.id) : !done.includes(x.id) && (id === 'all' || x.shelf === id))

// ---- The lock

/** Mail, locked (Dom, 2 Dec: "Superhuman app should be password protected"): as an iPhone app asks for a passcode.
 * A lock, what this is, one field with the keyboard up, and Unlock. A wrong one says so in one line, and the field is
 * emptied with the keyboard still in it: no count of tries, and no hint. The right one opens Mail on where the way in
 * was going (the list, or the conversation an address named). */
function Locked() {
  const headingId = usePageHeadingId()
  const [typed, setTyped] = useState('')
  const [shown, setShown] = useState(false)
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const front = useStore(sys, (s) => s.app === 'mail' && !s.sheet)
  // (the keyboard is up as the lock is: its field has it as soon as Mail is in front)
  useEffect(() => {
    if (!front) return
    const t = setTimeout(() => field.current?.focus({ preventScroll: true }), 60)
    return () => clearTimeout(t)
  }, [front])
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
    // (its bar is clear but for the way out: what it is, is said once, under the lock)
    <Screen title="Mail is locked" ownHeading center={<></>} className="mlp-locked">
      <form className="mlp-gate" noValidate onSubmit={(e) => (e.preventDefault(), void unlock())}>
        <Lock className="mlp-gate__mark" size={34} strokeWidth={1.7} aria-hidden />
        <h2 id={headingId} className="mlp-gate__title">
          Mail is locked
        </h2>
        <label className="mlp-gate__field" data-bad={wrong || undefined}>
          <span className="sr-only">Password</span>
          <input ref={field} type={shown ? 'text' : 'password'} value={typed} placeholder="Password" autoComplete="current-password" spellCheck={false} autoCapitalize="none" autoCorrect="off" enterKeyHint="go" aria-invalid={wrong || undefined} aria-describedby={wrong ? 'mlp-gate-said' : undefined} onChange={(e) => (setTyped(e.target.value), setWrong(false))} />
          <button type="button" className="mlp-gate__eye" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onMouseDown={(e) => e.preventDefault()} onClick={() => (setShown((on) => !on), field.current?.focus())}>
            {shown ? <EyeOff size={19} strokeWidth={1.8} aria-hidden /> : <Eye size={19} strokeWidth={1.8} aria-hidden />}
          </button>
        </label>
        <button type="submit" className="mlp-gate__go" disabled={!typed || busy}>
          Unlock
        </button>
        <p className="mlp-gate__said" id="mlp-gate-said" role="alert">
          {wrong ? 'That password isn’t right.' : ''}
        </p>
      </form>
    </Screen>
  )
}

// ---- The list

function List() {
  const { split, done, starred, unread } = useStore(mail, (s) => s)
  const shut = useShut()
  // (on the live site, an exchange that is still a placeholder is Shrug's team's alone to see: os/held.ts)
  const exchanges = readable(useStore(account, isTeam))
  const rows = exchanges.filter((x) => under(x, split, done, starred))
  const count = (id: MailSplit) => exchanges.filter((x) => under(x, id, done, starred)).length
  // (the splits, and Starred once anything is, as the desk's bar has them)
  const splits: { id: MailSplit; label: string }[] = [...SPLITS, ...(starred.length || split === 'starred' ? [{ id: 'starred' as const, label: 'Starred' }] : [])]
  // (the last of Done brought back to the inbox: Done is no longer a place to be, as on the desk)
  useEffect(() => {
    if (split === 'done' && !done.length) pickSplit('all')
  }, [split, done.length])
  const name = split === 'done' ? 'Done' : (splits.find((s) => s.id === split)?.label ?? 'All')
  // (the address says the split the list is on, as the desk's does: it is no step of the phone's history, so it is
  // written over the step the phone is on)
  useEffect(() => {
    const s = sys.get()
    if (!addressable() || s.app !== 'mail' || s.stacks.mail.length) return
    try {
      history.replaceState(history.state, '', addressOf(spotOfPlace(s)))
    } catch {
      // An address it may not change: it keeps the one it has
    }
  }, [split])
  const open = (x: Exchange) => {
    push(VIEW + x.id)
    // (one that is for someone logged in asks them to, and is there to read once they have)
    if (shut(x)) askLogIn('mail')
  }
  const tabs =
    split === 'done' ? (
      <div className="mlp-seg mlp-seg--place">
        <button type="button" className="mlp-seg__back" onClick={() => pickSplit('all')}>
          <Inbox size={15} strokeWidth={2} aria-hidden />
          Back to the Inbox
        </button>
      </div>
    ) : (
      <div className="mlp-seg" role="tablist" aria-label="Splits">
        {splits.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={split === s.id} data-on={split === s.id || undefined} onClick={() => pickSplit(s.id)}>
            {s.label}
            <span className="sr-only">, </span>
            <small>{count(s.id)}</small>
          </button>
        ))}
      </div>
    )
  const more = (
    <Menu
      label="More"
      items={[
        { label: `Done (${count('done')})`, icon: <Check size={18} strokeWidth={2} aria-hidden />, checked: split === 'done', disabled: !done.length, onSelect: () => pickSplit('done') },
        { label: `Starred (${count('starred')})`, icon: <Star size={18} strokeWidth={2} aria-hidden />, checked: split === 'starred', disabled: !starred.length, onSelect: () => pickSplit('starred') },
      ]}
    >
      <Ellipsis size={24} strokeWidth={2.3} aria-hidden />
    </Menu>
  )
  return (
    <Screen title={split === 'done' ? 'Done' : 'Mail'} large trailing={more} header={tabs}>
      {rows.length ? (
        <ul className="mlp-list" aria-label={`${name}: ${rows.length === 1 ? 'one exchange' : `${rows.length} exchanges`}`}>
          {rows.map((x) => {
            const isUnread = unread.includes(x.id)
            const isShut = shut(x)
            return (
              <li key={x.id}>
                <button type="button" className="mlp-row" data-exchange={x.id} data-unread={isUnread || undefined} data-shut={isShut || undefined} onClick={() => open(x)}>
                  <span className="mlp-row__mark" aria-hidden>
                    {isUnread && <i className="mlp-dot" />}
                    {!isUnread && starred.includes(x.id) && <Star className="mlp-star" size={11} strokeWidth={0} fill="currentColor" />}
                  </span>
                  <span className="mlp-row__head">
                    <b className="mlp-row__from">{x.from}</b>
                    {/* (where no more than its month is known, that is what it says: "Feb 2022"; data/mail.ts, `when`) */}
                    <time className="mlp-row__day">{x.when ?? dayOf(x.date)}</time>
                  </span>
                  <span className="mlp-row__subject">
                    {isShut && <Lock className="mlp-lock" size={12} strokeWidth={2.4} aria-hidden />}
                    {x.subject}
                  </span>
                  <span className="mlp-row__first">
                    {x.led ? <span className={`mlp-chip mlp-chip--${x.led.toLowerCase()}`}>{x.led.toLowerCase()}</span> : x.topic && <span className="mlp-chip mlp-chip--topic">{x.topic.toLowerCase()}</span>}
                    {isShut ? 'Log in to read' : x.first}
                  </span>
                  {/* (what the eye has from the dot, the star and the lock, said) */}
                  <span className="sr-only">
                    {[isUnread && 'Unread', starred.includes(x.id) && 'Starred', isShut && 'Locked'].filter(Boolean).join(', ')}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <Empty title={split === 'done' ? 'Nothing Is Done' : split === 'starred' ? 'Nothing Is Starred' : split === 'fame' && !exchanges.some((x) => x.shelf === 'fame') ? 'Nothing Here Yet' : 'Nothing Here'}>
          {split === 'fame' && !exchanges.some((x) => x.shelf === 'fame') ? null : split === 'done' || split === 'starred' ? null : 'Every one of these is in Done.'}
        </Empty>
      )}
    </Screen>
  )
}

// ---- A conversation

function Conversation({ x }: { x: Exchange }) {
  const shut = useShut()(x)
  const { done, starred } = useStore(mail, (s) => s)
  const [said, setSaid] = useState<string | null>(null)
  const name = useStore(mail, (s) => (s.split === 'done' ? 'Done' : 'Mail'))
  // Opened, it is read (os/mail.ts): the address names it, and the desk would have it open
  useEffect(() => {
    if (!shut) openExchange(x.id)
  }, [x.id, shut])
  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(null), 1800)
    return () => clearTimeout(t)
  }, [said])
  const back = <BackButton label={name} />
  if (shut)
    return (
      <Screen title={x.subject} leading={back}>
        <div className="mlp-shut">
          <Lock size={34} strokeWidth={1.7} aria-hidden />
          <p className="mlp-shut__subject">{x.subject}</p>
          <p>From {x.from}. This one is for people who are logged in.</p>
          <button type="button" className="mlp-shut__go" onClick={() => askLogIn('mail')}>
            Log In to Read
          </button>
        </div>
      </Screen>
    )
  const isDone = done.includes(x.id)
  const isStarred = starred.includes(x.id)
  const tools = (
    <GlassGroup label="This conversation">
      <GroupButton label={isDone ? 'Mark Not Done' : 'Mark Done'} onClick={() => (markDone(x.id, !isDone), setSaid(isDone ? 'Moved back to the inbox' : 'Marked Done'))}>
        {isDone ? <Inbox size={22} strokeWidth={2} aria-hidden /> : <Check size={23} strokeWidth={2.2} aria-hidden />}
      </GroupButton>
      <GroupButton label={isStarred ? 'Remove Star' : 'Star'} tint={isStarred} onClick={() => (star(x.id, !isStarred), setSaid(isStarred ? 'Star removed' : 'Starred'))}>
        <Star size={22} strokeWidth={2} fill={isStarred ? 'currentColor' : 'none'} aria-hidden />
      </GroupButton>
      <GroupButton label="Mark Unread" onClick={() => (markUnread(x.id, true), pop())}>
        <MailGlyph size={22} strokeWidth={2} aria-hidden />
      </GroupButton>
      <GroupButton
        label="Share Conversation"
        onClick={async () => {
          // A link to this conversation on this site: whoever opens it lands in Mail, on it (the desk's Share)
          if ((await share({ title: x.subject, url: linkTo({ app: 'mail', at: x.id }) })) === 'copied') setSaid('Link copied')
        }}
      >
        <ShareGlyph size={22} />
      </GroupButton>
    </GlassGroup>
  )
  return (
    <Screen title={x.subject} ownHeading readable className="mlp-thread" leading={back} foot={tools}>
      <Heading x={x} starred={isStarred} />
      {/* One line on what it led to; for one of the Hall of Fame's, where it was made public, and the page */}
      {x.led && (
        <p className="mlp-led">
          <span className={`mlp-chip mlp-chip--${x.led.toLowerCase()}`}>{x.led.toLowerCase()}</span>
          <span>{x.ledTo}</span>
        </p>
      )}
      {x.source && (
        <p className="mlp-led">
          <span>{x.source.says}</span>{' '}
          <a href={x.source.url} target="_blank" rel="noopener noreferrer">
            Where it was published<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      )}
      <ol className="mlp-emails">
        {x.emails.map((email, i) => (
          <li key={i} className="mlp-email" data-email={i}>
            {/* (not a <header>: inside a list's item that would be a banner landmark, one to an email) */}
            <div className="mlp-email__head">
              <span className="mlp-face" aria-hidden>
                {email.from.replace(/^\[/, '').slice(0, 1).toUpperCase()}
              </span>
              <span className="mlp-email__who">
                <b>{email.from}</b>
                {email.to && <small>To: {email.to}</small>}
              </span>
              {/* (in its own words where it has them, which may be none: data/mail.ts, `when`) */}
              <time>{email.when ?? whenOf(email.at)}</time>
            </div>
            {email.body.map((paragraph, n) => (
              <p key={n}>{paragraph}</p>
            ))}
          </li>
        ))}
      </ol>
      <span className="sr-only" role="status">
        {said ?? ''}
      </span>
      {said && (
        <span className="mlp-said" aria-hidden>
          {said}
        </span>
      )}
    </Screen>
  )
}

function Heading({ x, starred }: { x: Exchange; starred: boolean }) {
  const headingId = usePageHeadingId()
  return (
    <h2 id={headingId} className="mlp-subject">
      {x.subject}
      {starred && <Star className="mlp-star" size={15} strokeWidth={0} fill="currentColor" aria-label="Starred" role="img" />}
    </h2>
  )
}

export function MailApp() {
  // Nothing of Mail is shown until its password is given (os/mail.ts, the lock), whichever way it was opened
  const open = useStore(mailLock, (s) => s.open)
  // (unless the team has said in Settings that Mail asks for none)
  const asks = useStore(mailAsks, (on) => on)
  const team = useStore(account, isTeam)
  return (
    <>
      {open || !asks ? (
        <NavStack key="mail">
          {(view) => {
            const x = view?.startsWith(VIEW) ? readable(team).find((one) => one.id === view.slice(VIEW.length)) : null
            return x ? <Conversation x={x} /> : <List />
          }}
        </NavStack>
      ) : (
        // (the lock is a page as any first screen is, named by its heading; what the address named waits under it)
        <NavStack key="lock" alone>
          {() => <Locked />}
        </NavStack>
      )}
      <SheetHost>{(sheet) => (sheet === LOGIN ? <LogInSheet /> : null)}</SheetHost>
    </>
  )
}
