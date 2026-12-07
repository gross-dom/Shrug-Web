import { useEffect, useRef, useState, type FormEvent } from 'react'
import { firstOf, MOST } from '../../store/shared/dataroom'
import '../styles/room.css'
import { account, ACCOUNT_DEMO, logOut, refreshAccount, requestAccess, saveProfile, start, verify, type Failed } from './account'
import { caretAtEnd, clock, COUNT, said, useLeft } from './Account'
import { loadPublished } from './content'
import { formatter, longDay } from './dates'
import { Face } from './Face'
import { beginAgain, room } from './room'
import { useStore } from './store'

// The dataroom's logged-out screen (Dom, 7 Dec: "what the Mac would look like logged out with the time, with the
// screensaver, very much like we've designed for the screensaver thing, except it has the profile style login,
// the avatar in the middle. And in place of that login, where you would normally enter your password … it will
// have a basic version of the login experience. So email verification code, the 6-digit code").
//
// It is all there is on load: the screen saver's sky and its clock, a picture in the middle, and under it one
// field at a time. An address; the six digits emailed to it; and, the first time, a name ("We don't need the
// phone number, we can ask for the name"). Then the screen lifts off the desk, which is drawn only now
// (os/Desktop.tsx). Someone already logged in on this browser is shown it for the moment it takes to ask the
// server who they are.
//
// An address that is not invited is told so only once its six digits have proved it ("We need the double
// authentication via the code in order to ensure that the right people's who the emails actually belong to are
// accessing"), and may then ask for access with a name and a line of why ("The people who don't have accounts
// will see a request access button"). That is put on the list for Shrug's team (Settings → Dataroom Access).

const TIME = formatter({ hour: 'numeric', minute: '2-digit' })
/** The hour and the minute alone, as the screen saver writes them (os/ScreenSaver.tsx). */
const clockOf = (now: Date) =>
  TIME.formatToParts(now)
    .filter((part) => part.type !== 'dayPeriod')
    .map((part) => part.value)
    .join('')
    .trim()

/** Which field is up. */
type Step =
  /** An address. `asking`: they came by Request Access, and are told what the address is for. */
  | { at: 'email'; asking: boolean }
  | { at: 'code'; again: number }
  /** In, and never named: what they are called. */
  | { at: 'name' }
  /** Their address is proved and is not invited: their name, and a line of why. */
  | { at: 'request' }
  | { at: 'requested' }
  | { at: 'paused'; until: number }

const WORDS: Record<string, string> = {
  mail: 'We couldn’t send to that address. Check it and try again.',
  proof: 'That took too long. Confirm your email again.',
  anon: 'That took too long. Confirm your email again.',
}
const saidOf = (error: string) => WORDS[error] ?? said(error)

/** The picture of nobody in particular: a head and shoulders, as a Mac draws an account with no picture. */
const Nobody = () => (
  <svg viewBox="0 0 96 96" aria-hidden>
    <circle cx="48" cy="37" r="17" />
    <path d="M48 60c-17.5 0-30 8.6-33.5 21.4A47.8 47.8 0 0 0 48 96a47.8 47.8 0 0 0 33.5-14.6C78 68.6 65.5 60 48 60Z" />
  </svg>
)

const Arrow = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M3.5 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** The longest the desk is kept waiting, once someone is in, for what Shrug's team has published. */
const PUBLISHED_WITHIN = 2500

