import { useEffect, useRef, useState } from 'react'
import { Window } from '../kit/window'
import { POINTS } from '../../store/shared/rules'
import { ACCOUNT_DEMO, GAME_POINTS, account, askLogIn, claimGame } from '../os/account'
import { asked } from '../os/address'
import { era, setEra } from '../os/era'
import { CEILING, CHAIR, FLOOR, LIVES, ROUNDS, STAGE, WIDE, gapAt, newGame, pilot, play, progress, step, type Game } from '../os/era-game'
import { useStore } from '../os/store'
import { wm } from '../os/wm'
import '../styles/era-2002-arcade.css'

// Arcade: the game on the desk of 2002 (Dom, 28 Nov). In that year a game was a movie in a page: a square of
// flat colour with heavy outlines, a bar that filled while it loaded, a big PLAY. This is one, made here
// and Shrug's own: Runway (os/era-game.ts has the game itself). It is in a browser's window, as a page was,
// and the page round it is a games page of the time: dark, a heading, the movie in its frame, and under it
// how it is played.
//
// It is played with one button: the space bar (or the up arrow), or the mouse or a finger held on the movie.
// Getting through its last round is worth 300 points to an account, once: logged in, they are added as the
// bell rings; not logged in, the movie asks for a log in and adds them then (a round won is remembered in
// the browser until they have been collected). The stage is a picture: what is happening on it is also said
// in a line, for someone who cannot see it, and everything that can be pressed is a button of the page.
//
// It is on the desk of 2002 and no other. Opened from an address on today's desk, the window says where it is.
//
// For the checks, in the demo only: `?game=final` begins a new game at its last round, and `?game=auto`
// has the game flown by rule (era-game.ts, `pilot`), so that they can see it finished and the points added.

type Screen = 'loading' | 'title' | 'playing' | 'over' | 'won'
type Claim = 'idle' | 'asking' | 'given' | 'had' | 'failed'

const WON = 'shrug:runway.won.v1'
const kept = () => {
  try {
    return window.localStorage.getItem(WON) === '1'
  } catch {
    return false
  }
}
const keep = (won: boolean) => {
  try {
    if (won) window.localStorage.setItem(WON, '1')
    else window.localStorage.removeItem(WON)
  } catch {
    // No storage: it is remembered for as long as the page is open
  }
}

/** A round's colours: its wall, the sky in its windows. The last is gold. */
const WALLS = ['#cfe6fb', '#d6f2cf', '#e6dcfb', '#ffe1c2', '#ffeea0']
const SKIES = ['#8fc4f2', '#9ad8a0', '#b9a3ee', '#f7a86c', '#f5c842']
const INK = '#1b2430'

