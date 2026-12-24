// What is behind the dataroom's logged-out screen (src/os/Reel.tsx, src/os/reel.ts, src/data/lock-skies.ts): Dom's
// moving skies and Wallpapers' pictures, one after another, with an arrow at each side (Dom, 8 Dec: "Use these
// moving backgrounds on rotation (they'll need to be optimised to play at high quality without long loading
// times)"; then, under Wallpapers, "Screensavers should take from these images and rotate", and "On logged out,
// there should be simple arrows on left and right (same as on own-catalog) so people can navigate around the
// photos/videos"). The screen saver has the same reel: tests/checks/desktop-shell.cjs holds that.
//
// Held here: a sky's first frame is fetched before its video, and the video is playing within moments, WebM
// first, with the screen saver's sky gone and the screen's words over it as they were; the 720 files on a small
// screen; as the clip ends a picture of Wallpapers' is faded in over it, with never a moment when nothing covers
// the screen and never more than two slides on the page; a picture stays its time and the next comes, and after
// three of them the other sky; the next one's picture is fetched ahead; the two arrows, last in the page, go back
// and on and round the ends, and it goes on by itself from wherever they left it; which pictures are in it (no
// company's, none too small, none with words on an upright screen); the next visit begins on the other sky; where
// motion is turned down there are stills, no video is fetched, and nothing moves but by the arrows; once someone
// is in, everything is stopped and let go and nothing more is fetched; the MP4 (what Safari is given) plays as
// well. And the dataroom as it is built begins on one of Dom's five skies (8 Dec), its first frame before its
// video, and asks for no other clip until its turn.
//
// Dom's are 24 seconds each and a picture stays 8, so the turns are held against a build with two short test
// skies of its own, which only a build made with VITE_LOCK_SKIES_TEST=1 has, and whose files are made into that
// build's output (never into public/lock), with `?reel=2` in the address, which keeps a picture two seconds.
// From the repository's root, with S a scratch folder:
//   mkdir -p $S/clips
//   ffmpeg -f lavfi -i testsrc2=size=640x360:rate=30:duration=6 -c:v libx264 -pix_fmt yuv420p $S/clips/test-a.mp4
//   ffmpeg -f lavfi -i mandelbrot=size=640x360:rate=30 -t 6 -c:v libx264 -pix_fmt yuv420p $S/clips/test-b.mov
//   node tools/lock-skies.mjs $S/clips --out $S/lock --no-manifest
//   VITE_DATAROOM=1 VITE_LOCK_SKIES_TEST=1 npx vite build --outDir $S/dist-skies --emptyOutDir
//   mkdir -p $S/dist-skies/lock && cp $S/lock/* $S/dist-skies/lock/
//   VITE_DATAROOM=1 npx vite build --outDir $S/dist-room --emptyOutDir
//   node tests/checks/serve.cjs $S/dist-skies 4420 &  node tests/checks/serve.cjs $S/dist-room 4421 &
//   node tests/checks/reel.cjs http://127.0.0.1:4420/ http://127.0.0.1:4421/
const A = require('./lib.cjs')
const SKIES = process.argv[2]
const PLAIN = process.argv[3]
if (!SKIES || !PLAIN) {
  console.error('usage: node reel.cjs <the build with test skies> <the dataroom built as it is>')
  process.exit(2)
}

let failed = 0
const check = (name, ok, detail = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}

/**
 * What is asked for under /lock/ and /wallpapers/, in order. The desk's own wallpaper, which the page's head asks
 * for before anything of the reel, is not the reel's and is left out.
 */
const asked = (page) => {
  const list = []
  page.on('request', (r) => {
    const url = new URL(r.url())
    if (url.pathname.startsWith('/lock/')) list.push(url.pathname.slice('/lock/'.length))
    else if (url.pathname.startsWith('/wallpapers/')) list.push(url.pathname)
    else if (url.pathname === '/wallpaper.webp' && list.length) list.push(url.pathname)
  })
  return list
}
const clips = (list) => list.filter((f) => /\.(webm|mp4)$/.test(f))

