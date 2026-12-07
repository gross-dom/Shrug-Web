import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Check, ChevronLeft } from 'lucide-react'
import { accountLine, countOf, pathOf, questionsOf, surveyFor, written, wrongWith, type Answers, type Question, type Typed } from '../data/investors'
import { Window } from '../kit/window'
import type { Level } from '../../store/shared/events'
import { account, isTeam, levelOf, type Account } from '../os/account'
import { useThen } from '../os/era'
import { AppIcon } from '../os/icons'
import { launchApp } from '../os/launch'
import { settings } from '../os/settings'
import { useStore } from '../os/store'
import { track } from '../os/track'
import { closeApp } from '../os/wm'
import { CAN_POST, mailtoShrug, postToShrug } from '../phone/apps/outbox'
import '../styles/desk/investors.css'

// Accredited Investors Only (Dom, 27 Nov): a few questions, one to a page, set out as Apple sets a setup
// out: a large question, its choices as rows to press, one button.
//
// Anyone opens it, logged in or not (Dom, 1 Dec, evening: the flow "requires a real email at the end of the
// survey and does not require log-in to use". For a day before that it needed an account, and Log In was let
// down for a visitor who asked for it). There is one set of questions for everyone, whatever their level
// (data/investors.ts), but for its first page, its first and last questions and its last page, which Shrug's
// team can word for logged out, logged in, whitelisted or LPs in Settings (Dom, 7 Dec); as built they are
// everyone's, and the same for all. The first is "Have you invested with Shrug previously?", and what follows goes by the
// answer: someone who has not is asked what, how much and how often; someone who has is asked about SPVs and
// which deals they want to see. Either way the last question is where Shrug can write back: an email address,
// which must be a real one (data/investors.ts, wrongWith: what is wrong with it is said under the field, and
// Submit waits), and a name. Someone logged in is not asked to type either (Dom, 8 Dec: "If the person is logged
// in we should just use the email they're logged in with and confirm it's where we should reach them"): they are
// shown the address they logged in with, Submit confirms it, and "Use another address" brings the fields, with
// their own in both. Nothing is sent to the address and no code confirms it: that would be the log-in Dom asked
// it not to have. Its last page’s
// button opens the Updates folder, where they see what they have access to, or the Shrug Capital Update, which
// is everyone's. The Updates folder's "Enquire about becoming an LP" opens this.
//
// What is sent goes where a letter written in Mail goes (src/phone/apps/outbox.ts): Shrug's inbox takes it
// as a form, with the address they gave as who to answer, and says whether they were logged in and as what.
// The demo sends nothing and says so; a live site with no inbox yet hands it to the visitor's own mail app.
// Only the desktop has it.

/** Whether a question has been answered well enough to go on from. An email address must be a real one. */
function answered(q: Question, answers: Answers, typed: Typed): boolean {
  if (q.kind !== 'fields') return (answers[q.id]?.length ?? 0) > 0
  return (q.fields ?? []).every((field) => field.optional || (field.kind === 'email' ? !wrongWith(typed[field.id]) : typed[field.id].trim().length > 0))
}

function Choices({ q, picked, onPick, onChosen }: { q: Question; picked: string[]; onPick: (next: string[]) => void; onChosen?: (next: string[]) => void }) {
  const many = q.kind === 'many'
  // (where there is one answer, the row that is pressed is it, and the next question comes: `onChosen`)
  const press = (choice: string) => (many ? onPick(picked.includes(choice) ? picked.filter((c) => c !== choice) : [...picked, choice]) : (onChosen ?? onPick)([choice]))
  /** Up and down the rows with the arrows, as a list is gone along. */
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const rows = [...e.currentTarget.querySelectorAll<HTMLElement>('button')]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    e.preventDefault()
    rows[Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
  }
  return (
    <div className="inv-choices" role={many ? 'group' : 'radiogroup'} aria-label={q.title} data-many={many || undefined} data-long={(q.choices?.length ?? 0) > 6 || undefined} onKeyDown={onKey}>
      {(q.choices ?? []).map((choice) => {
        const on = picked.includes(choice)
        return (
          <button key={choice} type="button" className="inv-choice" role={many ? 'checkbox' : 'radio'} aria-checked={on} onClick={() => press(choice)}>
            <span>{choice}</span>
            <i aria-hidden>{on && <Check size={13} strokeWidth={3.4} />}</i>
          </button>
        )
      })}
    </div>
  )
}

