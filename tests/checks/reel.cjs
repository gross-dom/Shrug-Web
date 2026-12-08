// The moving skies behind the dataroom's logged-out screen (src/os/LockSky.tsx, src/data/lock-skies.ts; Dom: "Use
// these moving backgrounds on rotation (they'll need to be optimised to play at high quality without long
// loading times)").
//
// Held here: with skies, the sky's first frame is fetched before its video, and the video is playing within
// moments, WebM first, with the screen saver's sky gone and the screen's words over it as they were; the 720
// files on a small screen; as the clip ends, the next sky's video is the one playing, and the picture under it
// is that sky's; the next visit begins on the other sky; where motion is turned down there is the first frame
// and no video is fetched at all; once someone is in, the videos are stopped and let go and nothing more is
// fetched; the MP4 (what Safari is given) plays as well. And the dataroom as it is built begins on one of Dom's
// five skies (8 Dec), its first frame before its video, and asks for no other clip until its turn.
//
// Dom's are 24 seconds each, so the turns are held against a build with two short test skies of its own,
// which only a build made with VITE_LOCK_SKIES_TEST=1 has, and whose files are made into that build's
// output (never into public/lock). From the repository's root, with S a scratch folder:
//   mkdir -p $S/clips
//   ffmpeg -f lavfi -i testsrc2=size=640x360:rate=30:duration=6 -c:v libx264 -pix_fmt yuv420p $S/clips/test-a.mp4
//   ffmpeg -f lavfi -i mandelbrot=size=640x360:rate=30 -t 6 -c:v libx264 -pix_fmt yuv420p $S/clips/test-b.mov
//   node tools/lock-skies.mjs $S/clips --out $S/lock --no-manifest
//   VITE_DATAROOM=1 VITE_LOCK_SKIES_TEST=1 npx vite build --outDir $S/dist-skies --emptyOutDir
//   mkdir -p $S/dist-skies/lock && cp $S/lock/* $S/dist-skies/lock/
//   VITE_DATAROOM=1 npx vite build --outDir $S/dist-room --emptyOutDir
//   node tests/checks/serve.cjs $S/dist-skies 4420 &  node tests/checks/serve.cjs $S/dist-room 4421 &
//   node tests/checks/lock-sky.cjs http://127.0.0.1:4420/ http://127.0.0.1:4421/
const A = require('./lib.cjs')
const SKIES = process.argv[2]
const PLAIN = process.argv[3]
if (!SKIES || !PLAIN) {
  console.error('usage: node lock-sky.cjs <the build with test skies> <the dataroom built as it is>')
  process.exit(2)
}

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

/** What is asked for under /lock/, in order. */
const asked = (page) => {
  const list = []
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.pathname.startsWith('/lock/')) list.push(url.pathname.slice('/lock/'.length))
  })
  return list
}

/** The sky's parts as they stand: which video is in front and what it is playing. */
const sky = (p) =>
  p.evaluate(() => {
    const root = document.querySelector('.lock-sky')
    const videos = [...document.querySelectorAll('.lock-sky__video')]
    const on = videos.filter((v) => v.hasAttribute('data-on'))
    const front = on.find((v) => v.hasAttribute('data-top')) ?? on[0]
    const name = (src) => (src ? src.split('/').pop() : null)
    const poster = document.querySelector('.lock-sky__poster')
    return {
      there: !!root,
      saver: !!document.querySelector('.lock .saver__sky'),
      videos: videos.length,
      on: on.length,
      playing: front ? !front.paused && front.currentTime > 0.1 : false,
      src: name(front?.currentSrc),
      sources: videos.map((v) => [...v.querySelectorAll('source')].map((s) => name(s.getAttribute('src')))),
      poster: name(poster?.getAttribute('src')),
      posterShown: !!poster && poster.complete && poster.naturalWidth > 0 && poster.hasAttribute('data-on'),
      tiny: document.querySelector('.lock-sky__tiny')?.getAttribute('src')?.slice(0, 5) ?? null,
      name: document.querySelector('.lock__name')?.textContent.trim() ?? null,
      hidden: root?.getAttribute('aria-hidden') === 'true' && videos.every((v) => v.getAttribute('aria-hidden') === 'true' && v.tabIndex === -1),
      untouchable: root ? getComputedStyle(root).pointerEvents === 'none' : false,
      // (the words over it are over it: what is at the name's middle is the name)
      nameOnTop: (() => {
        const el = document.querySelector('.lock__name')
        if (!el) return false
        const b = el.getBoundingClientRect()
        const hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2)
        return !!hit && (hit === el || el.contains(hit))
      })(),
    }
  })
