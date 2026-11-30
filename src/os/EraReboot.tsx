import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { isOn } from './address'
import { setEra } from './era'
import { AD_PICTURES, FILE, OUTBREAK, Popup, SIGNS, ScriptIcon, gapAfter } from './EraPops'

// The way out of 2002 that is not a button (Dom, 28 Nov): a file on that year's desk that looks like a script
// for the Terminal. Opened, it does what such a file did to a machine of that year, as nearly as a page can
// show it:
//
//   terminal   a Terminal window of the time opens and types the script's name. It looks around, and says so.
//   outbreak   it copies itself over the desk, file after file, while the Terminal's lines turn to errors and
//              windows open faster than they could be closed, each of its own kind (os/EraPops.tsx): the
//              system's boxes, a Copy that will take nineteen years, Force Quit with nothing responding, a
//              bomb from the system before, a browser's advertisements, a note. The Dock's icons bounce for
//              attention and the pointer is the wheel that turns while a machine is busy.
//   freeze     everything stops where it is, and bands of the screen are no longer the screen.
//   panic      a shade comes down over all of it and a grey panel says, in four languages, that it must
//              restart: what that system showed when its kernel gave up.
//   black      the screen goes out.
//   boot       a start-up of the old kind: white lines on black, a disk checked, the year found and removed.
//   starting   a blue screen, a panel, a bar that fills. And the page is loaded again, as today's desk.
//
// It is a joke the site plays on itself, and it is only ever a picture: nothing is run, nothing is asked of
// whoever is looking, and nothing of theirs is touched but which year the desk is. What the panel says is
// about the desktop, not their computer, and it restarts by itself.
//
// It can be left at any moment (Escape, or Skip, where the keyboard is put as it starts), which goes straight
// to today's desk with no restart. Someone who has asked their machine for less motion is shown the same
// windows with nothing bouncing, running, turning or coming down. Nothing in it flashes: the one thing that
// blinks is two small words, once a second. `?still` runs it at four times the pace, for the checks.

type Phase = 'idle' | 'terminal' | 'outbreak' | 'freeze' | 'panic' | 'black' | 'boot' | 'starting'

/** What the Terminal says, a line at a time: [what, how long before the next]. A line that begins `%` is typed by hand, a letter at a time; `!` alone is where the outbreak begins. */
const SCRIPT: [string, number][] = [
  ['Last login: Sat Nov 28 10:02:11 on ttyp1', 120],
  ['Welcome to Darwin!', 420],
  [`%./${FILE}`, 520],
  ['do_not_open 1.0', 360],
  ['looking around ...', 420],
  ['  /Users/you/Desktop            11 items', 160],
  ['  /Applications                  9 items', 160],
  ['  /Library/Desktop Pictures      1 item', 420],
  ['this will do nicely.', 520],
  ['!', 0],
  ['copying myself to /Users/you/Desktop ... done', 300],
  ['copying myself to /Users/you/Desktop ... done', 240],
  ['copying myself to /Applications/Dock.app ... done', 420],
  ['copying myself to /Applications/Portfolio.app ... done', 420],
  ['telling everyone in Group Chat ... done', 560],
  ['dyld: Dock can’t open library: /usr/lib/libdesktop.dylib (No such file or directory, errno = 2)', 520],
  ['Bus error', 300],
  ['Segmentation fault', 420],
  ['malloc: *** vm_allocate(size=4294967295) failed (error code=3)', 420],
  ['malloc: *** error: can’t allocate region', 360],
  ['tcsh: fork: Resource temporarily unavailable', 300],
  ['tcsh: fork: Resource temporarily unavailable', 300],
  ['WindowServer: out of windows', 480],
  ['kernel: do_not_open[412]: too many copies of do_not_open', 420],
  ['kernel: panic imminen', 0],
]

