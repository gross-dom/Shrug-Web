import { useEffect, useState } from 'react'
// (2002's Mail has Niv's exchanges in its mailboxes by what they led to, as the splits were until 2 Dec: that year is paused)
import { ERA_BOXES as SPLITS, ERA_EXCHANGES as EXCHANGES, type Exchange, type Led } from '../data/mail'
import { Window } from '../kit/window'
import { ACCOUNT_DEMO, account, askLogIn } from '../os/account'
import { barSays, setEra } from '../os/era'
import { useStore } from '../os/store'
import { SearchField } from './ui'
import '../styles/era-2002-mail.css'

// Mail in 2002, as that system's own Mail was (Dom, 30 Nov: "App layouts. Please work through all of them
// one-by-one", Mail after Mail; the picture of it is the Aqua Screenshot Library's, Mac OS X 10.2). It had been
// drawn as mail read on the web, a page in the browser; that system's Mail was a program of its own, and its
// icon in the Dock is that program's, so its window is that program's too: a toolbar on the stripes with a
// picture and a name for each thing it does and a long round field to search by; a line that says how many
// messages there are; the messages in a table (who from, about what, when); under it what the chosen one
// says; and its mailboxes in a drawer at the window's right. Its bar has the name of the mailbox that is open,
// as that program's had ("In"), not the program's.
//
// It is on the same exchanges today's Mail has (data/mail.ts): a mailbox for each kind of thing an exchange
// led to, a message opening to every email in it and the line that says what came of it, and one that is for
// someone logged in asking for a log in, as today. The toolbar's pictures are that program's own, cut from
// the picture of its window (public/icons/2002/CUTS.md). Delete, Reply, Reply All, Forward and Junk are
// dimmed, as that picture has them with nothing chosen: nothing here can be deleted or answered, so they stay
// so. Compose goes where a message to Shrug is written, which is today's desk; Mailboxes puts the drawer away
// and brings it back; Get Mail looks again.

/** A day as it is written in the United States: Nov 18, 2026. (What is not a day is left as it is.) */
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
export function usDay(day: string) {
  const at = /^\d{4}-\d{2}-\d{2}/.test(day) ? new Date(`${day.slice(0, 10)}T12:00:00Z`) : null
  return at && !Number.isNaN(at.getTime()) ? DAY.format(at) : day
}

/** In the demo, for the checks: nothing is kept for someone logged in (as in today's Mail). */
const ALL_OPEN = ACCOUNT_DEMO && typeof window !== 'undefined' && /[?&]mail=open\b/.test(window.location.search)

/** The toolbar: what each thing is called, and how large its picture is (as large as it was in that window). */
const TOOLS: { id: string; label: string; w: number; h: number; off?: true }[] = [
  { id: 'delete', label: 'Delete', w: 37, h: 35, off: true },
  { id: 'reply', label: 'Reply', w: 37, h: 35, off: true },
  { id: 'reply-all', label: 'Reply All', w: 40, h: 38, off: true },
  { id: 'forward', label: 'Forward', w: 37, h: 35, off: true },
  { id: 'compose', label: 'Compose', w: 37, h: 38 },
  { id: 'mailboxes', label: 'Mailboxes', w: 40, h: 38 },
  { id: 'get-mail', label: 'Get Mail', w: 40, h: 37 },
  { id: 'junk', label: 'Junk', w: 38, h: 37, off: true },
]

/** (a time is written with a plain space before AM and PM, as it was then: a browser of today may put a narrow one) */
const plain = (time: string) => time.replace(/\u202f/g, ' ')

/** When an email was sent, as that program wrote it: Wed Nov 18, 2026 9:14:00 AM. (What is not a time is left as it is.) */
const SENT = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit' })
function whenSent(at: string) {
  const sent = new Date(at)
  return Number.isNaN(sent.getTime()) ? at : plain(SENT.format(sent)).replace(/^(\w+), (\w+ \d+), (\d+),/, '$1 $2, $3')
}

/** What is searched: who it is from, what it is about, and what it says. */
const wordsOf = (x: Exchange) => [x.from, x.subject, x.first, ...x.emails.flatMap((email) => email.body)].join(' ').toLowerCase()