/** The reel as it stands: the slide in front and what it is showing. */
const reel = (p) =>
  p.evaluate(() => {
    const root = document.querySelector('.reel')
    const front = root?.querySelector('.reel__slide[data-front]')
    const v = front?.querySelector('video')
    const all = [...(root?.querySelectorAll('video') ?? [])]
    const name = (src) => (src ? src.split('/').pop() : null)
    const poster = front?.querySelector('.reel__poster')
    const pics = [...(front?.querySelectorAll('img.reel__pic') ?? [])]
    return {
      there: !!root,
      saver: !!document.querySelector('.lock .saver__sky'),
      key: root?.getAttribute('data-reel') ?? null,
      count: Number(root?.getAttribute('data-count') ?? 0),
      kind: front?.getAttribute('data-kind') ?? null,
      lit: !!front?.hasAttribute('data-lit') && Number(getComputedStyle(front).opacity) > 0.98,
      slides: root?.querySelectorAll('.reel__slide').length ?? 0,
      videos: all.length,
      playing: v ? !v.paused && v.currentTime > 0.1 && v.hasAttribute('data-on') : false,
      src: name(v?.currentSrc),
      sources: all.map((x) => [...x.querySelectorAll('source')].map((s) => name(s.getAttribute('src')))),
      poster: name(poster?.getAttribute('src')),
      posterShown: !!poster && poster.complete && poster.naturalWidth > 0 && poster.hasAttribute('data-on'),
      // (a picture's files: one of them has come and is drawn)
      drawn: pics.some((img) => img.complete && img.naturalWidth > 0),
      pictures: pics.map((img) => img.getAttribute('src')),
      tiny: front?.querySelector('.reel__tiny')?.getAttribute('src')?.slice(0, 5) ?? null,
      name: document.querySelector('.lock__name')?.textContent.trim() ?? null,
      hidden: root?.getAttribute('aria-hidden') === 'true' && all.every((x) => x.tabIndex === -1),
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
/** Until the video of the slide in front is shown and playing. */
const playing = (p, timeout = 8000) =>
  p
    .waitForFunction(
      () => {
        const v = document.querySelector('.reel__slide[data-front] .reel__video[data-on]')
        return !!v && !v.paused && v.currentTime > 0.1
      },
      null,
      { timeout },
    )
    .then(() => true)
    .catch(() => false)
/** Until the slide in front is one whose key this matches, and it is shown. */
const until = (p, source, timeout = 12000) =>
  p
    .waitForFunction(
      (src) => {
        const root = document.querySelector('.reel')
        const front = root?.querySelector('.reel__slide[data-front][data-lit]')
        return !!front && new RegExp(src).test(root.getAttribute('data-reel') ?? '') && Number(getComputedStyle(front).opacity) > 0.98
      },
      source,
      { timeout },
    )
    .then(() => true)
    .catch(() => false)
const keyOf = (p) => p.evaluate(() => document.querySelector('.reel')?.getAttribute('data-reel') ?? null)
/** Every slide of the reel in order, from the one in front, found by pressing the arrow round once. */
const round = async (p) => {
  const count = await p.evaluate(() => Number(document.querySelector('.reel')?.getAttribute('data-count') ?? 0))
  const keys = []
  for (let i = 0; i < count; i++) {
    keys.push(await keyOf(p))
    await p.locator('.reel-round.next').click()
  }
  return { count, keys, back: await keyOf(p) }
}

;(async () => {
  const browser = await A.launch()

  // ---- A sky first: its first frame, then the video over it
  const t = await A.open(browser, { device: 'desktop', base: SKIES, goto: false })
  const p = t.page
  let list = asked(p)
  const missing = []
  p.on('response', (r) => r.status() >= 400 && missing.push(`${r.status()} ${r.url()}`))
  const began = Date.now()
  await p.goto(SKIES + '?reel=2', { waitUntil: 'load', timeout: 90000 })
  await p.waitForSelector('.lock', { timeout: 20000 })
  // (sampled from the start: at every moment a slide is wholly there, and there are never more than two)
  await p.evaluate(() => {
    window.__seen = { least: 1, most: 0, samples: 0, playing: 0 }
    // (and when each slide became the one in front, by the page's own clock: how long one stays is measured in
    // the page, so that a slow machine running the check does not shorten it)
    window.__turns = []
    window.__seenTimer = setInterval(() => {
      const key = document.querySelector('.reel')?.getAttribute('data-reel') ?? null
      if (key && window.__turns[window.__turns.length - 1]?.key !== key) window.__turns.push({ key, at: performance.now() })
      const slides = [...document.querySelectorAll('.reel__slide')]
      const shown = slides.map((el) => Number(getComputedStyle(el).opacity))
      window.__seen.least = Math.min(window.__seen.least, Math.max(0, ...shown))
      window.__seen.most = Math.max(window.__seen.most, slides.length)
      window.__seen.playing = Math.max(window.__seen.playing, [...document.querySelectorAll('.reel video')].filter((v) => !v.paused && !v.ended).length)
      window.__seen.samples++
    }, 50)
  })
  const plays = await playing(p)
  let s = await reel(p)
  const first = idOf(s.src)
  check('a visit begins on a sky, and its video is playing in front within a few seconds of the screen coming up', plays && s.playing && s.kind === 'sky' && s.key === `sky:${first}:0`, `${((Date.now() - began) / 1000).toFixed(1)} s; ${JSON.stringify(s)}`)
  check('the screen saver\'s sky is not there, and the reel is', !s.saver && s.there)
  check('WebM is offered first and is what plays, at 1080 on a wide screen', /-1080\.webm$/.test(s.src ?? '') && s.sources.every((v) => !v.length || /\.webm$/.test(v[0])), JSON.stringify(s.sources))
  const firstPoster = list.findIndex((f) => /\.jpg$/.test(f))
  const firstVideo = list.findIndex((f) => /\.(webm|mp4)$/.test(f))
  check('its first frame was asked for before its video', firstPoster >= 0 && firstVideo >= 0 && firstPoster < firstVideo && list[firstPoster] === `${first}.jpg`, list.slice(0, 6).join(', '))
  check('the tiny first frame is in the page (a data: address), and the whole one is shown under the video', s.tiny === 'data:' && s.posterShown && idOf(s.poster) === first, `${s.tiny} ${s.poster}`)
  check('the words are still over it: "Shrug VIP", and nothing of the reel is in front of them', s.name === 'Shrug VIP' && s.nameOnTop, `${s.name} ${s.nameOnTop}`)
  check('it is for the eye only: hidden from a screen reader, not focusable, not pressable', s.hidden && s.untouchable)
  const scrim = await p.evaluate(() => {
    const el = document.querySelector('.reel__scrim')
    const alphas = [...(el ? getComputedStyle(el).backgroundImage : '').matchAll(/rgba\(0, 0, 0, ([\d.]+)\)/g)].map((m) => Number(m[1]))
    return { there: !!el, most: Math.max(0, ...alphas), top: alphas[0] ?? 0, foot: alphas[alphas.length - 1] ?? 0 }
  })
  check('a soft shade over it, darker at the head and the foot and at most about a third black', scrim.there && scrim.top > 0.15 && scrim.foot > 0.15 && scrim.most <= 0.36, JSON.stringify(scrim))
  check('there is more than the skies to turn through: Wallpapers\' pictures are in the reel', s.count > 6, `${s.count} slides`)

  // ---- The next one's picture is fetched ahead, while the sky plays
  const ahead = list.filter((f) => f.startsWith('/wallpaper'))
  check('while the sky plays, the picture that follows it has been fetched, and only that one', ahead.length === 1, ahead.join(', '))

  // ---- As the clip ends, a picture; then two more; then the other sky
  const one = await until(p, '^wall:')
  s = await reel(p)
  const picture1 = s.key
  check('as the clip ends, one of Wallpapers\' pictures is faded in over it: the one fetched ahead, drawn whole', one && s.kind === 'picture' && s.drawn && s.pictures.includes(ahead[0]), JSON.stringify({ key: s.key, pictures: s.pictures, ahead }))
  const two = await until(p, `^wall:(?!${picture1.slice(5).replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$)`, 8000)
  const picture2 = await keyOf(p)
  // (the sampler above looks every 50 ms: read straight away, the turn just seen may not be among its turns yet, and
  // the picture's stay then had no end to be measured to. It did so on 23 Dec, twice running)
  await p.waitForTimeout(150)
  const turns = await p.evaluate(() => window.__turns)
  const n1 = turns.findIndex((t) => t.key === picture1)
  const stayed = n1 >= 0 && turns[n1 + 1] ? (turns[n1 + 1].at - turns[n1].at) / 1000 : -1
  check('a picture stays its time (two seconds here) and the next comes by itself', two && picture2 !== picture1 && stayed > 1.5 && stayed < 4.5, `${picture1} for ${stayed.toFixed(1)} s, then ${picture2}; ${turns.map((t) => `${t.key} at ${(t.at / 1000).toFixed(1)}`).join(', ')}`)
  const other = await until(p, '^sky:', 12000)
  const nowPlays = await playing(p)
  s = await reel(p)
  check('after three pictures the other sky comes, and is the one playing', other && nowPlays && s.kind === 'sky' && idOf(s.src) !== first && idOf(s.poster) === idOf(s.src), JSON.stringify({ first, now: s.src, key: s.key }))
  await p.waitForTimeout(1900)
  const seen = await p.evaluate(() => (clearInterval(window.__seenTimer), window.__seen))
  check('all through, one slide or another is wholly over the screen: nothing flashes', seen.samples > 100 && seen.least > 0.98, JSON.stringify(seen))
  check('there are never more than two slides on the page, the one coming and the one being left', seen.most === 2 && (await p.locator('.reel__slide').count()) === 1, JSON.stringify(seen))

  // ---- The arrows
  const arrows = await p.evaluate(() => {
    const prev = document.querySelector('.lock .reel-round.prev')
    const next = document.querySelector('.lock .reel-round.next')
    const field = document.querySelector('.lock__field input')
    const box = (el) => el?.getBoundingClientRect()
    const hit = (el) => { const b = box(el); const at = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); return !!at && (at === el || el.contains(at)) }
    if (!prev || !next || !field) return null
    return {
      names: [prev.getAttribute('aria-label'), next.getAttribute('aria-label')],
      buttons: prev.tagName === 'BUTTON' && next.tagName === 'BUTTON',
      size: [Math.round(box(prev).width), Math.round(box(prev).height), Math.round(box(next).width)],
      round: getComputedStyle(prev).borderRadius,
      left: Math.round(box(prev).left),
      right: Math.round(window.innerWidth - box(next).right),
      mid: Math.abs((box(prev).top + box(prev).bottom) / 2 - window.innerHeight / 2) < 2 && Math.abs((box(next).top + box(next).bottom) / 2 - window.innerHeight / 2) < 2,
      // (the keyboard comes to the field first: the arrows are after it in the page)
      after: !!(field.compareDocumentPosition(prev) & Node.DOCUMENT_POSITION_FOLLOWING) && !!(field.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING),
      pressable: hit(prev) && hit(next),
    }
  })
  check('a round arrow at each side of the screen, at its middle, 44 across: "Previous background" and "Next background", after the field in the page', !!arrows && arrows.buttons && arrows.names.join('|') === 'Previous background|Next background' && arrows.size.join() === '44,44,44' && arrows.round === '50%' && arrows.left === 20 && arrows.right === 20 && arrows.mid && arrows.after && arrows.pressable, JSON.stringify(arrows))
  const from = await keyOf(p)
  await p.locator('.reel-round.next').click()
  const went = await until(p, '^wall:', 2500)
  const next1 = await keyOf(p)
  check('the next arrow goes to the picture after the sky, at once', went && next1 !== from && next1.startsWith('wall:'), `${from} then ${next1}`)
  const onItsOwn = await until(p, `^(?!${next1.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}$)`, 6000)
  const next2 = await keyOf(p)
  check('and it goes on by itself from there', onItsOwn && next2 !== next1, `${next1} then ${next2}`)
  await p.locator('.reel-round.prev').click()
  await p.locator('.reel-round.prev').click()
  const backAgain = await until(p, '^sky:', 4000)
  check('the previous arrow, pressed twice, is back on the sky, which plays again', backAgain && (await keyOf(p)) === from && (await playing(p)), `${await keyOf(p)}`)

  // ---- The next visit
  list.length = 0
  await p.reload({ waitUntil: 'load' })
  await p.waitForSelector('.lock', { timeout: 20000 })
  await playing(p)
  s = await reel(p)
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

  // (the screen's own: what the desk does once someone is in is other checks' business. A fetch dropped because its
  // slide was passed by is no fault)
  const errors = A.realErrors(t.errors).filter((e) => !/requestfailed: .*\/(lock|wallpapers)\//.test(e))
  check('no errors on the page while the screen is up, through its turns, the arrows and a second visit', errors.length === 0 && missing.length === 0, errors.concat(missing).slice(0, 3).join(' | '))

  // ---- Once someone is in: stopped, let go, and nothing more fetched
  await p.locator('.lock__field input[type=email]').fill('invited@example.com')
  await p.keyboard.press('Enter')
  await p.waitForSelector('.lock__code', { timeout: 8000 })
  await p.waitForTimeout(350)
  await p.keyboard.type('123456')
  await p.waitForSelector('.lock[data-out]', { timeout: 15000 })
  await p.waitForTimeout(150)
  const lifting = await p.evaluate(() => [...document.querySelectorAll('.reel video')].map((v) => ({ paused: v.paused })))
  check('as the screen lifts, whatever was playing is stopped', lifting.every((v) => v.paused), JSON.stringify(lifting))
  await p.waitForSelector('.lock', { state: 'detached', timeout: 15000 })
  const after = clips(list).length
  await p.waitForTimeout(2500)
  const left = await p.evaluate(() => document.querySelectorAll('video[src*="/lock/"], video source[src*="/lock/"]').length)
  check('once the screen is gone, no video of it is left and no more of one is fetched', left === 0 && clips(list).length === after && (await p.locator('.reel__slide').count()) === 0, `${left} left; ${clips(list).slice(after).join(', ')}`)
  await t.ctx.close()

  // ---- A small, upright screen: the 720 files, and no picture with words on it
  const small = await A.open(browser, { device: 'se1', base: SKIES, goto: false })
  list = asked(small.page)
  await small.page.goto(SKIES + '?reel=600', { waitUntil: 'load', timeout: 90000 })
  await small.page.waitForSelector('.lock', { timeout: 20000 })
  await playing(small.page)
  const videos = clips(list)
  check('a small screen is given the 720 files', videos.length > 0 && videos.every((f) => /-720\./.test(f)), videos.join(', '))
  const narrow = await small.page.evaluate(() => {
    const prev = document.querySelector('.reel-round.prev')?.getBoundingClientRect()
    const next = document.querySelector('.reel-round.next')?.getBoundingClientRect()
    const who = document.querySelector('.lock__who')?.getBoundingClientRect()
    const clock = document.querySelector('.lock__clock')?.getBoundingClientRect()
    if (!prev || !next || !who) return null
    const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top
    return { in: prev.left >= 0 && next.right <= window.innerWidth, clear: apart(prev, who) && apart(next, who) && (!clock || clock.height === 0 || (apart(prev, clock) && apart(next, clock))), size: Math.round(prev.width) }
  })
  check('its arrows are on the screen and clear of the clock and of the picture, name and field', !!narrow && narrow.in && narrow.clear, JSON.stringify(narrow))
  await small.ctx.close()

  // ---- Motion turned down: stills, no video, and nothing moves but by the arrows. And which pictures there are
  const still = await A.open(browser, { device: 'desktop', base: SKIES, goto: false, reducedMotion: true })
  list = asked(still.page)
  await still.page.goto(SKIES + '?reel=1', { waitUntil: 'load', timeout: 90000 })
  await still.page.waitForSelector('.lock', { timeout: 20000 })
  await still.page.waitForTimeout(3500)
  s = await reel(still.page)
  check('where motion is turned down, there is the first frame and no video, none is fetched, and it stays where it is', s.posterShown && s.videos === 0 && s.kind === 'sky' && clips(list).length === 0, `${clips(list).join(', ')}; ${s.videos} videos; ${s.key}`)
  const all = await round(still.page)
  const skyAt = all.keys.map((key, i) => (key.startsWith('sky:') ? i : -1)).filter((i) => i >= 0)
  check('the arrows still turn it, and go round: as many presses as there are slides is back at the start, with no slide twice', all.count > 6 && all.back === all.keys[0] && new Set(all.keys).size === all.count, `${all.count}: ${all.keys.slice(0, 9).join(', ')}`)
  check('a sky, three pictures, the other sky, three pictures, and so on round', skyAt.length >= 2 && skyAt.every((at, i) => at === i * 4) && all.keys[0].startsWith('sky:test-') && all.keys[4].startsWith('sky:test-') && all.keys[4].split(':')[1] !== all.keys[0].split(':')[1], skyAt.join(','))
  const walls = all.keys.filter((key) => key.startsWith('wall:')).map((key) => key.slice(5))
  check('the pictures are Wallpapers\': quotes, the vault, tech history and the colorways, one of each in turn', ['founders-and-quotes/steve-jobs', 'shrug-vault/the-imac-desk', 'tech-history/the-phone', 'indigo'].every((key) => walls.includes(key)) && new Set(walls.slice(0, 4).map((key) => key.split('/')[0])).size === 4, walls.slice(0, 8).join(', '))
  check('no company\'s wallpaper is among them, and none too small to fill a screen', !walls.some((key) => key.startsWith('company-wallpapers/')) && !walls.includes('tech-history/grumpy-cat') && !walls.includes('tech-history/the-black-hole'), walls.filter((key) => key.startsWith('company') || key.startsWith('tech-history')).join(', '))
  // Every picture is one white can be read on where the words stand, the clock at the head and the name and the field at
  // the foot: a pale one (the Ali book's spread) is darker there, by as much as it needs, and the rest have nothing over
  // them but the shade above. The third of black that shade is held to is what every slide has; a pale picture has more,
  // since white on it at a third could not be read (Dom's list, 24 Dec), and only behind the words. Measured on the
  // screen itself, with the words taken off it
  const lit = []
  for (const key of all.keys) {
    if (key.startsWith('wall:')) {
      await still.page.waitForTimeout(500)
      await still.page.waitForFunction(() => { const front = document.querySelector('.reel__slide[data-front][data-lit]'); return !!front && [...front.querySelectorAll('img')].every((img) => img.complete) }, null, { timeout: 15000 }).catch(() => {})
      await still.page.evaluate(() => document.querySelectorAll('.lock > :not(.reel)').forEach((el) => (el.style.visibility = 'hidden')))
      const shot = (await still.page.screenshot({ type: 'jpeg', quality: 90 })).toString('base64')
      lit.push(await still.page.evaluate(async ([key, shot]) => {
        document.querySelectorAll('.lock > :not(.reel)').forEach((el) => (el.style.visibility = ''))
        const img = Object.assign(new Image(), { src: `data:image/jpeg;base64,${shot}` })
        await img.decode()
        const canvas = Object.assign(document.createElement('canvas'), { width: 144, height: 90 })
        const on = canvas.getContext('2d')
        on.drawImage(img, 0, 0, 144, 90)
        const light = (v) => (v <= 10.31 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)
        const contrast = (x, y, w, h) => { const { data } = on.getImageData(x, y, w, h); const all = []; for (let i = 0; i < data.length; i += 4) all.push(0.2126 * light(data[i]) + 0.7152 * light(data[i + 1]) + 0.0722 * light(data[i + 2])); const palest = all.sort((a, b) => b - a).slice(0, Math.ceil(all.length / 4)); return Math.round((1.05 / (palest.reduce((sum, one) => sum + one, 0) / palest.length + 0.05)) * 10) / 10 }
        const slide = document.querySelector('.reel__slide[data-front]')
        return { key: key.slice(5), head: contrast(44, 7, 56, 17), foot: contrast(52, 72, 40, 17), pale: slide.hasAttribute('data-pale'), shade: !!slide.querySelector('.reel__shade') }
      }, [key, shot]))
    }
    await still.page.locator('.reel-round.next').click()
  }
  const pale = lit.filter((one) => one.pale)
  check('white can be read on every picture of the reel, behind the clock and behind the name and the field (with the palest quarter of what is there, 2.4 to 1 at the least behind the clock, which is large, and 2.8 behind the small words at the foot; about 1.5 and 1.9 on the Ali book’s spread before)', lit.length === walls.length && lit.every((one) => one.head >= 2.4 && one.foot >= 2.8), JSON.stringify(lit.filter((one) => one.head < 2.4 || one.foot < 2.8)))
  check('a pale picture is darkened there for it, and only the few that are pale: the rest are as they were', pale.some((one) => one.key === 'shrug-vault/ali-book-spread') && pale.length <= 6 && lit.every((one) => one.pale === one.shade), JSON.stringify({ pale, next: lit.filter((one) => !one.pale).sort((a, b) => Math.min(a.head, a.foot) - Math.min(b.head, b.foot)).slice(0, 3) }))
  await still.page.locator('.reel-round.prev').click()
  const last = await keyOf(still.page)
  check('from the first, the previous arrow goes round to the last', last === all.keys[all.count - 1], `${last}`)
  await still.page.reload({ waitUntil: 'load' })
  await still.page.waitForSelector('.lock', { timeout: 20000 })
  await still.page.waitForTimeout(800)
  const again = await reel(still.page)
  check('and each visit still begins on the next sky', !!s.poster && !!again.poster && idOf(again.poster) !== idOf(s.poster), `${s.poster} then ${again.poster}`)
  await still.ctx.close()

  // (an upright screen cuts the sides off a picture, and the words on it with them: those are left out there)
  const tall = await A.open(browser, { device: 'iphone', base: SKIES, goto: false, reducedMotion: true })
  await tall.page.goto(SKIES, { waitUntil: 'load', timeout: 90000 })
  await tall.page.waitForSelector('.lock', { timeout: 20000 })
  await tall.page.waitForTimeout(600)
  const upright = (await round(tall.page)).keys.filter((key) => key.startsWith('wall:')).map((key) => key.slice(5))
  check('on an upright screen no picture with words printed on it is shown, and the rest are', upright.length > 6 && !upright.includes('founders-and-quotes/steve-jobs') && upright.includes('founders-and-quotes/x-com-paypal') && upright.includes('indigo'), upright.slice(0, 6).join(', '))
  await tall.ctx.close()

  // ---- The dataroom as it is built: Dom's five skies (8 Dec), the first visit on the first of them
  const FIVE = ['golden-gate', 'sky-ann0060', 'sky-gl-g010', 'sky-h004', 'sky-lw-l001']
  const plain = await A.open(browser, { device: 'desktop', base: PLAIN, goto: false })
  list = asked(plain.page)
  await plain.page.goto(PLAIN, { waitUntil: 'load', timeout: 90000 })
  await plain.page.waitForSelector('.lock', { timeout: 20000 })
  await playing(plain.page, 30000)
  s = await reel(plain.page)
  const lock = list.filter((f) => !f.startsWith('/'))
  check('the dataroom as it is built has a sky of Dom’s five, and not the screen saver’s: its first frame is asked for before its video, and the video is playing, the 1080 WebM on a desk’s screen', s.there && !s.saver && FIVE.includes(idOf(s.poster ?? '')) && s.playing && s.src === `${idOf(s.poster ?? '')}-1080.webm` && lock.indexOf(`${idOf(s.poster)}.jpg`) >= 0 && lock.indexOf(`${idOf(s.poster)}.jpg`) < lock.indexOf(s.src), `${JSON.stringify({ poster: s.poster, src: s.src, playing: s.playing })}; ${lock.join(', ')}`)
  check('only that sky’s files have been asked for, and the one picture that follows it: the other clips wait their turn', lock.every((f) => f.startsWith(idOf(s.poster ?? 'x'))) && clips(list).length <= 2 && list.filter((f) => f.startsWith('/')).length === 1, list.join(', '))
  const built = await round(plain.page)
  const builtSkies = built.keys.filter((key) => key.startsWith('sky:'))
  check('all five skies are in its reel, each with three pictures after it, and every sky comes again before the pictures run out', FIVE.every((id) => builtSkies.includes(`sky:${id}:0`)) && built.keys.every((key, i) => key.startsWith('sky:') === (i % 4 === 0)) && built.count > 20, `${built.count}: ${builtSkies.join(', ')}`)
  await plain.ctx.close()

  await browser.close()
  console.log(failed ? `\n${failed} failed` : '\nall passed')
  process.exit(failed ? 1 : 0)
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