/** The start-up that scrolls by: [the line, how long before the next]. Short waits are a burst; long ones are the disk. */
const BOOT: [string, number][] = [
  ['Welcome to Open Firmware.', 260],
  [' ok', 200],
  ['0 > boot -v', 420],
  ['standard timeslicing quantum is 10000 us', 40],
  ['vm_page_bootstrap: 123706 free pages', 40],
  ['mig_table_max_displ = 68', 40],
  ['ShrugKit Component Version 2.0: root(builder):RELEASE/desktop', 40],
  ['_cppInit done', 40],
  ['DeviceTreeSupport done', 40],
  ['Recording startup extensions.', 240],
  ['using 1310 buffer headers and 655 cluster IO buffer headers', 40],
  ['BSD root: disk0s9, major 14, minor 9', 40],
  ['devfs on /dev', 300],
  ['/sbin/fsck -y', 160],
  ['** /dev/rdisk0s9', 80],
  ['** Root file system', 80],
  ['** Checking the year.', 420],
  ['** The year 2002 was found and removed.', 200],
  ['** Checking Catalog file.', 260],
  [`** ${FILE}: 1,048,576 copies found and removed.`, 300],
  ['** Checking volume bitmap.', 160],
  ['** The volume Shrug HD appears to be OK.', 320],
  ['Mounting local filesystems', 120],
  ['Starting virtual memory', 120],
  ['Configuring network', 160],
  ['Starting today’s desktop', 420],
]

/** What the panel says under its bar while the bar fills. */
const STEPS = ['Initializing network', 'Starting windows', 'Waking the Dock', 'Starting today’s desktop']

/** How many copies of itself the script leaves on the desk, and where each lands (0 to 1 across and down the desk; the same places each time). */
const COPIES = Array.from({ length: 46 }, (_, i) => {
  const part = (n: number) => (((i + 1) * n * 2654435761) >>> 8) % 1000
  return { x: part(7) / 1000, y: part(13) / 1000 }
})

const prefersLess = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SAYS: Record<Phase, string> = {
  idle: '',
  terminal: 'A Terminal window is running the script.',
  outbreak: 'The script is copying itself over the desk, and windows are opening faster than they could be closed: errors, advertisements, a system error. It is only a picture.',
  freeze: 'The desktop has stopped responding.',
  panic: 'Your desktop needs to restart. It will restart by itself in a few seconds.',
  black: 'Restarting.',
  boot: 'Restarting.',
  starting: 'Starting today’s desktop.',
}