export function EraMailApp() {
  const member = useStore(account, (s) => s.status === 'member')
  const [box, setBox] = useState<'all' | Led>('all')
  const [at, setAt] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [drawer, setDrawer] = useState(true)
  /** Get Mail has been pressed: when, as that program said it had last looked. */
  const [looked, setLooked] = useState<string | null>(null)
  const shut = (x: Exchange) => !!x.locked && !member && !ALL_OPEN
  const q = query.trim().toLowerCase()
  const inBox = EXCHANGES.filter((x) => box === 'all' || x.led === box)
  const shown = q ? inBox.filter((x) => wordsOf(x).includes(q)) : inBox
  const open = shown.find((x) => x.id === at && !shut(x)) ?? null
  const name = box === 'all' ? 'In' : SPLITS.find((s) => s.id === box)!.label
  const read = (x: Exchange) => (shut(x) ? askLogIn('mail') : setAt(x.id))
  // (the window's bar says which mailbox is open, while this is what the window is)
  useEffect(() => {
    barSays('mail', name)
    return () => barSays('mail', null)
  }, [name])
  const press = (id: string) => {
    if (id === 'compose') setEra('now')
    if (id === 'mailboxes') setDrawer((on) => !on)
    if (id === 'get-mail') setLooked(plain(new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })))
  }

  return (
    <Window className="app mail2002" title="Mail" lightsSize="large" body={{ className: 'mail2002__body' }}>
      <div className="m2" data-drawer={drawer || undefined}>
        <div className="m2-main">
          <div className="m2-tools" role="toolbar" aria-label="Mail">
            {TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                className="m2-tool"
                aria-disabled={tool.off}
                aria-pressed={tool.id === 'mailboxes' ? drawer : undefined}
                title={tool.id === 'compose' ? 'Write to Shrug on today’s desktop' : undefined}
                aria-label={tool.id === 'compose' ? 'Compose: a message to Shrug is written on today’s desktop' : tool.id === 'get-mail' ? 'Get Mail: look again' : tool.label}
                onClick={() => !tool.off && press(tool.id)}
              >
                <span className="m2-tool__art">
                  <img src={`/icons/2002/mail-${tool.id}.png`} alt="" width={tool.w} height={tool.h} draggable={false} />
                </span>
                <span>{tool.label}</span>
              </button>
            ))}
            <span className="m2-search">
              <SearchField value={query} onChange={setQuery} placeholder="Entire Message" label={`Search “${name}”`} />
              <small aria-hidden>Search “{name}”</small>
            </span>
          </div>
          <p className="m2-status" role="status">
            {shown.length === 1 ? '1 message' : `${shown.length} messages`}
            {q ? ` found in “${name}”` : ''}
            {looked ? ` — No new mail. Last checked at ${looked}` : ''}
          </p>
          <div className="m2-list scrolls" data-autofocus tabIndex={-1}>
            <table>
              <thead>
                <tr>
                  <th scope="col" className="m2-dot" aria-label="Kept for someone logged in">
                    <i aria-hidden />
                  </th>
                  <th scope="col">From</th>
                  <th scope="col">Subject</th>
                  <th scope="col" aria-sort="descending">
                    Date Received
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((x) => (
                  <tr key={x.id} data-picked={open?.id === x.id || undefined} onClick={() => read(x)}>
                    <td className="m2-dot">{shut(x) ? <img src="/icons/2002/emblem-lock.png" alt="Log in to read" width="12" height="12" draggable={false} /> : null}</td>
                    <td>{x.from}</td>
                    <td>
                      <button type="button" className="m2-row" aria-current={open?.id === x.id ? 'true' : undefined}>
                        {x.subject}
                      </button>
                    </td>
                    <td>{usDay(x.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="m2-split" aria-hidden />
          <div className="m2-read scrolls" role="region" aria-label={open ? `Message: ${open.subject}` : 'Message'} tabIndex={0}>
            {open && (
              <>
                <p className="m2-led">
                  <b>{open.led}.</b> {open.ledTo}
                </p>
                {open.emails.map((email, i) => (
                  <article key={i} className="m2-mail">
                    <dl>
                      <dt>From:</dt>
                      <dd>{email.from}</dd>
                      <dt>Subject:</dt>
                      <dd>{open.subject}</dd>
                      <dt>Date:</dt>
                      <dd>{whenSent(email.at)}</dd>
                      <dt>To:</dt>
                      <dd>{email.to}</dd>
                    </dl>
                    {email.body.map((line, n) => (
                      <p key={n}>{line}</p>
                    ))}
                  </article>
                ))}
              </>
            )}
          </div>
        </div>
        {drawer && (
          <nav className="m2-drawer" aria-label="Mailboxes">
            <ul>
              {SPLITS.map((split) => (
                <li key={split.id}>
                  <button type="button" aria-current={box === split.id ? 'true' : undefined} onClick={() => (setBox(split.id), setAt(null))}>
                    <span>{split.id === 'all' ? <img src="/icons/2002/mailbox-in.png" alt="" width="31" height="31" draggable={false} /> : <img src="/icons/2002/folder.png" alt="" width="26" height="26" draggable={false} />}</span>
                    {split.id === 'all' ? 'In' : split.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </Window>
  )
}
