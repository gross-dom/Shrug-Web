import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { isOn } from './address'
import { setEra } from './era'

// The way out of 2002 that is not a button (Dom, 28 Nov): a file on that year's desk that looks like a script
// for the Terminal. Opened, it runs: a Terminal window of the time types out what it is doing, which is
// finding out that this was never a computer; the desk comes apart and is drawn into a black hole in the
// middle of the screen, as if something had got into it; the screen says, in the manner of a machine that
// has given up, that it must restart; a start-up of the old kind scrolls by; and the page is loaded again,
// as today's desk. It is a joke the site plays on itself, and it is only ever a picture: nothing is run,
// nothing is asked of whoever is looking, and nothing of theirs is touched but which year the desk is.
//
// While the Terminal is still typing, the desk starts to go wrong the way a machine with something in it does:
// boxes that say what has failed arrive one after another, wherever there is room, faster than they could
// be answered. They say what the Terminal says: that there is no computer here.
//
// It can be left at any moment (Escape, or Skip), which goes straight to today's desk. Someone who has asked
// their machine for less motion is shown none of the falling in: the desk goes dark, says it must restart,
// and comes back. Nothing in it flickers. `?still` runs it quickly, for the checks.

type Phase = 'idle' | 'terminal' | 'hole' | 'panic' | 'boot'

const FILE = 'do_not_open.command'

/** What the Terminal types, a line at a time: [what, how long before the next]. A line that begins `%` is typed by hand, a letter at a time. */
const SCRIPT: [string, number][] = [
  ['Last login: Sat Nov 28 2002 on ttyp1', 350],
  [`%./${FILE}`, 500],
  ['Checking the year ................ 2002', 420],
  ['Checking the calendar ............ it is not 2002', 520],
  ['Looking for the computer ......... none found', 520],
  ['This is a website. It was always a website.', 700],
  ['Unloading pinstripes ............. ok', 300],
  ['Unloading gel buttons ............ ok', 300],
  ['Unloading the Dock ............... not responding', 520],
  ['WARNING: the desktop is 61% there', 320],
  ['WARNING: the desktop is 34% there', 320],
  ['WARNING: the desktop is 8% there', 420],
  ['kernel: a hole has opened in the middle of the screen', 600],
]

/** The line of the script at which things start to fail. */
const FAILS_AT = 'Unloading the Dock'

/** The boxes that pile up: [what has failed, the small print, how far across, how far down (each 0 to 1 of the room there is)]. */
const ALERTS: [string, string, number, number][] = [
  ['The Dock has unexpectedly quit.', 'It was a row of pictures.', 0.04, 0.13],
  ['The Finder cannot find itself.', 'It has looked everywhere.', 0.93, 0.08],
  ['The year 2002 is no longer available.', 'Try a later one.', 0.9, 0.73],
  ['There is no hard disk.', 'There never was a hard disk.', 0.07, 0.7],
  ['The desktop is not a desktop.', 'It is a web page, and it has found out.', 0.47, 0.05],
  ['The Trash is filling up with desktop.', 'Nothing can be done about this.', 0.99, 0.41],
  ['You opened it.', `The file was called ${FILE}.`, 0, 0.42],
]

/** The start-up that scrolls by afterwards. */
const BOOT = ['Shrug BootROM 4.2f1', 'Testing memory ............ it remembers', 'Leaving 2002 .............. done', 'Mounting the present ...... done', 'Finding the Dock .......... found, and round again', 'Putting windows back ...... done', 'Pinstripes ................ none (good)', 'Starting today’s desktop']

