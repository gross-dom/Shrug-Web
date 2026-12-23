// What Dom's notes of 27 Nov added for investors, and around them: Accredited Investors Only, which is one set
// of questions for anyone, logged in or not (1 Dec: the first is whether they have invested with Shrug before,
// what follows goes by the answer, and it ends in the Updates folder; that evening: it "requires a real email at
// the end of the survey and does not require log-in to use"); the Updates folder as anyone is shown it (the Shrug Capital Update for everyone, each fund's update locked); the
// Investor Portal folder, which is empty; the emails in Mail that are for someone logged in; Workspace's
// catalogue; and shelves with no prices.
// (Updates and Investor Portal were out on the desk until 30 Nov, when Dom put them in the Bench, whose place Apps took on 1 Dec: the folder in
// the desk's corner: they are opened from there.)
//   node investors.cjs http://127.0.0.1:4273/
const path = require('path')
const A = require('./lib.cjs')
const BASE = process.argv[2] || A.BASE

/** What the questions are made of and what is sent to Shrug of them, as the window has them (src/data/investors.ts), made into something this can run. */
function theSurvey() {
  const out = require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '..', '..', 'src', 'data', 'investors.ts')], bundle: true, format: 'cjs', write: false, logLevel: 'silent' })
  const mod = { exports: {} }
  new Function('module', 'exports', out.outputFiles[0].text)(mod, mod.exports)
  return mod.exports
}

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

