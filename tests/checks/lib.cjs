// What every audit script needs: a page opened as a given device, ways to get to any screen, and a few detectors.
//   const A = require('./lib.cjs')
//   const browser = await A.launch()
//   const t = await A.open(browser, { device: 'iphone', query: 'still' })   // -> { ctx, page, cdp, errors, sleep }
//   await A.unlock(t.page); await A.at(t.page, 'notes', ['f:faqs', 'n:2']); await A.shot(t.page, 'notes-note')
// BASE is the production build unless BASE is set in the environment (dev: http://127.0.0.1:5173/).
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')
const { execFileSync } = require('child_process')

const S = path.join(__dirname, '..')
exports.S = S
exports.BASE = process.env.BASE || 'http://127.0.0.1:4173/'
exports.OUT = path.join(S, 'audit', 'shots')
fs.mkdirSync(exports.OUT, { recursive: true })

/** Viewports in CSS pixels. touch: a finger and no mouse. */
exports.DEVICES = {
  // phones, upright
  fold: { w: 280, h: 653, touch: true, dpr: 3 },
  se1: { w: 320, h: 568, touch: true, dpr: 2 },
  android: { w: 360, h: 640, touch: true, dpr: 3 },
  se3: { w: 375, h: 667, touch: true, dpr: 2 },
  iphone: { w: 393, h: 760, touch: true, dpr: 3 }, // an iPhone 15/16 inside Safari, bars showing
  iphonefull: { w: 393, h: 852, touch: true, dpr: 3 },
  pixel: { w: 412, h: 800, touch: true, dpr: 2.6 },
  max: { w: 430, h: 840, touch: true, dpr: 3 },
  // phones, on their side
  'se1-land': { w: 568, h: 320, touch: true, dpr: 2 },
  'iphone-land': { w: 760, h: 340, touch: true, dpr: 3 },
  'max-land': { w: 932, h: 380, touch: true, dpr: 3 },
  // tablets
  ipadmini: { w: 744, h: 1133, touch: true, dpr: 2 },
  ipad: { w: 820, h: 1180, touch: true, dpr: 2 },
  'ipad-land': { w: 1180, h: 820, touch: true, dpr: 2 },
  ipadpro: { w: 1024, h: 1366, touch: true, dpr: 2 },
  'ipadpro-land': { w: 1366, h: 1024, touch: true, dpr: 2 },
  surface: { w: 912, h: 1368, touch: true, mouse: true, dpr: 2 },
  // computers
  tiny: { w: 500, h: 400, dpr: 1 },
  narrow: { w: 760, h: 600, dpr: 1 },
  laptop: { w: 1280, h: 720, dpr: 1 },
  desktop: { w: 1440, h: 900, dpr: 1 },
  fhd: { w: 1920, h: 1080, dpr: 1 },
  ultrawide: { w: 2560, h: 1080, dpr: 1 },
  uhd: { w: 3840, h: 2160, dpr: 1 },
}

const NETWORK = {
  // latency ms, bytes/s down, bytes/s up
  slow3g: { offline: false, latency: 400, downloadThroughput: (500 * 1024) / 8, uploadThroughput: (500 * 1024) / 8 },
  fast3g: { offline: false, latency: 150, downloadThroughput: (1600 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  '4g': { offline: false, latency: 40, downloadThroughput: (9000 * 1024) / 8, uploadThroughput: (9000 * 1024) / 8 },
  offline: { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 },
}

exports.launch = () => chromium.launch()

/** The Dock's apps, in their order, with the name and the line each tile says (src/os/apps.ts). The checks
 * that hold the Dock, the Go menu and the keys along them to what they are read it here, in one place. */
exports.DOCK = [
  ['finder', 'Portfolio', 'Every company, by vertical'],
  ['messages', 'Group Chat', 'What people say'],
  // (FAQs is Notes and Workspace is WS on today's desk and phone: Dom, 1 Dec. 2002 keeps their old names)
  ['notes', 'Notes', 'Questions about Shrug'],
  // (Case Studies is in Apps, and out of the Dock: Dom, 2 Dec. 2002's Dock still has it after FAQs)
  ['mail', 'Mail', 'Niv’s emails, and the Hall of Fame'],
  ['workspace', 'WS', 'The chair, in every color'],
  // (ArtStore and Books are Own and Read on today's desk and phone: Dom, 30 Nov. 2002 keeps their old names)
  ['store', 'Own', 'Art for your walls'],
  ['books', 'Read', 'Books from Shrug'],
  // (.VIP is the cart since 8 Dec, with Email or Code at its top right and the card and orders behind its cog)
  ['myvip', '.VIP', 'Cart and checkout'],
]
exports.DOCK_IDS = exports.DOCK.map(([id]) => id)

/** What is out on the desk, down its right-hand side, in its order: each icon's own name, and what it says of itself. */
exports.DESK = [
  // (what is for investors is at its head: the app that asks to become one, whose name is on two lines with
  // its last two words held together. Dom, 27 Nov)
  ['investors', 'Accredited Investors\u00a0Only, desktop icon'],
  ['portfolio', 'Portfolio, desktop icon'],
  // (the one-pager and Notepad are in Apps, and not out on the desk: Dom, 2 Dec. 2002's desk still has the one-pager)
  ['wallpapers', 'Wallpapers, desktop icon'],
  // (Song is in Apps since the evening of 2 Dec, and ModRetro, Photo Booth and Hall of Fame stand up the desk's
  // left side over Apps (UP_LEFT): Dom. YouTube is the last of the line)
  ['youtube', 'YouTube, desktop icon'],
  // (and Netflix after it, beside it: Dom, 3 Dec, "Create a Netflix app called Netflix that will contain the PDFs")
  ['netflix', 'Netflix, desktop icon'],
  // (and Figma after it: Dom, 8 Dec, "New app: Figma. Clone Figma presentation mode")
  ['figma', 'Figma, desktop icon'],
  // (and Write, out of Apps again and the last of the line: Dom, 7 Dec, "Write should be on the desktop". Where
  // each app is, out or in Apps, is the team's to set in Settings since then: settings-places.cjs)
  ['write', 'Write, desktop icon'],
]
/** What stands up the desk's left side, over Apps in its corner, from the top down (Dom, 2 Dec, evening: "Please move
 * ModRetro, Photo Booth, Hall of Fame to the left side of the screen, vertically above the Apps icon"). */
exports.UP_LEFT = [
  ['modretro', 'Chromatic, desktop icon'],
  ['photobooth', 'Photo Booth, desktop icon'],
  ['halloffame', 'Hall of Fame, desktop icon'],
]
/** Apps, in the desk's bottom left corner (the right until 2 Dec), out of the line (Dom, 1 Dec: it stood where the
 * Bench folder stood from 30 Nov), and the eight that are in it and not out on the desk or in the Dock, in the order it
 * sets them out, which is by name: each opens from its icon in the panel, which then goes. (Case Studies, Notepad,
 * the one-pager and Write are in it since 2 Dec: Dom, "Move Write app to inside the Apps folder", "Put Case Studies
 * within the Apps app", "Put One-Pager within the Apps app", "Put Notepad within the Apps app". The one-pager opens
 * in Preview, as it did from its file on the desk. And Song, since that evening: "Please put Spotify inside the Apps
 * folder". Write was in it from 2 Dec to 7 Dec, and is out on the desk since: "Write should be on the desktop") */
exports.APPS = ['apps', 'Apps, desktop icon']
exports.IN_APPS = [
  ['terminal', 'Case Studies'],
  ['portal', 'Investor Portal'],
  ['notepad', 'Notepad'],
  ['one-pager', 'One-pager'],
  ['quicktime', 'QuickTime Player'],
  ['spotify', 'Song'],
  ['updates', 'Updates'],
  ['weather', 'Weather'],
]
/** The panel, and one of the apps in it. */
exports.APPS_PANEL = '.appsp__panel'
exports.inApps = (id) => `.appsp__panel .appsp__app[data-apps="${id}"]`
/** Lets Apps down, if it is not up: by a double-click on its icon in the desk's corner. (Where a window lies
 * over the icon, it is pressed as the keyboard presses it, which opens it at once.) */
exports.apps = async (page) => {
  if (await page.locator(exports.APPS_PANEL).count()) return
  const icon = page.locator('[data-desk="apps"]')
  await icon.dblclick({ timeout: 4000 }).catch(() => icon.evaluate((el) => el.click()))
  await page.waitForSelector(`${exports.APPS_PANEL} .appsp__app`, { timeout: 15000 })
  await page.waitForTimeout(250)
}
/** Puts Apps away again, if it is up, with Escape. */
exports.appsAway = async (page) => {
  if (!(await page.locator(exports.APPS_PANEL).count())) return
  await page.keyboard.press('Escape')
  await page.waitForSelector(exports.APPS_PANEL, { state: 'detached', timeout: 5000 })
}
/** Opens one of those in Apps from it: the panel, then the app's icon in it, by one click. (One that is out on the
 * desk, as Write is since 7 Dec, is opened from its icon there, by a double-click.) */
exports.fromApps = async (page, id) => {
  const out = page.locator(`[data-desk="${id}"]`)
  if (await out.count()) return void (await out.dblclick({ timeout: 4000 }).catch(() => out.evaluate((el) => el.click())))
  await exports.apps(page)
  await page.locator(exports.inApps(id)).click()
}
/** 2002's desk, where design is paused, keeps the Bench folder that today's had until 1 Dec: a folder in the
 * same corner, whose window has the same four in the order it was given them. */
exports.BENCH = ['bench', 'Bench, desktop icon']
exports.IN_BENCH = [
  ['quicktime', 'QuickTime Player'],
  ['updates', 'Updates'],
  ['weather', 'Weather'],
  ['portal', 'Investor Portal'],
]

/** Where the store's own pages for each of the three stores are, on the site itself, by the name of the
 * desktop's window for it (`SITE.stores` in src/data/site.ts). A phone had them as links to these until
 * 27 Nov; they are apps there now, and these are what the frame in each holds. */
exports.STORES = { workspace: 'vip/store/?k=chairs', store: 'vip/store/?k=art', books: 'vip/store/?k=books' }
/** One of them, as an address on the site at `base`. */
exports.storeAt = (base, which) => new URL(exports.STORES[which], base).href

/** Presses something that should open a tab of its own, and says where the tab went: its address, whether
 * it was given no way back to the page that opened it (`alone`), or null if no tab opened. The tab is closed. */
exports.tabFrom = async (ctx, press) => {
  const [tab] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null), press()])
  if (!tab) return null
  await tab.waitForLoadState('domcontentloaded').catch(() => {})
  const went = { url: tab.url(), alone: await tab.evaluate(() => window.opener === null).catch(() => null) }
  await tab.close().catch(() => {})
  return went
}

