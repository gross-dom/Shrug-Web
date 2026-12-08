import { useEffect, useRef, useState, type FormEvent } from 'react'
import { firstOf, MOST } from '../../store/shared/dataroom'
import { MARK, onGround } from '../data/logo'
import '../styles/room.css'
import { account, ACCOUNT_DEMO, refreshAccount, saveProfile, start, verify, type Failed } from './account'
import { caretAtEnd, clock, COUNT, said, useLeft } from './Account'
import { loadPublished } from './content'
import { formatter, longDay } from './dates'
import { Face } from './Face'
import { hasReel, useReel } from './Reel'
import { beginAgain, cameBack, markIn, room } from './room'
import { useStore } from './store'

// The dataroom's logged-out screen (Dom, 7 Dec: "what the Mac would look like logged out with the time, with the
// screensaver, very much like we've designed for the screensaver thing, except it has the profile style login,
// the avatar in the middle. And in place of that login, where you would normally enter your password … it will
// have a basic version of the login experience. So email verification code, the 6-digit code").
//
// It is all there is on load: the screen saver's sky and its clock, and, low on the screen where a Mac keeps
// whose it is, Shrug's picture, small, with "Shrug VIP" under it and under that one field at a time (Dom, 9 Dec,
// with a picture of a Mac's: "The profile image is smaller, and further down the page. Please match closely,
// while recognising that we need log in/request access"). An address; the six digits emailed to it; and, the
// first time, a name ("We don't need the phone number, we can ask for the name"). Then the screen lifts off the
// desk, which is drawn only now (os/Desktop.tsx). Someone already logged in on this browser is shown it for the
// moment it takes to ask the server who they are.
//
// One button stands under the field, where a Mac writes what its password is for, and says what the address in
// the field would do (Dom, 8 Dec: "If I click 'Enquire' it shouldn't change to Log In. It should just change if I
// complete an email address. We need the Log In to change to Requested access if the email isn't whitelisted";
// 9 Dec: "people who get the URL will know that they have access and enter their email. Anyone else can get a
// simple - requested access statement/thing"):
//   Request Access     nothing is typed yet, or not a whole address. Pressed, it puts the caret in the field
//   Log In             a whole address is in the field. Pressed (or Return), the address is sent
//   Requested Access   that address is not invited: it has been put on the list for Shrug's team as a request
//                      (Settings → Dataroom Access), and there is no more to do here but type another. The
//                      button is all that says so
// An invited address, or one of the team's, is emailed its six digits ("We need the double authentication via the
// code in order to ensure that the right people's who the emails actually belong to are accessing"); nobody else
// is emailed anything. (Until 8 Dec an address was told it was not invited only once its six digits had proved
// it, and then asked for its name and a line of why.)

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
  /** An address. `asking`: they pressed Request Access, and are told what the address is for. */
  | { at: 'email'; asking: boolean }
  | { at: 'code'; again: number }
  /** In, and never named: what they are called. */
  | { at: 'name' }
  | { at: 'paused'; until: number }

/** A whole address: what turns the button at the foot into Log In. (The server reads it by the same rule but
 * for its last part, which here has to be two letters long, so that the button does not turn a letter early.) */
const WHOLE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const WORDS: Record<string, string> = {
  mail: 'We couldn’t send to that address. Check it and try again.',
  proof: 'That took too long. Confirm your email again.',
  anon: 'That took too long. Confirm your email again.',
}
const saidOf = (error: string) => WORDS[error] ?? said(error)

/** Shrug's own picture, which is whose screen this is until someone is in: the wordmark, white across a disc of
 * blue (Dom, 8 Dec: "a blue gradient SHRUG logo circle to go in the profile circle"). */
const Shrug = () => (
  <svg viewBox="0 0 100 100" aria-hidden>
    <defs>
      <linearGradient id="lock-blue" x1="0.15" y1="0" x2="0.85" y2="1">
        <stop offset="0" stopColor="#5fb0ff" />
        <stop offset="0.55" stopColor="#2f6df2" />
        <stop offset="1" stopColor="#1a3bc4" />
      </linearGradient>
    </defs>
    <circle cx="50" cy="50" r="50" fill="url(#lock-blue)" />
    <path d={MARK} fill="#fff" transform={onGround(0.66)} />
  </svg>
)

const Arrow = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M3.5 8h9M8.5 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** How wide the picture is: about a twentieth of the screen's height, as a Mac's is (styles/room.css, --lock-face). */
const faceFor = (tall: number) => Math.round(Math.min(64, Math.max(44, tall * 0.051)))

/** The longest the desk is kept waiting, once someone is in, for what Shrug's team has published. */
const PUBLISHED_WITHIN = 2500