export function EraReboot() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [lines, setLines] = useState<string[]>([])
  const [typing, setTyping] = useState('')
  const [copies, setCopies] = useState(0)
  const [pops, setPops] = useState(0)
  const [booted, setBooted] = useState(0)
  const [step, setStep] = useState(-1)
  /** Picked, as a desk's icon is by one click of a mouse: the next click opens it. */
  const [picked, setPicked] = useState(false)
  const press = useRef({ pointer: 'mouse', again: false })
  const timers = useRef<number[]>([])
  const layer = useRef<HTMLDivElement>(null)
  const way = useRef<HTMLButtonElement>(null)
  const ball = useRef<HTMLSpanElement>(null)
  const pointer = useRef({ x: -100, y: -100 })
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

  /** Left part-way: the desk is today's, with no restart. */
  const skip = () => {
    clear()
    setPhase('idle')
    today()
  }

  const run = () => {
    if (phase !== 'idle') return
    setLines([])
    setTyping('')
    setCopies(0)
    setPops(0)
    setBooted(0)
    setStep(-1)
    setPicked(false)
    setPhase('terminal')
    // (the advertisements' pictures are asked for now, to be there when their windows open)
    ;[...AD_PICTURES, ...SIGNS].forEach((src) => (new Image().src = src))
    let at = 300
    let out = 0
    SCRIPT.forEach(([text, wait]) => {
      if (text === '!') {
        out = at
        later(at, () => setPhase('outbreak'))
      } else if (text.startsWith('%')) {
        const said = text.slice(1)
        ;[...said].forEach((_, i) => later(at + i * 45, () => setTyping(said.slice(0, i + 1))))
        at += said.length * 45 + 200
        later(at, () => (setTyping(''), setLines((was) => [...was, `[shrug:~] you% ${said}`])))
      } else {
        later(at, () => setLines((was) => [...was, text]))
      }
      at += wait
    })
    // The outbreak: a copy of the file every seventh of a second, and the windows at their own quickening pace
    COPIES.forEach((_, i) => later(out + 250 + i * 140, () => setCopies(i + 1)))
    let opens = out + 500
    OUTBREAK.forEach((_, i) => {
      later(opens, () => setPops(i + 1))
      opens += gapAfter(i)
    })
    const frozen = Math.max(at, opens) + 450
    later(frozen, () => setPhase('freeze'))
    later(frozen + 1700, () => setPhase('panic'))
    later(frozen + 1700 + 3800, () => setPhase('black'))
    let boot = frozen + 1700 + 3800 + 800
    later(boot, () => setPhase('boot'))
    boot += 250
    BOOT.forEach(([, wait], i) => {
      later(boot, () => setBooted(i + 1))
      boot += wait
    })
    later(boot, () => setPhase('starting'))
    STEPS.forEach((_, i) => later(boot + 350 + i * 560, () => setStep(i)))
    later(boot + 350 + STEPS.length * 560 + 350, restart)
  }

  // While it is ill the desk says so to its stylesheet: the Dock's icons bounce, the pointer is put away for
  // the wheel, and at the freeze whatever was moving stops where it is
  useEffect(() => {
    const os = layer.current?.closest<HTMLElement>('.os')
    if (!os) return
    if (phase === 'outbreak' || phase === 'freeze' || phase === 'panic') os.dataset.sick = phase
    else delete os.dataset.sick
    return () => {
      delete os.dataset.sick
    }
  }, [phase])

  // The wheel goes where the pointer is (it is remembered from the start, to have the wheel begin there)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY }
      if (ball.current) ball.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [])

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

  const ill = phase === 'outbreak' || phase === 'freeze' || phase === 'panic'
  const dark = phase === 'black' || phase === 'boot' || phase === 'starting'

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
        <ScriptIcon />
      </button>
      {/* (the copies it makes of itself lie on the desk, under whatever windows are open) */}
      {ill &&
        COPIES.slice(0, copies).map((spot, i) => (
          <span key={i} className="era-file era-file--copy" aria-hidden style={{ '--x': spot.x, '--y': spot.y } as CSSProperties}>
            <ScriptIcon name={`do_not_open copy${i ? ` ${i + 1}` : ''}.command`} />
          </span>
        ))}
      {/* (the rest is drawn over the whole screen, the menu bar and the Dock too: on the desk itself, not among its windows) */}
      {phase !== 'idle' &&
        createPortal(
          <div className="era-show" data-phase={phase} data-less={prefersLess() || undefined}>
            <p className="sr-only" role="status" aria-live="polite">
              {SAYS[phase]}
            </p>
            {!dark && (
              <div className="era-pops" aria-hidden>
                <div className="era-pop era-pop--term">
                  <div className="era-pop__bar">
                    <span className="era-lights">
                      <i />
                      <i />
                      <i />
                    </span>
                    <span className="era-pop__title">Terminal — tcsh (ttyp1)</span>
                  </div>
                  <div className="era-term">
                    <pre>
                      {lines.join('\n')}
                      {lines.length ? '\n' : ''}
                      {phase === 'terminal' && typing ? `[shrug:~] you% ${typing}` : ''}
                      {phase === 'terminal' && <span className="era-term__cursor" />}
                    </pre>
                  </div>
                </div>
                {OUTBREAK.slice(0, pops).map((pop, i) => (
                  <Popup key={i} pop={pop} copies={copies} />
                ))}
              </div>
            )}
            {(phase === 'freeze' || phase === 'panic') && (
              <div className="era-garbage" aria-hidden>
                <i />
                <i />
                <i />
                <i />
              </div>
            )}
            {ill && <span ref={ball} className="era-ball" aria-hidden style={{ transform: `translate(${pointer.current.x}px, ${pointer.current.y}px)` }} />}
            {phase === 'panic' && (
              <div className="era-curtain" aria-hidden>
                <div className="era-panic">
                  <span className="era-panic__mark">
                    <i />
                  </span>
                  <p lang="en">Your desktop needs to restart. It will restart by itself in a few seconds.</p>
                  <p lang="fr">Votre bureau doit redémarrer. Il va redémarrer tout seul dans quelques secondes.</p>
                  <p lang="de">Ihr Schreibtisch muss neu gestartet werden. Er startet in wenigen Sekunden von selbst neu.</p>
                  <p lang="ja">デスクトップを再起動する必要があります。数秒後に自動的に再起動します。</p>
                </div>
              </div>
            )}
            {dark && (
              <div className="era-dark" data-phase={phase} aria-hidden>
                {phase === 'boot' && (
                  <div className="era-boot">
                    <pre>
                      {BOOT.slice(0, booted)
                        .map(([line]) => line)
                        .join('\n')}
                    </pre>
                  </div>
                )}
                {phase === 'starting' && (
                  <div className="era-starting">
                    <p className="era-starting__mark">¯\_(ツ)_/¯</p>
                    <p className="era-starting__name">Shrug.VIP</p>
                    <p className="era-starting__bar">
                      <i style={{ width: `${Math.round(((step + 1) / STEPS.length) * 100)}%` }} />
                    </p>
                    <p className="era-starting__says">{STEPS[Math.max(0, step)]}</p>
                  </div>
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
