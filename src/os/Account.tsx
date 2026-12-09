import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Moon, Plus, Sun } from 'lucide-react'
import { anyFace, FACES } from '../../store/shared/faces'
import { hidden, phoneOf, POINTS, POINTS_PER_DOLLAR, type Picture } from '../../store/shared/rules'
import { account, ACCOUNT_DEMO, addPhone, askLogIn, closeLogIn, demoLink, fundDocs, isLP, isTeam, keyboardBack, logIn, logOut, provePhone, refreshAccount, saveProfile, start, textTo, unlocked, verify, type Failed, type Member, type Why } from './account'
import { asked } from './address'
import { Face } from './Face'
import { givenAddress } from './forwhom'
import { launchApp } from './launch'
import { useStore } from './store'
import { changeEra, era, nameThen } from './era'
import { setTheme, theme } from './theme'
import { onPhone } from '../phone/system'
import { APPS, type AppId } from './apps'
import { closeApp, wm } from './wm'

/** Whether an app can be opened from here: any of them on the desk, and on a phone the ones it has. */
const reachable = (app: AppId) => !wm.get().compact || onPhone(app)

// Log In, at the right of the menu bar, and the one sheet it lets down (design/v1: SignIn-*, SignedIn-*).
// Nothing else on the desk has a login of its own: something locked opens this same sheet, which then says
// what it was opened for.
//
// Logging in is an email first. Someone whose account has a number is texted six digits there, and those
// log them in. Every other address (one nobody has, one on the list, an account with no number) is proved by
// six digits to its inbox before a number is asked of it (Dom, 1 Dec: "On non-whitelisted emails, we jump
// straight to this step. We should still verify their email"), and that logs nobody in: the sheet then asks
// for a phone number ("Email confirmed"), texts it six digits, and it is those that finish the log-in. Until
// then the bar says Log In and nothing is unlocked; the sheet put away part-way leaves them logged out. A
// number that is on another account is refused in so many words, and nobody is logged in (Dom, 1 Dec: "I was
// still considered logged in even though my phone number was registered with another account"). Someone whose
// number is lost asks for the code by email in place of the text ("Email me a code"), is logged in by it, and
// may give a new number. The first time, a display name is asked for and nothing else: the account is given one
// of Shrug's faces for its picture, by chance, and nothing is said of choosing (Dom, 1 Dec: "Remove emojis from
// sign up flow. Just have them enter a name and randomly choose an emoji"); "Edit Name and Picture…" is where it
// is changed. Logged in, the bar shows their picture and first name, and the sheet their points, the ways to
// the store and to Updates, and Log Out.
// (With points off, store/shared/rules.ts, the sheet has no row for them: it begins with the way to My VIP.)

export const SAID: Record<string, string> = {
  email: 'That doesn’t look like an email address.',
  phone: 'That doesn’t look like a phone number. Start with the country code if it isn’t a US number.',
  mail: 'We couldn’t send to that address. Check it and try again.',
  // (the store could send nothing just now: it is not the address that is wrong. store/api/_lib/mail.ts, `Went`)
  send: 'We couldn’t send a code right now. Try again later.',
  text: 'We couldn’t text that number. Check it and try again.',
  wait: 'One was sent a moment ago. Give it a minute, then ask again.',
  expired: 'That code has run out. Send a new one.',
  // (Dom, 1 Dec: one number, one account. It is said once the number's six digits are right, and nobody is logged in)
  taken: 'That number is on another account. Use a different number, or log in with that account’s email.',
  // (an address stays proved for fifteen minutes while its number is waited for)
  proof: 'That took too long. Confirm your email again.',
  start: 'That address has an account. Start again with it.',
  confirm: 'To change your number, confirm your email first.',
  offline: 'No connection.',
  name: 'Add a name first.',
  picture: 'That picture didn’t work. Try another.',
}
export const said = (error: string) => SAID[error] ?? 'That didn’t work. Try again.'

/** What the sheet says at its head, for whatever opened it. */
export const HEADS: Record<NonNullable<Why> | 'plain', { head: string; lead: string }> = {
  plain: { head: 'Welcome to Shrug VIP', lead: 'Log in or sign up to get started.' },
  updates: { head: 'Log in to open Updates', lead: 'Updates is for Shrug’s LPs. Log in with your LP email.' },
  request: { head: 'Log in to request', lead: 'Log in or sign up to get started.' },
  post: { head: 'Log in to post', lead: 'Every photo on the wall has a name behind it. Yours is kept while you log in.' },
  price: { head: 'Log in to enquire', lead: 'Log in or sign up to get started.' },
  booth: { head: 'Log in to use Photo Booth', lead: 'Log in or sign up to get started.' },
  mail: { head: 'Log in to read this', lead: 'Some of Shrug’s mail is for people who are logged in.' },
  // (let down for someone already logged in, to ask what they are called: nobody is shown these two)
  name: { head: 'Welcome to Shrug VIP', lead: 'Log in or sign up to get started.' },
}