const prefersLess = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function EraReboot() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [lines, setLines] = useState<string[]>([])
  const [typing, setTyping] = useState('')
  const [booted, setBooted] = useState(0)
  const [alerts, setAlerts] = useState(0)
  /** Picked, as a desk's icon is by one click of a mouse: the next click opens it. */
  const [picked, setPicked] = useState(false)
  const press = useRef({ pointer: 'mouse', again: false })
  const way = useRef<HTMLButtonElement>(null)
  const timers = useRef<number[]>([])
  const falling = useRef<Animation[]>([])
  const layer = useRef<HTMLDivElement>(null)
  /** How fast it goes: as written, or four times as fast where the address holds the desk still (the checks). */
  const pace = isOn('still') ? 0.25 : 1
  const later = (ms: number, then: () => void) => timers.current.push(window.setTimeout(then, ms * pace))
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  /** The year is today's again, and is taken out of the address if it was asked for there. */
  const today = () => {
    setEra('now')
    try {
      // (the rest of what the address asks for is left exactly as it was written)
      const url = new URL(window.location.href)
      const rest = url.search
        .replace(/^\?/, '')
        .split('&')
        .filter((part) => part && decodeURIComponent(part.split('=')[0]).toLowerCase() !== 'era')
      url.search = rest.length ? `?${rest.join('&')}` : ''
      window.history.replaceState(window.history.state, '', url)
    } catch {
      // The address stays as it was: the year that is kept is today's all the same
    }
  }

  /** Today's desk, by loading the page again. */
  const restart = () => {
    today()
    window.location.reload()
  }

  /** Left part-way: whatever was falling is put back where it was, and the desk is today's, with no restart. */
  const skip = () => {
    clear()
    falling.current.forEach((a) => a.cancel())
    falling.current = []
    setPhase('idle')
    today()
  }

  const run = () => {
    if (phase !== 'idle') return
    setLines([])
    setTyping('')
    setBooted(0)
    setAlerts(0)
    setPicked(false)
    setPhase('terminal')
    let at = 300
    SCRIPT.forEach(([text, wait]) => {
      if (text.startsWith('%')) {
        const said = text.slice(1)
        ;[...said].forEach((_, i) => later(at + i * 45, () => setTyping(said.slice(0, i + 1))))
        at += said.length * 45 + 200
        later(at, () => (setTyping(''), setLines((was) => [...was, `[shrug:~] you% ${said}`])))
      } else {
        later(at, () => setLines((was) => [...was, text]))
        // (from here on the boxes arrive, a quarter of a second apart, while the Terminal goes on counting down)
        if (text.startsWith(FAILS_AT)) ALERTS.forEach((_, i) => later(at + 260 + i * 250, () => setAlerts(i + 1)))
      }
      at += wait
    })
    later(at, () => setPhase('hole'))
    const fall = prefersLess() ? 900 : 2600
    later(at + fall, () => setPhase('panic'))
    later(at + fall + 3600, () => setPhase('boot'))
    BOOT.forEach((_, i) => later(at + fall + 3600 + 300 + i * 260, () => setBooted(i + 1)))
    later(at + fall + 3600 + 300 + BOOT.length * 260 + 900, restart)
  }

  // The desk falls into the hole: each thing on it is drawn to the middle of the screen, turning and
  // shrinking, the nearest first. (Not for someone who has asked for less motion: the desk only goes dark.)
  useEffect(() => {
    if (phase !== 'hole' || prefersLess()) return
    const os = layer.current?.closest('.os')
    if (!os) return
    const cx = window.innerWidth / 2
    const cy = window.innerHeight / 2
    const things = [...os.querySelectorAll<HTMLElement>('.wf[data-open], .desk__cell, .desk-note, .notify__card, .sf, .aw, .era-file, .dock__item, .dock__shelf, .menubar, .era-term, .era-alert')]
    const far = Math.hypot(cx, cy)
    falling.current = things.map((el, i) => {
      const r = el.getBoundingClientRect()
      const dx = cx - (r.left + r.width / 2)
      const dy = cy - (r.top + r.height / 2)
      const near = Math.hypot(dx, dy) / far
      return el.animate(
        [
          { transform: 'translate(0, 0) rotate(0) scale(1)', opacity: 1 },
          { transform: `translate(${dx * 0.55}px, ${dy * 0.55}px) rotate(${i % 2 ? 140 : -140}deg) scale(0.55)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${i % 2 ? 540 : -540}deg) scale(0)`, opacity: 0 },
        ],
        { duration: 1500 * pace, delay: (180 + near * 800) * pace, easing: 'cubic-bezier(0.55, 0, 0.9, 0.35)', fill: 'forwards' },
      )
    })
    return () => {
      falling.current.forEach((a) => a.cancel())
      falling.current = []
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // Escape leaves it, whatever it is doing
  useEffect(() => {
    if (phase === 'idle') return
    const keys = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      skip()
    }
    document.addEventListener('keydown', keys, true)
    return () => document.removeEventListener('keydown', keys, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  // Once it is running, the keyboard is on the way out of it
  useEffect(() => {
    if (phase === 'terminal') way.current?.focus({ preventScroll: true })
  }, [phase])

  useEffect(
    () => () => {
      clear()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const says =
    phase === 'terminal'
      ? 'A Terminal window is running a script, and boxes saying what has failed are piling up. It is only a picture.'
      : phase === 'hole'
        ? 'The desktop is falling into a black hole. It is only a picture.'
        : phase === 'panic'
          ? 'This desktop needs to restart. It was a website the whole time.'
          : phase === 'boot'
            ? 'Restarting, as today’s desktop.'
            : ''

  return (
    <div ref={layer} className="era-reboot" data-phase={phase}>
      <button
        type="button"
        className="era-file"
        data-picked={picked || undefined}
        aria-label={`${FILE}, a script. Open it`}
        disabled={phase !== 'idle'}
        onPointerDown={(e) => {
          press.current = { pointer: e.pointerType, again: picked }
          if (e.pointerType === 'mouse') setPicked(true)
        }}
        onBlur={() => setPicked(false)}
        onClick={(e) => {
          // As a desk's icon opens: a mouse picks it with one click and opens it with the next (a double-click
          // is the two together); a finger or the keyboard (a click with no count) opens it at once
          const { pointer, again } = press.current
          if (pointer !== 'mouse' || e.detail === 0 || again) run()
        }}
      >
        <span className="era-file__icon" aria-hidden>
          <span className="era-file__prompt">&gt;_</span>
        </span>
        <span className="era-file__name">{FILE}</span>
      </button>
      {/* (what it does is drawn over the whole screen, the menu bar and the Dock too: on the desk itself, not among its windows) */}
      {phase !== 'idle' &&
        createPortal(
          <div className="era-show" data-phase={phase}>
            <p className="sr-only" role="status" aria-live="polite">
              {says}
            </p>
            {(phase === 'terminal' || phase === 'hole') && (
              <div className="era-term" aria-hidden>
                <div className="era-term__bar">
                  <span className="era-term__lights">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="era-term__title">Terminal — tcsh (ttyp1)</span>
                </div>
                <pre className="era-term__body">
                  {lines.join('\n')}
                  {lines.length ? '\n' : ''}
                  {phase === 'terminal' && (
                    <>
                      {typing ? `[shrug:~] you% ${typing}` : ''}
                      <span className="era-term__cursor" />
                    </>
                  )}
                </pre>
              </div>
            )}
            {(phase === 'terminal' || phase === 'hole') &&
              ALERTS.slice(0, alerts).map(([what, small, x, y], i) => (
                <div key={i} className="era-alert" aria-hidden style={{ '--x': x, '--y': y } as CSSProperties}>
                  <div className="era-alert__bar">
                    <span className="era-term__lights">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                  <div className="era-alert__body">
                    <span className="era-alert__sign">!</span>
                    <p className="era-alert__what">{what}</p>
                    <p className="era-alert__small">{small}</p>
                    <span className="era-alert__ok">OK</span>
                  </div>
                </div>
              ))}
            {phase === 'hole' && <div className="era-hole" aria-hidden />}
            {(phase === 'panic' || phase === 'boot') && (
              <div className="era-dark" aria-hidden>
                {phase === 'panic' ? (
                  <div className="era-panic">
                    <span className="era-panic__mark">
                      <i />
                    </span>
                    <p lang="en">This desktop needs to restart. It was a website the whole time.</p>
                    <p lang="fr">Ce bureau doit redémarrer. C’était un site web depuis le début.</p>
                    <p lang="de">Dieser Schreibtisch muss neu starten. Er war die ganze Zeit eine Website.</p>
                    <p lang="ja">このデスクトップは再起動が必要です。最初からずっとウェブサイトでした。</p>
                  </div>
                ) : (
                  <pre className="era-boot">{BOOT.slice(0, booted).join('\n')}</pre>
                )}
              </div>
            )}
            <button ref={way} type="button" className="era-skip" onClick={skip}>
              Skip
            </button>
          </div>,
          layer.current?.closest('.os') ?? document.body,
        )}
    </div>
  )
}