/** Answers for the weather service the desk's widget and the Weather window ask (api.weather.gov), so that
 * nothing a check finds depends on the weather or on the service: 58 degrees and mostly cloudy, by day, a
 * north-west wind at 12, and a week to follow. `as` changes the hour that is running; `as: 'down'` has the
 * service fail. London's forecast is another service's (api.met.no), answered here as that one answers: 9
 * degrees Celsius (48 Fahrenheit) and cloudy, an hour at a time for two days and six hours at a time after,
 * good for half an hour by its own word. */
exports.weather = async (ctx, as = {}) => {
  await ctx.route('https://api.met.no/**', (route) => {
    if (as === 'down') return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
    const hour = 3600e3
    const from = Math.floor(Date.now() / hour) * hour
    const at = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z')
    const details = (i) => ({ air_temperature: 9 - (i % 4), relative_humidity: 81, dew_point_temperature: 6, wind_speed: 4, wind_from_direction: 225 })
    const hourly = Array.from({ length: 48 }, (_, i) => ({ time: at(from + i * hour), data: { instant: { details: details(i) }, next_1_hours: { summary: { symbol_code: 'cloudy' }, details: { precipitation_amount: 0 } } } }))
    const later = Array.from({ length: 28 }, (_, i) => ({ time: at(from + (48 + i * 6) * hour), data: { instant: { details: details(i) }, next_6_hours: { summary: { symbol_code: i % 3 ? 'partlycloudy_day' : 'lightrain' }, details: { precipitation_amount: 0.4 } } } }))
    return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', expires: new Date(Date.now() + 1800e3).toUTCString() }, contentType: 'application/json', body: JSON.stringify({ type: 'Feature', properties: { timeseries: [...hourly, ...later] } }) })
  })
  return ctx.route('https://api.weather.gov/**', (route) => {
    if (as === 'down') return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
    const url = route.request().url()
    const headers = { 'access-control-allow-origin': '*' }
    const ok = (body) => route.fulfill({ status: 200, headers, contentType: 'application/geo+json', body: JSON.stringify(body) })
    if (/\/points\//.test(url)) return ok({ properties: { forecastHourly: 'https://api.weather.gov/gridpoints/MTR/85,105/forecast/hourly', forecast: 'https://api.weather.gov/gridpoints/MTR/85,105/forecast' } })
    const hour = { startTime: new Date(Date.now() - 600e3).toISOString(), endTime: new Date(Date.now() + 3000e3).toISOString(), temperature: 58, temperatureUnit: 'F', shortForecast: 'Mostly Cloudy', isDaytime: true, probabilityOfPrecipitation: { value: 10 }, relativeHumidity: { value: 76 }, dewpoint: { value: 10 }, windSpeed: '12 mph', windDirection: 'NW', ...as }
    if (/hourly/.test(url)) {
      // The hour that is running, and the day after it, an hour at a time
      const later = Array.from({ length: 24 }, (_, i) => ({ ...hour, startTime: new Date(Date.now() + 3000e3 + i * 3600e3).toISOString(), endTime: new Date(Date.now() + 3000e3 + (i + 1) * 3600e3).toISOString(), temperature: 57 - (i % 5), shortForecast: i % 8 === 5 ? 'Chance Light Rain' : 'Mostly Cloudy', probabilityOfPrecipitation: { value: i % 8 === 5 ? 40 : 10 } }))
      return ok({ properties: { periods: [hour, ...later] } })
    }
    // The week, by the half day
    const noon = new Date(); noon.setUTCHours(20, 0, 0, 0)
    return ok({ properties: { periods: Array.from({ length: 14 }, (_, i) => ({ startTime: new Date(noon.getTime() + i * 12 * 3600e3).toISOString(), isDaytime: i % 2 === 0, temperature: i % 2 === 0 ? 62 + (i % 4) : 50 + (i % 3), temperatureUnit: 'F', shortForecast: i % 6 === 2 ? 'Rain Showers Likely' : 'Mostly Cloudy', probabilityOfPrecipitation: { value: i % 6 === 2 ? 70 : 10 } })) } })
  })
}

/** Answers for Spotify, which the Spotify window asks for each row's title and cover (its oEmbed) and for its
 * player (its embed pages), so that nothing a check finds depends on Spotify or on the network: an episode is
 * "Stand-in episode <the last four of its id>", a playlist "Stand-in playlist …", with no cover, and the
 * player is an empty page. `as: 'down'` has Spotify fail. */
const SPOTIFY_API = `(function () {
  const api = {
    createController(el, opts, made) {
      const frame = document.createElement('iframe')
      frame.src = 'https://open.spotify.com/embed/' + String(opts.uri).split(':').slice(1).join('/')
      frame.width = '100%'
      frame.height = String(opts.height || 152)
      frame.title = 'Spotify Embed'
      el.replaceWith(frame)
      const heard = { ready: [], playback_update: [] }
      const st = { uri: opts.uri, paused: true, at: 0, of: 600000, calls: [] }
      let timer = null
      const say = () => heard.playback_update.forEach((fn) => fn({ data: { isPaused: st.paused, isBuffering: false, duration: st.of, position: st.at } }))
      const run = () => {
        clearInterval(timer)
        timer = setInterval(() => {
          if (st.paused) return
          st.at = Math.min(st.of, st.at + 1000)
          say()
        }, 250)
      }
      const controller = {
        loadUri(uri) { st.calls.push('load ' + uri); st.uri = uri; st.at = 0; st.paused = true; say() },
        play() { st.calls.push('play'); st.paused = false; say(); run() },
        pause() { st.calls.push('pause'); st.paused = true; say() },
        resume() { st.calls.push('resume'); st.paused = false; say(); run() },
        togglePlay() { st.calls.push('toggle'); st.paused = !st.paused; say(); run() },
        seek(seconds) { st.calls.push('seek ' + seconds); st.at = seconds * 1000; say() },
        destroy() { st.calls.push('destroy'); clearInterval(timer); frame.remove() },
        addListener(event, fn) { (heard[event] = heard[event] || []).push(fn) },
      }
      window.__spotify = st
      setTimeout(() => { made(controller); setTimeout(() => { heard.ready.forEach((fn) => fn()); say() }, 30) }, 30)
    },
  }
  if (typeof window.onSpotifyIframeApiReady === 'function') window.onSpotifyIframeApiReady(api)
})()`

/** A cover, as a stand-in: a small square of one color, which is one of a few by the picture's address. */
const COVER = (url) => {
  const tones = ['#7a5cc4', '#c4573f', '#3f8f8a', '#b08a2a', '#35508f', '#8f3b55']
  let n = 0
  for (const ch of url) n = (n * 31 + ch.charCodeAt(0)) >>> 0
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="${tones[n % tones.length]}"/></svg>`
}

exports.spotify = async (ctx, as) => {
  // (the covers are pictures on Spotify's servers: here each is a square of color)
  for (const host of ['https://*.spotifycdn.com/**', 'https://*.scdn.co/**']) await ctx.route(host, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: COVER(route.request().url()) }))
  return ctx.route('https://open.spotify.com/**', (route) => {
    if (as === 'down') return route.fulfill({ status: 503, contentType: 'text/plain', body: '' })
    const url = route.request().url()
    const headers = { 'access-control-allow-origin': '*' }
    // (Spotify's iFrame API, as a stand-in: a controller that keeps what it was told to do in window.__spotify,
    // and whose episode is ten minutes long and plays four times as fast as a clock)
    if (/\/embed\/iframe-api\//.test(url)) return route.fulfill({ status: 200, headers, contentType: 'text/javascript', body: SPOTIFY_API })
    if (/\/oembed\?/.test(url)) {
      const of = /(episode|playlist)%2F([A-Za-z0-9]+)|(episode|playlist)\/([A-Za-z0-9]+)(?!.*oembed)/.exec(url)
      const kind = of ? of[1] || of[3] : 'episode'
      const id = of ? of[2] || of[4] : '0000'
      return route.fulfill({ status: 200, headers, contentType: 'application/json', body: JSON.stringify({ title: `Stand-in ${kind} ${id.slice(-4)}`, thumbnail_url: null, provider_name: 'Spotify' }) })
    }
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Spotify player (stand-in)</title><body style="margin:0;background:#282828"></body>' })
  })
}

/** Answers for YouTube, whose stills the YouTube window shows and whose player it frames, so that no check
 * depends on YouTube or on the network: a still is a small grey picture, and the player an empty page. */
exports.youtube = (ctx) =>
  Promise.all([
    ctx.route('https://i.ytimg.com/**', (route) => route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAHd3dwAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64') })),
    ctx.route('https://www.youtube-nocookie.com/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>YouTube player (stand-in)</title><body style="margin:0;background:#000"></body>' })),
  ])

/** Apple's script for its Apple Pay button (store/src/Pay.tsx: Dom, 2 Dec, "we should be using Apple Design system
 * for the Pay with apple pay button"; "The simple 'plain' option here will work"), as the checks have it: never
 * fetched from Apple. Answered with a stand-in (`APPLE_PAY`) that behaves as Apple's own element was seen to behave
 * in Chromium (the lead, 2 Dec, with Apple's real script): it defines `<apple-pay-button>`, draws a capsule in the
 * style it is given (black or white) inside an open shadow root with a button in it named "Pay with Apple Pay", and
 * sets on its own host `hidden`, `disabled`, `aria-hidden="true"` and a tabIndex of -1; and a click on it STOPS
 * THERE: the host hears it, in capture and bubble, and nothing above it hears it bubble. (Apple's element did just
 * that, and so a press heard only as it bubbled, React's `onClick`, did nothing on the live demo.) It counts the
 * clicks it hears (`window.__appleHeard`) and how many it was drawn (`window.__applePay`). With `as: 'down'` it is
 * not answered at all (the store then draws its own button of that shape, in words). What Apple's own button draws is
 * Apple's, and is not held here (nor can it be). */
exports.APPLE_PAY = `
customElements.define('apple-pay-button', class extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return
    const root = this.attachShadow({ mode: 'open' })
    const style = this.getAttribute('buttonstyle') === 'black' ? 'black' : 'white'
    root.innerHTML = '<style>:host{display:inline-block}.apple-pay-btn{box-sizing:border-box;width:var(--apple-pay-button-width,100px);height:var(--apple-pay-button-height,30px);border:0;border-radius:var(--apple-pay-button-border-radius,4px);background:' + (style === 'black' ? '#000' : '#fff') + '}</style><div class="apple-pay-btn-wrapper en-US"><button aria-label="Pay with Apple Pay" class="apple-pay-btn ' + style + ' ' + (this.getAttribute('type') || 'plain') + '"></button></div>'
    this.setAttribute('hidden', '')
    this.setAttribute('disabled', '')
    this.setAttribute('aria-hidden', 'true')
    this.tabIndex = -1
    const stop = (e) => { window.__appleHeard = (window.__appleHeard || 0) + 1; e.stopPropagation() }
    this.addEventListener('click', stop, true)
    this.addEventListener('click', stop)
    window.__applePay = (window.__applePay || 0) + 1
  }
})
`
exports.applePay = (ctx, as) => ctx.route('https://applepay.cdn-apple.com/**', (route) => (as === 'down' ? route.fulfill({ status: 503, contentType: 'text/plain', body: '' }) : route.fulfill({ status: 200, contentType: 'text/javascript', body: exports.APPLE_PAY })))

/** Opens the site as a device. opts: device | {w,h,touch,dpr}, query, base, reducedMotion, colorScheme, forcedColors,
 * locale, timezoneId, userAgent, network ('slow3g' | 'fast3g' | '4g' | 'offline'), cpu (slowdown factor), js (false to
 * turn scripts off), goto (false to open nothing yet), applePay (Apple's script: its stand-in by default; 'down' to
 * answer nothing, false to leave it to the check). */
/** The checks' own password for Mail, and its hash by the site's rule: sha256("shrug-mail-v1:" + password). The
 * site's own password is in no file; `A.open` hands every page this hash in its place. */
exports.MAIL_LOCK = { password: 'open-sesame-check', hash: '62140bf9323cf70697a91cc35fd101676223625b4467e2496b4a2e86d64c9f69' }
/** The exchanges the checks have for someone logged in alone. None of the real ones is (src/data/mail.ts: the Human
 * Studio's forty-six, since 23 Dec), so that what a locked one does can still be gone through, a check's page is
 * handed these before it starts: the first, third, seventh, ninth, thirteenth, sixteenth and twentieth of All,
 * where the template's seven were. `?mail=open` in the address has none locked, as before. */
exports.MAIL_LOCKED = ['letter71', 'letter74', 'letter3', 'letter22', 'letter44', 'letter15', 'letter12']

/** Lets Mail in, if it is asking: its window's password, typed and entered, and Mail's own page waited for. */
exports.unlockMail = async (page) => {
  const field = page.locator('.wf[data-app="mail"] .ml-gate input')
  await page.waitForSelector('.wf[data-app="mail"] :is(.ml-gate input, .ml, .m2)', { timeout: 15000 }).catch(() => {})
  if (!(await field.count())) return
  await field.fill(exports.MAIL_LOCK.password)
  await field.press('Enter')
  await page.waitForSelector('.wf[data-app="mail"] :is(.ml, .m2)', { timeout: 10000 })
  await page.waitForTimeout(200)
}

exports.open = async (browser, opts = {}) => {
  const d = typeof opts.device === 'string' ? exports.DEVICES[opts.device] : opts.device || exports.DEVICES.iphone
  if (!d) throw new Error('no such device: ' + opts.device)
  const ctx = await browser.newContext({
    viewport: { width: d.w, height: d.h },
    deviceScaleFactor: opts.dpr || d.dpr || 1,
    hasTouch: !!d.touch,
    isMobile: !!d.touch && !d.mouse && d.w < 700,
    reducedMotion: opts.reducedMotion ? 'reduce' : 'no-preference',
    colorScheme: opts.colorScheme || 'light',
    forcedColors: opts.forcedColors ? 'active' : 'none',
    locale: opts.locale,
    timezoneId: opts.timezoneId,
    userAgent: opts.userAgent,
    javaScriptEnabled: opts.js !== false,
  })
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {})
  if (opts.weather !== false) await exports.weather(ctx, opts.weather)
  if (opts.spotify !== false) await exports.spotify(ctx, opts.spotify)
  await exports.youtube(ctx)
  if (opts.applePay !== false) await exports.applePay(ctx, opts.applePay)
  // (Mail asks for a password before it shows anything, os/mail.ts. Every page is handed the checks' own lock, so
  // that no check needs the site's password: `A.unlockMail` gives the checks' one)
  if (opts.mailLock !== false) await ctx.addInitScript(([hash, locked]) => { window.__shrugMailLock = { hash, locked } }, [exports.MAIL_LOCK.hash, opts.mailLocked ?? exports.MAIL_LOCKED])
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push('pageerror: ' + String(e)))
  // (a film's fetch is dropped by the browser as a matter of course: when its element goes, as the logged-out screen's sky
  // does on the way in, and between the ranges it asks for. That is no fault; a film that is not there is a 404, which is)
  page.on('requestfailed', (r) => (r.resourceType() === 'media' && r.failure()?.errorText === 'net::ERR_ABORTED') || errors.push('requestfailed: ' + r.url().slice(0, 120)))
  const cdp = await ctx.newCDPSession(page)
  if (opts.network) await cdp.send('Network.emulateNetworkConditions', NETWORK[opts.network])
  if (opts.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: opts.cpu })
  const t = { ctx, page, cdp, errors, device: d, sleep: (ms) => page.waitForTimeout(ms) }
  if (opts.goto !== false) await page.goto((opts.base || exports.BASE) + (opts.query ? '?' + opts.query : ''), { waitUntil: 'load', timeout: 90000 })
  return t
}

/** Whether the page is showing the iPhone or the desktop. */
exports.layout = async (page) => {
  await page.waitForSelector('.ph, .dock', { timeout: 20000 }).catch(() => {})
  return page.evaluate(() => (document.querySelector('.ph--bleed') ? 'phone-bleed' : document.querySelector('.ph--framed') ? 'phone-framed' : document.querySelector('.dock') ? 'desktop' : 'none'))
}

/** Past the Lock Screen (iPhone layout). */
exports.unlock = async (page) => {
  await page.waitForSelector('.sb-lock', { timeout: 20000 })
  await page.waitForTimeout(700)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(1100)
}

/** Goes to a place on the iPhone through history, which the phone follows: at(page, 'notes', ['f:faqs', 'n:2']),
 * at(page, 'finder', ['co:Varda']) (a company's card, over the list), at(page, null, [], 'folder:portfolio') (Home Screen, folder open),
 * at(page, null, []) (Home Screen). Drawn without motion. */
exports.at = async (page, app, stack = [], sheet = null, wait = 900) => {
  await page.evaluate(([app, stack, sheet]) => {
    const cur = history.state?.shrug ?? { app: null, stacks: {}, sheet: null }
    const state = { shrug: { app, stacks: app ? { ...cur.stacks, [app]: stack } : cur.stacks, sheet }, n: (history.state?.n ?? 0) + 1 }
    history.pushState(state, '')
    window.dispatchEvent(new PopStateEvent('popstate', { state }))
  }, [app, stack, sheet])
  await page.waitForTimeout(wait)
}

/** The iPhone's state, as it keeps it. */
exports.state = (page) =>
  page.evaluate(() => ({
    place: history.state?.shrug ? { app: history.state.shrug.app, stack: history.state.shrug.app ? history.state.shrug.stacks[history.state.shrug.app] : [], sheet: history.state.shrug.sheet } : null,
    n: history.state?.n,
    locked: !!document.querySelector('.sb-lock:not([data-leaving])'),
    front: document.querySelector('.sb-slot[data-front]')?.getAttribute('data-app') ?? null,
    badge: document.querySelector('.sb-dock .sb-icon[aria-label^="Messages"] .sb-badge')?.textContent ?? null,
  }))

/** The iPhone's every screen: [name, app, stack, sheet]. */
exports.PHONE_SCREENS = [
  ['home', null, []],
  ['folder-portfolio', null, [], 'folder:portfolio'],
  ['folder-faqs', null, [], 'folder:faqs'],
  ['messages', 'messages', []],
  ['messages-group', 'messages', ['c:group']],
  ['messages-new', 'messages', ['new']],
  ['messages-details', 'messages', ['c:group'], 'details'],
  ['messages-room', 'messages', ['c:drops']],
  ['contacts', 'finder', []],
  ['contacts-card', 'finder', ['co:Varda']],
  ['contacts-mine', 'finder', ['me']],
  ['notes-faqs', 'notes', ['f:faqs']],
  ['notes-note', 'notes', ['f:faqs', 'n:0']],
  ['notes-folders', 'notes', []],
  ['notes-newfolder', 'notes', [], 'new-folder'],
  ['notes-own', 'notes', ['f:notes']],
  // (the stores, My VIP, the one-pager and Updates, which are apps of the phone's own since 27 Nov)
  ['workspace', 'workspace', []],
  ['workspace-studio', 'workspace', ['studio']],
  ['workspace-owners', 'workspace', ['owners']],
  ['workspace-bts', 'workspace', ['bts']],
  ['artstore', 'store', []],
  ['artstore-piece', 'store', ['p:art-1']],
  ['books', 'books', []],
  ['books-book', 'books', ['b:chromatic']],
  ['books-reader', 'books', ['r:frequently asked']],
  ['myvip', 'myvip', []],
  ['one-pager', 'preview', []],
  // (Write, Pages for iPhone, since 3 Dec: its essays, and one open to read)
  ['write', 'write', []],
  ['write-essay', 'write', ['e:tech-cultural-infrastructure']],
  // (Mail, since 3 Dec: behind its lock, which is what any screen of it is until the password is given)
  ['mail', 'mail', []],
  ['updates', 'updates', []],
]

/** A picture, saved under audit/shots. Returns its path. */
exports.shot = async (page, name, opts = {}) => {
  const file = path.join(exports.OUT, name + '.png')
  await page.screenshot({ path: file, ...opts })
  return file
}

/** Several pictures on one sheet: sheet(['a.png', ...], 'out.png', columns, scale). Needs python3 with Pillow. */
exports.sheet = (files, out, cols = 4, scale = 0.5) => {
  execFileSync('python3', [path.join(__dirname, 'sheet.py'), out, String(cols), String(scale), ...files], { stdio: 'inherit' })
  return out
}

/** What is spilling: things drawn past the edges of the screen, and text cut off without an ellipsis.
 * Skips what is hidden, inert or deliberately scrollable. Returns [{ kind, sel, text, rect }]. */
exports.overflow = (page) =>
  page.evaluate(() => {
    const vw = innerWidth
    const vh = innerHeight
    const out = []
    const name = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''))
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('[inert], [aria-hidden="true"], svg, .sr-only')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) continue
      const text = (el.textContent || '').trim().slice(0, 40)
      if (r.bottom > 0 && r.top < vh && (r.right > vw + 1.5 || r.left < -1.5) && !el.closest('[data-scroller], .sb-open__pages, .chat__scroll')) {
        // only the outermost offender of a subtree
        if (!out.some((o) => o.kind === 'offscreen-x' && o.el.contains(el))) out.push({ kind: 'offscreen-x', el, sel: name(el), text, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] })
      }
      if (el.children.length === 0 && text && el.scrollWidth > el.clientWidth + 1 && ['hidden', 'clip'].includes(cs.overflowX) && cs.textOverflow !== 'ellipsis' && !cs.webkitLineClamp?.match(/\d/))
        out.push({ kind: 'clipped-text', el, sel: name(el), text, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] })
    }
    return out.map(({ el, ...rest }) => rest)
  })

/** Things to press that are smaller than `min` px either way (44 on a phone). Returns [{ sel, label, w, h }]. */
exports.targets = (page, min = 44) =>
  page.evaluate((min) => {
    const out = []
    const name = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '')
    for (const el of document.querySelectorAll('button, a[href], input, textarea, select, [role="button"], [role="switch"], [role="tab"], [role^="menuitem"], [tabindex="0"]')) {
      if (el.closest('[inert], [aria-hidden="true"]') || el.classList.contains('sr-only')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') continue
      // A field inside a capsule is pressed by its capsule
      const r = (el.matches('input, textarea') && el.closest('label') ? el.closest('label') : el).getBoundingClientRect()
      if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) continue
      if (r.width < min - 0.5 || r.height < min - 0.5) out.push({ sel: name(el), label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) })
    }
    return out
  }, min)

/** How much of the screen a press on each of these lands on, measured by where a press goes and not by what is drawn
 * (`targets`, above, measures the drawing, and a hit area larger than its button is not seen by it): from the middle of
 * each that is in sight, out to either side. One whose middle something else covers is 0 by 0. */
exports.pressed = (page, selector) =>
  page.evaluate((selector) => {
    const mine = (el, x, y) => el.contains(document.elementFromPoint(x, y))
    return [...document.querySelectorAll(selector)].flatMap((el) => {
      const r = el.getBoundingClientRect()
      const x = r.left + r.width / 2, y = r.top + r.height / 2
      if (!r.width || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight) return []
      const out = (dx, dy) => { let n = 0; while (n < 200 && mine(el, x + (dx * n) / 2, y + (dy * n) / 2)) n++; return n / 2 }
      return [{ says: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30), w: Math.round(out(-1, 0) + out(1, 0)), h: Math.round(out(0, -1) + out(0, 1)) }]
    })
  }, selector)
/** ...and whether there are some of them, every one a finger's size. */
exports.fingers = (all) => all.length > 0 && all.every((one) => one.w >= 44 && one.h >= 44)

/** Console errors worth reporting (dev-server chatter left out). */
exports.realErrors = (errors) => [...new Set(errors)].filter((e) => !/\[vite\]|favicon/.test(e))

// ---- The store's checkout and its pages (store/src/Product.tsx), for the checks that buy something there

/** The address the checks type at a checkout: its parts, each for its own field, and the lines it is kept as. */
exports.ADDRESS = { name: 'Riley Chen', line1: '1 Example St', line2: '', city: 'San Francisco', state: 'CA', zip: '94110' }
exports.ADDRESS_LINES = 'Riley Chen\n1 Example St\nSan Francisco, CA 94110'
/** .VIP's cart (store/src/Cart.tsx, in .VIP's window: apps/MyVip.tsx), as a frame of the page: where every Own, Buy
 * and Pre-order leads since Dom's third list of 2 Dec ("clicking 'Own' or 'Buy' adds it to cart within the VIP app.
 * This should automatically open the VIP app 'cart'"). `page` is the desk's page. */
exports.cartOf = (page) => page.frameLocator('.wf[data-app="myvip"] .mv-cart iframe.storewin__frame')
/** Presses a product's button to buy it (store/src/Product.tsx): Own, Buy or Pre-order puts it in the cart. Since
 * Dom's notes of 8 Dec ("If you add something to your cart from anywhere, a notification button pops up on the VIP
 * app icon instead of opening the app") nothing opens: this waits for the count on .VIP's icon in the Dock, then
 * opens .VIP there, waits for its cart page (store/src/Cart.tsx, the bag) to have it, and gives back the cart's
 * frame (`A.cartOf`). `frame` is the store's frame (a FrameLocator) whose page's button is pressed. `A.toCheckout`
 * goes on to the form. */
exports.buy = async (frame) => {
  const page = frame.owner().page()
  const before = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]').reduce((n, line) => n + line.count, 0) } catch { return 0 } })
  const row = frame.locator('.ui-own .ui-btn')
  await ((await row.count()) ? row : frame.locator('.ui-col .ui-btn')).first().click()
  await page.waitForFunction((had) => { try { return JSON.parse(localStorage.getItem('shrug:cart.v1') ?? '[]').reduce((n, line) => n + line.count, 0) > had } catch { return false } }, before, { timeout: 10000 })
  await exports.openCart(page)
  return exports.cartOf(page)
}
/** Puts a product's button back to its own word after “Added”, which it says once the thing is in the cart until the
 * pointer leaves it and comes back over it (Product.tsx; Dom, 9 Dec: "The 'added' button should stick until I re-hover
 * over the button"): the pointer goes to the piece's name and back to the button. `frame` is the store page's frame. */
exports.unAdded = async (frame) => {
  const added = frame.locator('.ui-own .ui-btn[data-added]').first()
  if (!(await added.count().catch(() => 0))) return
  await frame.locator('.ui-name h1, h1').first().hover({ force: true, timeout: 3000 }).catch(() => {})
  await added.hover({ force: true, timeout: 3000 }).catch(() => {})
  await added.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
}
/** Opens .VIP from its icon in the Dock, on its cart, and waits for the cart's page to have its lines and the
 * window to have stopped moving (a press on the window's close light while it is still on its way lands where the
 * light was). */
exports.openCart = async (page) => {
  await page.waitForSelector('.dock [data-dock-app="myvip"] .dock__badge', { timeout: 10000 })
  await page.locator('.dock [data-dock-app="myvip"]').click()
  await exports.cartOf(page).locator('.cx-item').first().waitFor({ timeout: 20000 })
  await page.waitForSelector('.wf[data-app="myvip"][data-open]:not([data-phase])', { timeout: 10000 }).catch(() => {})
}
/** My Profile (src/apps/Profile.tsx): what was behind .VIP's cog until Dom's note of 9 Dec ("Remove the cog from My
 * VIP and design it as a simple modal like how we designed 'about shrug', and put it into the dropdown below dom ->
 * below 'edit name and picture', call it 'My Profile'"), a window of its own. Opened from that row of the menu under
 * the person's name (where it is not open already), it gives back what it says once the store has answered, its
 * lines joined by " | ": their name, what kind of member, Email, Member since, Orders (each with when, what was paid
 * and where it stands) and Shipping Address. */
exports.PROFILE = '.wf[data-app="profile"]'
exports.profile = async (page) => {
  if (!(await page.locator(`${exports.PROFILE}[data-open]`).count())) {
    if (!(await page.locator('.account__menu').count())) await page.locator('.menubar__login').click()
    await page.locator('.account__menu .account__row', { hasText: 'My Profile' }).click()
    await page.waitForSelector(`${exports.PROFILE}[data-open]`, { timeout: 10000 })
  }
  await page.waitForFunction((W) => !!document.querySelector(`${W} .profile__ship`) && !document.querySelector(`${W} [aria-busy]`), exports.PROFILE, { timeout: 20000 })
  await page.waitForTimeout(300)
  // (their picture first, which is an emoji for some, is not read as words)
  return page.evaluate((W) => { const w = document.querySelector(W); const face = w.querySelector('.profile__face')?.innerText.trim() ?? ''; const all = w.innerText.trim(); return (face && all.startsWith(face) ? all.slice(face.length) : all).trim().replace(/\s*\n\s*/g, ' | ') }, exports.PROFILE)
}
/** From the cart page, "Check Out" (Dom, 8 Dec: "Check out takes you to the previously designed right side of the
 * page"): the form, where the card is taken. `cart` is the cart's frame. */
exports.toCheckout = async (cart) => {
  if (await cart.locator('.cx-pay').count()) return
  await cart.locator('.cx-checkout').click()
  await cart.locator('.cx-pay').waitFor({ timeout: 10000 })
}
/** A product's row as it stands (Product.tsx: a piece's, a book's or a chair's price and how it stands, with its
 * button beside it), for `frame.locator('.ui-own').first().evaluate(A.row)`: what it says and its button, whether that
 * is the plain white button, its box, and whether anything in it is a way to pay (`pays`: never, since the cart). */
exports.row = (row) => {
  const box = (el) => { const r = el.getBoundingClientRect(); return { left: Math.round(r.left), top: Math.round(r.top), wide: Math.round(r.width), tall: Math.round(r.height) } }
  const button = row.querySelector('.ui-btn')
  return {
    says: row.querySelector('.ui-own__says')?.innerText.replace(/\s+/g, ' ').trim() ?? null,
    button: button?.textContent.trim() ?? null,
    plain: !!row.querySelector('.ui-btn.plain'),
    pays: !!row.querySelector('.pay-ways, .pay-apple, apple-pay-button'),
    buttonBox: button ? box(button) : null,
    ...box(row),
  }
}
/** The email the checks give the cart where its Email field begins empty (nobody known). */
exports.PAYER = 'payer@example.test'
/** Types an address in the cart's Shipping address fields: the checks' own, with whatever parts are given in place
 * of its own. `cart` is the cart's frame (`A.cartOf`, `A.buy`), or a page whose own cart it is. */
exports.address = async (cart, parts = {}) => {
  await exports.toCheckout(cart)
  const to = { ...exports.ADDRESS, ...parts }
  for (const [field, typed] of [['name', to.name], ['address-line1', to.line1], ['address-line2', to.line2], ['city', to.city], ['postal-code', to.zip]]) await cart.locator(`.cx-pay input[name="${field}"]`).fill(typed)
  await cart.locator('.cx-pay select[name="state"]').selectOption(to.state)
}
/** Pays for the cart by card, as the demo has it: Email (the one given here, or the one it begins with, or `A.PAYER`
 * where it begins empty), where it goes for a posted thing (the checks' own address, where its fields are empty),
 * the test card it begins with, and Pay; and waits for the receipt, "It’s yours.". Gives back the receipt's words. */
exports.card = async (cart, email) => {
  await cart.locator('.cx-checkout, .cx-pay').first().waitFor({ timeout: 20000 })
  await exports.toCheckout(cart)
  const mail = cart.locator('.cx-pay input[name="email"]')
  await mail.waitFor({ timeout: 20000 })
  if (email !== undefined) await mail.fill(email)
  else if (!(await mail.inputValue())) await mail.fill(exports.PAYER)
  const name = cart.locator('.cx-pay input[name="name"]')
  if ((await name.count()) && !(await cart.locator('.cx-pay input[name="address-line1"]').inputValue())) await exports.address(cart, (await name.inputValue()) ? { name: await name.inputValue() } : {})
  const pay = cart.locator('.cx-go')
  await pay.waitFor({ timeout: 10000 })
  await cart.locator('.cx-go:not([disabled])').waitFor({ timeout: 10000 })
  await pay.click()
  await cart.locator('.cx-done').waitFor({ timeout: 20000 })
  return cart.locator('.cx-done').evaluate((el) => el.innerText.replace(/\s*\n\s*/g, ' | '))
}
/** Takes the slider on a piece's page in Own to one of its stops, by name (VIP, Acrylic, Museum), with the
 * keyboard: Home, and then a step to the right for each stop until it is there (store/src/slide.tsx). A
 * piece's page opens at VIP, with no price and no button (Dom, 1 Dec, evening: "Buy button appears once
 * they've slid to a price"), so whatever buys a piece comes here first. `frame` is the store's frame. On a
 * stop that sells the piece it waits for its button. */
exports.slideTo = async (frame, stop) => {
  const thumb = frame.locator('.ui-slide__thumb')
  await thumb.waitFor({ timeout: 20000 })
  await thumb.focus()
  await thumb.press('Home')
  for (let n = 0; n < 4 && (await frame.locator('.ui-slide').getAttribute('data-on')) !== stop; n++) await thumb.press('ArrowRight')
  await frame.locator(`.ui-slide[data-on="${stop}"]`).waitFor({ timeout: 10000 })
  if (stop !== 'VIP') await frame.locator('.ui-own .ui-btn, .up-dock .ui-btn').first().waitFor({ timeout: 10000 })
}
/** What something on the store's pages says, as a reader goes through it, with " | " between its lines: for
 * `locator.evaluate(A.said)`. A list to choose from (the country, at checkout) is said as the one that is
 * chosen, not as everything it offers. */
exports.said = (el) => {
  let said = el.innerText
  for (const list of el.querySelectorAll('select')) said = said.replace(list.innerText, list.selectedOptions[0]?.textContent ?? '')
  return said.replace(/\s*\n\s*/g, ' | ')
}
/** The cart's page (store/src/Cart.tsx), as it is set out, for `cart.locator('.cx').evaluate(A.checkout)`: its lines
 * (each with its name, which one it is, its Qty, its price, whether − and + can be pressed, and whether it has its
 * picture), its sums (Subtotal, Shipping, Total due), whether the summary is beside the form or over it (`columns`),
 * the form's fields in their order, each with its group's heading and label, what it is called, its placeholder,
 * what is in it, and which group box it is in (`box`: fields in the same box share one rounded box), Apple Pay and
 * the line under it, the one button (what it says, whether it is asleep), the demo's line by it, what is said where
 * it did not go through (`said`), the receipt where there is one, and whether the cart is empty (`empty`). */
exports.checkout = (main) => {
  const text = (el) => el?.innerText.replace(/\s*\n\s*/g, ' | ').trim() ?? null
  const shown = (el) => el.getClientRects().length > 0
  const sum = main.querySelector('.cx-bag__sums')?.getBoundingClientRect()
  const pay = main.querySelector('.cx-pay')?.getBoundingClientRect()
  const boxes = [...main.querySelectorAll('.cx-group')]
  const go = main.querySelector('.cx-go')
  const apple = main.querySelector('.cx-pay .pay-apple')
  return {
    empty: text(main.querySelector('.cx-empty')),
    // (the cart page's lines, each with its picture large, its name, which one, a list for how many where it can be
    // more than one, its price, and Remove. Dom, 8 Dec: "a singular 'cart' page, with larger image visuals")
    lines: [...main.querySelectorAll('.cx-item')].map((li) => ({ name: text(li.querySelector('.cx-item__name')), which: text(li.querySelector('.cx-item__which:not(.cx-unavailable):not(.cx-item__one)')), qty: li.querySelector('.cx-item__qty select') ? `Qty ${li.querySelector('.cx-item__qty select').value}` : text(li.querySelector('.cx-item__one')), most: li.querySelector('.cx-item__qty select')?.options.length ?? 1, price: text(li.querySelector('.cx-item__price b')), was: text(li.querySelector('.cx-item__price s')), named: text(li.querySelector('.cx-item__named')), picture: !!li.querySelector('.cx-item__pic img'), pictureWide: Math.round(li.querySelector('.cx-item__pic')?.getBoundingClientRect().width ?? 0), off: li.hasAttribute('data-off') })),
    head: text(main.querySelector('.cx-bag__head')),
    // (the step is the page's own class: the page may be what was handed in, or hold it)
    step: main.closest('.cx--bag') || main.querySelector('.cx--bag') ? 'bag' : main.closest('.cx--form') || main.querySelector('.cx--form') ? 'checkout' : main.closest('.cx--done') || main.querySelector('.cx-done') ? 'done' : null,
    // (Apple Pay's button by its kind, whether it is Apple's own element, where the browser has Apple Pay, or the same
    // button drawn by the store, where it has not, as Chromium has not: store/src/Pay.tsx, `hasApplePay`)
    goes: [...main.querySelectorAll('.cx-bag__go > *')].map((el) => el.matches('.pay-apple') ? `Apple Pay ${el.dataset.kind}` : el.getAttribute('aria-label') ?? el.textContent.trim()),
    back: text(main.querySelector('.cx-back')),
    sums: Object.fromEntries([...main.querySelectorAll('.cx-sums > div')].map((row) => [text(row.querySelector('dt')), text(row.querySelector('dd'))])),
    totalStronger: (() => { const t = main.querySelector('.cx-sums .cx-total dt'); const s = main.querySelector('.cx-sums > div:first-child dt'); return !!t && !!s && Number(getComputedStyle(t).fontWeight) > Number(getComputedStyle(s).fontWeight) })(),
    columns: sum && pay ? (pay.left >= sum.right - 1 ? 'side by side' : pay.top >= sum.bottom - 1 ? 'summary first' : 'overlapping') : null,
    apple: apple ? { says: apple.getAttribute('aria-label'), type: apple.dataset.kind ?? null, is: apple.dataset.is ?? null, wide: Math.round(apple.getBoundingClientRect().width), formWide: Math.round(pay?.width ?? 0), first: main.querySelector('.cx-pay')?.firstElementChild?.contains(apple) ?? false } : null,
    or: text(main.querySelector('.cx-or')),
    heads: [...main.querySelectorAll('.cx-pay .cx-head, .cx-pay .cx-label')].filter(shown).map((el) => el.textContent.trim()),
    fields: [...main.querySelectorAll('.cx-pay input:not([type=checkbox]):not([tabindex="-1"]), .cx-pay select')].filter(shown).map((el) => ({
      name: el.name,
      label: el.closest('label')?.querySelector('.sr')?.textContent ?? (el.id ? main.querySelector(`label[for="${el.id}"]`)?.textContent.trim() : '') ?? '',
      placeholder: el.tagName === 'SELECT' ? null : el.placeholder,
      has: el.tagName === 'SELECT' ? (el.selectedOptions[0]?.textContent ?? '') : el.value,
      first: el.tagName === 'SELECT' ? (el.options[0]?.value === '' ? el.options[1]?.textContent : el.options[0]?.textContent) ?? null : null,
      box: boxes.findIndex((box) => box.contains(el)),
      beside: (() => { const pair = el.closest('.cx-pair'); return pair ? [...pair.querySelectorAll('input, select')].map((one) => one.name) : null })(),
      remembers: el.getAttribute('autocomplete'),
    })),
    same: (() => { const box = main.querySelector('.cx-check'); return box ? { says: text(box), checked: box.querySelector('input').checked } : null })(),
    button: go ? { says: go.textContent.trim(), asleep: go.disabled, ground: getComputedStyle(go).backgroundColor, ink: getComputedStyle(go).color, wide: Math.round(go.getBoundingClientRect().width) } : null,
    demo: text(main.querySelector('.cx-demo')),
    said: text(main.querySelector('.cx-said:not(.cx-probe *)')),
    stripe: !!main.querySelector('iframe[name^="__privateStripe"], .cx-stripe iframe'),
    marks: /Powered by Stripe|\bLink\b|Save my information/i.test(main.querySelector('.cx-pay')?.innerText ?? ''),
    paying: text(main.querySelector('.pay-paying')),
    receipt: main.querySelector('.cx-done') ? { head: text(main.querySelector('.cx-done h1')), words: text(main.querySelector('.cx-done .t-words')), rows: [...main.querySelectorAll('.cx-paid > div')].map((row) => [text(row.querySelector('dt')), text(row.querySelector('dd'))]), buttons: [...main.querySelectorAll('.cx-done button, .cx-done a')].map((b) => b.textContent.trim()) } : null,
  }
}
// A photograph of the store's is kept at three sizes, and the browser asks for the one that suits where it is
// drawn. Chrome, choosing again for a cover on Read's shelf (the shelf is drawn afresh when the reader is closed)
// when that book's own page has had a larger size of the same photograph, begins to ask for the larger, which it
// already has, and gives that up at once for the smaller. The page's log has that as a request that failed
// (net::ERR_ABORTED). Nothing has failed: the browser abandoned a request of its own, and the cover is there.
// `keeping(t)`, as a page is opened, notes the pictures the browser abandons so; `wrong(t)` is then what went
// wrong on the way without them. A picture that could not be had (a 404 is said in the console; a connection
// lost is not an abandonment) is still something gone wrong, as is anything that is not a picture.
// (A font is abandoned the same way when the page that asked for it is put away before it has come: .VIP's cart,
// loaded again as an address is given, drops the weight of Inter it had begun to fetch.)
exports.keeping = (t) => {
  t.abandoned = new Set()
  t.page.on('requestfailed', (r) => (r.resourceType() === 'image' || r.resourceType() === 'font') && r.failure()?.errorText === 'net::ERR_ABORTED' && t.abandoned.add('requestfailed: ' + r.url().slice(0, 120)))
  return t
}
exports.wrong = (t) => exports.realErrors(t.errors).filter((said) => !t.abandoned?.has(said))
/** One of the lists of lines the store keeps beside its rules, read from where it is kept (store/shared/<file>.ts:
 * `LOVED_LINES` in loved.ts, the books Shrug likes; `BOOK_LINES` in books.ts, Shrug's own), so that a page is
 * held to the words the store has and not to a copy of them. */
exports.kept = (file, name) => {
  const src = fs.readFileSync(path.join(S, '..', 'store', 'shared', `${file}.ts`), 'utf8')
  const from = src.indexOf('{', src.indexOf(`export const ${name}`))
  if (from < 0) throw new Error(`${name} is not in store/shared/${file}.ts`)
  return new Function(`return (${src.slice(from, src.lastIndexOf('}') + 1)})`)()
}
/** Whether a plain white button is at the measures of Apple's own Buy button (Dom, 2 Dec: "Change the size of the
 * spacing within the Own button as well as the width to match this Buy button from Apple. Do this everywhere"):
 * 36 tall, 16 of room at each side of its words, and no wider than its words and that room; in our own type, 14px.
 * `b` is what a check has measured of it: `tall`, `wide`, `word` (the width of its words), `pad` ("16px 16px",
 * its left and right padding) and `type`. */
exports.applesBuy = (b) => !!b && b.tall === 36 && b.type === '14px' && b.pad === '16px 16px' && Math.abs(b.wide - (b.word + 32)) <= 1
/** Where a store's window begins its words at the left of its bar, in pixels from the window's left edge: on its
 * front, where the first letter of its name begins (`.storebar__name`, Read's `.bkbar__title[data-name]`; WS has
 * its mark W/S, whose drawing begins at its box); inside, where the ink of the back button's chevron begins
 * (`.storeback`: the drawing's leftmost point, less half its stroke, as it is drawn on the screen), with the
 * button's own box, how tall it is, and its ring. Dom, 2 Dec: "Left align the arrow so that it matches with the
 * left alignment of Own on the previous screen and correct this throughout the apps". `win` is the window's
 * selector. Each is null where the window has none of it showing. */
exports.barStart = (page, win) =>
  page.evaluate((W) => {
    const w = document.querySelector(W)
    if (!w) return { name: null, chevron: null, back: null }
    const left = w.getBoundingClientRect().left
    const round = (x) => Math.round(x * 100) / 100
    let name = null
    const named = w.querySelector('.storebar__name, .bkbar__title[data-name]')
    const mark = w.querySelector('.wxbar__home svg')
    if (named) {
      const t = [...named.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim())
      if (t) {
        const r = document.createRange()
        const at = t.textContent.search(/\S/)
        r.setStart(t, at)
        r.setEnd(t, at + 1)
        name = round(r.getBoundingClientRect().left - left)
      }
    } else if (mark) name = round(mark.getBoundingClientRect().left - left)
    const back = w.querySelector('.storeback')
    let chevron = null
    let box = null
    if (back) {
      const svg = back.querySelector('svg')
      const line = svg.querySelector('path, polyline')
      const s = svg.getBoundingClientRect()
      const scale = s.width / svg.viewBox.baseVal.width
      chevron = round(s.left + (line.getBBox().x - parseFloat(getComputedStyle(line).strokeWidth) / 2) * scale - left)
      const b = back.getBoundingClientRect()
      box = { left: round(b.left - left), tall: Math.round(b.height), ring: getComputedStyle(back).outlineOffset }
    }
    return { name, chevron, back: box }
  }, win)
/** A segmented control in Apple's glass (Dom, 2 Dec: "Use the glass style switcher within apps that Apple has, rather
 * than solid opacity throughout apps"), as it is drawn, for `locator.evaluate(A.glass)` on the control (a store's
 * `.storeparts`, a piece's `.ui-ways`): its backdrop (blur and saturation), whether its ground lets what is behind
 * show (alpha under 1), its shape, its rim (an inset hairline among its shadows), the chosen capsule (its ground,
 * whether it is lighter than the track, its shape, its slide, and whether it stands under the chosen part), and the
 * contrast of the words not chosen and of the chosen word on the glass, laid over black, over white and over a
 * bright picture's colours (a yellow and a cyan): the least of each. */
exports.glass = (el) => {
  const rgba = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 } }
  const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 })
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b) }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const set = getComputedStyle(el)
  const parts = [...el.querySelectorAll('button')]
  const chosen = parts.find((b) => b.getAttribute('aria-selected') === 'true' || b.getAttribute('aria-pressed') === 'true') ?? null
  const others = parts.filter((b) => b !== chosen)
  const lit = el.querySelector('.storeparts__lit, .ui-ways__lit')
  const litSet = lit ? getComputedStyle(lit) : null
  const track = rgba(set.backgroundColor)
  const litBg = litSet ? rgba(litSet.backgroundColor) : null
  const behind = [{ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }, { r: 255, g: 214, b: 10, a: 1 }, { r: 0, g: 200, b: 255, a: 1 }]
  const least = (ink, layers) => Math.min(...behind.map((b) => ratio(rgba(ink), layers.reduce((under, top) => over(top, under), b))))
  const lr = lit?.getBoundingClientRect()
  const cr = chosen?.getBoundingClientRect()
  const black = { r: 0, g: 0, b: 0, a: 1 }
  return {
    backdrop: set.backdropFilter,
    clear: track.a > 0 && track.a < 1,
    round: parseFloat(set.borderTopLeftRadius) >= el.getBoundingClientRect().height / 2 - 0.5,
    rim: /inset/.test(set.boxShadow),
    shadow: set.boxShadow.split(/,(?![^(]*\))/).some((one) => !/inset/.test(one) && /\d+px \d+px/.test(one.replace(/rgba?\([^)]*\)/g, '')) && !/^\s*0px 0px 0px/.test(one.replace(/rgba?\([^)]*\)/g, ''))),
    track: set.backgroundColor,
    chosen: chosen?.textContent.trim() ?? null,
    lit: lit ? { ground: litSet.backgroundColor, lighter: !!litBg && litBg.a > 0 && lum(over(litBg, over(track, black))) > lum(over(track, black)), round: parseFloat(litSet.borderTopLeftRadius) >= lr.height / 2 - 0.5, glassy: /inset/.test(litSet.boxShadow), slides: litSet.transitionProperty.includes('transform') ? litSet.transitionDuration.split(',')[litSet.transitionProperty.split(',').map((x) => x.trim()).indexOf('transform')].trim() : 'none', seen: +litSet.opacity > 0 && litSet.display !== 'none', under: !!cr && Math.abs(lr.left + lr.width / 2 - (cr.left + cr.width / 2)) <= 1.5 } : null,
    ink: others[0] ? getComputedStyle(others[0]).color : null,
    others: others.length ? +Math.min(...others.map((b) => least(getComputedStyle(b).color, [track]))).toFixed(2) : null,
    picked: chosen && litBg ? +least(getComputedStyle(chosen).color, [track, litBg]).toFixed(2) : null,
  }
}
/** Whether a control's glass, as `glass` reads it, is Apple's newest segmented control: a capsule of clear glass with
 * a blur and saturation behind it, a bright rim and a shadow; the chosen part a lighter capsule of glass that slides
 * and stands under it; the words not chosen at 4.5:1 or better over black, white and a bright picture, and the chosen
 * one too. */
exports.isGlass = (g) => !!g && /blur\(14px\)/.test(g.backdrop) && /saturate\(1\.8\)/.test(g.backdrop) && g.clear && g.round && g.rim && g.shadow && !!g.lit && g.lit.lighter && g.lit.round && g.lit.glassy && g.lit.slides !== 'none' && g.lit.slides !== '0s' && g.lit.seen && g.lit.under && g.others >= 4.5 && g.picked >= 4.5