/** What the demo says under the field an address is typed into: which addresses reach which level (docs/access.md
 * has them in full). The domains the demo has listed are samples (store/shared/sample.ts), and are not named here. */
export const DEMO_ADDRESSES = 'Demo: nothing is sent. An address beginning “lp” is an LP. One at a listed domain is on the list. Any other is new.'

export const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five']
export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** A number as it is read: +1 (415) 555 0134. One from another country is left as it is dialed. */
export const pretty = (phone: string) => {
  const us = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(phone)
  return us ? `+1 (${us[1]}) ${us[2]} ${us[3]}` : phone
}

/** A number as it is typed, set out as it goes. An American number is the one the page expects; any other begins with a plus. */
export function shaped(typed: string): string {
  const plus = typed.trim().startsWith('+')
  const digits = typed.replace(/\D/g, '')
  if (!digits) return plus ? '+' : ''
  if (plus && !digits.startsWith('1')) return `+${digits.slice(0, 15)}`
  const n = (plus || (digits.length > 10 && digits.startsWith('1')) ? digits.slice(1) : digits).slice(0, 10)
  const [a, b, c] = [n.slice(0, 3), n.slice(3, 6), n.slice(6)]
  return `+1${a ? ` (${a}` : ''}${b ? `) ${b}` : ''}${c ? ` ${c}` : ''}`
}

/** The seconds left until a moment, counted down as they pass. */
export function useLeft(until: number) {
  const left = () => Math.max(0, Math.ceil((until - Date.now()) / 1000))
  const [seconds, setSeconds] = useState(left)
  useEffect(() => {
    setSeconds(left())
    if (until <= Date.now()) return
    const timer = setInterval(() => setSeconds(left()), 500)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until])
  return seconds
}

/** A photo made small and square before it is sent: the middle of it, 512 across. */
export async function squared(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((done, failed) => {
      const el = new Image()
      el.onload = () => done(el)
      el.onerror = () => failed(new Error('picture'))
      el.src = url
    })
    const side = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 512 })
    canvas.getContext('2d')!.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 512, 512)
    return canvas.toDataURL('image/jpeg', 0.86)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function Note({ children }: { children: ReactNode }) {
  return ACCOUNT_DEMO ? <p className="account__note">{children}</p> : null
}

/** Whether a number is all there: an American one is ten digits after its 1, and one from elsewhere eight at the least. */
export const enough = (phone: string) => {
  const digits = phone.replace(/\D/g, '')
  return digits.startsWith('1') ? digits.length >= 11 : digits.length >= 8
}

/** Six digits, in six boxes: one field under them takes the typing, a paste, or the code a phone offers from its texts. */
function Code({ value, bad, busy, label, onChange }: { value: string; bad: boolean; busy: boolean; label: string; onChange: (code: string) => void }) {
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => field.current?.focus(), [])
  // A wrong code stays in its boxes to be seen; the next digit typed begins a new one
  useEffect(() => {
    if (bad) field.current?.select()
  }, [bad])
  useEffect(() => {
    if (!busy) field.current?.focus()
  }, [busy])
  return (
    <label className="account__code" data-bad={bad || undefined}>
      <span className="sr-only">{label}</span>
      {/* (no maxLength: the email writes its code "123 456", and a field kept to six characters cut a paste of that
        to "123 45" before the space was taken out) */}
      <input ref={field} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" value={value} disabled={busy} aria-invalid={bad || undefined} onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      <span className="account__boxes" aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} data-cur={(!bad && i === Math.min(value.length, 5)) || undefined}>
            {value[i] ?? ''}
          </span>
        ))}
      </span>
    </label>
  )
}

/** Where the sheet is. */
type Stage =
  | { at: 'email' }
  /** Their address is proved (by its inbox, or by their link) and nobody is logged in yet: the number that finishes it. */
  | { at: 'phone' }
  /** Six digits: texted to a number just given to finish a first log-in (`new`, with `phone`), texted to the number on file, emailed, or texted to a number being added by someone logged in (`add`). */
  | { at: 'code'; kind: 'new' | 'text' | 'inbox' | 'add'; phone?: string; to?: string; byInbox?: boolean; again: number }
  | { at: 'paused'; until: number; what: 'number' | 'address' }
  /** Logged in, and giving a number: an account a payment made, which has none; or someone in by their inbox, whose number is lost. */
  | { at: 'addphone' }
  | { at: 'profile'; first: boolean }
  | { at: 'menu' }