;(async () => {
  const browser = await A.launch()
  const I = '.wf[data-app="investors"]'
  const U = '.wf[data-app="updates"]'
  const P = '.wf[data-app="preview"]'
  const M = '.wf[data-app="mail"]'
  const W = '.wf[data-app="workspace"]'
  const page = (p) => p.evaluate((I) => { const w = document.querySelector(I); const pg = w?.querySelector('.inv-page'); return pg ? { kind: pg.dataset.kind, head: pg.querySelector('h1')?.textContent ?? '', says: [...pg.querySelectorAll(':scope > p')].map((x) => x.textContent).join(' / '), choices: [...pg.querySelectorAll('.inv-choice')].map((c) => `${c.textContent}${c.getAttribute('aria-checked') === 'true' ? '*' : ''}`), role: pg.querySelector('.inv-choices')?.getAttribute('role') ?? null, go: w.querySelector('.inv-go')?.textContent.trim(), ready: w.querySelector('.inv-go')?.getAttribute('aria-disabled') !== 'true', back: !!w.querySelector('.inv-back'), steps: [...w.querySelectorAll('.inv-steps i')].map((i) => (i.hasAttribute('data-on') ? '1' : '0')).join(''), link: w.querySelector('.inv-link')?.textContent.trim() ?? null, wrong: pg.querySelector('.inv-wrong')?.textContent ?? null, email: pg.querySelector('input[type=email]')?.value ?? null, name: pg.querySelector('input[type=text]')?.value ?? null } : null }, I)
  const go = async (p) => { await p.locator(`${I} .inv-go`).click(); await p.waitForTimeout(650) }
  const pick = async (p, text) => { await p.locator(`${I} .inv-choice`, { hasText: text }).first().click(); await p.waitForTimeout(150) }
  /** A row pressed where it is the one answer: it is ticked, and the next question comes (Dom, 1 Dec). */
  const chose = async (p, text) => { await p.locator(`${I} .inv-choice`, { hasText: text }).first().click(); await p.waitForTimeout(950) }
  const back = async (p) => { await p.locator(`${I} .inv-back`).click(); await p.waitForTimeout(650) }
  const logIn = async (p, email, phone, name) => {
    await p.locator('.account input[type=email]').fill(email)
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    // (every address is proved by its inbox's six digits before a number is asked: Dom, 1 Dec. account.cjs holds the steps)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(name); await p.locator('.account__go').click(); await p.waitForTimeout(1900)
  }

  /** An address on Shrug's list: confirmed by its inbox first, then a number to use from then on, then the name Shrug has for them. */
  const logInLP = async (p, phone) => {
    await p.locator('.account input[type=email]').fill('lp@example.test')
    await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.keyboard.type(phone); await p.keyboard.press('Enter'); await p.waitForTimeout(900)
    await p.keyboard.type('246810'); await p.waitForTimeout(1500)
    await p.locator('.account__go').click(); await p.waitForTimeout(1900)
  }

  // ---- what a real email address is (Dom, 1 Dec: it "requires a real email at the end of the survey"). Nothing is
  // sent to the address and no code confirms it, so it is what reading it can tell: a whole address, at a domain
  // that could receive mail, and not at a name kept for examples and tests. Read off the rule itself
  const S = theSurvey()
  const WHOLE = 'That isn’t a whole email address.'
  const DOMAIN = 'The part after the @ isn’t a whole domain. It should end in something like .com.'
  const EXAMPLE = 'That’s an example address. Enter one we can reach you at.'
  const REAL = ['pat@shrug.vip', 'Pat.O’Neil+lp@mail.shrug.vc', 'p@a.co', 'pat@sub.domain.co.uk', ' pat@shrug.vip ', 'pat@Shrug.VIP', 'pat@exampleco.com', 'pat@example.co', 'pat@testing.com', 'pat@müller.de']
  const NOT = [
    ['', 'Enter your email address.'], ['   ', 'Enter your email address.'],
    ['pat', WHOLE], ['pat@', WHOLE], ['@shrug.vip', WHOLE], ['pat@@shrug.vip', WHOLE], ['pat pat@shrug.vip', WHOLE], ['pat@shrug.vip, sam@shrug.vip', WHOLE], ['<pat@shrug.vip>', WHOLE], ['.pat@shrug.vip', WHOLE], ['pat..o@shrug.vip', WHOLE],
    ['pat@nowhere', DOMAIN], ['pat@localhost', DOMAIN], ['pat@shrug.v', DOMAIN], ['pat@shrug.123', DOMAIN], ['pat@.vip', DOMAIN], ['pat@shrug..vip', DOMAIN], ['pat@shrug.vip.', DOMAIN], ['pat@-shrug.vip', DOMAIN], ['pat@shrug_co.vip', DOMAIN],
    ['pat@example.com', EXAMPLE], ['pat@example.net', EXAMPLE], ['pat@example.org', EXAMPLE], ['pat@mail.example.com', EXAMPLE], ['PAT@EXAMPLE.COM', EXAMPLE], ['pat@shrug.test', EXAMPLE], ['pat@shrug.example', EXAMPLE], ['pat@shrug.invalid', EXAMPLE], ['pat@shrug.localhost', EXAMPLE],
  ]
  const ruled = { real: REAL.filter((address) => S.wrongWith(address) !== null), not: NOT.filter(([address, why]) => S.wrongWith(address) !== why).map(([address]) => `${address}: ${S.wrongWith(address)}`) }
  check('a real email address is a whole one, at a domain that could receive mail (names joined by dots, the last two letters or more), and not at a name kept for examples and tests (example.com, .net and .org, and anything ending .test, .example, .invalid or .localhost); what is wrong with any other is said in plain words, one of four', ruled.real.length === 0 && ruled.not.length === 0, JSON.stringify(ruled))
  // (and what is sent to Shrug of the answers: the address they gave, and whether they were logged in and as what)
  const asked = S.questionsOf(S.INVESTORS, { invested: ['Yes'] })
  const answers = { invested: ['Yes'], spvs: ['Tell me more'], stage: ['Seed', 'Series A'], category: ['Deep tech'], channel: ['Email'] }
  const sentBy = (who) => S.written(asked, answers, { name: 'Pat Example', email: 'pat@shrug.vip', note: '' }, S.accountLine(who))
  const said = { visitor: sentBy(null), member: sentBy({ email: 'riley@shrug.vip', roles: [], funds: [] }), lp: sentBy({ email: 'lp@shrug.vip', roles: ['LP'], funds: ['Shrug 2', 'Shrug 4'] }) }
  check('what is sent to Shrug has each answer on a line, then the address to answer and the name, and last whether they were logged in and as what: “Not logged in” for a visitor, the account’s own address and “Member” for a member, its Role and funds for an LP', said.visitor === 'Invested with Shrug previously: Yes\nInterested in SPVs: Tell me more\nStages: Seed, Series A\nCategories: Deep tech\nSend by: Email\nEmail: pat@shrug.vip\nName: Pat Example\nAccount: Not logged in' && said.member.endsWith('\nEmail: pat@shrug.vip\nName: Pat Example\nAccount: Logged in as riley@shrug.vip (Member)') && said.lp.endsWith('\nAccount: Logged in as lp@shrug.vip (LP · Shrug 2, Shrug 4)'), JSON.stringify(said.visitor))
  check('both ways through the questions end in the same last one, where to write back: an email address, which is not optional, and a name, which is', ['Yes', 'No'].every((way) => { const last = S.questionsOf(S.INVESTORS, { invested: [way] }).pop(); return last.id === 'contact' && last.kind === 'fields' && last.fields.map((field) => `${field.id}:${field.kind}:${field.optional ? 'optional' : 'needed'}`).join() === 'email:email:needed,name:text:optional' }) && S.questionsOf(S.INVESTORS, {}).length === 1 && S.countOf(S.INVESTORS, { invested: ['Yes'] }) === 6 && S.countOf(S.INVESTORS, { invested: ['No'] }) === 7 && S.countOf(S.INVESTORS, {}) === 7, JSON.stringify(['Yes', 'No'].map((way) => S.questionsOf(S.INVESTORS, { invested: [way] }).map((q) => q.id).join())))

  // ---- whom its first and last questions and pages are for (Dom, 7 Dec: "First and last questions should be
  // specific to logged in/logged out/etc."). Shrug's team words them in Settings for everyone, or for logged out,
  // logged in, whitelisted or LPs; whoever opens it is shown the one most nearly theirs. As built there is one of
  // each, for everyone, and every level is asked exactly what it was asked before. (The words below are the
  // check's own, and stand for what the team would write)
  const LEVELS = ['visitor', 'member', 'whitelisted', 'lp', null]
  const plain = (survey) => JSON.stringify({ intro: survey.intro, first: [survey.first.id, survey.first.title, survey.first.says, survey.first.choices, survey.first.label], last: [survey.last.id, survey.last.title, survey.last.says, survey.last.fields], done: survey.done })
  const asBuilt = LEVELS.filter((level) => plain(S.surveyFor(level)) !== plain(S.INVESTORS) || S.written(S.questionsOf(S.surveyFor(level), answers), answers, { name: 'Pat Example', email: 'pat@shrug.vip', note: '' }, S.accountLine(null)) !== said.visitor || S.pathOf(S.surveyFor(level), { invested: ['No'] })?.id !== 'application')
  check('as built, each of its first page, first question, last question and last page is one, for everyone: a visitor, a member, someone whitelisted, an LP, and someone not yet known are each asked what they were asked before, and what is sent of it is the same', S.BY_LEVEL.first.length === 1 && S.BY_LEVEL.first[0].for === 'everyone' && S.BY_LEVEL.last.length === 1 && S.BY_LEVEL.intro.length === 1 && S.BY_LEVEL.done.length === 1 && asBuilt.length === 0, JSON.stringify(asBuilt))
  const variant = (id, whose, title, more = {}) => ({ ...S.INVESTORS.first, id, for: whose, title, label: `${title} (sent)`, leads: ['Yes', 'No'], ...more })
  const by = {
    intro: [{ id: 'intro.lp', for: 'whitelisted', title: 'A first page for the whitelisted', says: '', go: 'Begin' }],
    first: [{ ...S.BY_LEVEL.first[0] }, variant('first.out', 'visitor', 'A first question for the logged out', { choices: ['Sure', 'Not yet'] }), variant('first.in', 'member', 'A first question for the logged in'), variant('first.lp', 'lp', 'A first question for LPs'), variant('first.lp2', 'lp', 'A second for LPs, lower')],
    last: [{ ...S.INVESTORS.last, id: 'last.in', for: 'member', title: 'A last question for the logged in' }],
    done: [],
  }
  const B = S.INVESTORS
  const shown = Object.fromEntries(LEVELS.map((level) => { const s = S.surveyFor(level, B, by); return [String(level), [s.intro.title, s.first.title, s.last.title, s.done.title, s.first.id, s.last.id].join(' / ')] }))
  check('each is shown the one most nearly theirs: a visitor the logged out’s, else everyone’s; a member the logged in’s; someone whitelisted the whitelisted’s, else the logged in’s; an LP the LPs’ (the higher of two), else the whitelisted’s, else the logged in’s. With none for them nor for everyone, the site’s own. The questions keep their ids whichever is asked', shown.visitor === `${B.intro.title} / A first question for the logged out / ${B.last.title} / ${B.done.title} / invested / contact` && shown.member === `${B.intro.title} / A first question for the logged in / A last question for the logged in / ${B.done.title} / invested / contact` && shown.whitelisted === `A first page for the whitelisted / A first question for the logged in / A last question for the logged in / ${B.done.title} / invested / contact` && shown.lp === `A first page for the whitelisted / A first question for LPs / A last question for the logged in / ${B.done.title} / invested / contact` && shown.null === `${B.intro.title} / ${B.first.title} / ${B.last.title} / ${B.done.title} / invested / contact`, JSON.stringify(shown))
  const out = S.surveyFor('visitor', B, by)
  const ways = { sure: S.pathOf(out, { invested: ['Sure'] })?.id, notYet: S.pathOf(out, { invested: ['Not yet'] })?.id, line: S.written(S.questionsOf(out, { invested: ['Not yet'] }).slice(0, 1), { invested: ['Not yet'] }, { name: '', email: '', note: '' }, 'Not logged in').split('\n')[0] }
  check('a first question’s two answers lead to the two paths whatever their words (the first to the questions for someone who has invested before), and what is sent says the question as it is called and the answer as it was given', ways.sure === 'preferences' && ways.notYet === 'application' && ways.line === 'A first question for the logged out (sent): Not yet', JSON.stringify(ways))
  const none = S.surveyFor('member', B, { ...by, first: by.first.slice(1, 2), last: [] })
  check('with none for everyone and none for them (the team removed it), the site’s own question is asked, and leads where it always did', none.first.title === B.first.title && none.first.choices.join() === 'Yes,No' && S.pathOf(none, { invested: ['Yes'] })?.id === 'preferences' && none.last.title === B.last.title, JSON.stringify([none.first.title, none.last.title]))

  // ---- Accredited Investors Only needs no account (Dom, 1 Dec, evening: the flow "does not require log-in to
  // use". For a day before that it did: asked for by a visitor, Log In was let down, and it opened once they were in)
  let t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  let p = t.page
  await p.waitForTimeout(1600)
  const bar = (p) => p.evaluate(() => [...document.querySelector('.menubar__login').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim())
  const icon = await p.evaluate(() => { const el = document.querySelector('[data-desk="investors"]'); const name = el?.querySelector('.desk__name'); return { says: el?.getAttribute('aria-label'), first: document.querySelector('.desk .desk__item')?.dataset.desk, lines: name ? Math.round(name.getBoundingClientRect().height / 15) : 0, drawn: !!el?.querySelector('svg.app-icon'), dock: document.querySelectorAll('.dock [data-dock-app="investors"]').length } })
  // (it was under Updates, which is in Apps now: Dom, 30 Nov and 1 Dec. What it says of itself has its last two
  // words held together by a space that does not break, which lib.cjs writes out: A.DESK)
  check('Accredited Investors Only is on the desk, the first of its line, its name on two lines, and is not in the Dock', icon.first === 'investors' && icon.says === A.DESK[0][1] && icon.lines === 2 && icon.drawn && icon.dock === 0, JSON.stringify(icon))
  // (Dom, 2 Dec: "Use the SHRUG logo in white for the accredited investors only app". It was a white padlock on black.
  // The wordmark is the site's own, store/shared/wordmark.ts (src/data/logo.ts's MARK): it is read from there, and not drawn again)
  const SHRUG = /export const SHRUG\s*=\s*'([^']+)'/.exec(require('fs').readFileSync(path.join(__dirname, '..', '..', 'store', 'shared', 'wordmark.ts'), 'utf8'))?.[1] ?? null
  /** An icon of the app's, wherever it is drawn: its tile's colour, what is drawn on it and in what, and whether a padlock is there. */
  const markOf = (sel) => p.evaluate(([sel, SHRUG]) => { const svg = document.querySelector(`${sel} svg.app-icon`); if (!svg) return null; const paths = [...svg.querySelectorAll('path')]; const tile = paths.find((path) => !path.closest('defs') && !path.closest('g')); const on = paths.filter((path) => path.closest('g')); return { tile: tile?.getAttribute('fill'), marks: on.map((path) => `${path.getAttribute('fill')}:${path.getAttribute('d') === SHRUG ? 'SHRUG' : (path.getAttribute('d') ?? '').slice(0, 12)}`), lock: svg.querySelectorAll('rect').length, wide: (() => { const g = on[0]?.getBoundingClientRect(); const r = svg.getBoundingClientRect(); return g ? Math.round((g.width / r.width) * 100) : 0 })() } }, [sel, SHRUG])
  const onDesk = await markOf('[data-desk="investors"]')
  check('its icon on the desk is Shrug’s wordmark, SHRUG, in white across a black tile, as wide as About Shrug’s is, and no padlock', !!SHRUG && onDesk?.tile === '#000' && onDesk.marks.join() === '#fff:SHRUG' && onDesk.lock === 0 && onDesk.wide >= 70 && onDesk.wide <= 78, JSON.stringify(onDesk))
  await p.locator('[data-desk="investors"]').dblclick()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 })
  await p.waitForTimeout(900)
  const inWindow = await markOf(`${I} .inv-icon`)
  check('and the app’s first page, which shows its icon, shows the same', inWindow?.tile === '#000' && inWindow.marks.join() === '#fff:SHRUG' && inWindow.lock === 0, JSON.stringify(inWindow))
  let at = await page(p)
  const shape = await p.evaluate((I) => { const w = document.querySelector(I); const r = w.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), grips: document.querySelectorAll(`${I} .wf__grip`).length, title: document.title, menu: document.querySelector('.menubar__menu[data-strong] .menubar__title')?.textContent, sheet: !!document.querySelector('.account'), front: document.querySelector('.wf[data-active]')?.dataset.app, held: w.contains(document.activeElement), words: w.innerText } }, I)
  check('opened by a visitor, it opens: no Log In is let down for it, and nobody is logged in. A window of its one size, in front and with the keyboard, named in the bar and the tab, that cannot be sized', !shape.sheet && (await bar(p)) === 'Log In' && shape.front === 'investors' && shape.held && shape.w >= 520 && shape.w <= 560 && shape.h >= 560 && shape.grips === 0 && /^Accredited Investors Only/.test(shape.title) && shape.menu === 'Accredited Investors Only', JSON.stringify({ ...shape, words: undefined }))
  check('its first page says what it is, with one button; nothing on it asks anyone to log in', at.kind === 'intro' && at.head === 'Accredited Investors Only' && /^A few questions about investing with Shrug\./.test(at.says) && at.go === 'Get Started' && at.ready && !at.back && at.steps === '' && at.link === null && !/log ?in|sign ?up|account/i.test(shape.words), JSON.stringify(at))
  await go(p)
  at = await page(p)
  // (Dom, 1 Dec, his second list: "Clicking an item should take me to the next step - I don’t need a continue button. I can always go backwards if I get it wrong.")
  check('its first question is whether they have invested with Shrug previously, Yes or No, with how far along at its head and a way back; it has no Continue: an answer is the way on', at.head === 'Have you invested with Shrug previously?' && at.role === 'radiogroup' && at.choices.join(' | ') === 'Yes | No' && at.go === undefined && at.back && at.steps === '1000000', JSON.stringify(at))
  // (what follows goes by the answer, and so does how many questions there are: Yes leads to five more, No to six,
  // the last of each being where to write back)
  await chose(p, 'Yes')
  const yes = await page(p)
  await back(p)
  const wasYes = await page(p)
  await chose(p, 'No')
  at = await page(p)
  check('pressing an answer is the answer, and brings the next question: Yes leads to the SPVs, and by the way back it is still ticked; No, pressed in its place, leads to what they are interested in, with how far along said for the questions that answer leads to', yes.head === 'Are you interested in SPVs?' && yes.steps === '110000' && wasYes.choices.join(' | ') === 'Yes* | No' && wasYes.steps === '100000' && at.head === 'What are you interested in?' && at.steps === '1100000', JSON.stringify({ yes: [yes.head, yes.steps], back: wasYes.choices, no: [at.head, at.steps] }))
  check('someone who has not is asked what they are interested in, one to a page; it takes more than one answer, so it has its Continue, which waits for one', at.role === 'group' && at.choices.join(' | ') === 'Becoming an LP in a Shrug fund | Receiving SPVs, deal by deal' && at.go === 'Continue' && !at.ready && at.back, JSON.stringify(at))
  await pick(p, 'Becoming an LP')
  await pick(p, 'Receiving SPVs')
  at = await page(p)
  check('more than one may be chosen where it says so, each marked as it is', at.choices.join(' | ') === 'Becoming an LP in a Shrug fund* | Receiving SPVs, deal by deal*' && at.ready, at.choices.join(' | '))
  await go(p)
  at = await page(p)
  check('the next is one choice of three, whether they are an accredited investor, and has no Continue', at.head === 'Are you an accredited investor?' && at.role === 'radiogroup' && at.choices.join(' | ') === 'Yes | No | I’m not sure' && at.go === undefined && at.steps === '1110000', JSON.stringify(at))
  // (the head of the window: one sheet from its top edge, and the way back whole under the lights. Dom, 30 Nov:
  // "This top bar/x button is cut off and too close to the top")
  const head = await p.evaluate((I) => { const w = document.querySelector(I); const sheet = w.querySelector('.invwin'); const bar = w.querySelector('.ss-window__bar').getBoundingClientRect(); const back = w.querySelector('.inv-back').getBoundingClientRect(); const lights = w.querySelector('.wf__lights').getBoundingClientRect(); const top = w.querySelector('.invwin').getBoundingClientRect().top; return { sheet: getComputedStyle(sheet).backgroundColor, body: getComputedStyle(w.querySelector('.invwin__body')).backgroundColor, barFill: getComputedStyle(w.querySelector('.ss-window__bar')).backgroundColor, rule: getComputedStyle(w.querySelector('.ss-window__bar')).borderBottomWidth, backTop: Math.round(back.top - bar.bottom), under: Math.round(back.top - lights.bottom), lightsDown: Math.round(lights.top + lights.height / 2 - top) } }, I)
  check('the window is one sheet from its top: the bar is the page’s colour, with no rule under it', head.sheet === head.body && head.barFill === 'rgba(0, 0, 0, 0)' && head.rule === '0px', JSON.stringify(head))
  check('the way back is whole under the bar, clear of the lights, which stand well down from the top', head.backTop >= 0 && head.under >= 8 && head.lightsDown >= 24, JSON.stringify(head))
  await chose(p, 'No')
  const onward = await page(p)
  await back(p)
  const wasNo = await page(p)
  await chose(p, 'Yes')
  await back(p)
  at = await page(p)
  check('an answer goes on to how much; come back to, it is the one ticked, and choosing another takes its place', onward.head === 'How much are you looking to invest over the next 12 months?' && wasNo.choices.join(' | ') === 'Yes | No* | I’m not sure' && at.choices.join(' | ') === 'Yes* | No | I’m not sure', JSON.stringify({ onward: onward.head, first: wasNo.choices, then: at.choices }))
  // (the way back keeps what was answered)
  await back(p)
  at = await page(p)
  check('the way back comes to the question before, still answered', at.head === 'What are you interested in?' && at.choices.every((c) => c.endsWith('*')), JSON.stringify(at.choices))
  await go(p)
  await chose(p, 'Yes')
  at = await page(p)
  check('then how much they are looking to invest, as one of five', at.head === 'How much are you looking to invest over the next 12 months?' && at.choices.length === 5 && at.choices[0] === 'Under $25,000' && at.choices[4] === 'Over $1 million' && at.go === undefined && at.steps === '1111000', JSON.stringify(at))
  await chose(p, '$100,000 to $250,000')
  at = await page(p)
  check('and how often, as one of three', at.head === 'How often do you expect to invest?' && at.role === 'radiogroup' && at.choices.join(' | ') === 'Once a year or less | A few times a year | Every month or so' && at.go === undefined && at.steps === '1111100', JSON.stringify(at))
  await chose(p, 'A few times a year')
  at = await page(p)
  const fieldsOf = (p) => p.evaluate((I) => [...document.querySelectorAll(`${I} .inv-field`)].map((f) => `${f.querySelector('span').textContent}:${f.querySelector('input, textarea').tagName.toLowerCase()}:${f.querySelector('input')?.type ?? ''}`).join(' | '), I)
  let fields = await fieldsOf(p)
  // (it was the last question, with Submit, until the evening of 1 Dec: the last is where to write back now)
  check('then anything else they would say, which may be left empty: Continue is ready as it is', at.head === 'Anything we should know?' && at.kind === 'fields' && fields === 'Note:textarea:' && at.go === 'Continue' && at.ready && at.steps === '1111110', JSON.stringify({ at, fields }))
  await p.locator(`${I} .inv-field textarea`).fill('A note for Shrug.')
  await go(p)
  at = await page(p)
  fields = await fieldsOf(p)
  /** The address's field, as it stands: what is said under it, whether it is marked wrong, and whether it has the keyboard. */
  const field = (p) => p.evaluate((I) => { const input = document.querySelector(`${I} input[type=email]`); const says = document.querySelector(`${I} .inv-wrong`); return { says: says.textContent, under: says.getBoundingClientRect().top >= input.getBoundingClientRect().bottom - 1 || says.textContent === '', invalid: input.getAttribute('aria-invalid'), needed: input.getAttribute('aria-required'), described: input.getAttribute('aria-describedby') === says.id, named: input.labels?.[0]?.textContent ?? null, typing: document.activeElement === input, ink: getComputedStyle(says).color } }, I)
  let f = await field(p)
  // (Dom, 1 Dec: the flow "requires a real email at the end of the survey")
  check('and last, where Shrug can write back: an email address and a name, with Submit, which waits. A visitor finds both empty, the keyboard in the address’s field, and nothing said against them yet', at.head === 'Where can we reach you?' && at.says === 'We’ll write back to this address.' && at.kind === 'fields' && fields === 'Email:input:email | Name:input:text' && at.go === 'Submit' && !at.ready && at.steps === '1111111' && at.email === '' && at.name === '' && f.typing && f.says === '' && f.invalid === null && f.needed === 'true' && f.described && f.named === 'Email', JSON.stringify({ at, fields, f }))
  // (nobody is told off for an address they are still typing: what is wrong is said once the field is left, or Submit is tried)
  await p.keyboard.type('pat@')
  await p.waitForTimeout(200)
  const typing = { ...(await field(p)), ready: (await page(p)).ready }
  await p.keyboard.press('Enter')
  await p.waitForTimeout(400)
  const tried = { ...(await field(p)), page: await page(p) }
  check('half an address typed, nothing is said yet and Submit waits; Return in the field sends nothing: it says what is wrong under the field, in plain words, marks the field, and leaves the keyboard in it', typing.says === '' && !typing.ready && tried.says === 'That isn’t a whole email address.' && tried.under && tried.invalid === 'true' && tried.typing && tried.page.kind === 'fields' && !tried.page.ready && tried.page.head === 'Where can we reach you?', JSON.stringify({ typing, tried: { says: tried.says, invalid: tried.invalid, typing: tried.typing } }))
  // (a made-up address and an example one are refused in words, each for what is wrong with it)
  const refused = []
  for (const [address, why] of [['pat@nowhere', DOMAIN], ['pat@shrug.v', DOMAIN], ['pat@example.com', EXAMPLE], ['pat@mail.example.org', EXAMPLE], ['pat@shrug.test', EXAMPLE], ['pat@shrug.invalid', EXAMPLE], ['pat pat@shrug.vip', WHOLE], ['', 'Enter your email address.']]) {
    await p.locator(`${I} input[type=email]`).fill(address)
    await p.locator(`${I} input[type=text]`).focus()
    await p.waitForTimeout(150)
    const now = { ...(await field(p)), ready: (await page(p)).ready }
    refused.push({ address, ok: now.says === why && now.invalid === 'true' && !now.ready, says: now.says })
  }
  check('a made-up address, an example one and none at all are each refused in words under the field, and Submit waits: “nowhere” has no whole domain, example.com and its like are examples, and an empty field is asked for an address', refused.every((one) => one.ok), JSON.stringify(refused.filter((one) => !one.ok)))
  const red = await p.evaluate((I) => { const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { const x = Number(v) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }; const says = document.querySelector(`${I} .inv-wrong`); const ink = lum(getComputedStyle(says).color); const ground = lum(getComputedStyle(document.querySelector(`${I} .invwin`)).backgroundColor); return Math.round(((Math.max(ink, ground) + 0.05) / (Math.min(ink, ground) + 0.05)) * 10) / 10 }, I)
  check('what is said against an address can be read on the page: 4.5 to one or better', red >= 4.5, String(red))
  // (a real one: nothing is said, the field is not marked, and Submit is ready with the name left empty)
  await p.locator(`${I} input[type=email]`).fill('pat@shrug.vip')
  await p.waitForTimeout(200)
  f = await field(p)
  at = await page(p)
  check('a real address clears what was said as it is typed, and Submit is ready; the name may be left empty', f.says === '' && f.invalid === null && at.ready && at.go === 'Submit' && at.name === '', JSON.stringify({ f, ready: at.ready }))
  await p.locator(`${I} input[type=text]`).fill('Pat Example')
  // (the way back keeps what was typed, and coming on again says nothing against an address that is right)
  await back(p)
  await go(p)
  at = await page(p)
  check('the way back and on again keeps the address and the name as they were typed', at.head === 'Where can we reach you?' && at.email === 'pat@shrug.vip' && at.name === 'Pat Example' && at.wrong === '' && at.ready, JSON.stringify(at))
  check('still nobody is logged in, and nothing has asked them to be: no sheet, no code, and the bar says Log In', (await bar(p)) === 'Log In' && (await p.locator('.account').count()) === 0)
  await go(p)
  await p.waitForSelector(`${I} .inv-page[data-kind="done"]`, { timeout: 8000 })
  await p.waitForTimeout(300)
  at = await page(p)
  check('sent, it says so in Dom’s words: thank you, and where to head to learn more; and that the demo sent nothing; its button is Open Updates', at.kind === 'done' && at.head === 'Thank you, we’ll be in touch.' && at.says === 'Head to Updates to learn more about Shrug. / Demo: nothing was sent.' && at.go === 'Open Updates' && !at.back, JSON.stringify(at))
  // (Dom, 1 Dec: "don’t auto open updates". The folder opened by itself after a moment until then)
  await p.waitForTimeout(3600)
  const stays = await p.evaluate(({ I, U }) => ({ investors: !!document.querySelector(`${I}[data-open] .inv-page[data-kind="done"]`), updates: !!document.querySelector(`${U}[data-open]`), front: document.querySelector('.wf[data-active]')?.dataset.app }), { I, U })
  check('nothing opens by itself: a while later its last page is still up, in front, and the Updates folder is not open', stays.investors && !stays.updates && stays.front === 'investors', JSON.stringify(stays))
  await go(p)
  await p.waitForSelector(`${U}[data-open] .upd-row`, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(900)
  let after = await p.evaluate(({ I, U }) => ({ investors: !!document.querySelector(`${I}[data-open]`), front: document.querySelector('.wf[data-active]')?.dataset.app, rows: [...document.querySelectorAll(`${U} .upd-row`)].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), note: document.querySelector(`${U} .upd-note p`)?.textContent.trim() ?? null, ways: [...document.querySelectorAll(`${U} .upd-note button`)].map((b) => b.textContent.trim()).join(' | ') }), { I, U })
  // (Updates opened by a visitor shows what a visitor is shown: the update that is for everyone to read, each fund's locked, and the way to log in)
  check('its button opens the Updates folder in front, and the questions are put away: a visitor is shown what a visitor is shown there, the Shrug Capital Update to read and the four funds’ updates locked, with the way to log in', !after.investors && after.front === 'updates' && after.rows === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed' && after.note === 'Updates with a lock are for Shrug LPs only. Log in with your LP email to open yours.' && after.ways === 'Log In | Enquire about becoming an LP' && (await bar(p)) === 'Log In', JSON.stringify(after))
  // (the folder's "Enquire about becoming an LP" opens the questions, for a visitor as for anyone)
  await p.locator(`${U} .upd-note button`, { hasText: 'Enquire about becoming an LP' }).click()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(700)
  const enquired = await p.evaluate((I) => ({ open: !!document.querySelector(`${I}[data-open] .inv-page`), on: document.querySelector(`${I}[data-open] .inv-page`)?.dataset.kind ?? null, sheet: !!document.querySelector('.account'), front: document.querySelector('.wf[data-active]')?.dataset.app }), I)
  // (its button closed the questions' window, so it opens again at its first page, every answer cleared, to be gone
  // through again: Dom, 2 Dec, "Reopening an app after closing it should open at the beginning step". Until then it
  // came back on its thanks)
  check('the Updates folder’s “Enquire about becoming an LP” opens the questions’ window for a visitor, in front, with no Log In let down, at its first page: it was closed, and opens again at its beginning', enquired.open && enquired.on === 'intro' && !enquired.sheet && enquired.front === 'investors', JSON.stringify(enquired))
  check('nothing went wrong on the way (a visitor)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- by its address, by a visitor: it opens
  // (the rule is the window manager's, os/wm.ts, so it is the same however the window is asked for: its icon on
  // the desk and the Updates folder's button above, its address here. The Go menu holds the Dock's apps, and
  // this is not one of them)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=investors' })
  p = t.page
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(600)
  const byAddress = await p.evaluate((I) => ({ win: !!document.querySelector(`${I}[data-open] .inv-page[data-kind="intro"]`), sheet: !!document.querySelector('.account'), front: document.querySelector('.wf[data-active]')?.dataset.app }), I)
  check('asked for by its address by a visitor (?open=investors), it opens on its first page, and no Log In is let down', byAddress.win && !byAddress.sheet && byAddress.front === 'investors', JSON.stringify(byAddress))
  // (a reload keeps it open for nobody, as it keeps any window: it was put away for a visitor while it needed an account)
  await p.locator(`${I} .inv-go`).click()
  await p.waitForTimeout(700)
  await p.reload()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(900)
  const reloaded = await p.evaluate((I) => ({ win: !!document.querySelector(`${I}[data-open] .inv-page`), sheet: !!document.querySelector('.account') }), I)
  check('and a reload brings its window back for a visitor, as it does any window, with no Log In let down', reloaded.win && !reloaded.sheet, JSON.stringify(reloaded))
  await t.ctx.close()

  // ---- someone logged in is not asked where to reach them (Dom, 8 Dec: "If the person is logged in we should just
  // use the email they're logged in with and confirm it's where we should reach them"): the last question shows the
  // address they logged in with, and Submit confirms it. "Use another address" brings the fields, their own address
  // and name in them, which they may change
  // (a member whose address is a real one: nothing is said against it, and Submit is ready as the page comes)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await logIn(p, 'riley@shrug.vip', '4155550192', 'Riley Example')
  await p.locator('[data-desk="investors"]').dblclick()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 })
  await p.waitForTimeout(700)
  await go(p)
  await chose(p, 'Yes'); await chose(p, 'Tell me more')
  await pick(p, 'Seed'); await go(p)
  await pick(p, 'Deep tech'); await go(p)
  at = await page(p)
  // (it was the last question, with Submit, until the evening of 1 Dec; it is one answer of three, and goes on by the row pressed)
  check('for someone who has invested before, how they would have them sent is one answer of three and has no button: the row pressed is the way on', at.head === 'How should we send them?' && at.choices.join(' | ') === 'Email | Text message | Either' && at.go === undefined && at.steps === '111110', JSON.stringify(at))
  await chose(p, 'Either')
  at = await page(p)
  const confirm = await p.evaluate((I) => ({ address: document.querySelector(`${I} [data-inv-confirm] .inv-confirm__address`)?.textContent ?? null, other: document.querySelector(`${I} [data-inv-confirm] .inv-confirm__other`)?.textContent.trim() ?? null, fields: document.querySelectorAll(`${I} .inv-page input`).length }), I)
  check('a member is not asked to type where to reach them: the last question shows the address they logged in with, to confirm, with Submit ready and a way to give another', at.head === 'Where can we reach you?' && confirm.address === 'riley@shrug.vip' && confirm.other === 'Use another address' && confirm.fields === 0 && at.ready && at.go === 'Submit' && at.steps === '111111', JSON.stringify({ at, confirm }))
  await p.locator(`${I} .inv-confirm__other`).click(); await p.waitForTimeout(300)
  at = await page(p)
  const mine = await p.evaluate((I) => ({ says: document.querySelector(`${I} .inv-wrong`).textContent, invalid: document.querySelector(`${I} input[type=email]`).getAttribute('aria-invalid'), onHead: document.activeElement === document.querySelector(`${I} .inv-page h1`) }), I)
  check('Use another address brings the fields, a member’s own address and name already in them, with nothing said against a real address and Submit ready', at.head === 'Where can we reach you?' && at.email === 'riley@shrug.vip' && at.name === 'Riley Example' && mine.says === '' && mine.invalid === null && at.ready && at.go === 'Submit' && at.steps === '111111', JSON.stringify({ at, mine }))
  await p.locator(`${I} input[type=email]`).fill('riley@nowhere')
  await p.locator(`${I} input[type=text]`).fill('R. Example')
  await p.waitForTimeout(250)
  const changed = await page(p)
  await p.locator(`${I} input[type=email]`).fill('riley.work@shrug.vc')
  await p.waitForTimeout(250)
  at = await page(p)
  check('they may change both: an address that is not real is refused as anyone’s is, and another real one is taken', changed.wrong === DOMAIN && !changed.ready && at.wrong === '' && at.ready && at.email === 'riley.work@shrug.vc' && at.name === 'R. Example', JSON.stringify({ changed: [changed.wrong, changed.ready], at: [at.email, at.name, at.ready] }))
  await go(p)
  await p.waitForSelector(`${I} .inv-page[data-kind="done"]`, { timeout: 8000 })
  await p.waitForTimeout(300)
  at = await page(p)
  check('and it is sent: the same last page', at.kind === 'done' && at.head === 'Thank you, we’ll be in touch.' && at.go === 'Open Updates', JSON.stringify(at))
  await go(p)
  await p.waitForSelector(`${U}[data-open] .upd-row`, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(900)
  after = await p.evaluate(({ I, U }) => ({ investors: !!document.querySelector(`${I}[data-open]`), front: document.querySelector('.wf[data-active]')?.dataset.app, rows: [...document.querySelectorAll(`${U} .upd-row`)].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | '), note: document.querySelector(`${U} .upd-note p`)?.textContent.trim() ?? null, ways: [...document.querySelectorAll(`${U} .upd-note button`)].map((b) => b.textContent.trim()).join(' | ') }), { I, U })
  check('its button opens the Updates folder in front, and the questions are put away: to a member who is not an LP, the Shrug Capital Update to read and the four funds’ updates locked', !after.investors && after.front === 'updates' && after.rows === 'Shrug Capital Update:open | Update 1:closed | Update 2:closed | Update 3:closed | Update 4:closed' && after.note === 'Updates with a lock are for Shrug LPs only.' && after.ways === 'Enquire about becoming an LP', JSON.stringify(after))
  // (and asked again, Submit alone confirms the address they logged in with)
  await p.locator('[data-desk="investors"]').dblclick()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 })
  await p.waitForTimeout(700)
  await go(p)
  await chose(p, 'Yes'); await chose(p, 'No')
  await pick(p, 'Seed'); await go(p)
  await pick(p, 'Deep tech'); await go(p)
  await chose(p, 'Email')
  const confirmed = await p.evaluate((I) => document.querySelector(`${I} [data-inv-confirm] .inv-confirm__address`)?.textContent ?? null, I)
  await go(p)
  await p.waitForSelector(`${I} .inv-page[data-kind="done"]`, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(300)
  at = await page(p)
  check('asked again, Submit alone confirms the address they logged in with, and it is sent', confirmed === 'riley@shrug.vip' && at.kind === 'done' && at.head === 'Thank you, we’ll be in touch.', JSON.stringify({ confirmed, at }))
  check('nothing went wrong on the way (a member)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // (the demo's own sample addresses are example addresses: a member logged in with one finds it written in and
  // refused, in words, as the page comes, and types a real one in its place. And what is open is kept through a
  // log-in or a log-out: the questions are anyone's, so the window stays, with what was answered)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('[data-desk="investors"]').dblclick()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 })
  await p.waitForTimeout(700)
  await go(p)
  await chose(p, 'Yes'); await chose(p, 'No')
  // (a visitor part-way through logs in: the window stays where it was, with what was answered)
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await logIn(p, 'pat@example.com', '4155550194', 'Pat Example')
  await p.waitForTimeout(600)
  at = await page(p)
  check('a visitor who logs in part-way through is where they were, with what they had answered: the questions do not begin again', at?.head === 'Which stages do you want to see?' && at.steps === '111000' && (await bar(p)) !== 'Log In', JSON.stringify(at))
  await pick(p, 'Seed'); await go(p)
  await pick(p, 'Deep tech'); await go(p)
  await chose(p, 'Email')
  at = await page(p)
  check('logged in with one of the demo’s sample addresses, they find it written in and are told at once that it is an example address; Submit waits for a real one', at.head === 'Where can we reach you?' && at.email === 'pat@example.com' && at.name === 'Pat Example' && at.wrong === EXAMPLE && !at.ready, JSON.stringify(at))
  // (logged out there, what their account wrote in is taken out again, and the window is not put away)
  await p.locator('.menubar__login').click()
  await p.waitForTimeout(500)
  await p.locator('.account__row', { hasText: 'Log Out' }).click()
  await p.waitForTimeout(1200)
  at = await page(p)
  check('logged out on that page, the window stays open on it and what their account wrote in is taken out again: the address and the name are empty', (await bar(p)) === 'Log In' && at?.head === 'Where can we reach you?' && at.email === '' && at.name === '' && !at.ready, JSON.stringify(at))
  check('nothing went wrong on the way (logging in and out part-way)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- the Updates folder, as anyone is shown it: the update for everyone is read with nobody logged in
  // (the folder is in Apps: Dom, 30 Nov and 1 Dec)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await A.fromApps(p, 'updates')
  await p.waitForSelector(`${U}[data-open] .upd-row`, { timeout: 15000 })
  await p.waitForTimeout(500)
  const first = await p.evaluate((U) => { const r = document.querySelector(`${U} .upd-row`); return { doc: r.dataset.doc, name: r.querySelector('b').textContent, sub: r.querySelector('small').textContent, tag: r.querySelector('.v-chip').textContent, says: r.querySelector('.s').textContent.trim() } }, U)
  check('the general Shrug Capital Update is first in the folder, written for everyone', first.doc === 'update-capital' && first.name === 'Shrug Capital Update' && first.sub === 'Written for everyone' && first.tag === 'Everyone' && first.says === 'Open', JSON.stringify(first))
  await p.locator(`${U} .upd-row[data-doc="update-capital"] button`).click()
  await p.waitForSelector(`${P} .pv-canvas[data-drawn]`, { timeout: 30000 })
  await p.waitForTimeout(800)
  const read = await p.evaluate((P) => { const w = document.querySelector(P); return { name: w.querySelector('.pvbar__name, .pvbar b')?.textContent.trim(), tag: [...w.querySelectorAll('.pvbar .v-chip')].map((c) => c.textContent.trim()).join(), pages: w.querySelectorAll('.pv-thumbs button, .pv-thumb').length, forWhom: w.querySelector('.pv-for')?.textContent ?? null, sheet: document.querySelectorAll('.account').length } }, P)
  check('it opens in Preview with nobody logged in: its pages drawn, not tagged Private, and nobody’s name under them', /Shrug Capital Update\.pdf/.test(read.name ?? '') && !/Private/.test(read.tag) && read.forWhom === null && read.sheet === 0, JSON.stringify(read))
  const closedRows = await p.evaluate((U) => [1, 2, 3, 4].map((n) => { const r = document.querySelector(`${U} .upd-row[data-doc="update-${n}"]`); return `${r.querySelectorAll('button').length} ${r.querySelector('.s').textContent.trim()} / ${r.querySelector('small').textContent}` }).join(' | '), U)
  // (Update 4 was the one for everyone until 1 Dec: it is its fund's LPs' now, as the other three are theirs)
  check('each fund’s update is locked, Update 4 as well: no button, who it was written for, and LPs only', closedRows === '0 LPs only / Written for Shrug 1 LPs | 0 LPs only / Written for Shrug 2 LPs | 0 LPs only / Written for Shrug 3 LPs | 0 LPs only / Written for Shrug 4 LPs', closedRows)
  check('nothing went wrong on the way', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- for an LP it is the same window and the same first question: they have invested before, and are asked
  // about SPVs and which deals they want to see; its last page opens their Updates folder
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty' })
  p = t.page
  await p.waitForTimeout(1600)
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await logInLP(p, '4155550190')
  await p.locator('[data-desk="investors"]').dblclick()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 })
  await p.waitForTimeout(700)
  at = await page(p)
  check('opened by an LP, it is the same first page as anyone’s', at?.kind === 'intro' && at.head === 'Accredited Investors Only' && at.go === 'Get Started' && at.link === null, JSON.stringify(at))
  await go(p)
  at = await page(p)
  const sameFirst = at.head === 'Have you invested with Shrug previously?' && at.choices.join(' | ') === 'Yes | No'
  await chose(p, 'Yes')
  at = await page(p)
  check('and asks the same first question; Yes leads on to whether they are interested in SPVs, the first of five more', sameFirst && at.head === 'Are you interested in SPVs?' && at.role === 'radiogroup' && at.choices.join(' | ') === 'Yes | No | Tell me more' && at.go === undefined && at.steps === '110000', JSON.stringify(at))
  await chose(p, 'Yes')
  at = await page(p)
  check('then which stages, any number of them', at.head === 'Which stages do you want to see?' && at.role === 'group' && at.choices.join(' | ') === 'Pre-seed | Seed | Series A | Series B and later | Secondaries' && at.steps === '111000', JSON.stringify(at))
  await pick(p, 'Seed')
  await pick(p, 'Series A')
  await go(p)
  at = await page(p)
  const cols = await p.evaluate((I) => new Set([...document.querySelectorAll(`${I} .inv-choice`)].map((c) => Math.round(c.getBoundingClientRect().left))).size, I)
  check('then which categories: the portfolio’s own verticals, two to a line', at.head === 'Which categories?' && at.choices.join(' | ') === 'Deep tech | Climate and energy | Creator | Health | Consumer | Fintech | Web3 | Marketplaces | AI | Products | Enterprise' && cols === 2 && at.steps === '111100', JSON.stringify({ choices: at.choices, cols }))
  await pick(p, 'Deep tech')
  await go(p)
  at = await page(p)
  check('then how they would have them sent, one answer of three', at.head === 'How should we send them?' && at.choices.join(' | ') === 'Email | Text message | Either' && at.go === undefined && at.steps === '111110', JSON.stringify(at))
  await chose(p, 'Email')
  at = await page(p)
  // (the demo's LP is lp@example.test, which is an address kept for tests: it is written in, and refused as any is)
  check('and last where to write back, with the address and the name their account has written in: the demo’s LP has an address kept for tests, and is told so', at.head === 'Where can we reach you?' && at.email === 'lp@example.test' && at.name === 'Jordan Avery' && at.wrong === EXAMPLE && !at.ready && at.go === 'Submit' && at.steps === '111111', JSON.stringify(at))
  await p.locator(`${I} input[type=email]`).fill('jordan@shrug.vc')
  await p.waitForTimeout(250)
  at = await page(p)
  check('a real one typed in its place, Submit is ready', at.wrong === '' && at.ready && at.name === 'Jordan Avery', JSON.stringify(at))
  await go(p)
  await p.waitForSelector(`${I} .inv-page[data-kind="done"]`, { timeout: 8000 })
  await p.waitForTimeout(300)
  at = await page(p)
  check('sent, its last page is the same, and its button is Open Updates', at?.kind === 'done' && at.head === 'Thank you, we’ll be in touch.' && /^Head to Updates to learn more about Shrug\./.test(at.says) && at.go === 'Open Updates', JSON.stringify(at))
  await go(p)
  await p.waitForSelector(`${U}[data-open] .upd-row`, { timeout: 8000 }).catch(() => {})
  await p.waitForTimeout(900)
  after = await p.evaluate(({ I, U }) => ({ investors: !!document.querySelector(`${I}[data-open]`), front: document.querySelector('.wf[data-active]')?.dataset.app, rows: [...document.querySelectorAll(`${U} .upd-row`)].map((r) => `${r.querySelector('b').textContent}:${r.dataset.state}`).join(' | ') }), { I, U })
  check('Open Updates opens the folder in front with what is theirs, and the questions are put away: the Shrug Capital Update and their own funds’ to open, the other funds’ to ask for', !after.investors && after.front === 'updates' && after.rows === 'Shrug Capital Update:open | Update 1:request | Update 2:open | Update 3:request | Update 4:open', JSON.stringify(after))
  // (the folder's lock, which an LP's has not, is on its icon in Apps)
  await A.apps(p)
  const theirs = await p.evaluate((sel) => { const u = document.querySelector(sel); return { lock: !!u.querySelector('[data-lock]'), says: u.getAttribute('aria-label') } }, A.inApps('updates'))
  check('in Apps, their Updates folder has no lock', !theirs.lock && theirs.says === 'Updates', JSON.stringify(theirs))

  // ---- Investor Portal: a folder with nothing in it, in Apps with Updates
  const inApps = await p.evaluate((sel) => { const icon = document.querySelector(sel); return { icon: icon.getAttribute('aria-label'), folder: !!icon.querySelector('.folder-icon') } }, A.inApps('portal'))
  await A.fromApps(p, 'portal')
  await p.waitForSelector('.wf[data-app="portal"][data-open]', { timeout: 15000 })
  await p.waitForTimeout(600)
  const portal = await p.evaluate(() => { const w = document.querySelector('.wf[data-app="portal"]'); return { desk: document.querySelectorAll('[data-desk="portal"]').length, title: w.querySelector('.ss-window__title')?.textContent ?? w.querySelector('.ss-window__bar')?.textContent.trim(), foot: w.querySelector('.portal__foot')?.textContent, things: w.querySelector('.portal__empty').children.length, front: document.querySelector('.wf[data-active]')?.dataset.app } })
  check('Investor Portal is a folder in Apps, and not out on the desk; opened, it is an empty window that says so at its foot, and Apps has gone', inApps.icon === 'Investor Portal' && inApps.folder && (await p.locator(A.APPS_PANEL).count()) === 0 && portal.desk === 0 && /Investor Portal/.test(portal.title ?? '') && portal.foot === '0 items' && portal.things === 0 && portal.front === 'portal', JSON.stringify(portal))
  check('nothing went wrong on the way (an LP)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Mail: the exchanges that are for someone logged in (none of the real ones is: lib.cjs names seven that are, MAIL_LOCKED)
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=mail' })
  p = t.page
  await A.unlockMail(p)
  await p.waitForSelector(`${M}[data-open] .ml-row`, { timeout: 20000 })
  await p.waitForTimeout(900)
  const rows = await p.evaluate((M) => { const all = [...document.querySelectorAll(`${M} .ml-row`)]; const shut = all.filter((r) => r.classList.contains('locked')); return { all: all.length, shut: shut.map((r) => r.id.replace('mail-', '')).join(), chips: shut.map((r) => r.querySelector('.ml-chip.topic')?.textContent).join(), says: [...new Set(shut.map((r) => r.querySelector('.s').lastChild.textContent.trim()))].join(), locks: shut.every((r) => !!r.querySelector('.ml-lock')), open: all.filter((r) => !r.classList.contains('locked')).every((r) => !r.querySelector('.ml-lock') && !/Log in to read/.test(r.textContent)) } }, M)
  check('to nobody logged in, the seven of the forty-six that are for someone logged in have their tag, a lock before their subject, and "Log in to read" where their first line would be; the rest are as they were', rows.all === 46 && rows.shut === A.MAIL_LOCKED.join() && rows.chips === 'investing,writing,money,governance,ai,ai,founding' && rows.says === 'Log in to read' && rows.locks && rows.open, JSON.stringify(rows))
  await p.locator(`${M} .ml-row.locked`).first().click()
  await p.waitForTimeout(900)
  const shut = await p.evaluate((M) => ({ pane: document.querySelector(`${M} .ml-shut__in`)?.innerText.replace(/\s*\n\s*/g, ' / ') ?? '', emails: document.querySelectorAll(`${M} .ml-thread .ml-col`).length, head: document.querySelector('.account__head')?.textContent, lead: document.querySelector('.account__lead')?.textContent, typing: document.activeElement?.matches('.account input[type=email]') ?? false }), M)
  check('one opened says what it is and who it is for, shows none of its emails, and lets Log In down, which says what for and has the keyboard, to be typed into', /^Bringing Anduril to a wider audience · Excerpt \/ From Trae Stephens\. This one is for people who are logged in\. \/ Log In to Read$/.test(shut.pane) && shut.emails === 0 && shut.head === 'Log in to read this' && shut.typing, JSON.stringify(shut))
  // (Escape puts the sheet away, and the keyboard is where it was: in Mail, which asked for it, and not on the
  // menu bar's Log In. Its own button lets the sheet down again)
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  const put = await p.evaluate((M) => ({ sheet: !!document.querySelector('.account'), held: document.activeElement !== document.body && !!document.querySelector(M)?.contains(document.activeElement), pane: !!document.querySelector(`${M} .ml-shut__in`) }), M)
  check('Escape puts Log In away and gives the keyboard back to Mail, still on what was asked for', !put.sheet && put.held && put.pane, JSON.stringify(put))
  await p.locator(`${M} .ml-shut__go`).click(); await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await logIn(p, 'riley@example.com', '4155550191', 'Riley Example')
  await p.waitForTimeout(700)
  const opened = await p.evaluate((M) => ({ thread: document.querySelectorAll(`${M} .ml-thread .ml-col`).length, shut: document.querySelectorAll(`${M} .ml-shut__in`).length, subject: document.querySelector(`${M} .ml-head h1`)?.textContent.trim() ?? '' }), M)
  check('logged in, it is there to read, where it was asked for', opened.thread === 1 && opened.shut === 0 && opened.subject === 'Bringing Anduril to a wider audience · Excerpt', JSON.stringify(opened))
  await p.locator(`${M} .ml-back`).click(); await p.waitForTimeout(600)
  check('and no row has a lock', (await p.locator(`${M} .ml-row.locked`).count()) === 0 && (await p.locator(`${M} .ml-row`).count()) === 46)
  check('nothing went wrong on the way (Mail)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- Workspace's catalogue, and shelves without prices
  t = await A.open(browser, { device: 'desktop', base: BASE, query: 'still&empty&open=workspace' })
  p = t.page
  await p.waitForSelector(`${W}[data-open] .fl-slab`, { timeout: 20000 })
  await p.waitForTimeout(800)
  const pills = await p.evaluate((W) => [...document.querySelectorAll(`${W} .wxbar .pill`)].map((b) => b.textContent.trim()).join(' | '), W)
  check('WS’s bar has Catalog before BTS and Notable Owners', pills === 'Catalog | BTS | Notable Owners', pills)
  await p.locator(`${W} .wxbar .pill`, { hasText: 'Catalog' }).click()
  await p.waitForSelector(`${W} .cat-grid img`, { timeout: 10000 })
  await p.waitForFunction((W) => [...document.querySelectorAll(`${W} .cat-grid img`)].slice(0, 8).every((i) => i.complete && i.naturalWidth > 0), W, { timeout: 15000 }).catch(() => {})
  await p.waitForTimeout(500)
  const cat = await p.evaluate((W) => { const tiles = [...document.querySelectorAll(`${W} .cat-grid button`)]; const r = tiles.map((b) => b.getBoundingClientRect()); const first = r.filter((x) => Math.abs(x.top - r[0].top) < 2); const css = getComputedStyle(tiles[0]); return { n: tiles.length, perLine: first.length, gapX: Math.round(first[1].left - first[0].right), gapY: Math.round(r[4].top - r[0].bottom), shape: Math.round((r[0].width / r[0].height) * 100) / 100, same: r.every((x) => Math.abs(x.width - r[0].width) < 1 && Math.abs(x.height - r[0].height) < 1), round: parseFloat(css.borderTopLeftRadius), words: document.querySelector(`${W} .cat`).innerText.trim(), names: tiles.map((b) => b.getAttribute('aria-label')).slice(0, 3).join(' | '), ground: getComputedStyle(document.querySelector(`${W} .ss-window`)).backgroundColor, cover: getComputedStyle(tiles[0].querySelector('img')).objectFit, pressed: document.querySelector(`${W} .wxbar .pill[aria-pressed="true"]`)?.textContent.trim() } }, W)
  check('the catalogue is every color by one upright photograph, four to a line in an even grid with rounded corners, on the store’s dark ground', cat.n === 24 && cat.perLine === 4 && cat.gapX === cat.gapY && cat.gapX >= 12 && cat.shape === 0.8 && cat.same && cat.round >= 12 && cat.cover === 'cover' && cat.ground === 'rgb(12, 12, 13)' && cat.pressed === 'Catalog', JSON.stringify(cat))
  check('nothing is written on a photograph or under it: each is named only to someone who cannot see it', cat.words === 'Catalog: every color' && cat.names === 'Matte Leather: to its checkout | Scuderia Red: to its checkout | Solar Orange: to its checkout', JSON.stringify({ words: cat.words, names: cat.names }))
  await p.locator(`${W} .cat-grid button`).nth(2).click()
  await p.waitForFunction(() => /[?&]p=chair-solar-orange/.test([...document.querySelectorAll('.wf[data-app="workspace"] iframe')].map((f) => f.contentWindow?.location.search ?? '').join(' ')), null, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1500)
  const bought = await p.evaluate((W) => { const f = document.querySelector(`${W} iframe`); return { search: f?.contentWindow.location.search ?? '', title: f?.contentDocument.querySelector('.ui-col h1, .ui-col .t-title')?.textContent ?? '', back: document.querySelector(`${W} .wxbar__back`)?.textContent.trim(), rail: [...(f?.contentDocument.querySelectorAll('.ui-rail li') ?? [])].map((li) => li.textContent.trim()).slice(0, 4).join(' | ') } }, W)
  check('one pressed goes straight to that color’s page to be bought, with the way back to the catalogue', /p=chair-solar-orange/.test(bought.search) && bought.title === 'Solar Orange' && bought.back === 'Back to Catalog', JSON.stringify(bought))
  check('the row of other chairs along that page’s foot names each and gives no price', bought.rail.length > 0 && !/\$/.test(bought.rail), bought.rail)
  await p.locator(`${W} .wxbar__back`).click()
  await p.waitForTimeout(700)
  check('Back to Catalog comes back to it', (await p.locator(`${W} .cat-grid`).count()) === 1)
  await p.locator('.dock [data-dock-app="store"]').click()
  await p.waitForSelector('.wf[data-app="store"][data-open] iframe', { timeout: 20000 })
  await p.waitForFunction(() => (document.querySelector('.wf[data-app="store"] iframe')?.contentDocument?.querySelectorAll('.ui-prod').length ?? 0) > 0, null, { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(700)
  // (no name is written on Own's front since 1 Dec, evening, "Remove names from front page of Art store": each tile is named to a screen reader)
  const shelf = await p.evaluate(() => { const d = document.querySelector('.wf[data-app="store"] iframe').contentDocument; const tiles = [...d.querySelectorAll('.ui-prod')]; return { n: tiles.length, caps: tiles.map((x) => x.getAttribute('aria-label') ?? '').join(' | '), written: tiles.map((x) => x.innerText.trim()).join('') } })
  // (ArtStore is Own: Dom, 30 Nov)
  // (a price is looked for in each name by itself: one of the pieces of 1 Dec is called "Free!", after the cover it shows)
  check('Own’s shelf is its pieces, each named to a screen reader, with no name and no price written on it', shelf.n >= 3 && shelf.caps.split(' | ').every(Boolean) && shelf.written === '' && shelf.caps.split(' | ').every((cap) => !/\$|^Free$|On request/.test(cap)), JSON.stringify(shelf))
  await p.evaluate(() => document.querySelector('.wf[data-app="store"] iframe').contentDocument.querySelector('.ui-prod').click())
  await p.waitForTimeout(1800)
  // (a piece's page opens with its slider at VIP, where nothing is priced; its price is said once the slider is on a way it is sold)
  const atVip = await p.evaluate(() => document.querySelector('.wf[data-app="store"] iframe').contentDocument.querySelector('.ui-col')?.innerText ?? '')
  await A.slideTo(p.frameLocator('.wf[data-app="store"] iframe'), 'Acrylic')
  await p.waitForTimeout(400)
  const piece = await p.evaluate(() => document.querySelector('.wf[data-app="store"] iframe').contentDocument.querySelector('.ui-col')?.innerText ?? '')
  check('a piece opened says no price until its slider is on a way it is sold, and then says it, on its own page', !/\$\d/.test(atVip) && /\$150/.test(piece), `${atVip.replace(/\s+/g, ' ').slice(0, 80)} / ${piece.replace(/\s+/g, ' ').slice(0, 120)}`)
  check('nothing went wrong on the way (WS and Own)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // ---- what Shrug's team saves in Settings for the people at one level is what those people are asked (Dom, 7 Dec:
  // "First and last questions should be specific to logged in/logged out/etc."). A browser with saves in it already,
  // as the demo keeps them (src/os/content.ts); the words are the check's own
  const KEPT = 'shrug:content.v1'
  const everyoneFirst = { id: 'invested', shown: true, who: 'everyone', title: 'Have you invested with Shrug previously?', says: '', yes: 'Yes', no: 'No', label: 'Invested with Shrug previously' }
  const SAVED = {
    'investors.intro': [{ id: 'intro', shown: true, who: 'everyone', title: 'Accredited Investors Only', says: 'A few questions about investing with Shrug. It takes about a minute.', go: 'Get Started' }, { id: 'check.intro', shown: true, who: 'lp', title: 'A check’s first page for LPs', says: '', go: 'Begin' }],
    'investors.first': [everyoneFirst, { id: 'check.out', shown: true, who: 'visitor', title: 'A check’s first question for the logged out', says: '', yes: 'Sure', no: 'Not yet', label: 'Logged out first' }, { id: 'check.in', shown: true, who: 'member', title: 'A check’s first question for the logged in', says: '', yes: 'Yes', no: 'No', label: '' }, { id: 'check.hidden', shown: false, who: 'lp', title: 'A hidden one for LPs', says: '', yes: 'Yes', no: 'No', label: '' }],
    'investors.last': [{ id: 'contact', shown: true, who: 'everyone', title: 'Where can we reach you?', says: 'We’ll write back to this address.' }, { id: 'check.last', shown: true, who: 'member', title: 'A check’s last question for the logged in', says: '' }],
  }
  const withSaved = async () => {
    const t = await A.open(browser, { device: 'desktop', base: BASE, goto: false })
    await t.ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value) }, [KEPT, JSON.stringify({ saved: SAVED, versions: {}, history: [], was: {} })])
    await t.page.goto(`${BASE}?still&empty`, { waitUntil: 'load', timeout: 90000 })
    await t.page.waitForTimeout(1800)
    return t
  }
  t = await withSaved()
  p = t.page
  await p.locator('[data-desk="investors"]').dblclick()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 })
  await p.waitForTimeout(700)
  const outIntro = await page(p)
  await go(p)
  const outFirst = await page(p)
  await chose(p, 'Not yet')
  at = await page(p)
  check('a visitor is shown everyone’s first page, and asked the first question saved for the logged out, with its own two answers; its answer for “not invested before” leads to what they are interested in', outIntro.head === 'Accredited Investors Only' && outFirst.head === 'A check’s first question for the logged out' && outFirst.choices.join(' | ') === 'Sure | Not yet' && at.head === 'What are you interested in?', JSON.stringify({ intro: outIntro.head, first: [outFirst.head, outFirst.choices], then: at.head }))
  // (back on the first page, they log in: from there on, the questions are a member's)
  await back(p); await back(p)
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await logIn(p, 'riley@shrug.vip', '4155550192', 'Riley Example')
  await p.waitForTimeout(600)
  at = await page(p)
  await go(p)
  const inFirst = await page(p)
  await chose(p, 'Yes'); await chose(p, 'Tell me more')
  await pick(p, 'Seed'); await go(p)
  await pick(p, 'Deep tech'); await go(p)
  await chose(p, 'Either')
  const inLast = await page(p)
  const inAddress = await p.evaluate((I) => document.querySelector(`${I} [data-inv-confirm] .inv-confirm__address`)?.textContent ?? null, I)
  // (the last question is one for everybody since 8 Dec, Dom: "we should just have a single answer that's editable":
  // one saved for the logged in, from before, is not asked)
  check('logged in, they are asked the first question saved for the logged in, and its Yes leads to the questions for someone who has invested before; the last question is the one there is, with the address they logged in with to confirm', at.kind === 'intro' && inFirst.head === 'A check’s first question for the logged in' && inFirst.choices.join(' | ') === 'Yes | No' && inLast.head === 'Where can we reach you?' && inAddress === 'riley@shrug.vip' && inLast.ready && inLast.go === 'Submit', JSON.stringify({ at: at.kind, first: inFirst.head, inAddress, last: inLast }))
  check('nothing went wrong on the way (questions for a level)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  // (one of the team looking at the desk as an LP would have it, in Settings, is shown what an LP is shown; as
  // themselves, what they are shown. A hidden one is shown to nobody)
  t = await withSaved()
  p = t.page
  await p.locator('.menubar__login').click()
  await p.waitForSelector('.account input[type=email]', { timeout: 8000 })
  await logIn(p, 'team@example.com', '4155550161', 'Tess Team')
  await p.locator('[data-desk="investors"]').dblclick()
  await p.waitForSelector(`${I}[data-open] .inv-page`, { timeout: 15000 })
  await p.waitForTimeout(700)
  const myself = (await page(p)).head
  await p.locator('.menubar__login').click(); await p.waitForTimeout(350)
  await p.locator('.account__row', { hasText: 'Open Settings' }).click()
  await p.waitForSelector('.wf[data-app="admin"][data-open] select[data-sets-as]', { timeout: 15000 })
  await p.waitForTimeout(600)
  await p.locator('.wf[data-app="admin"] select[data-sets-as]').selectOption('lp'); await p.waitForTimeout(600)
  const asLP = (await page(p)).head
  await p.locator('.wf[data-app="admin"] select[data-sets-as]').selectOption(''); await p.waitForTimeout(600)
  const again = (await page(p)).head
  check('one of the team is shown their own first page, and looking at the desk as an LP in Settings, the one saved for LPs; as themselves again, their own', myself === 'Accredited Investors Only' && asLP === 'A check’s first page for LPs' && again === 'Accredited Investors Only', JSON.stringify({ myself, asLP, again }))
  await p.locator('.wf[data-app="admin"] select[data-sets-as]').selectOption('lp'); await p.waitForTimeout(600)
  // (Settings is in front, over it: its button is pressed where it is)
  await p.locator(`${I} .inv-go`).evaluate((button) => button.click()); await p.waitForTimeout(650)
  at = await page(p)
  check('…and, as an LP, with none saved for LPs but one hidden, the first question for the logged in', at.head === 'A check’s first question for the logged in', JSON.stringify(at.head))
  check('nothing went wrong on the way (the team, as an LP)', A.realErrors(t.errors).length === 0, A.realErrors(t.errors).join(' | '))
  await t.ctx.close()

  await browser.close()
  console.log(failed ? `${failed} FAILED` : 'all ok')
  process.exit(failed ? 1 : 0)
})().catch((e) => {
  console.error('FAILED', e.message.split('\n').slice(0, 10).join('\n'))
  process.exit(1)
})