export default function Lock({ onNear }: { /** Someone is about to be in: the desk may be fetched. */ onNear: () => void }) {
  const who = useStore(account, (a) => a)
  const inside = useStore(room, (r) => r.in)
  const [step, setStep] = useState<Step>({ at: 'email', asking: false })
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  /** The address that was sent and is not invited: it has asked for access. */
  const [asked, setAsked] = useState('')
  const [busy, setBusy] = useState(false)
  const [told, setTold] = useState('')
  const [wrongs, setWrongs] = useState(0)
  const [now, setNow] = useState(() => new Date())
  const [face, setFace] = useState(() => faceFor(window.innerHeight))
  /** The screen has lifted, and is gone. */
  const [gone, setGone] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  /** Someone has been in on this page: if they are put out, the page begins again. */
  const wasIn = useRef(false)
  /** They were in when this page was last up, and it has been loaded again under them (os/room.ts, `cameBack`):
   * until the server has said who is here, the logged-out screen is not put in front of them. */
  const [back, setBack] = useState(cameBack)

  // Who is here is asked of the server as the screen comes up
  useEffect(() => void refreshAccount(), [])
  // (and the desk is fetched meanwhile for someone coming back, who is about to be shown it)
  useEffect(() => {
    if (back) onNear()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (gone) return
    const tick = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(tick)
  }, [gone])

  useEffect(() => {
    if (gone) return
    const fit = () => setFace(faceFor(window.innerHeight))
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [gone])

  /** Someone coming back is waiting to be told who they are: the screen is not up (below). */
  const quiet = back && (who.status === 'checking' || (who.status === 'member' && !who.needs.profile))
  // What is behind it: the moving skies and Wallpapers' pictures in turn, with an arrow at each side (os/Reel.tsx)
  const reel = useReel(inside || gone || quiet)
  const [turns] = useState(hasReel)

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
  }, [gone, quiet])

  // What the server says of who is here decides what is up: someone in is let in, or asked their name first
  const status = who.status
  const needsName = who.status === 'member' && who.needs.profile
  useEffect(() => {
    if (status === 'member') {
      onNear()
      if (needsName) return setBack(false), setStep((was) => (was.at === 'name' ? was : (setTold(''), { at: 'name' })))
      let stop = false
      // What Shrug's team has published is asked for again, now that the server will say: the desk is drawn with it
      void Promise.race([!ACCOUNT_DEMO ? loadPublished().catch(() => {}) : Promise.resolve(), new Promise((done) => setTimeout(done, PUBLISHED_WITHIN))]).then(() => {
        if (stop) return
        wasIn.current = true
        markIn(true)
        room.set({ in: true })
      })
      return () => {
        stop = true
      }
    }
    if (status !== 'anon') return
    // (nobody is in: someone thought to be coming back is not, and is shown the screen)
    markIn(false)
    setBack(false)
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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, needsName])

  // The screen lifts once someone is in, and is then gone. (Someone coming back was never shown it: it is gone at once)
  useEffect(() => {
    if (!inside) return setGone(false)
    if (back) return setGone(true)
    const timer = setTimeout(() => setGone(true), 950)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inside])

  // Each field takes the keyboard as it comes up
  useEffect(() => {
    if (status === 'checking' || status === 'down' || inside) return
    const el = field.current
    if (!el) return
    el.focus({ preventScroll: true })
    if (el.type !== 'text' || step.at !== 'code') caretAtEnd(el)
  }, [step.at, status, inside, quiet])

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

  const address = email.trim()
  const whole = WHOLE.test(address)
  /** The address in the field has been sent, and is not invited: there is no more to do with it here. */
  const requested = step.at === 'email' && !!asked && asked === address.toLowerCase()

  /** Not invited, and so on the list as a request: the address stays in its field, and the button says so. */
  const waiting = () => {
    setAsked(address.toLowerCase())
    go({ at: 'email', asking: false })
  }

  const send = async (e?: FormEvent) => {
    e?.preventDefault()
    if (busy || requested) return
    if (!whole) return address ? setTold(saidOf('email')) : undefined
    setBusy(true)
    setTold('')
    const started = await start(address, true)
    setBusy(false)
    if ('error' in started) {
      // One sent a moment ago is still good: on to its six digits
      if (started.error === 'wait' && started.step) return go({ at: 'code', again: Date.now() + (started.retryIn ?? 45) * 1000 })
      return fail(started)
    }
    if (started.step === 'in') return
    if (started.step === 'requested') return waiting()
    onNear()
    go({ at: 'code', again: Date.now() + started.resendIn * 1000 })
  }

  const check = async (digits: string) => {
    setBusy(true)
    setTold('')
    const checked = await verify({ email: address, code: digits, byInbox: true })
    setBusy(false)
    if ('ok' in checked) return
    // (taken off the list since their six digits were sent)
    if ('step' in checked && checked.step === 'requested') return waiting()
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

  if (gone) return null

  const member = who.status === 'member' ? who : null
  const known = member ? member.name || member.email : step.at === 'email' || status !== 'anon' ? '' : address
  const wait = status === 'checking' || (member && !needsName)

  // Someone coming back, while the server is asked who they are and the desk is made ready: their wallpaper, and a
  // sign that something is on its way if it is slow. The logged-out screen is theirs only if the server says so
  if (quiet)
    return (
      <div className="lock-back" role="status" data-lock-back>
        <span className="lock-back__sign" aria-hidden>
          <span className="lock__spin" />
        </span>
        <span className="sr-only">One moment</span>
      </div>
    )

  return (
    <div ref={root} className="lock" role="dialog" aria-modal="true" aria-label="Log in" data-out={inside || undefined} style={{ ['--lock-face' as string]: `${face}px` }} {...(inside ? ({ inert: '' } as object) : null)}>
      {/* (the skies and the pictures in turn, where there are any: os/reel.ts. Without them, the screen saver's sky) */}
      {turns ? reel.view : <div className="saver__sky" />}
      <div className="saver__clock lock__clock">
        <div className="saver__date">{longDay(now)}</div>
        <div className="saver__time">{clockOf(now)}</div>
      </div>

      <div className="lock__mid">
        <div className="lock__who">
          <div className="lock__face" data-known={member ? '' : undefined}>
            {member ? <Face picture={member.picture} name={member.name || member.email} size={face} /> : <Shrug />}
          </div>
          <div className="lock__name" data-empty={known ? undefined : ''}>
            {known ? (member ? firstOf(member.name) || member.email : known) : 'Shrug VIP'}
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
                <input ref={field} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="Email" value={email} disabled={busy} onChange={(e) => (setEmail(e.target.value), setTold(''))}
                  // (a form whose button is switched off sends nothing on Return, so half an address is answered here)
                  onKeyDown={(e) => { if (e.key === 'Enter' && !whole) { e.preventDefault(); void send() } }} />
                <button type="submit" className="lock__go" aria-label="Log in" disabled={busy || !whole || requested} data-on={whole && !requested ? '' : undefined}>
                  {busy ? <span className="lock__spin lock__spin--small" aria-hidden /> : <Arrow />}
                </button>
              </label>
              {/* (the one button, where a Mac writes what its password is for) */}
              {status === 'anon' && (
                <button
                  type="button"
                  className="lock__ask"
                  data-says={requested ? 'requested' : whole ? 'login' : 'request'}
                  disabled={busy || requested}
                  onClick={() => {
                    if (whole) return void send()
                    setTold('')
                    setStep({ at: 'email', asking: true })
                    field.current?.focus({ preventScroll: true })
                  }}
                >
                  {requested ? 'Requested Access' : whole ? 'Log In' : 'Request Access'}
                </button>
              )}
              {/* (a line under it only where there is something to say: what went wrong, or what an address is asked for) */}
              <p className="lock__hint" role={told ? 'alert' : undefined} data-bad={told ? '' : undefined} data-none={told || (step.asking && !requested) ? undefined : ''}>
                {told || (step.asking && !requested ? 'Enter your email to request access.' : '')}
              </p>
              {requested && (
                <span className="sr-only" role="status">
                  Access requested. Your request is with Shrug’s team.
                </span>
              )}
            </form>
          ) : step.at === 'code' ? (
            <div className="lock__step">
              <label className="lock__code" data-bad={told ? '' : undefined}>
                <span className="sr-only">The six-digit code emailed to {email.trim()}</span>
                {/* (no maxLength: the email writes its code "123 456", and a field kept to six characters cut a paste of that to
                  "123 45" before the space was taken out; Dom, 8 Dec: "pasted only 5 digits") */}
                <input ref={field} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" value={code} disabled={busy} aria-invalid={told ? true : undefined} onChange={(e) => typed(e.target.value.replace(/\D/g, '').slice(0, 6))} />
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

      {/* (the way to the picture before and the one after: last, so that the keyboard comes to the field first) */}
      {turns && reel.arrows}

      {/* (in the demo only, out of the way at a corner: what an address does here) */}
      {ACCOUNT_DEMO && status === 'anon' && <p className="lock__note">Demo: nothing is sent, and any six digits are right. invited@example.com is invited, team@example.com is Shrug’s team, and any other address asks for access.</p>}
    </div>
  )
}
