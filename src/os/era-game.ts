// Runway: the game on the desk of 2002 (apps/Arcade.tsx draws it; Dom, 28 Nov: "a flash style game … as basic
// as it needs but with a difficult to reach final"). It is Shrug's own, made here: a founder on an office
// chair with a rocket under it, flown down an office by one button (held, it burns and the chair rises; let
// go, it falls) through five rounds, each a line of cabinets with a gap to get through: Pre-seed, Seed,
// Series A, Series B, and the IPO. A cabinet, the floor or the ceiling touched is out of runway, and costs
// one of three lives; a round got through gives one back; with none left it is over, and begins again at
// Pre-seed. The rounds quicken and their gaps narrow, and from Series A the gaps move. The IPO is the hard
// one: the quickest, the narrowest, and the longest. Getting through it is the end, and is worth 300 points
// to an account, once (os/account.ts, claimGame).
//
// This file is the game and nothing else: no page, no clock of its own. It is stepped a sixtieth of a second
// at a time by whoever holds it, and where its cabinets are is the same every time it is played, so that it
// can be learned (and so that the checks can fly it).

/** The stage, in its own measure: the size a movie of the time was. */
export const STAGE = { w: 550, h: 400 }

/** Where the floor and the ceiling are, and the chair: how far across it sits, and the box that can be hit. */
export const FLOOR = 372
export const CEILING = 28
export const CHAIR = { x: 118, w: 30, h: 28 }
/** How wide a cabinet is. */
export const WIDE = 56

export interface Round {
  name: string
  /** How fast the office goes by, in the stage's measure a second. */
  speed: number
  /** How tall the gap in a line of cabinets is. */
  gap: number
  /** How many lines of cabinets. */
  gates: number
  /** How far apart they are. */
  space: number
  /** How far a gap moves up and down, either side of where it is. */
  sway: number
  /** The furthest one gap is up or down from the one before it. */
  leap: number
}

export const ROUNDS: Round[] = [
  { name: 'Pre-seed', speed: 146, gap: 172, gates: 8, space: 264, sway: 0, leap: 88 },
  { name: 'Seed', speed: 166, gap: 150, gates: 10, space: 252, sway: 0, leap: 104 },
  { name: 'Series A', speed: 186, gap: 130, gates: 10, space: 244, sway: 12, leap: 108 },
  { name: 'Series B', speed: 204, gap: 118, gates: 12, space: 238, sway: 18, leap: 98 },
  { name: 'IPO', speed: 226, gap: 104, gates: 16, space: 230, sway: 24, leap: 84 },
]

export const LIVES = 3
/** How long a crash is looked at before the round begins again, and how long a round got through is. */
const CRASHED = 1.3
const CLEARED = 1.8

export interface Gate {
  /** Its left edge, from the stage's left. */
  x: number
  /** The middle of its gap, before it moves. */
  y: number
  /** Where in its moving it starts. */
  turn: number
}

export type Phase = 'title' | 'play' | 'crash' | 'cleared' | 'over' | 'won'

export interface Game {
  phase: Phase
  /** Which round, from 0. */
  round: number
  lives: number
  /** The chair: the middle of it, from the stage's top, and how fast it is rising (minus) or falling. */
  y: number
  vy: number
  /** How long this round has been flown, and how long the phase it is in has lasted. */
  t: number
  wait: number
  /** How far the office has gone by in this round. */
  far: number
  gates: Gate[]
  /** How many lines of cabinets are behind it in this round. */
  passed: number
  /** Whether the rocket is burning (for whoever draws it). */
  burning: boolean
  /** Whether this round has been set off. Until the button is first pressed in it the chair waits where it is and nothing goes by. */
  off: boolean
}