export default function Lock({ onNear }: { /** Someone is about to be in: the desk may be fetched. */ onNear: () => void }) {
  const who = useStore(account, (a) => a)
  const inside = useStore(room, (r) => r.in)
  const [step, setStep] = useState<Step>({ at: 'email', asking: false })
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [told, setTold] = useState('')
  const [wrongs, setWrongs] = useState(0)
  const [now, setNow] = useState(() => new Date())
  /** The screen has lifted, and is gone. */
  const [gone, setGone] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  /** Someone has been in on this page: if they are put out, the page begins again. */
  const wasIn = useRef(false)

  // Who is here is asked of the server as the screen comes up
  useEffect(() => void refreshAccount(), [])

  useEffect(() => {
    if (gone) return
    const tick = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(tick)
  }, [gone])

  // The keyboard of a phone takes the bottom of the screen: the screen keeps to what is left above it
  useEffect(() => {
    const vv = window.visualViewport
    const el = root.current
    if (!vv || !el || gone) return
    const fit = () => {
      const under = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      el.style.setProperty('--lock-under', `${under > 80 ? Math.round(under) : 0}px`)
      el.toggleAttribute('data-tight', vv.height < 560)
    }
    fit()
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    return () => {
      vv.removeEventListener('resize', fit)
      vv.removeEventListener('scroll', fit)
    }
  }, [gone])

  // What the server says of who is here decides what is up: someone in is let in, or asked their name first;
  // an address proved a moment ago and not invited is where it was
  const status = who.status
  const needsName = who.status === 'member' && who.needs.profile
  const provedAs = who.status === 'anon' ? (who.proved?.email ?? '') : ''
  const hasAsked = who.status === 'anon' && !!who.requested
  useEffect(() => {
    if (status === 'member') {
      onNear()
      if (needsName) return setStep((was) => (was.at === 'name' ? was : (setTold(''), { at: 'name' })))
      let stop = false
      // What Shrug's team has published is asked for again, now that the server will say: the desk is drawn with it
      void Promise.race([!ACCOUNT_DEMO ? loadPublished().catch(() => {}) : Promise.resolve(), new Promise((done) => setTimeout(done, PUBLISHED_WITHIN))]).then(() => {
        if (stop) return
        wasIn.current = true
        room.set({ in: true })
      })
      return () => {
        stop = true
      }
    }
    if (status !== 'anon') return
    // Put out (switched off, or logged out somewhere else): nothing of the desk is left on the screen
    if (wasIn.current) {
      wasIn.current = false
      room.set({ in: false })
      try {
        window.sessionStorage.clear()
      } catch {
        // Nothing kept
      }
      beginAgain()
      return
    }
    if (provedAs) {
      setEmail((was) => was || provedAs)
      setStep((was) => (was.at === 'request' || was.at === 'requested' ? (hasAsked ? { at: 'requested' } : was) : { at: hasAsked ? 'requested' : 'request' }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, needsName, provedAs, hasAsked])

  // The screen lifts once someone is in, and is then gone
  useEffect(() => {
    if (!inside) return setGone(false)
    const timer = setTimeout(() => setGone(true), 950)
    return () => clearTimeout(timer)
  }, [inside])

  // Each field takes the keyboard as it comes up
  useEffect(() => {
    if (status === 'checking' || status === 'down' || inside) return
    const el = field.current
    if (!el) return
    el.focus({ preventScroll: true })
    if (el.type !== 'text' || step.at !== 'code') caretAtEnd(el)
  }, [step.at, status, inside])

  // A wrong code stays in its boxes to be seen; the next digit typed begins a new one
  const wrongCode = step.at === 'code' && !!told && !busy
  useEffect(() => {
    if (wrongCode) field.current?.select()
  }, [wrongCode])

  const left = useLeft(step.at === 'code' ? step.again : step.at === 'paused' ? step.until : 0)

  const go = (next: Step) => {
    setTold('')
    setCode('')
    setWrongs(0)
    setStep(next)
  }
  const fail = (failed: Failed) => {
    if (failed.error === 'locked') return go({ at: 'paused', until: Date.now() + (failed.retryIn ?? 600) * 1000 })
    setTold(saidOf(failed.error))
  }

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    if (busy || !email.trim()) return
    setBusy(true)
    setTold('')
    const started = await start(email.trim(), true)
    setBusy(false)
    if ('error' in started) {
      // One sent a moment ago is still good: on to its six digits
      if (started.error === 'wait' && started.step) return go({ at: 'code', again: Date.now() + (started.retryIn ?? 45) * 1000 })
      return fail(started)
    }
    if (started.step === 'in') return
    onNear()
    go({ at: 'code', again: Date.now() + started.resendIn * 1000 })
  }

  const check = async (digits: string) => {
    setBusy(true)
    setTold('')
    const checked = await verify({ email: email.trim(), code: digits, byInbox: true })
    setBusy(false)
    if ('ok' in checked) return
    if ('step' in checked && (checked.step === 'request' || checked.step === 'requested')) return go({ at: checked.step })
    if ('step' in checked) return
    if (checked.error === 'wrong') {
      const tries = checked.left ?? Math.max(0, 4 - wrongs)
      setWrongs((n) => n + 1)
      return setTold(`That code isn’t right. ${COUNT[tries] ?? tries} ${tries === 1 ? 'try' : 'tries'} left.`)
    }
    if (checked.error === 'expired') setCode('')
    fail(checked)
  }
  const typed = (next: string) => {
    setTold((was) => (was && next.length < 6 ? '' : was))
    setCode(next)
    if (next.length === 6) void check(next)
  }

  const named = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) return setTold(saidOf('name'))
    setBusy(true)
    setTold('')
    const saved = await saveProfile({ name: name.trim() })
    setBusy(false)
    if ('error' in saved) fail(saved)
  }

  const ask = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) return setTold(saidOf('name'))
    setBusy(true)
    setTold('')
    const asked = await requestAccess({ name: name.trim(), note: note.trim() })
    setBusy(false)
    if ('error' in asked) {
      // Proved too long ago: the address again, which is still in its field
      if (asked.error === 'proof' || asked.error === 'anon') {
        go({ at: 'email', asking: true })
        return setTold(saidOf('proof'))
      }
      return fail(asked)
    }
    go({ at: 'requested' })
  }

  /** Another address: whatever was proved is forgotten, and the screen begins again. */
  const other = async () => {
    setBusy(true)
    await logOut({ stay: true })
    setBusy(false)
    setEmail('')
    setName('')
    setNote('')
    go({ at: 'email', asking: false })
  }

  if (gone) return null

  const member = who.status === 'member' ? who : null
  const known = member ? member.name || member.email : step.at === 'email' || status !== 'anon' ? '' : email.trim()
  const wait = status === 'checking' || (member && !needsName)

  return (
    <div ref={root} className="lock" role="dialog" aria-modal="true" aria-label="Log in" data-out={inside || undefined} {...(inside ? ({ inert: '' } as object) : null)}>
      <div className="saver__sky" />
      <div className="saver__clock lock__clock">
        <div className="saver__date">{longDay(now)}</div>
        <div className="saver__time">{clockOf(now)}</div>
      </div>

      <div className="lock__mid">
        <div className="lock__who">
          <div className="lock__face" data-known={member ? '' : undefined}>
            {member ? <Face picture={member.picture} name={member.name || member.email} size={96} /> : <Nobody />}
          </div>
          <div className="lock__name" data-empty={known ? undefined : ''}>
            {known ? (member ? firstOf(member.name) || member.email : known) : 'Dataroom'}
          </div>

          {wait ? (
            <div className="lock__wait" role="status">
              <span className="lock__spin" aria-hidden />
              <span className="sr-only">{member ? 'Logging in' : 'One moment'}</span>
            </div>
          ) : status === 'down' ? (
            <div className="lock__step">
              <p className="lock__said">Can’t reach Shrug.</p>
              <button type="button" className="lock__link" onClick={() => void refreshAccount()}>
                Try Again
              </button>
            </div>
          ) : step.at === 'email' ? (
            <form className="lock__step" onSubmit={send} noValidate>
              <label className="lock__field">
                <span className="sr-only">Email address</span>
                <input ref={field} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="Email" value={email} disabled={busy} onChange={(e) => (setEmail(e.target.value), setTold(''))} />
                <button type="submit" className="lock__go" aria-label="Continue" disabled={busy || !email.trim()} data-on={email.trim() ? '' : undefined}>
                  {busy ? <span className="lock__spin lock__spin--small" aria-hidden /> : <Arrow />}
                </button>
              </label>
              <p className="lock__hint" role={told ? 'alert' : undefined} data-bad={told ? '' : undefined}>
                {told || (step.asking ? 'Enter your email to request access.' : 'Enter your email to log in.')}
              </p>
            </form>
          ) : step.at === 'code' ? (
            <div className="lock__step">
              <label className="lock__code" data-bad={told ? '' : undefined}>
                <span className="sr-only">The six-digit code emailed to {email.trim()}</span>
                <input ref={field} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={6} value={code} disabled={busy} aria-invalid={told ? true : undefined} onChange={(e) => typed(e.target.value.replace(/\D/g, '').slice(0, 6))} />
                <span className="lock__boxes" aria-hidden>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <span key={i} data-cur={(!told && !busy && i === Math.min(code.length, 5)) || undefined}>
                      {code[i] ?? ''}
                    </span>
                  ))}
                </span>
              </label>
              <p className="lock__hint" role={told ? 'alert' : undefined} data-bad={told ? '' : undefined}>
                {told || (busy ? 'Checking…' : 'Enter the six-digit code we emailed you.')}
              </p>
              <div className="lock__links">
                <button type="button" className="lock__link" disabled={busy || left > 0} onClick={() => void send()}>
                  {left > 0 ? `Send Again in ${clock(left)}` : 'Send Again'}
                </button>
                <button type="button" className="lock__link" disabled={busy} onClick={() => go({ at: 'email', asking: false })}>
                  Use Another Email
                </button>
              </div>
            </div>
          ) : step.at === 'name' ? (
            <form className="lock__step" onSubmit={named} noValidate>
              <label className="lock__field">
                <span className="sr-only">Your name</span>
                <input ref={field} type="text" autoComplete="name" autoCapitalize="words" spellCheck={false} placeholder="Your name" maxLength={MOST.name} value={name} disabled={busy} onChange={(e) => (setName(e.target.value), setTold(''))} />
                <button type="submit" className="lock__go" aria-label="Continue" disabled={busy || !name.trim()} data-on={name.trim() ? '' : undefined}>
                  {busy ? <span className="lock__spin lock__spin--small" aria-hidden /> : <Arrow />}
                </button>
              </label>
              <p className="lock__hint" role={told ? 'alert' : undefined} data-bad={told ? '' : undefined}>
                {told || 'What should we call you?'}
              </p>
            </form>
          ) : step.at === 'request' ? (
            <form className="lock__step" onSubmit={ask} noValidate>
              <p className="lock__said">This email doesn’t have access yet.</p>
              <label className="lock__field">
                <span className="sr-only">Your name</span>
                <input ref={field} type="text" autoComplete="name" autoCapitalize="words" spellCheck={false} placeholder="Your name" maxLength={MOST.name} value={name} disabled={busy} onChange={(e) => (setName(e.target.value), setTold(''))} />
              </label>
              <label className="lock__field">
                <span className="sr-only">A note for Shrug’s team (optional)</span>
                <input type="text" autoComplete="off" placeholder="Add a note (optional)" maxLength={MOST.note} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
              </label>
              <button type="submit" className="lock__button" disabled={busy || !name.trim()}>
                {busy ? 'One moment…' : 'Request Access'}
              </button>
              {told && (
                <p className="lock__hint" role="alert" data-bad="">
                  {told}
                </p>
              )}
              <div className="lock__links">
                <button type="button" className="lock__link" disabled={busy} onClick={() => void other()}>
                  Use Another Email
                </button>
              </div>
            </form>
          ) : step.at === 'requested' ? (
            <div className="lock__step">
              <p className="lock__said">Request sent.</p>
              <p className="lock__hint">Your request is with Shrug’s team.</p>
              <div className="lock__links">
                <button type="button" className="lock__link" disabled={busy} onClick={() => void other()}>
                  Use Another Email
                </button>
              </div>
            </div>
          ) : (
            <div className="lock__step">
              <p className="lock__said">Too many tries.</p>
              <p className="lock__hint">{left > 0 ? `Try again in ${clock(left)}.` : 'You can try again now.'}</p>
              <div className="lock__links">
                <button type="button" className="lock__link" disabled={left > 0} onClick={() => go({ at: 'email', asking: false })}>
                  Try Again
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="lock__foot">
        {status === 'anon' && step.at === 'email' && (
          <button type="button" className="lock__ask" onClick={() => (setTold(''), setStep({ at: 'email', asking: !step.asking }), field.current?.focus({ preventScroll: true }))}>
            {step.asking ? 'Log In' : 'Request Access'}
          </button>
        )}
        {ACCOUNT_DEMO && status === 'anon' && <p className="lock__note">Demo: nothing is sent, and any six digits are right. invited@example.com is invited, team@example.com is Shrug’s team, and any other address can request access.</p>}
      </div>
    </div>
  )
}
