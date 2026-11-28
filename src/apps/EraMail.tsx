import { useState } from 'react'
import { EXCHANGES, SPLITS, type Exchange, type Led } from '../data/mail'
import { Window } from '../kit/window'
import { ACCOUNT_DEMO, account, askLogIn } from '../os/account'
import { setEra } from '../os/era'
import { useStore } from '../os/store'
import '../styles/era-2002-web.css'

// Mail as 2002 had it on the web (Change Era). Today's Mail is drawn after an application of today; in that
// year mail read in a browser was a page: folders down the left, the messages in a table (who from, about
// what, when), and a message as a page of its own with its headers in a small table over what it says. This
// is that, on the same exchanges today's Mail has (data/mail.ts): the folders are the kinds of thing an
// exchange led to, a message opens to every email in it and the line that says what came of it, and one that
// is for someone logged in asks for a log in, as it does today. What it does not have is what today's has
// for working through a morning's mail (done, starred, a message to Shrug): those are today's, and the page
// has the way there.

/** A day as it is written in the United States: Nov 18, 2026. (What is not a day is left as it is.) */
const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
export function usDay(day: string) {
  const at = /^\d{4}-\d{2}-\d{2}/.test(day) ? new Date(`${day.slice(0, 10)}T12:00:00Z`) : null
  return at && !Number.isNaN(at.getTime()) ? DAY.format(at) : day
}

/** In the demo, for the checks: nothing is kept for someone logged in (as in today's Mail). */
const ALL_OPEN = ACCOUNT_DEMO && typeof window !== 'undefined' && /[?&]mail=open\b/.test(window.location.search)

export function EraMail() {
  const member = useStore(account, (s) => s.status === 'member')
  const [folder, setFolder] = useState<'all' | Led>('all')
  const [at, setAt] = useState<string | null>(null)
  const shut = (x: Exchange) => !!x.locked && !member && !ALL_OPEN
  const shown = EXCHANGES.filter((x) => folder === 'all' || x.led === folder)
  const open = EXCHANGES.find((x) => x.id === at) ?? null
  const read = (x: Exchange) => (shut(x) ? askLogIn('mail') : setAt(x.id))

  return (
    <Window className="app esweb" title="Mail" lightsSize="large" body={{ className: 'esweb__body' }}>
      <div className="es scrolls" data-room="mail" data-autofocus tabIndex={-1}>
        <div className="es-top">
          <button type="button" className="es-logo" onClick={() => setAt(null)} aria-label="Mail: the inbox">
            Mail
            <small>What an email from Shrug led to</small>
          </button>
        </div>
        <div className="es-body">
          <aside className="es-side" aria-label="Folders">
            <b>Folders</b>
            <ul>
              {SPLITS.map((split) => (
                <li key={split.id}>
                  <button type="button" className="es-link" aria-current={!open && folder === split.id ? 'true' : undefined} onClick={() => (setFolder(split.id), setAt(null))}>
                    {split.id === 'all' ? 'Inbox' : split.label}
                  </button>{' '}
                  ({EXCHANGES.filter((x) => split.id === 'all' || x.led === split.id).length})
                </li>
              ))}
            </ul>
          </aside>
          <main className="es-main">
            {open ? (
              <>
                <p className="es-crumbs">
                  <button type="button" className="es-link" onClick={() => setAt(null)}>
                    Inbox
                  </button>{' '}
                  &gt; {open.subject}
                </p>
                <h1>{open.subject}</h1>
                <p className="es-order">
                  <b>{open.led}</b>
                  <small>{open.ledTo}</small>
                </p>
                {open.emails.map((email, i) => (
                  <div key={i} className="es-mail">
                    <table className="es-facts">
                      <tbody>
                        <tr>
                          <th scope="row">From</th>
                          <td>{email.from}</td>
                        </tr>
                        <tr>
                          <th scope="row">To</th>
                          <td>{email.to}</td>
                        </tr>
                        <tr>
                          <th scope="row">Date</th>
                          <td>{email.at}</td>
                        </tr>
                      </tbody>
                    </table>
                    {email.body.map((line, n) => (
                      <p key={n}>{line}</p>
                    ))}
                  </div>
                ))}
                <p>
                  <button type="button" className="es-link" onClick={() => setAt(null)}>
                    « Back to Inbox
                  </button>
                </p>
              </>
            ) : (
              <>
                <h1>
                  {folder === 'all' ? 'Inbox' : SPLITS.find((s) => s.id === folder)!.label} <small>{shown.length} messages</small>
                </h1>
                <table className="es-table">
                  <thead>
                    <tr>
                      <th scope="col">From</th>
                      <th scope="col">Subject</th>
                      <th scope="col" className="es-num">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((x) => (
                      <tr key={x.id}>
                        <td>{x.from}</td>
                        <td>
                          <button type="button" className="es-link" onClick={() => read(x)}>
                            {x.subject}
                          </button>
                          {shut(x) ? <span className="es-note"> (log in to read)</span> : <span className="es-note"> - {x.first}</span>}
                        </td>
                        <td className="es-num">{usDay(x.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="es-order">
                  <button type="button" className="es-btn" onClick={() => setEra('now')}>
                    Mail today »
                  </button>
                  <small>Marking mail done, starring it and writing to Shrug are on today’s desktop.</small>
                </p>
              </>
            )}
          </main>
        </div>
        <p className="es-foot">
          Shrug.VIP | Mail
          <br />
          Best viewed at 800 × 600.
        </p>
      </div>
    </Window>
  )
}