/** Where a log-in had got to when the sheet was put away part of the way through, and what had been typed: the
 * step it was on, the address, the number and the digits in the boxes (Dom, 2 Dec: "If I tap away on the enter
 * phone number step of this flow, and re-click on log in // it should take me back to that step of the process
 * rather than having to restart entirely"). Let down again, the sheet is there, with the keyboard in that step's
 * field. It is kept for the page's life and nowhere else: a reload begins again, and nothing half done is
 * written down. What was said of a wrong try is not kept, so nothing stale is said again; a code's "send it
 * again" is a moment on the clock, and is as near as it was. Logged in, or out, it is forgotten. */
type Kept = { stage: Extract<Stage, { at: 'email' | 'phone' | 'code' | 'paused' }>; email: string; phone: string; code: string; wrongs: number }
let kept: Kept | null = null
/** The steps of a log-in that are kept: those of someone not logged in yet. */
const keepable = (stage: Stage): stage is Kept['stage'] => stage.at === 'email' || stage.at === 'phone' || (stage.at === 'code' && stage.kind !== 'add') || stage.at === 'paused'
/** The caret at the end of what is in a field, with nothing chosen. (A field for an address does not let its
 * selection be set: for that moment it is a plain field, which does, and then it is an address's again.) */
export function caretAtEnd(el: HTMLInputElement) {
  const end = el.value.length
  try {
    el.setSelectionRange(end, end)
  } catch {
    const type = el.type
    el.type = 'text'
    el.setSelectionRange(end, end)
    el.type = type
  }
}

/** Nothing kept: the next time the sheet is let down it begins at the address. */
export const forgetLogIn = () => {
  kept = null
}

/** The sheet's steps and what each says and asks. The desk lets it down from the menu bar; a phone brings it
 * up as a sheet of its own (src/phone/LogIn.tsx). */