export function ArcadeApp() {
  const year = useStore(era, (e) => e.is)
  const compact = useStore(wm, (s) => s.compact)
  const shown = useStore(wm, (s) => s.wins.arcade.open && !s.wins.arcade.minimized)
  const front = useStore(wm, (s) => s.order[s.order.length - 1] === 'arcade')
  const who = useStore(account, (s) => s.status)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const game = useRef<Game>(newGame())
  const hold = useRef(false)
  const way = asked('game')
  const auto = ACCOUNT_DEMO && way === 'auto'
  const [screen, setScreen] = useState<Screen>(() => (kept() ? 'won' : 'loading'))
  const [says, setSays] = useState('')
  const [claim, setClaim] = useState<Claim>('idle')
  const then = year === '2002' && !compact

  // The bar that fills before the movie is there
  useEffect(() => {
    if (!then || !shown || screen !== 'loading') return
    const timer = window.setTimeout(() => setScreen('title'), 1500)
    return () => window.clearTimeout(timer)
  }, [then, shown, screen])

  const start = () => {
    play(game.current, ACCOUNT_DEMO && (way === 'final' || way === 'auto') ? ROUNDS.length - 1 : 0)
    hold.current = false
    setClaim('idle')
    setScreen('playing')
    setSays(`${ROUNDS[game.current.round]!.name}. Round ${game.current.round + 1} of ${ROUNDS.length}. Hold to fly.`)
    stage.current?.focus({ preventScroll: true })
  }

  // The movie: stepped a sixtieth of a second at a time while its window is in front, and drawn
  useEffect(() => {
    const el = canvas.current
    if (!then || !shown || !el) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    let frame = 0
    let last = performance.now()
    let owed = 0
    let was = { phase: game.current.phase, round: game.current.round, lives: game.current.lives }
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const g = game.current
      // (a window that is not in front is not played: the game waits)
      const dt = front && !document.hidden ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      owed += dt
      while (owed >= 1 / 60) {
        step(g, 1 / 60, auto ? pilot(g) : hold.current)
        owed -= 1 / 60
      }
      if (g.phase !== was.phase || g.round !== was.round || g.lives !== was.lives) {
        const name = ROUNDS[g.round]!.name
        if (g.phase === 'crash') setSays(`Out of runway in ${name}. ${g.lives} ${g.lives === 1 ? 'life' : 'lives'} left.`)
        else if (g.phase === 'cleared') setSays(`${name} closed.`)
        else if (g.phase === 'play') setSays(`${name}. Round ${g.round + 1} of ${ROUNDS.length}. Hold to fly.`)
        else if (g.phase === 'over') (setSays(`Game over in ${name}.`), setScreen('over'))
        else if (g.phase === 'won') (setSays('You rang the bell. The game is finished.'), keep(POINTS), setScreen('won'))
        was = { phase: g.phase, round: g.round, lives: g.lives }
      }
      // (the picture is as sharp as the screen it is on)
      const wide = Math.round(el.clientWidth * (window.devicePixelRatio || 1))
      if (wide && el.width !== wide) {
        el.width = wide
        el.height = Math.round((wide * STAGE.h) / STAGE.w)
      }
      ctx.setTransform(el.width / STAGE.w, 0, 0, el.width / STAGE.w, 0, 0)
      draw(ctx, g, now / 1000)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [then, shown, front, auto])

  // The bell rung by someone logged in: the points are added, once. By someone who is not, when they have logged in
  // (With points off, store/shared/rules.ts, the bell is worth what it is: nothing is added to any account,
  // nobody is asked to log in for it, and a win is not kept waiting for a log-in. The game is as it was.)
  useEffect(() => {
    if (!POINTS || screen !== 'won' || who !== 'member' || claim !== 'idle') return
    setClaim('asking')
    void claimGame().then((answer) => {
      if ('error' in answer) return setClaim('failed')
      keep(false)
      setClaim(answer.first ? 'given' : 'had')
    })
  }, [screen, who, claim])

  const press = (down: boolean) => (hold.current = down)
  const keys = (down: boolean) => (e: React.KeyboardEvent) => {
    if (e.key !== ' ' && e.key !== 'ArrowUp') return
    e.preventDefault()
    if (screen === 'playing') press(down)
  }

  if (!then)
    return (
      <Window className="app arcwin" title="Arcade" lightsSize="large" body={{ className: 'arcwin__body' }}>
        <div className="arc-away" data-autofocus tabIndex={-1}>
          <b>Runway is a game of 2002.</b>
          <p>It is on the desk as that year drew it.</p>
          {!compact && (
            <button type="button" className="arc-away__go" onClick={() => setEra('2002')}>
              Change Era
            </button>
          )}
        </div>
      </Window>
    )

  const g = game.current
  return (
    <Window className="app arcwin" title="Arcade" lightsSize="large" body={{ className: 'arcwin__body' }}>
      <div className="arc scrolls">
        <h1 className="arc__name">
          RUNWAY <small>a game in five rounds</small>
        </h1>
        <div
          ref={stage}
          className="arc-stage"
          data-screen={screen}
          data-autofocus
          tabIndex={0}
          role="group"
          aria-label="Runway, the game"
          onKeyDown={keys(true)}
          onKeyUp={keys(false)}
          onPointerDown={(e) => {
            if (screen !== 'playing' || (e.target as HTMLElement).closest('button')) return
            e.currentTarget.setPointerCapture(e.pointerId)
            press(true)
          }}
          onPointerUp={() => press(false)}
          onPointerCancel={() => press(false)}
          onBlur={() => press(false)}
        >
          <canvas ref={canvas} className="arc-stage__movie" width={STAGE.w} height={STAGE.h} role="img" aria-label="The game’s picture: an office going by, a chair with a rocket under it, and cabinets with gaps between them." />
          <p className="sr-only" role="status" aria-live="polite">
            {says}
          </p>
          {screen === 'loading' && (
            <div className="arc-card arc-card--loading">
              <p>Loading…</p>
              <span className="arc-load">
                <i />
              </span>
            </div>
          )}
          {screen === 'title' && (
            <div className="arc-card">
              <b className="arc-logo">RUNWAY</b>
              <p className="arc-card__line">Get the chair to IPO.</p>
              <button type="button" className="arc-play" onClick={start}>
                PLAY
              </button>
              <p className="arc-card__small">Hold the space bar or the mouse to burn. Let go to fall. Five rounds, three lives.</p>
            </div>
          )}
          {screen === 'over' && (
            <div className="arc-card">
              <b className="arc-logo arc-logo--over">GAME OVER</b>
              <p className="arc-card__line">Out of runway in {ROUNDS[g.round]!.name}.</p>
              <button type="button" className="arc-play" onClick={start}>
                PLAY AGAIN
              </button>
            </div>
          )}
          {screen === 'won' && (
            <div className="arc-card arc-card--won">
              <b className="arc-logo arc-logo--won">YOU RANG THE BELL!</b>
              {POINTS && (
                <p className="arc-card__line" role="status">
                  {who !== 'member'
                    ? `That is worth ${GAME_POINTS} points. Log in to collect them.`
                    : claim === 'given'
                      ? `${GAME_POINTS} points have been added to your account.`
                      : claim === 'had'
                        ? `Your account has already had its ${GAME_POINTS} points for this. Well flown.`
                        : claim === 'failed'
                          ? 'The points could not be added just now.'
                          : `Adding ${GAME_POINTS} points to your account…`}
                </p>
              )}
              {POINTS && who !== 'member' && (
                <button type="button" className="arc-play" onClick={() => askLogIn(null, `Log in to collect your ${GAME_POINTS} points.`)}>
                  LOG IN
                </button>
              )}
              {POINTS && who === 'member' && claim === 'failed' && (
                <button type="button" className="arc-play" onClick={() => setClaim('idle')}>
                  TRY AGAIN
                </button>
              )}
              <button type="button" className="arc-again" onClick={start}>
                Play again
              </button>
            </div>
          )}
        </div>
        <div className="arc__how">
          <b>How to play</b>
          <p>You are a founder on an office chair with a rocket under it. Hold the space bar, or hold the mouse on the game, and the rocket burns and you rise. Let go and you fall. Get through the gap in each line of cabinets.</p>
          <p>
            There are five rounds: {ROUNDS.map((round) => round.name).join(', ')}. You have {LIVES} lives. Touch a cabinet, the floor or the ceiling and you lose one; close a round and you get one back. {POINTS ? `Ring the bell at the end of the IPO and ${GAME_POINTS} points are added to your Shrug account, once.` : 'Ring the bell at the end of the IPO.'}
          </p>
        </div>
      </div>
    </Window>
  )
}

// ---- The picture: flat colour and heavy outlines, as a movie of the time was drawn

function draw(c: CanvasRenderingContext2D, g: Game, now: number) {
  const round = ROUNDS[g.round]!
  const n = g.round
  // The wall, and windows going by more slowly than the cabinets do
  c.fillStyle = WALLS[n]!
  c.fillRect(0, 0, STAGE.w, STAGE.h)
  const slow = (g.far * 0.35) % 190
  for (let x = -slow - 20; x < STAGE.w + 190; x += 190) {
    box(c, x, 96, 118, 150, SKIES[n]!, 3)
    c.fillStyle = 'rgba(255,255,255,0.55)'
    c.fillRect(x + 10, 106, 30, 130)
    c.fillStyle = INK
    c.fillRect(x + 57.5, 96, 3, 150)
    c.fillRect(x, 169.5, 118, 3)
  }
  // The ceiling and its lights; the floor and its carpet
  c.fillStyle = '#56606d'
  c.fillRect(0, 0, STAGE.w, CEILING)
  const lights = g.far % 140
  for (let x = -lights; x < STAGE.w + 140; x += 140) box(c, x + 20, 10, 70, 10, '#fffbe0', 2)
  c.fillStyle = '#7d6b57'
  c.fillRect(0, FLOOR, STAGE.w, STAGE.h - FLOOR)
  const pile = g.far % 28
  c.fillStyle = '#6b5a48'
  for (let x = -pile; x < STAGE.w + 28; x += 28) c.fillRect(x, FLOOR + 8, 14, 20)
  c.fillStyle = INK
  c.fillRect(0, CEILING - 3, STAGE.w, 3)
  c.fillRect(0, FLOOR, STAGE.w, 3)

  // The door at the round's end
  const door = round.gates * round.space + 160 - g.far + CHAIR.x
  if (door < STAGE.w + 80 && g.phase !== 'title') {
    box(c, door, CEILING, 16, FLOOR - CEILING, n === ROUNDS.length - 1 ? '#f5c842' : '#ffffff', 3)
    words(c, n === ROUNDS.length - 1 ? 'THE BELL' : 'TERM SHEET', door + 8, 200, 16, '#fff', true)
  }

  // The cabinets: a stack from the floor, a duct from the ceiling, a gap between
  for (const gate of g.gates) {
    const x = gate.x - g.far
    if (x > STAGE.w + 10 || x + WIDE < -10) continue
    const middle = gapAt(g, gate)
    const top = middle - round.gap / 2
    const bottom = middle + round.gap / 2
    box(c, x, CEILING, WIDE, top - CEILING, '#a9b7c6', 3)
    for (let y = top - 16; y > CEILING + 6; y -= 18) {
      c.fillStyle = INK
      c.fillRect(x + 8, y, WIDE - 16, 2)
    }
    box(c, x - 4, top - 10, WIDE + 8, 10, '#8797a8', 3)
    box(c, x, bottom, WIDE, FLOOR - bottom, '#8fa3b8', 3)
    for (let y = bottom + 6; y < FLOOR - 20; y += 34) {
      box(c, x + 6, y, WIDE - 12, 26, '#b7c5d4', 2)
      box(c, x + WIDE / 2 - 8, y + 9, 16, 6, '#f2f2f2', 2)
    }
    box(c, x - 4, bottom, WIDE + 8, 8, '#778899', 3)
  }

  if (g.phase !== 'title') chair(c, CHAIR.x, g.y, g.burning, g.phase === 'crash', now)

  if (g.phase === 'title') return
  // What is known at a glance: the round, how far to the bell, the lives left
  box(c, 10, 36, 108, 24, '#ffffff', 3)
  words(c, round.name.toUpperCase(), 64, 53, 13, INK)
  box(c, 150, 40, 250, 16, '#ffffff', 3)
  c.fillStyle = '#e3261a'
  c.fillRect(153, 43, 244 * progress(g), 10)
  c.fillStyle = INK
  for (let i = 1; i < ROUNDS.length; i++) c.fillRect(150 + (250 * i) / ROUNDS.length, 40, 2, 16)
  words(c, 'IPO', 420, 53, 12, INK)
  for (let i = 0; i < LIVES; i++) {
    c.globalAlpha = i < g.lives ? 1 : 0.22
    box(c, 466 + i * 26, 38, 18, 14, '#e3261a', 2.5)
    c.fillStyle = INK
    c.fillRect(474 + i * 26, 52, 2.5, 6)
    c.fillRect(468 + i * 26, 57, 14, 2.5)
    c.globalAlpha = 1
  }
  if (g.phase === 'play' && !g.off) words(c, 'HOLD TO FLY', STAGE.w / 2, 250, 30, '#fff', false, true)
  if (g.phase === 'crash') words(c, 'OUT OF RUNWAY!', STAGE.w / 2, 210, 36, '#ffdd33', false, true)
  if (g.phase === 'cleared') {
    words(c, n === ROUNDS.length - 1 ? 'DING DING DING!' : `${round.name.toUpperCase()} CLOSED`, STAGE.w / 2, 196, 34, '#fff', false, true)
    if (n < ROUNDS.length - 1) words(c, `NEXT: ${ROUNDS[n + 1]!.name.toUpperCase()}`, STAGE.w / 2, 232, 18, '#ffdd33', false, true)
  }
}

/** A box of one colour with a heavy line round it. */
function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, line: number) {
  if (w <= 0 || h <= 0) return
  c.fillStyle = fill
  c.fillRect(x, y, w, h)
  c.lineWidth = line
  c.strokeStyle = INK
  c.strokeRect(x, y, w, h)
}