/** `wrong` is what is wrong with the email address, once it is time to say so (see `told`, in Flow): it is said
 * under that field. `onLeave` is told when the address's field is left. */
function Fields({ q, typed, onType, then, wrong, onLeave }: { q: Question; typed: Typed; onType: (next: Typed) => void; then: boolean; wrong: string | null; onLeave: () => void }) {
  return (
    <div className="inv-fields">
      {(q.fields ?? []).map((field) => (
        <Fragment key={field.id}>
          <label className="inv-field" data-wrong={(field.kind === 'email' && !!wrong) || undefined}>
            {/* (in 2002 a field is named at its left with a colon, and says under its name that it may be left
                empty, as that system's assistant set a form out; it had no words waiting inside a field) */}
            <span>
              {then && !/[?:.]$/.test(field.label) ? `${field.label}:` : field.label}
              {then && field.optional && <small>(optional)</small>}
            </span>
            {field.kind === 'words' ? (
              <textarea rows={3} placeholder={then ? undefined : field.hint} value={typed[field.id]} onChange={(e) => onType({ ...typed, [field.id]: e.target.value })} />
            ) : (
              <input
                type={field.kind === 'email' ? 'email' : 'text'}
                inputMode={field.kind === 'email' ? 'email' : undefined}
                autoComplete={field.kind === 'email' ? 'email' : 'name'}
                autoCapitalize={field.kind === 'email' ? 'none' : 'words'}
                spellCheck={false}
                placeholder={then ? undefined : field.hint}
                value={typed[field.id]}
                onChange={(e) => onType({ ...typed, [field.id]: e.target.value })}
                {...(field.kind === 'email' ? { 'aria-required': true, 'aria-invalid': !!wrong || undefined, 'aria-describedby': 'inv-wrong', onBlur: onLeave } : null)}
              />
            )}
          </label>
          {/* (what is wrong with the address, in plain words, under its field: always there to be read out,
              and empty when nothing is. It is beside the field's label and not in it, so that the field keeps
              its own name) */}
          {field.kind === 'email' && (
            <p id="inv-wrong" className="inv-wrong" role="status">
              {wrong ?? ''}
            </p>
          )}
        </Fragment>
      ))}
    </div>
  )
}

/** How long a row that has just been pressed is shown ticked before the next question comes: long enough to see which. */
const CHOSEN_MS = 240
/** Where it ends (Dom, 1 Dec): its last page's button opens the Updates folder, in front, and the questions
 * are put away. There they see the documents they have access to, or the Shrug Capital Update, which is
 * everyone's. (It opened by itself after a moment until Dom's second note of 1 Dec: "don’t auto open updates".) */
const toUpdates = () => (launchApp('updates'), closeApp('investors'))

/** Whether they were logged in when they answered, and as what: said to Shrug with their answers (data/investors.ts). */
const accountOf = (who: Account) => accountLine(who.status === 'member' ? who : null)
/** What an account has for the last question's fields: a member's name and address, and nothing for anyone else. */
const ownOf = (who: Account) => (who.status === 'member' ? { name: who.name, email: who.email } : { name: '', email: '' })