export function Sheet({ who, why, says, hold, onDone }: { who: Member | null; why: Why; says?: string; hold: { current: boolean }; onDone: () => void }) {
  // Someone who has arrived by their personal link has proved their address by it, as six digits from their
  // inbox would, and is asked for their number at once (os/account.ts, `proved`: nobody is logged in by a link)
  const [linked] = useState(() => {
    const now = account.get()
    return !who && now.status === 'anon' && now.proved?.by === 'link' ? now.proved.email : null
  })
  /** Where it was put away part of the way through, for someone not logged in: it goes on from there. */
  const [from] = useState(() => (!who ? kept : null))
  // (someone logged in who has not yet said what they are called is asked that first, when it is let down for it)
  const [at, setStage] = useState<Stage>(() => (who ? (why === 'name' && who.needs.profile ? { at: 'profile', first: true } : { at: 'menu' }) : from ? from.stage : linked ? { at: 'phone' } : { at: 'email' }))
  // What is only for someone logged in is not shown to nobody: should they be logged out under it, it begins again
  const stage: Stage = !who && (at.at === 'menu' || at.at === 'profile' || at.at === 'addphone') ? { at: 'email' } : at
  // What someone is called is the one thing the sheet waits for: while it is asking for it the first time,
  // a press elsewhere or Escape does not put it away (a press that lands as the sheet changes would, and the
  // card would then have no name on it)
  hold.current = stage.at === 'profile' && stage.first
  // (an address they gave My VIP on this visit is offered again here, to go on with or to type over: giving it
  // there was not a log-in, and this is. os/forwhom.ts; Dom, 1 Dec)
  const [email, setEmail] = useState(() => from?.email ?? linked ?? givenAddress())
  const [phone, setPhone] = useState(() => from?.phone ?? '')
  // (six digits that were all there were tried already, and were wrong, or it would not be here: the boxes begin empty)
  const [code, setCode] = useState(() => (from && from.code.length < 6 ? from.code : ''))
  const [busy, setBusy] = useState(false)
  const [told, setTold] = useState('')
  /** Wrong guesses at the code that is out, where the server does not count them for the page (a texted code has five). */
  const [wrongs, setWrongs] = useState(() => from?.wrongs ?? 0)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const el = field.current
    if (!el) return
    el.focus()
    // (what is in the field was typed there before it was put away: the caret goes on from its end)
    caretAtEnd(el)
  }, [stage.at])
  // What a log-in has got to is kept as it goes, for the sheet to be let down on again; logged in, it is forgotten
  useEffect(() => {
    if (who) kept = null
    else if (keepable(at)) kept = { stage: at, email, phone, code, wrongs }
  }, [who, at, email, phone, code, wrongs])
  /** The address that is logging in: whoever is logged in already, or the one typed. */
  const address = () => (who?.email ?? email).trim()

  const go = (next: Stage) => {
    setTold('')
    setCode('')
    setWrongs(0)
    setStage(next)
    // (a step reached after the sheet was put away, an answer that came back late, is the one it opens on)
    if (!who && kept && keepable(next)) kept = { ...kept, stage: next, code: '', wrongs: 0 }
  }
  const fail = (failed: Failed, what: 'number' | 'address') => {
    if (failed.error === 'locked') return go({ at: 'paused', until: Date.now() + (failed.retryIn ?? 600) * 1000, what })
    // The address was proved too long ago for a number to finish it now: back to the email, which is still in its field
    if (failed.error === 'proof' && !who) {
      go({ at: 'email' })
      return setTold(said('proof'))
    }
    setTold(said(failed.error))
  }
  /** What comes after getting in: their name, the first time. */
  const onward = () => {
    const now = account.get()
    if (now.status !== 'member') return go({ at: 'email' })
    if (now.needs.profile) return go({ at: 'profile', first: true })
    onDone()
  }

  // ---- An email. `byInbox`: the six digits by email whatever the account says, for a number that is lost
  const sendEmail = async (e?: { preventDefault(): void }, byInbox = false) => {
    e?.preventDefault()
    setBusy(true)
    setTold('')
    const started = await start(address(), byInbox)
    setBusy(false)
    if ('error' in started) {
      // One sent a moment ago is still good: on to its six digits
      if (started.error === 'wait' && started.step) return go({ at: 'code', kind: started.step, to: started.to, byInbox, again: Date.now() + (started.retryIn ?? 45) * 1000 })
      return fail(started, 'address')
    }
    // (the test site alone: one of Shrug's team is logged in by their address. os/account.ts, `start`)
    if (started.step === 'in') return onward()
    // (the dataroom alone answers so, and it has a screen of its own: os/Lock.tsx)
    if (started.step === 'requested') return
    go({ at: 'code', kind: started.step, to: started.step === 'text' ? started.to : undefined, byInbox, again: Date.now() + started.resendIn * 1000 })
  }

  // ---- A number: the one that finishes a first log-in, or one being added to an account that is logged in
  const sendPhone = async (e: FormEvent) => {
    e.preventDefault()
    if (!phoneOf(phone)) return setTold(said('phone'))
    setBusy(true)
    setTold('')
    const adding = stage.at === 'addphone'
    const sent = adding ? await addPhone(phone) : await textTo(address(), phone)
    setBusy(false)
    if ('error' in sent) return fail(sent, 'number')
    go({ at: 'code', kind: adding ? 'add' : 'new', phone: sent.phone, again: Date.now() + sent.resendIn * 1000 })
  }

  // ---- Six digits
  const check = async (given: string) => {
    if (stage.at !== 'code') return
    setBusy(true)
    setTold('')
    const checked = stage.kind === 'add' ? await provePhone(stage.phone!, given) : await verify({ email: address(), code: given, phone: stage.kind === 'new' ? stage.phone : undefined, byInbox: stage.byInbox })
    setBusy(false)
    if (!('error' in checked)) {
      // The inbox's six digits, for an address with no account or an account with no number: the address is
      // proved, and nobody is logged in. The number that finishes it is next (Dom, 1 Dec)
      if ('step' in checked) return go({ at: 'phone' })
      // In by their inbox, their number being lost: they may give a new one now. (They are in all the same:
      // the sheet put away here leaves them logged in)
      if (stage.kind === 'inbox' && account.get().status === 'member') return go({ at: 'addphone' })
      return onward()
    }
    if (checked.error === 'wrong') {
      const left = checked.left ?? Math.max(0, 4 - wrongs)
      setWrongs((n) => n + 1)
      return setTold(`That code isn’t right. ${COUNT[left] ?? left} ${left === 1 ? 'try' : 'tries'} left.`)
    }
    // One number, one account (Dom, 1 Dec): back to the number, which is still in its field, and why. Nobody
    // is logged in by it; someone who was logged in already (adding a number) still is
    if (checked.error === 'taken') {
      go(stage.kind === 'add' ? { at: 'addphone' } : { at: 'phone' })
      return setTold(said('taken'))
    }
    fail(checked, stage.kind === 'inbox' ? 'address' : 'number')
  }
  const typed = (next: string) => {
    // After a wrong one, whatever is typed begins the next
    setTold((was) => (was && next.length < 6 ? '' : was))
    setCode(next)
    if (next.length === 6) check(next)
  }
  const again = async () => {
    if (stage.at !== 'code') return
    setBusy(true)
    setTold('')
    setCode('')
    const sent = stage.kind === 'add' ? await addPhone(stage.phone!) : stage.kind === 'new' ? await textTo(address(), stage.phone!) : await start(address(), stage.byInbox)
    setBusy(false)
    if ('error' in sent && sent.error !== 'wait') return fail(sent, stage.kind === 'inbox' ? 'address' : 'number')
    if ('step' in sent && sent.step === 'in') return onward()
    setWrongs(0)
    setStage({ ...stage, again: Date.now() + ('resendIn' in sent ? sent.resendIn : ('retryIn' in sent && sent.retryIn) || 45) * 1000 })
  }

  if (stage.at === 'email') {
    const words = HEADS[why ?? 'plain']
    return (
      <form className="account__form" onSubmit={sendEmail} noValidate>
        <h2 className="account__head">{words.head}</h2>
        <p className="account__lead">{says ?? words.lead}</p>
        <label className="account__field">
          <span className="sr-only">Email address</span>
          <input ref={field} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit" className="account__go" disabled={busy || !email.trim()}>
          {busy ? 'One moment…' : 'Continue'}
        </button>
        {told && (
          <p className="account__said" role="alert">
            {told}
          </p>
        )}
        <Note>{DEMO_ADDRESSES}</Note>
        <hr />
        <Appearance />
      </form>
    )
  }

  if (stage.at === 'phone' || stage.at === 'addphone') {
    const adding = stage.at === 'addphone'
    // (someone who came by their personal link, and has not since given another address)
    const byLink = !adding && linked !== null && address().toLowerCase() === linked
    return (
      <form className="account__form" onSubmit={sendPhone} noValidate>
        {/* (someone logged in with no number is someone whose payment made their account: they confirmed nothing) */}
        <h2 className="account__head">{adding ? (who?.needs.phone ? 'Add your number' : 'A new number') : byLink ? 'Welcome' : 'Email confirmed'}</h2>
        <p className="account__lead">
          {adding
            ? 'Add a phone number. It’s how you’ll log in next time, with a texted code.'
            : byLink
              ? `Your link confirmed ${linked}. Add a phone number to finish. It’s how you’ll log in next time.`
              : 'Add a phone number to finish. It’s how you’ll log in next time, with a texted code.'}
        </p>
        <label className="account__field">
          <span className="sr-only">Phone number</span>
          <input
            ref={field}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+1 (___) ___ ____"
            value={phone}
            onChange={(e) => {
              // Set out as it is typed, while the typing is at its end; an edit in its middle is left alone
              const el = e.target
              setPhone(el.selectionStart === el.value.length ? shaped(el.value) : el.value)
            }}
          />
        </label>
        <button type="submit" className="account__go" disabled={busy || !enough(phone)}>
          {busy ? 'Texting…' : 'Text Me a Code'}
        </button>
        {told && (
          <p className="account__said" role="alert">
            {told}
          </p>
        )}
        {!adding && !who && (
          <button type="button" className="account__link" onClick={() => go({ at: 'email' })}>
            Use a different email
          </button>
        )}
        {adding && told === SAID.confirm && (
          <button type="button" className="account__link" onClick={(e) => sendEmail(e, true)}>
            Email me a code
          </button>
        )}
        <Note>Demo: no text is sent.</Note>
      </form>
    )
  }

  // (someone texted at the number on file may ask for the six digits by email in its place: their number is lost.
  // And someone asked for the six digits in their inbox may go back to give another address: it is the step
  // straight after the address for everyone now, where until 1 Dec someone new had that way back at the number.
  // Since the sheet keeps its place when it is put away (Dom, 2 Dec), every step of someone not logged in has that
  // way back, so that beginning again is a press away: the texted codes and the pause too)
  if (stage.at === 'code') return <CodeStep stage={stage} who={who} email={email} code={code} busy={busy} told={told} onTyped={typed} onAgain={again} onEmail={stage.kind === 'text' ? () => sendEmail(undefined, true) : undefined} onOther={stage.kind !== 'add' && !who ? () => go({ at: 'email' }) : undefined} />

  if (stage.at === 'paused') return <Paused until={stage.until} what={stage.what} onOver={() => go(who ? { at: 'menu' } : { at: 'email' })} onHelp={onDone} onOther={!who ? () => go({ at: 'email' }) : undefined} />

  if (stage.at === 'profile') return <Profile who={who!} first={stage.first} onSaved={() => (stage.first ? onDone() : go({ at: 'menu' }))} />

  // ---- Logged in
  const me = who!
  const dollars = me.points / POINTS_PER_DOLLAR
  return (
    <div className="account__form account__menu">
      <div className="account__who">
        <Face picture={me.picture} name={me.name} size={36} />
        <div>
          <b>{me.name || me.email}</b>
          <small>{me.roles.length ? `${me.roles.join(' · ')}${me.funds.length ? ` · ${me.funds.join(', ')}` : ''}` : 'Member'}</small>
        </div>
      </div>
      <hr />
      {POINTS && (
        <div className="account__row account__row--still">
          Points
          <small>
            {me.points.toLocaleString('en-US')} pts · ${dollars.toLocaleString('en-US', { maximumFractionDigits: 2 })}
            {ACCOUNT_DEMO ? ' · demo' : ''}
          </small>
        </div>
      )}
      <button type="button" className="account__row" onClick={() => (onDone(), launchApp('myvip'))}>
        {`Open ${nameThen('myvip', APPS.myvip.name, era.get().is !== 'now')}`}
      </button>
      {isLP(account.get()) && reachable('updates') && (
        <button type="button" className="account__row" onClick={() => (onDone(), launchApp('updates'))}>
          Open Updates
        </button>
      )}
      {/* (Shrug's own team has the Dashboard, and nobody else is shown the way to it: os/account.ts, isTeam) */}
      {isTeam(account.get()) && reachable('dashboard') && (
        <button type="button" className="account__row" onClick={() => (onDone(), launchApp('dashboard'))}>
          Open Dashboard
        </button>
      )}
      {/* (and Settings: os/wm.ts, TEAM_ONLY. Today's alone) */}
      {isTeam(account.get()) && reachable('admin') && era.get().is === 'now' && (
        <button type="button" className="account__row" onClick={() => (onDone(), launchApp('admin'))}>
          Open Settings
        </button>
      )}
      {me.needs.phone && (
        <button type="button" className="account__row" onClick={() => go({ at: 'addphone' })}>
          Add a Phone Number…
        </button>
      )}
      <button type="button" className="account__row" onClick={() => go({ at: 'profile', first: false })}>
        Edit Name and Picture…
      </button>
      {/* (what was behind .VIP's cog, in a window of its own as About Shrug is: Dom, 9 Dec, "put it into the dropdown
          below dom -> below 'edit name and picture', call it 'My Profile'". apps/Profile.tsx) */}
      <button type="button" className="account__row" onClick={() => (onDone(), launchApp('profile'))}>
        My Profile
      </button>
      <hr />
      <Appearance />
      <hr />
      <button
        type="button"
        className="account__row"
        onClick={async () => {
          onDone()
          closeApp('updates')
          forgetLogIn()
          await logOut()
        }}
      >
        Log Out
      </button>
    </div>
  )
}