const idOf = (file) => (file ? file.replace(/(-1080|-720)?\.(webm|mp4|jpg)$/, '') : null)
/** Until a video is in front and playing. */
const playing = (p, timeout = 8000) =>
  p
    .waitForFunction(
      () => {
        const on = [...document.querySelectorAll('.lock-sky__video[data-on]')]
        const v = on.find((x) => x.hasAttribute('data-top')) ?? on[0]
        return !!v && !v.paused && v.currentTime > 0.1
      },
      null,
      { timeout },
    )
    .then(() => true)
    .catch(() => false)

;(async () => {
  const browser = await A.launch()

  // ---- With skies: the first frame, then the video over it
  const t = await A.open(browser, { device: 'desktop', base: SKIES, goto: false })
  const p = t.page
  let list = asked(p)
  const missing = []
  p.on('response', (r) => r.status() >= 400 && missing.push(`${r.status()} ${r.url()}`))
  const began = Date.now()
  await p.goto(SKIES, { waitUntil: 'load', timeout: 90000 })
  await p.waitForSelector('.lock', { timeout: 20000 })
  const plays = await playing(p)
  let s = await sky(p)
  const first = idOf(s.src)
  check('with skies, a video is playing in front within a few seconds of the screen coming up', plays && s.playing, `${((Date.now() - began) / 1000).toFixed(1)} s; ${JSON.stringify(s)}`)
  check('the screen saver\'s sky is not there, and the moving sky is', !s.saver && s.there)
  check('WebM is offered first and is what plays, at 1080 on a wide screen', /-1080\.webm$/.test(s.src ?? '') && s.sources.every((v) => !v.length || /\.webm$/.test(v[0])), JSON.stringify(s.sources))
  const firstPoster = list.findIndex((f) => /\.jpg$/.test(f))
  const firstVideo = list.findIndex((f) => /\.(webm|mp4)$/.test(f))
  check('its first frame was asked for before its video', firstPoster >= 0 && firstVideo >= 0 && firstPoster < firstVideo && list[firstPoster] === `${first}.jpg`, list.slice(0, 6).join(', '))
  check('the tiny first frame is in the page (a data: address), and the whole one is shown under the video', s.tiny === 'data:' && s.posterShown && idOf(s.poster) === first, `${s.tiny} ${s.poster}`)
  check('the words are still over it: "Shrug VIP", and nothing of the sky is in front of them', s.name === 'Shrug VIP' && s.nameOnTop, `${s.name} ${s.nameOnTop}`)
  check('it is for the eye only: hidden from a screen reader, not focusable, not pressable', s.hidden && s.untouchable)
  const scrim = await p.evaluate(() => {
    const el = document.querySelector('.lock-sky__scrim')
    const alphas = [...(el ? getComputedStyle(el).backgroundImage : '').matchAll(/rgba\(0, 0, 0, ([\d.]+)\)/g)].map((m) => Number(m[1]))
    return { there: !!el, most: Math.max(0, ...alphas), top: alphas[0] ?? 0, foot: alphas[alphas.length - 1] ?? 0 }
  })
  check('a soft shade over it, darker at the head and the foot and at most about a third black', scrim.there && scrim.top > 0.15 && scrim.foot > 0.15 && scrim.most <= 0.36, JSON.stringify(scrim))

  // ---- As the clip ends, the next sky
  // (sampled all through: at every moment one video with a frame to show is wholly there, so nothing under it is seen)
  await p.evaluate(() => {
    window.__covered = []
    window.__coveredTimer = setInterval(() => {
      const shown = [...document.querySelectorAll('.lock-sky__video')].filter((v) => v.readyState >= 2).map((v) => Number(getComputedStyle(v).opacity))
      const most = Math.max(0, ...shown)
      // (from when the first has faded in over its picture)
      if (window.__covered.length || most > 0.99) window.__covered.push(most)
    }, 50)
  })
  const other = await p
    .waitForFunction(
      (was) => {
        const on = [...document.querySelectorAll('.lock-sky__video[data-on]')]
        const v = on.length === 1 ? on[0] : null
        return !!v && !v.paused && v.currentTime > 0.1 && !v.currentSrc.includes(`/${was}-`)
      },
      first,
      { timeout: 12000 },
    )
    .then(() => true)
    .catch(() => false)
  await p.waitForTimeout(300)
  const covered = await p.evaluate(() => (clearInterval(window.__coveredTimer), window.__covered))
  s = await sky(p)
  check('all through the fade one video or the other is wholly over the picture: nothing flashes', covered.length > 20 && Math.min(...covered) > 0.98, `${covered.length} samples, least ${Math.min(...covered)}`)
  check('as the clip ends, the other sky\'s video is the one playing, and the picture under it is that sky\'s', other && idOf(s.src) !== first && idOf(s.poster) === idOf(s.src), JSON.stringify({ first, now: s.src, poster: s.poster }))

  // ---- The next visit
  list.length = 0
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.lock', { timeout: 20000 })
  await playing(p)
  s = await sky(p)
  check('the next visit begins on the other sky', !!first && idOf(s.src) !== first && idOf(s.poster) === idOf(s.src) && s.playing, `${first} then ${s.src}`)

  // ---- The MP4 is what Safari plays: it plays here too
  const mp4 = await p.evaluate(
    (src) =>
      new Promise((done) => {
        const v = document.createElement('video')
        v.muted = true
        v.src = src
        const stop = setTimeout(() => done(`stuck at ${v.currentTime}, error ${v.error?.code ?? 'none'}`), 6000)
        v.addEventListener('timeupdate', () => v.currentTime > 0.3 && (clearTimeout(stop), done('plays')))
        v.addEventListener('error', () => (clearTimeout(stop), done(`error ${v.error?.code}`)))
        v.play().catch((e) => (clearTimeout(stop), done(String(e))))
      }),
    `/lock/${idOf(s.src)}-1080.mp4`,
  )
  check('the MP4 (what Safari is given) plays as well', mp4 === 'plays', mp4)

  // (the screen's own: what the desk does once someone is in is other checks' business)
  const errors = A.realErrors(t.errors).filter((e) => !/requestfailed: .*\/lock\//.test(e))
  check('no errors on the page while the screen is up, through a fade and a second visit', errors.length === 0 && missing.length === 0, errors.concat(missing).slice(0, 3).join(' | '))

  // ---- Once someone is in: stopped, let go, and nothing more fetched
  await p.locator('.lock__field input[type=email]').fill('invited@example.com')
  await p.keyboard.press('Enter')
  await p.waitForSelector('.lock__code', { timeout: 8000 })
  await p.waitForTimeout(350)
  await p.keyboard.type('123456')
  await p.waitForSelector('.lock[data-out]', { timeout: 15000 })
  const lifting = await p.evaluate(() => [...document.querySelectorAll('.lock-sky__video')].map((v) => ({ paused: v.paused, sources: v.querySelectorAll('source').length })))
  check('as the screen lifts, both videos are stopped, and the one behind has been let go', lifting.length === 2 && lifting.every((v) => v.paused) && lifting.some((v) => v.sources === 0), JSON.stringify(lifting))
  await p.waitForSelector('.lock', { state: 'detached', timeout: 15000 })
  const after = list.length
  await p.waitForTimeout(2500)
  const left = await p.evaluate(() => document.querySelectorAll('video[src*="/lock/"], video source[src*="/lock/"]').length)
  check('once the screen is gone, no video of it is left and nothing more is fetched from /lock/', left === 0 && list.length === after, `${left} left; ${list.slice(after).join(', ')}`)
  await t.ctx.close()

  // ---- A small screen: the 720 files
  const small = await A.open(browser, { device: 'se1', base: SKIES, goto: false })
  list = asked(small.page)
  await small.page.goto(SKIES, { waitUntil: 'load', timeout: 90000 })
  await small.page.waitForSelector('.lock', { timeout: 20000 })
  await playing(small.page)
  const videos = list.filter((f) => /\.(webm|mp4)$/.test(f))
  check('a small screen is given the 720 files', videos.length > 0 && videos.every((f) => /-720\./.test(f)), videos.join(', '))
  await small.ctx.close()

  // ---- Motion turned down: the first frame, and no video
  const still = await A.open(browser, { device: 'desktop', base: SKIES, goto: false, reducedMotion: true })
  list = asked(still.page)
  await still.page.goto(SKIES, { waitUntil: 'load', timeout: 90000 })
  await still.page.waitForSelector('.lock', { timeout: 20000 })
  await still.page.waitForTimeout(3000)
  s = await sky(still.page)
  check('where motion is turned down, there is the first frame and no video, and none is fetched', s.posterShown && s.videos === 0 && !list.some((f) => /\.(webm|mp4)$/.test(f)), `${list.join(', ')}; ${s.videos} videos`)
  await still.page.reload({ waitUntil: 'load' })
  await still.page.waitForSelector('.lock', { timeout: 20000 })
  await still.page.waitForTimeout(800)
  const again = await sky(still.page)
  check('and each visit still begins on the next sky', !!s.poster && !!again.poster && idOf(again.poster) !== idOf(s.poster), `${s.poster} then ${again.poster}`)
  await still.ctx.close()

  // ---- The dataroom as it is built: Dom's five skies (8 Dec), the first visit on the first of them
  const FIVE = ['golden-gate', 'sky-ann0060', 'sky-gl-g010', 'sky-h004', 'sky-lw-l001']
  const plain = await A.open(browser, { device: 'desktop', base: PLAIN, goto: false })
  list = asked(plain.page)
  await plain.page.goto(PLAIN, { waitUntil: 'load', timeout: 90000 })
  await plain.page.waitForSelector('.lock', { timeout: 20000 })
  await plain.page.waitForFunction(() => { const v = [...document.querySelectorAll('.lock-sky__video')].find((x) => x.hasAttribute('data-on')); return !!v && !v.paused && v.currentTime > 0.3 }, null, { timeout: 30000 }).catch(() => {})
  s = await sky(plain.page)
  check('the dataroom as it is built has a sky of Dom’s five, and not the screen saver’s: its first frame is asked for before its video, and the video is playing, the 1080 WebM on a desk’s screen', s.there && !s.saver && FIVE.includes(idOf(s.poster ?? '')) && s.playing && s.src === `${idOf(s.poster ?? '')}-1080.webm` && list[0] === s.poster && s.name === 'Shrug VIP', `${JSON.stringify({ poster: s.poster, src: s.src, playing: s.playing })} ${list.slice(0, 4).join(', ')}`)
  check('only that sky’s files have been asked for, and the next one’s first frame: the other clips wait their turn', list.every((f) => f.startsWith(idOf(s.poster ?? 'x')) || /\.jpg$/.test(f)) && list.filter((f) => /\.(webm|mp4)$/.test(f)).length <= 2, list.join(', '))
  await plain.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