/** The questions, gone through by anyone: logged in or not. */
function Flow({ who, level }: { who: Account; level: Level | null }) {
  // -1 is its first page, the questions are 0 and up, and the last is the page after them
  const [step, setStep] = useState(-1)
  // Its first page, first and last questions and last page are the ones most nearly for whoever is here
  // (data/investors.ts, surveyFor). On its first page they follow who is here; once the questions are begun
  // they are those of whoever began them, until the first page is gone back to, so that logging in or out
  // part-way changes no question that has been asked or answered
  const [began, setBegan] = useState(level)
  useEffect(() => {
    if (step < 0) setBegan(level)
  }, [level, step])
  const survey = surveyFor(step < 0 ? level : began)
  const [dir, setDir] = useState<1 | -1>(1)
  /** In 2002 it is set out as that system's Setup Assistant was (Dom's pictures of it, 30 Nov): styles/era-2002-apps.css. */
  const then = useThen()
  const [answers, setAnswers] = useState<Answers>({})
  const [typed, setTyped] = useState<Typed>({ ...ownOf(who), note: '' })
  // Someone logged in finds their name and address already there, and may change them. They are written in
  // when it is known who is here, and when that changes while the questions are open (they log in part-way,
  // or out): what the account wrote in is replaced, and what they typed themselves is left as they typed it
  const own = ownOf(who)
  const had = useRef(own)
  useEffect(() => {
    const before = had.current
    had.current = { name: own.name, email: own.email }
    if (before.name === own.name && before.email === own.email) return
    setTyped((t) => ({ ...t, name: !t.name.trim() || t.name === before.name ? own.name : t.name, email: !t.email.trim() || t.email === before.email ? own.email : t.email }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [own.name, own.email])
  /** Someone logged in has asked to be reached at another address than the one they logged in with: the last
   * question's fields are shown, as they are to anyone. */
  const [other, setOther] = useState(false)
  /** It is time to say what is wrong with the address: its field has been left, Submit has been tried, or the
   * page came with an address already in it. Until then nobody is told off for an address they are still typing. */
  const [told, setTold] = useState(false)
  const [state, setState] = useState<'asking' | 'sending' | 'failed'>('asking')
  const [how, setHow] = useState<'sent' | 'demo' | 'handed' | null>(null)
  // The first question, then the ones its answer leads to (none, until it is answered), and last where to write back
  const path = pathOf(survey, answers)
  const questions = questionsOf(survey, answers)
  const total = countOf(survey, answers)
  const q = step >= 0 && step < total ? (questions[step] ?? null) : null
  const done = step >= total
  const last = step === total - 1 && !!path
  const ready = !q || answered(q, answers, typed)
  // The last question, of someone logged in: the address they logged in with, to confirm (an address that
  // could not be written to, or one they have typed over, is asked for as it is of anyone)
  const confirming = !!q && q.kind === 'fields' && last && who.status === 'member' && !other && !!own.email && typed.email === own.email && !wrongWith(own.email)
  /** The next question, on its way after a row was pressed (see `choose`). */
  const chosen = useRef<ReturnType<typeof setTimeout>>()
  const go = (to: number) => {
    // (a row pressed a moment ago, and then Back: it is Back that is meant)
    clearTimeout(chosen.current)
    // (counted, os/track.ts: the questions begun, which is its first page left for the first of them)
    if (step < 0 && to === 0) track('survey_begun')
    setDir(to > step ? 1 : -1)
    setStep(to)
    setState('asking')
    // (an address that is already in the last question's field as its page comes is told at once what is wrong with it)
    setTold(!!typed.email.trim())
  }
  const page = useRef<HTMLDivElement>(null)

  // Each page, as it comes in, has the keyboard: its fields if it has any, or else its heading is what is read
  useLayoutEffect(() => {
    const el = page.current
    if (!el) return
    const field = el.querySelector<HTMLElement>('input, textarea')
    ;(field && !typed[q?.fields?.[0]?.id ?? 'name'] ? field : (el.querySelector<HTMLElement>('h1') ?? el)).focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  // A question with one answer needs no Continue (Dom, 1 Dec: "Clicking an item should take me to the next
  // step - I don’t need a continue button. I can always go backwards if I get it wrong."): the row pressed
  // is ticked, and the next question comes. Not the last question, whose button sends everything; not a
  // question that takes several answers, which cannot know when it has them all; and not in 2002, whose
  // assistant went on by its Continue.
  const goesOn = !!q && q.kind === 'one' && !last && !then
  useEffect(() => () => clearTimeout(chosen.current), [])
  const choose = (next: string[]) => {
    if (!q) return
    setAnswers({ ...answers, [q.id]: next })
    setState('asking')
    clearTimeout(chosen.current)
    chosen.current = setTimeout(() => go(step + 1), CHOSEN_MS)
  }

  const subject = path?.subject ?? ''
  const text = written(questions, answers, typed, accountOf(who))
  const send = () => {
    if (state === 'sending' || !path) return
    setState('sending')
    // (who to answer is the address they gave on the last page; whether they were logged in, and as what, goes
    // with it, so that Shrug can tell an LP's answers from anyone's)
    void postToShrug({ via: 'accredited', kind: path.id, from: typed.name.trim(), email: typed.email.trim(), account: accountOf(who), subject, text }).then((went) => {
      if (went === 'failed') return setState('failed')
      // (counted: the answers sent. In the demo, which sends nothing, that they were pressed to be)
      track('survey_sent')
      setHow(went)
      go(total)
    })
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (done) return toUpdates()
    // (Submit tried with the address wrong, by Return in its field: what is wrong is said, and the field has the keyboard)
    if (!ready) return q?.kind === 'fields' ? (setTold(true), page.current?.querySelector<HTMLElement>('input[type=email]')?.focus()) : undefined
    if (!last) return go(step + 1)
    // (a live site with no inbox yet: the button is a link to their own mail app, and this is not reached)
    if (CAN_POST) send()
  }

  return (
    <form className="inv" onSubmit={onSubmit} noValidate>
      <div className="inv-top">
        {/* (the way back is at the head, today; that assistant had it at the foot, beside Continue) */}
        {!then && step >= 0 && !done && (
          <button type="button" className="inv-back" aria-label="Back" onClick={() => go(step - 1)}>
            <ChevronLeft size={19} strokeWidth={2.4} aria-hidden />
          </button>
        )}
        {q && (
          <div className="inv-steps" role="img" aria-label={`Question ${step + 1} of ${total}`}>
            {Array.from({ length: total }, (_, i) => (
              <i key={i} data-on={i <= step || undefined} />
            ))}
          </div>
        )}
      </div>

      <div ref={page} key={step} className="inv-page" data-dir={dir} data-kind={q ? q.kind : done ? 'done' : 'intro'}>
        {step < 0 ? (
          <>
            <span className="inv-icon" aria-hidden>
              <AppIcon id="investors" />
            </span>
            <h1 tabIndex={-1}>{survey.intro.title}</h1>
            <p>{survey.intro.says}</p>
          </>
        ) : q ? (
          <>
            <h1 tabIndex={-1}>{q.title}</h1>
            {q.says && <p>{q.says}</p>}
            {confirming ? (
              <div className="inv-confirm" data-inv-confirm>
                <p className="inv-confirm__address">{own.email}</p>
                <button type="button" className="inv-confirm__other" onClick={() => setOther(true)}>
                  Use another address
                </button>
              </div>
            ) : q.kind === 'fields' ? (
              <Fields q={q} typed={typed} then={then} wrong={told ? wrongWith(typed.email) : null} onLeave={() => setTold(true)} onType={(next) => (setTyped(next), setState('asking'))} />
            ) : (
              <Choices q={q} picked={answers[q.id] ?? []} onPick={(next) => (setAnswers({ ...answers, [q.id]: next }), setState('asking'))} onChosen={goesOn ? choose : undefined} />
            )}
          </>
        ) : (
          <>
            <span className="inv-tick" aria-hidden>
              <Check size={34} strokeWidth={3} />
            </span>
            <h1 tabIndex={-1}>{survey.done.title}</h1>
            <p>{survey.done.says}</p>
            {how === 'demo' && <p className="inv-demo">Demo: nothing was sent.</p>}
          </>
        )}
      </div>

      <div className="inv-foot">
        <p className="inv-said" role="status" aria-live="polite">
          {state === 'failed' ? 'That didn’t send. Check your connection and try again.' : ''}
        </p>
        {(() => {
          // (a question that goes on by the row pressed has no button: the way back is at the window's head)
          if (goesOn) return null
          const key =
            last && !CAN_POST ? (
              // No inbox on this site yet: it is handed to their own mail app, written out
              <a className="inv-go" aria-disabled={!ready || undefined} href={ready ? mailtoShrug(subject, text) : undefined} onClick={() => ready && (setHow('handed'), go(total))}>
                Send from your mail app
              </a>
            ) : (
              <button type="submit" className="inv-go" aria-disabled={!ready || state === 'sending' || undefined}>
                {done ? survey.done.go : step < 0 ? survey.intro.go : last ? (state === 'sending' ? 'Sending…' : 'Submit') : 'Continue'}
              </button>
            )
          if (!then) return key
          return (
            <div className="inv-keys">
              {step >= 0 && !done && (
                <button type="button" className="inv-go inv-go--back" onClick={() => go(step - 1)}>
                  Go Back
                </button>
              )}
              {key}
            </div>
          )
        })()}
      </div>
    </form>
  )
}

export function InvestorsApp() {
  const who = useStore(account, (s) => s)
  // (whose level its words are chosen by: whoever is here, or, for one of the team looking at the desk as
  // someone of another level would have it in Settings, that level)
  const as = useStore(settings, (s) => s.as)
  const level = isTeam(who) && as ? as : levelOf(who)
  return (
    <Window className="app invwin" lightsSize="large" body={{ className: 'invwin__body' }}>
      {/* (anyone is asked, logged in or not: what they have answered is kept if they log in or out part-way) */}
      <Flow who={who} level={level} />
    </Window>
  )
}