/** Light or dark (os/theme.ts): the desk's appearance, chosen here whoever is or is not logged in. */
function Appearance() {
  const is = useStore(theme, (t) => t.is)
  return (
    <>
      <div className="account__looks" role="group" aria-label="Appearance">
        <span>Appearance</span>
        <span className="account__seg">
          <button type="button" aria-pressed={is === 'light'} onClick={() => setTheme('light')}>
            <Sun size={13} strokeWidth={2.1} aria-hidden />
            Light
          </button>
          <button type="button" aria-pressed={is === 'dark'} onClick={() => setTheme('dark')}>
            <Moon size={13} strokeWidth={2.1} aria-hidden />
            Dark
          </button>
        </span>
      </div>
      <Era />
    </>
  )
}

/** Change Era (Beta), under Appearance: the desk as another year would have drawn it, and back (os/era.ts). It
 * is a row of the menu like the others (Dom, 30 Nov: "can just look like the other buttons in that menu (like
 * Open my VIP and just put beta in brackets after)"). */
function Era() {
  const is = useStore(era, (e) => e.is)
  return (
    <button type="button" className="account__row account__era" aria-pressed={is !== 'now'} onClick={changeEra}>
      {is === 'now' ? 'Change Era (Beta)' : 'Back to Today'}
    </button>
  )
}

