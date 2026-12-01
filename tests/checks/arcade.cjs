// Arcade: the game on the desk of 2002 (src/apps/Arcade.tsx; the game itself is src/os/era-game.ts). The game
// by rule, with no page (that it can be finished, that it is hard at its end, that it is the same each time);
// where it is and is not (2002's desk in Photo Booth's place, YouTube gone from that desk, nothing on today's);
// its page and its cards; that it is played with the space bar, waits to be set off, and is lost; and that
// getting through it adds 300 points to an account, once, and asks someone who is not logged in to log in.
//   node arcade.cjs http://127.0.0.1:4273/
const path = require('path')
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

/** The game's own file, made into something this can run. */
function theGame() {
  const out = require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '..', '..', 'src', 'os', 'era-game.ts')], format: 'cjs', write: false, logLevel: 'silent' })
  const mod = { exports: {} }
  new Function('module', 'exports', out.outputFiles[0].text)(mod, mod.exports)
  return mod.exports
}

;(async () => {
  // ---- the game, flown by rule a sixtieth of a second at a time
  const G = theGame()
  const fly = (every, from = 0) => {
    const g = G.newGame()
    G.play(g, from)
    let frames = 0, crashes = 0, held = false, lives = g.lives, most = g.round
    const where = []
    while (g.phase !== 'won' && g.phase !== 'over' && frames < 60 * 600) {
      if (frames % every === 0) held = G.pilot(g)
      const round = g.round
      G.step(g, 1 / 60, held)
      if (g.lives < lives) (crashes++, where.push(G.ROUNDS[round].name))
      lives = g.lives
      most = Math.max(most, g.round)
      frames++
    }
    return { end: g.phase, seconds: Math.round(frames / 60), crashes, where, reached: G.ROUNDS[most].name }
  }
  const steady = fly(1)
  check('it has five rounds, named as a company’s are, each quicker and narrower than the one before, the last the longest', G.ROUNDS.map((r) => r.name).join() === 'Pre-seed,Seed,Series A,Series B,IPO' && G.ROUNDS.every((r, i) => !i || (r.speed > G.ROUNDS[i - 1].speed && r.gap < G.ROUNDS[i - 1].gap)) && G.ROUNDS[4].gates === Math.max(...G.ROUNDS.map((r) => r.gates)), JSON.stringify(G.ROUNDS.map((r) => [r.speed, r.gap, r.gates])))
  check('it can be finished: a steady hand gets through all five without touching anything, in about a minute and a half', steady.end === 'won' && steady.crashes === 0 && steady.seconds > 60 && steady.seconds < 120, JSON.stringify(steady))
  const slow = fly(9)
  check('and its end is hard to reach: a hand a sixth of a second slow gets to the IPO with every life, and is out of runway there', slow.end === 'over' && slow.reached === 'IPO' && slow.where.every((name) => name === 'IPO') && slow.crashes === 3, JSON.stringify(slow))
  const again = fly(1)
  const g1 = G.newGame(); G.play(g1, 4)
  const g2 = G.newGame(); G.play(g2, 4)
  check('it is the same each time it is played: the gaps are where they were', JSON.stringify(again) === JSON.stringify(steady) && JSON.stringify(g1.gates) === JSON.stringify(g2.gates) && g1.gates.length === 16)
  const wait = G.newGame(); G.play(wait)
  for (let i = 0; i < 300; i++) G.step(wait, 1 / 60, false)
  const up = G.newGame(); G.play(up)
  let f = 0
  while (up.phase === 'play' && f < 600) (G.step(up, 1 / 60, true), f++)
  check('a round waits for the button: left alone, nothing moves; held without let-up, the chair is into the ceiling and a life is gone', wait.phase === 'play' && wait.far === 0 && wait.lives === 3 && up.phase === 'crash' && up.lives === 2 && f > 30, JSON.stringify({ wait: [wait.phase, wait.far], up: [up.phase, up.lives, f] }))
  const lost = G.newGame(); G.play(lost)
  let n = 0
  while (lost.phase !== 'over' && n < 6000) (G.step(lost, 1 / 60, true), n++)
  const back = G.newGame(); G.play(back); back.lives = 1
  let m = 0
  while (back.phase === 'play' && m < 6000) (G.step(back, 1 / 60, G.pilot(back)), m++)
  check('three lives and it is over; a round got through gives one back, and never more than three', lost.phase === 'over' && lost.lives === 0 && back.phase === 'cleared' && back.lives === 2 && G.LIVES === 3, JSON.stringify({ lost: [lost.phase, lost.lives], back: [back.phase, back.lives] }))

  const browser = await A.launch()
  const logIn = async (p, email, phone, name) => {
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    // (every address is proved by its inbox's six digits before a number is asked: Dom, 1 Dec. account.cjs holds the steps)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(name); await p.locator('.account__go').click(); await p.waitForTimeout(1900)
  }
  const points = (p, email) => p.evaluate((email) => JSON.parse(localStorage.getItem('shrug:account-demo.v2') ?? 'null')?.rows?.[email]?.points ?? null, email)

  // ---- today's desk has no game; asked for by an address, its window says where it is and takes them there
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=arcade' })
  let p = t.page
  await p.waitForSelector('.wf[data-open][data-app="arcade"]', { timeout: 20000 })
  await p.waitForTimeout(900)
  const today = await p.evaluate(() => ({ desk: [...document.querySelectorAll('[data-desk]')].map((el) => el.getAttribute('aria-label')).filter((s) => /Arcade|Photo Booth|YouTube/.test(s)).join(' | '), dock: !!document.querySelector('.dock [data-dock-app="arcade"]'), says: document.querySelector('.arc-away b')?.textContent ?? null, go: document.querySelector('.arc-away__go')?.textContent ?? null, stage: !!document.querySelector('.arc-stage') }))
  check('today’s desk has Photo Booth and YouTube and no Arcade; opened by an address, its window says the game is of 2002 and offers the way there', /Photo Booth/.test(today.desk) && /YouTube/.test(today.desk) && !/Arcade/.test(today.desk) && today.says === 'Runway is a game of 2002.' && today.go === 'Change Era' && !today.stage, JSON.stringify(today))
  await p.locator('.arc-away__go').click()
  await p.waitForSelector('.arc-stage', { timeout: 10000 })
  check('pressed, the desk is 2002’s and the game is in the window', await p.evaluate(() => document.querySelector('.os').dataset.era === '2002' && !!document.querySelector('.arc-stage')))
  await t.ctx.close()

  // ---- 2002: Arcade is where Photo Booth is today, YouTube is not on the desk, and the game is a page in a browser
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002' })
  p = t.page
  await p.waitForSelector('[data-desk="photobooth"]', { timeout: 20000 })
  await p.waitForTimeout(1200)
  const desk = await p.evaluate(() => ({ names: [...document.querySelectorAll('[data-desk]')].map((el) => el.querySelector('.desk__name').textContent.replace(/\s+/g, ' ').trim()), says: document.querySelector('[data-desk="photobooth"]').getAttribute('aria-label'), youtube: !!document.querySelector('[data-desk="youtube"]'), after: document.querySelector('[data-desk="photobooth"]').closest('.desk__cell').previousElementSibling?.querySelector('[data-desk]')?.dataset.desk ?? null }))
  // (that desk is five down its right and the Bench folder in its corner: Updates, Investor Portal and QuickTime
  // Player are in the Bench there (today's desk has Apps in its place), and ModRetro, Hall of Fame and Notepad are today's alone. Dom, 30 Nov)
  check('in 2002 the desk has Arcade where Photo Booth is today, no YouTube (neither existed), no Wallpapers (that desk wears its own picture and no other: Dom, 30 Nov), none of ModRetro, Hall of Fame or Notepad (which are today’s alone), and Spotify under the name a player had then: five down its right, and the Bench', desk.says === 'Arcade, desktop icon' && !desk.youtube && desk.after === 'one-pager' && desk.names.join(' | ') === 'Accredited Investors Only | Portfolio | One-pager | Arcade | Jukebox | Bench' && !desk.names.some((name) => /^(Photo Booth|YouTube|Spotify|Song|Wallpapers|ModRetro|Hall of Fame|Write|Notepad)$/.test(name)), JSON.stringify(desk))
  await p.locator('[data-desk="photobooth"]').dblclick()
  await p.waitForSelector('.wf[data-open][data-app="arcade"] .arc-card--loading', { timeout: 15000 })
  const page = await p.evaluate(() => { const w = document.querySelector('.wf[data-open][data-app="arcade"]'); const stage = w.querySelector('.arc-stage').getBoundingClientRect(); return { title: w.querySelector('.wf__title').textContent.trim(), titled: w.dataset.titled, url: w.querySelector('.wf__browser-url').textContent.trim(), host: location.host, shape: Math.round((stage.width / stage.height) * 100) / 100, loading: w.querySelector('.arc-card--loading p').textContent, name: w.querySelector('.arc__name').textContent.replace(/\s+/g, ' ').trim(), dock: !!document.querySelector('.dock [data-dock-app="arcade"]') } })
  check('it opens as a page in a browser’s window, at the address this site answers to for it: its name, the movie in the shape a movie was (eleven to eight), a bar that fills while it loads; and it is in the Dock while it is open', page.title === 'Arcade' && page.titled === 'web' && page.url === `@http://${page.host}/arcade` && page.shape === 1.38 && page.loading === 'Loading…' && /^RUNWAY a game in five rounds$/.test(page.name) && page.dock, JSON.stringify(page))
  await p.waitForSelector('.arc-play', { timeout: 10000 })
  const title = await p.evaluate(() => ({ logo: document.querySelector('.arc-logo').textContent, line: document.querySelector('.arc-card__line').textContent, play: document.querySelector('.arc-play').textContent, how: document.querySelector('.arc__how').textContent.replace(/\s+/g, ' ') }))
  check('then its title, what it is for, a button to play, and under the movie how it is played and what the end is worth', title.logo === 'RUNWAY' && title.line === 'Get the chair to IPO.' && title.play === 'PLAY' && /Hold the space bar/.test(title.how) && /Pre-seed, Seed, Series A, Series B, IPO/.test(title.how) && /300 points are added to your Shrug account, once/.test(title.how), JSON.stringify(title).slice(0, 300))
  await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') }).catch(() => p.addScriptTag({ path: path.join(__dirname, '..', '..', 'node_modules', 'axe-core', 'axe.min.js') }))
  const axe = await p.evaluate(async () => { const r = await window.axe.run(document.querySelector('.os'), { runOnly: ['wcag2a', 'wcag2aa'] }); return r.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}`) })
  check('axe finds nothing wrong with the page', axe.length === 0, axe.join(' | '))
  const said = () => p.evaluate(() => document.querySelector('.arc-stage [role="status"]').textContent)
  // (it is played from the keyboard: Enter on PLAY, then the space bar)
  await p.locator('.arc-play').focus()
  await p.keyboard.press('Enter')
  await p.waitForTimeout(400)
  const off = { says: await said(), focus: await p.evaluate(() => document.activeElement?.className ?? ''), card: await p.locator('.arc-card').count() }
  await p.waitForTimeout(1500)
  check('PLAY, pressed from the keyboard, puts the keyboard on the movie and begins at Pre-seed, which waits to be set off', off.says === 'Pre-seed. Round 1 of 5. Hold to fly.' && /arc-stage/.test(off.focus) && off.card === 0 && (await said()) === 'Pre-seed. Round 1 of 5. Hold to fly.', JSON.stringify(off))
  await p.keyboard.down(' ')
  await p.waitForFunction(() => /Out of runway in Pre-seed\. 2 lives left\./.test(document.querySelector('.arc-stage [role="status"]').textContent), null, { timeout: 8000 }).catch(() => {})
  const hit = await said()
  await p.waitForSelector('.arc-logo--over', { timeout: 20000 }).catch(() => {})
  await p.keyboard.up(' ')
  const over = await p.evaluate(() => ({ logo: document.querySelector('.arc-logo')?.textContent ?? null, line: document.querySelector('.arc-card__line')?.textContent ?? null, again: document.querySelector('.arc-play')?.textContent ?? null, says: document.querySelector('.arc-stage [role="status"]').textContent }))
  check('the space bar held is the rocket burning: the chair goes into the ceiling, which is said with the lives left; three times, and the game is over and can be played again', hit === 'Out of runway in Pre-seed. 2 lives left.' && over.logo === 'GAME OVER' && over.line === 'Out of runway in Pre-seed.' && over.again === 'PLAY AGAIN' && over.says === 'Game over in Pre-seed.', JSON.stringify({ hit, over }))
  check('nothing went wrong in it', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the end, and what it is worth. (In the demo `?game=auto` flies the last round by rule.) Nobody logged in:
  //      the movie asks for a log in, and the points are added when there is one
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&era=2002&game=auto&open=arcade' })
  p = t.page
  await p.waitForSelector('.arc-play', { timeout: 25000 })
  await p.locator('.arc-play').click()
  await p.waitForSelector('.arc-card--won', { timeout: 60000 })
  const won = await p.evaluate(() => ({ logo: document.querySelector('.arc-logo').textContent, line: document.querySelector('.arc-card--won .arc-card__line').textContent, keys: [...document.querySelectorAll('.arc-card--won button')].map((b) => b.textContent.trim()).join(), says: document.querySelector('.arc-stage [role="status"]').textContent, kept: localStorage.getItem('shrug:runway.won.v1') }))
  check('the last round got through, the bell is rung: with nobody logged in it says what that is worth and asks for a log in, and the win is kept until then', won.logo === 'YOU RANG THE BELL!' && won.line === 'That is worth 300 points. Log in to collect them.' && won.keys === 'LOG IN,Play again' && won.says === 'You rang the bell. The game is finished.' && won.kept === '1', JSON.stringify(won))
  await p.locator('.arc-card--won .arc-play').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  const asks = await p.evaluate(() => document.querySelector('.account').textContent)
  check('LOG IN lets down the sheet, which says what it is for', /Log in to collect your 300 points\./.test(asks), asks.slice(0, 160))
  await logIn(p, 'kit@example.test', '4155550144', 'Kit')
  await p.waitForFunction(() => /have been added/.test(document.querySelector('.arc-card--won .arc-card__line')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
  const given = { line: await p.evaluate(() => document.querySelector('.arc-card--won .arc-card__line')?.textContent ?? null), points: await points(p, 'kit@example.test'), kept: await p.evaluate(() => localStorage.getItem('shrug:runway.won.v1')), keys: await p.evaluate(() => [...document.querySelectorAll('.arc-card--won button')].map((b) => b.textContent.trim()).join()) }
  check('logged in, 300 points are added to the account (a new one has 200: it has 500), the movie says so, and the win is no longer waiting', given.line === '300 points have been added to your account.' && given.points === 500 && given.kept === null && given.keys === 'Play again', JSON.stringify(given))
  // (and once only: got through again by the same account, nothing more is added)
  await p.locator('.arc-again').click()
  await p.waitForSelector('.arc-card--won', { state: 'detached', timeout: 8000 }).catch(() => {})
  await p.waitForSelector('.arc-card--won', { timeout: 60000 })
  await p.waitForFunction(() => /already had/.test(document.querySelector('.arc-card--won .arc-card__line')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
  const twice = { line: await p.evaluate(() => document.querySelector('.arc-card--won .arc-card__line')?.textContent ?? null), points: await points(p, 'kit@example.test') }
  check('got through again, it is said that the account has had them, and nothing more is added', twice.line === 'Your account has already had its 300 points for this. Well flown.' && twice.points === 500, JSON.stringify(twice))
  check('nothing went wrong in that', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'ALL PASS')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
