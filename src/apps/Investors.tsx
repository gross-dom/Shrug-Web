import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Check, ChevronLeft } from 'lucide-react'
import { countOf, INVESTORS, pathOf, type Question, type Survey } from '../data/investors'
import { Window } from '../kit/window'
import { account, type Member } from '../os/account'
import { useThen } from '../os/era'
import { AppIcon } from '../os/icons'
import { launchApp } from '../os/launch'
import { useStore } from '../os/store'
import { track } from '../os/track'
import { closeApp } from '../os/wm'
import { CAN_POST, mailtoShrug, postToShrug } from '../phone/apps/outbox'
import '../styles/desk/investors.css'

// Accredited Investors Only (Dom, 27 Nov): a few questions, one to a page, set out as Apple sets a setup
// out: a large question, its choices as rows to press, one button.
//
// It needs an account (Dom, 1 Dec: "Obviously can't be accessed without an account"): asked for by nobody
// logged in, Log In is let down and this opens once they are in (os/wm.ts, NEEDS_ACCOUNT). So nothing here is
// written for someone logged out. There is one set of questions for whoever is logged in, whatever their
// level (data/investors.ts). The first is "Have you invested with Shrug previously?", and what follows goes
// by the answer: someone who has not is asked what, how much and how often; someone who has is asked about
// SPVs and which deals they want to see. Its last page’s button opens the Updates folder, where they see what they
// have access to, or the Shrug Capital Update, which is everyone's. The Updates folder's "Enquire about
// becoming an LP" opens this.
//
// What is sent goes where a letter written in Mail goes (src/phone/apps/outbox.ts): Shrug's inbox takes it
// as a form, with who to answer. The demo sends nothing and says so; a live site with no inbox yet hands it
// to the visitor's own mail app. Only the desktop has it.

type Answers = Record<string, string[]>
type Typed = Record<'name' | 'email' | 'note', string>

const ADDRESS = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Whether a question has been answered well enough to go on from. */
function answered(q: Question, answers: Answers, typed: Typed): boolean {
  if (q.kind !== 'fields') return (answers[q.id]?.length ?? 0) > 0
  return (q.fields ?? []).every((field) => field.optional || (field.kind === 'email' ? ADDRESS.test(typed[field.id].trim()) : typed[field.id].trim().length > 0))
}

/** What is sent to Shrug: each question they were asked by its name and what was answered, a line each. */
export function written(questions: Question[], answers: Answers, typed: Typed): string {
  return questions
    .map((q) => (q.kind === 'fields' ? (q.fields ?? []).filter((field) => typed[field.id].trim()).map((field) => `${field.label}: ${typed[field.id].trim()}`) : [`${q.label}: ${(answers[q.id] ?? []).join(', ')}`]))
    .flat()
    .join('\n')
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

function Fields({ q, typed, onType, then }: { q: Question; typed: Typed; onType: (next: Typed) => void; then: boolean }) {
  return (
    <div className="inv-fields">
      {(q.fields ?? []).map((field) => (
        <label key={field.id} className="inv-field">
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
            />
          )}
        </label>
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

/** What their account is, as it is said to Shrug with their answers: "LP · Shrug 2, Shrug 4", "Investor", or "Member" for someone not on the list. */
const levelOf = (who: Member) => (who.roles.length ? `${who.roles.join(' · ')}${who.funds.length ? ` · ${who.funds.join(', ')}` : ''}` : 'Member')

/** The questions, gone through by whoever is logged in. */
function Flow({ survey, who }: { survey: Survey; who: Member }) {
  // -1 is its first page, the questions are 0 and up, and the last is the page after them
  const [step, setStep] = useState(-1)
  const [dir, setDir] = useState<1 | -1>(1)
  /** In 2002 it is set out as that system's Setup Assistant was (Dom's pictures of it, 30 Nov): styles/era-2002-apps.css. */
  const then = useThen()
  const [answers, setAnswers] = useState<Answers>({})
  const [typed, setTyped] = useState<Typed>({ name: who.name, email: who.email, note: '' })
  const [state, setState] = useState<'asking' | 'sending' | 'failed'>('asking')
  const [how, setHow] = useState<'sent' | 'demo' | 'handed' | null>(null)
  // The first question, and then the ones its answer leads to (none, until it is answered)
  const path = pathOf(survey, answers)
  const questions = [survey.first, ...(path?.questions ?? [])]
  const total = countOf(survey, answers)
  const q = step >= 0 && step < total ? (questions[step] ?? null) : null
  const done = step >= total
  const last = step === total - 1 && !!path
  const ready = !q || answered(q, answers, typed)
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
  const text = written(questions, answers, typed)
  const send = () => {
    if (state === 'sending' || !path) return
    setState('sending')
    // (who to answer is who is logged in; what their account is goes with it, so that Shrug can tell an LP's answers from anyone's)
    void postToShrug({ via: 'accredited', kind: path.id, from: (typed.name || who.name).trim(), email: (typed.email || who.email).trim(), account: levelOf(who), subject, text }).then((went) => {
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
    if (!ready) return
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
            {q.kind === 'fields' ? <Fields q={q} typed={typed} then={then} onType={(next) => (setTyped(next), setState('asking'))} /> : <Choices q={q} picked={answers[q.id] ?? []} onPick={(next) => (setAnswers({ ...answers, [q.id]: next }), setState('asking'))} onChosen={goesOn ? choose : undefined} />}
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
  return (
    <Window className="app invwin" lightsSize="large" body={{ className: 'invwin__body' }}>
      {who.status !== 'member' ? (
        // (it is open only for someone logged in: os/wm.ts. This is what a reload shows until it is known who is)
        <div className="inv inv--wait" role="status">
          One moment…
        </div>
      ) : (
        // (whoever is asked is asked from the start: another account begins the questions again)
        <Flow key={who.email} survey={INVESTORS} who={who} />
      )}
    </Window>
  )
}