function CodeStep({ stage, who, email, code, busy, told, onTyped, onAgain, onEmail, onOther }: { stage: Extract<Stage, { at: 'code' }>; who: Member | null; email: string; code: string; busy: boolean; told: string; onTyped: (code: string) => void; onAgain: () => void; /** For a code texted to the number on file: the way to have it by email, the number being lost. */ onEmail?: () => void; /** For a code sent to the inbox of someone not logged in: the way back, to give another address. */ onOther?: () => void }) {
  const wait = useLeft(stage.again)
  const inbox = stage.kind === 'inbox'
  return (
    <div className="account__form">
      <h2 className="account__head">{inbox ? 'Check your inbox' : 'Enter the code'}</h2>
      <p className="account__lead">{inbox ? `We emailed six digits to ${hidden((who?.email ?? email).trim())} to confirm it’s you.` : stage.phone ? `Texted to ${pretty(stage.phone)}.` : `Texted to your number ending in ${stage.to ?? '••'}.`}</p>
      <Code value={code} bad={!!told && code.length === 6} busy={busy} label={inbox ? 'The six digits we emailed' : 'The six digits we texted'} onChange={onTyped} />
      {told && (
        <p className="account__said" role="alert">
          {told}
        </p>
      )}
      {wait > 0 && !told ? (
        <p className="account__wait">Send it again in {clock(wait)}</p>
      ) : (
        <button type="button" className="account__link" disabled={busy} onClick={onAgain}>
          Send a new code
        </button>
      )}
      {onEmail && (
        <button type="button" className="account__link" disabled={busy} onClick={onEmail}>
          Email me a code
        </button>
      )}
      {onOther && (
        <button type="button" className="account__link" disabled={busy} onClick={onOther}>
          Use a different email
        </button>
      )}
      <Note>Demo: any six digits will do. 000000 is a wrong code.</Note>
    </div>
  )
}