/** Words in the heavy face such movies used, with a dark line round them where they lie on the picture. */
function words(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, fill: string, upright = false, lined = false) {
  c.save()
  c.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  if (upright) {
    c.translate(x, y)
    c.rotate(-Math.PI / 2)
    c.fillStyle = INK
    c.font = `900 ${size * 0.72}px "Arial Black", Impact, Arial, sans-serif`
    c.fillText(text, 0, 4)
    c.restore()
    return
  }
  if (lined) {
    c.lineWidth = Math.max(4, size / 6)
    c.lineJoin = 'round'
    c.strokeStyle = INK
    c.strokeText(text, x, y)
  }
  c.fillStyle = fill
  c.fillText(text, x, y)
  c.restore()
}

/** The founder on the chair: a red chair on five wheels, someone in a blue shirt, and under the seat a rocket that burns while the button is held. */
function chair(c: CanvasRenderingContext2D, x: number, y: number, burning: boolean, crashed: boolean, now: number) {
  c.save()
  c.translate(x, y)
  if (crashed) c.rotate(0.5)
  c.lineJoin = 'round'
  if (burning) {
    const long = 20 + 7 * Math.sin(now * 40)
    c.beginPath()
    c.moveTo(-9, 10)
    c.lineTo(-3, 10 + long)
    c.lineTo(3, 10)
    c.closePath()
    c.fillStyle = '#ff8a1f'
    c.fill()
    c.lineWidth = 2.5
    c.strokeStyle = INK
    c.stroke()
    c.beginPath()
    c.moveTo(-6, 10)
    c.lineTo(-3, 10 + long * 0.55)
    c.lineTo(0, 10)
    c.closePath()
    c.fillStyle = '#ffe14a'
    c.fill()
  }
  // (the chair's back and seat, its post and its foot)
  box(c, -17, -16, 8, 22, '#e3261a', 2.5)
  box(c, -15, 2, 28, 8, '#e3261a', 2.5)
  c.fillStyle = INK
  c.fillRect(-3, 10, 3, 5)
  c.fillRect(-13, 14, 24, 3)
  for (const wheel of [-12, -1, 10]) {
    c.beginPath()
    c.arc(wheel, 18.5, 2.6, 0, Math.PI * 2)
    c.fill()
  }
  // (and who is on it)
  box(c, -8, -12, 13, 15, '#3a6ea5', 2.5)
  c.beginPath()
  c.arc(-1, -19, 7, 0, Math.PI * 2)
  c.fillStyle = '#ffd9b3'
  c.fill()
  c.lineWidth = 2.5
  c.strokeStyle = INK
  c.stroke()
  c.fillStyle = INK
  c.fillRect(1, -21, 2, 2.5)
  c.fillRect(5, 0, 10, 4)
  c.restore()
}