/** Numbers that look like chance and are the same every time: where a round's gaps are. */
function chance(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A round's lines of cabinets. No gap is further up or down from the one before than the chair can get to in the time between them. */
function gatesOf(n: number): Gate[] {
  const round = ROUNDS[n]!
  const next = chance(7919 * (n + 1))
  const room = { top: CEILING + round.gap / 2 + round.sway + 12, bottom: FLOOR - round.gap / 2 - round.sway - 12 }
  let y = (room.top + room.bottom) / 2
  return Array.from({ length: round.gates }, (_, i) => {
    const to = room.top + next() * (room.bottom - room.top)
    y = Math.max(room.top, Math.min(room.bottom, y + Math.max(-round.leap, Math.min(round.leap, to - y))))
    return { x: STAGE.w + 120 + i * round.space, y, turn: next() * Math.PI * 2 }
  })
}

export const newGame = (): Game => ({ phase: 'title', round: 0, lives: LIVES, y: STAGE.h / 2, vy: 0, t: 0, wait: 0, far: 0, gates: [], passed: 0, burning: false, off: false })

/** A round, from its start: the chair in the middle, nothing gone by. */
export function begin(g: Game, round: number) {
  g.phase = 'play'
  g.round = round
  g.y = STAGE.h / 2
  g.vy = 0
  g.t = 0
  g.wait = 0
  g.far = 0
  g.passed = 0
  g.off = false
  g.gates = gatesOf(round)
}

/** A new game: three lives, from Pre-seed (or, where it is asked, from another round). */
export function play(g: Game, from = 0) {
  g.lives = LIVES
  begin(g, Math.max(0, Math.min(ROUNDS.length - 1, from)))
}

/** Where the middle of a gate's gap is at a moment of its round. */
export const gapAt = (g: Game, gate: Gate) => gate.y + ROUNDS[g.round]!.sway * Math.sin(g.t * 1.7 + gate.turn)

/** The line of cabinets ahead of the chair, if there is one. */
export const ahead = (g: Game): Gate | null => g.gates.find((gate) => gate.x - g.far + WIDE > CHAIR.x - CHAIR.w / 2) ?? null

/** How far through the whole game it is, 0 to 1: the rounds behind it, and how much of this one. */
export function progress(g: Game) {
  const round = ROUNDS[g.round]!
  const end = round.gates * round.space + 160
  return Math.min(1, (g.round + Math.min(1, g.far / end)) / ROUNDS.length)
}

/** A sixtieth of a second, or however long: the chair rises or falls, the office goes by, and what is touched is touched. */
export function step(g: Game, dt: number, hold: boolean) {
  g.burning = false
  if (g.phase === 'crash') {
    g.wait += dt
    // (it falls where it was hit)
    g.vy = Math.min(420, g.vy + 900 * dt)
    g.y = Math.min(FLOOR - CHAIR.h / 2, g.y + g.vy * dt)
    if (g.wait >= CRASHED) {
      if (g.lives <= 0) g.phase = 'over'
      else begin(g, g.round)
    }
    return
  }
  if (g.phase === 'cleared') {
    g.wait += dt
    if (g.wait >= CLEARED) {
      if (g.round >= ROUNDS.length - 1) g.phase = 'won'
      else begin(g, g.round + 1)
    }
    return
  }
  if (g.phase !== 'play') return
  const round = ROUNDS[g.round]!
  // (a round waits for the button)
  if (!g.off) {
    if (!hold) return
    g.off = true
  }
  g.t += dt
  g.burning = hold
  g.vy = Math.max(-225, Math.min(285, g.vy + (hold ? -640 : 560) * dt))
  g.y += g.vy * dt
  g.far += round.speed * dt

  const crash = () => {
    g.phase = 'crash'
    g.wait = 0
    g.lives -= 1
    g.vy = -120
    g.burning = false
  }
  const top = g.y - CHAIR.h / 2
  const bottom = g.y + CHAIR.h / 2
  if (top <= CEILING || bottom >= FLOOR) return crash()
  const left = CHAIR.x - CHAIR.w / 2
  const right = CHAIR.x + CHAIR.w / 2
  let behind = 0
  for (const gate of g.gates) {
    const x = gate.x - g.far
    if (x + WIDE < left) {
      behind += 1
      continue
    }
    if (x > right) break
    const middle = gapAt(g, gate)
    if (top < middle - round.gap / 2 || bottom > middle + round.gap / 2) return crash()
  }
  g.passed = behind
  // Past the last of them, and a little way on to the door: the round is got through, and gives a life back
  if (g.far >= round.gates * round.space + 160) {
    g.phase = 'cleared'
    g.wait = 0
    g.lives = Math.min(LIVES, g.lives + 1)
  }
}

/** Whether to hold the button, for something that flies it by rule (the checks do): hold while the chair, a moment from now, would be under the middle of the gap ahead. */
export function pilot(g: Game): boolean {
  if (!g.off) return true
  const gate = ahead(g)
  const want = gate ? gapAt(g, gate) : STAGE.h / 2
  return g.y + g.vy * 0.18 > want + 3
}