function Paused({ until, what, onOver, onHelp, onOther }: { until: number; what: 'number' | 'address'; onOver: () => void; onHelp: () => void; /** For someone not logged in: the way back to the address, to begin again with it or another. */ onOther?: () => void }) {
  const left = useLeft(until)
  return (
    <div className="account__form">
      <h2 className="account__head">Too many tries</h2>
      <p className="account__lead">To keep your account safe, new codes are paused for this {what}.</p>
      <button type="button" className="account__go" disabled={left > 0} onClick={onOver}>
        {left > 0 ? `Try again in ${clock(left)}` : 'Try Again'}
      </button>
      <button type="button" className="account__link" onClick={() => (onHelp(), launchApp('messages'))}>
        Message Shrug for help
      </button>
      {onOther && (
        <button type="button" className="account__link" onClick={onOther}>
          Use a different email
        </button>
      )}
    </div>
  )
}

/** Make it yours: a display name, and a picture from Shrug's faces or a photo of their own. The first time
 * (`first`: the last step of signing up) it is the name alone: no picture is shown or chosen, and the account is
 * given one of the faces by chance as the name is kept (os/account.ts, `saveProfile`; Dom, 1 Dec). The pictures
 * are here for "Edit Name and Picture…", afterwards. */
function Profile({ who, first, onSaved }: { who: Member; first: boolean; onSaved: () => void }) {
  const [name, setName] = useState(who.name)
  // Someone with no picture yet is offered one of the faces, theirs to change
  const [picture, setPicture] = useState<Picture>(() => who.picture ?? { face: anyFace() })
  const [photo, setPhoto] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [told, setTold] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => field.current?.focus(), [])

  const chosen = async (picked: File | undefined) => {
    if (!picked) return
    try {
      const made = await squared(picked)
      setPhoto(made)
      setPicture({ url: made })
      setTold('')
    } catch {
      setTold(said('picture'))
    }
  }
  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setTold('')
    // (signing up, the name is all that is sent: which face they are given is not this sheet's to say)
    const changed = !first && JSON.stringify(picture) !== JSON.stringify(who.picture)
    const saved = await saveProfile({ name, ...(changed ? ('face' in picture ? { face: picture.face } : photo ? { photo } : {}) : {}) })
    setBusy(false)
    if ('error' in saved) return setTold(said(saved.error))
    onSaved()
  }
  const mine = 'url' in picture ? picture.url : null
  return (
    <form className="account__form" onSubmit={save} noValidate>
      <h2 className="account__head">{first ? 'What’s your name?' : 'Name and picture'}</h2>
      <label className="account__field">
        <span className="account__label">{first ? 'Your name' : 'Display name'}</span>
        <input ref={field} type="text" autoComplete="nickname" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p className="account__lead">Shown on your card and on anything you post.</p>
      {!first && (
        <div>
          <span className="account__label" id="account-picture">
            Picture
          </span>
          <div className="account__faces" role="radiogroup" aria-labelledby="account-picture">
            {FACES.map((face) => {
              const on = 'face' in picture && picture.face === face.id
              return (
                <button key={face.id} type="button" role="radio" aria-checked={on} aria-label={face.says} data-on={on || undefined} onClick={() => setPicture({ face: face.id })}>
                  <Face picture={{ face: face.id }} size={60} />
                </button>
              )
            })}
            <button type="button" role="radio" aria-checked={!!mine} aria-label={mine ? 'Your photo. Choose another' : 'Upload a photo'} data-on={!!mine || undefined} data-upload={!mine || undefined} onClick={() => file.current?.click()}>
              {mine ? <Face picture={{ url: mine }} size={60} /> : <Plus size={22} strokeWidth={2} aria-hidden />}
            </button>
          </div>
          <input ref={file} type="file" accept="image/*" style={{ display: 'none' }} tabIndex={-1} aria-hidden onChange={(e) => (chosen(e.target.files?.[0]), (e.target.value = ''))} />
        </div>
      )}
      <button type="submit" className="account__go" disabled={busy || !name.trim()}>
        {busy ? 'Saving…' : 'Done'}
      </button>
      {told && (
        <p className="account__said" role="alert">
          {told}
        </p>
      )}
    </form>
  )
}

export function AccountItem() {
  const who = useStore(account, (s) => s)
  const sheet = useStore(logIn, (s) => s)
  const box = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLButtonElement>(null)
  /** Whether nobody was logged in when the sheet was let down: so that what it unlocks is said once they are. */
  const came = useRef(false)
  /** Whether the sheet is asking, the first time, what someone is called: it stays until it is told (see Sheet). */
  const hold = useRef(false)

  useEffect(() => {
    // Arriving by a personal link (the server sends them to ?login=1, with their email proved by it and
    // nobody logged in yet), or asked to log in by an address: the sheet is let down. The switch is then
    // taken out of the address
    const arrived = asked('login')
    if (arrived === 'link') demoLink()
    refreshAccount().then(() => {
      if (arrived === null) return
      askLogIn()
      const url = new URL(window.location.href)
      for (const key of [...url.searchParams.keys()]) if (key.toLowerCase() === 'login') url.searchParams.delete(key)
      window.history.replaceState(window.history.state, '', url)
    })
  }, [])
  // Away from it, or Escape, puts the sheet away
  useEffect(() => {
    if (!sheet.open) return
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && !hold.current && closeLogIn()
    const keys = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      if (hold.current) return
      closeLogIn()
      // (to whatever asked for the sheet, a locked letter in Mail say; or to Log In in the bar)
      const to = keyboardBack()
      ;(to && !box.current?.contains(to) ? to : title.current)?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', keys, true)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', keys, true)
    }
  }, [sheet.open])

  const member = who.status === 'member' ? who : null
  // (logged in, however it came about, nothing of a log-in part of the way through is kept for the sheet)
  useEffect(() => {
    if (member) forgetLogIn()
  }, [member])
  useEffect(() => {
    if (sheet.open) came.current = !member
    // Only as it opens: who they are by the time it closes is the point
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet.open])

  const done = () => {
    const now = account.get()
    // An LP who has just come in is told their folder is open to them
    if (came.current && isLP(now) && now.status === 'member') unlocked.set({ at: Date.now(), docs: fundDocs(now) })
    came.current = false
    closeLogIn()
  }

  return (
    <div ref={box} className="menubar__account">
      <button ref={title} type="button" className="menubar__title menubar__login" data-open={sheet.open || undefined} data-in={member ? '' : undefined} aria-haspopup="dialog" aria-expanded={sheet.open} onClick={() => (sheet.open ? !hold.current && closeLogIn() : askLogIn())}>
        {member ? (
          <>
            <Face picture={member.picture} name={member.name} size={18} />
            {member.first || 'Account'}
          </>
        ) : (
          'Log In'
        )}
      </button>
      {sheet.open && who.status !== 'checking' && (
        <div className="account" role="dialog" aria-label={member ? 'Your account' : 'Log in'}>
          <Sheet who={member} why={sheet.why} says={sheet.says} hold={hold} onDone={done} />
        </div>
      )}
    </div>
  )
}
