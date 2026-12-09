// The group chat in Messages beside Testimonials (src/data/rooms.ts): Drops.
// It is written as a script, tools/rooms/drops.json: its lines in the order they are read.
//
//   node tools/rooms.mjs [cache-dir]
//
// (There were two more, Creator Brands and Portfolio, until Dom's note of 1 Dec: what they held were posts and
// not texts, and it is in the Hall of Fame now. Their scripts are still beside this one, tools/rooms/creators.json
// and tools/rooms/portfolio.json, written as below, and are read by tools/modretro-tweets.mjs, which makes the
// Hall of Fame's posts of them. This tool passes them by: CHATS, below, is the conversations it makes. To make
// another conversation of a script, name it there and in src/data/rooms.ts.)
//
// A line of a script is one of
//   { "post": "<a post's address or number on X>", "about": "Varda" }
//       what someone posted, read from the feed X publishes for embedding posts on other sites
//       (cdn.syndication.twimg.com: no account, no key): who said it, their picture, the words, the
//       photographs and videos, and the post it answers or quotes, which is shown over it as Messages shows
//       the message a reply is to. "re": false leaves that out; "name" names the sender as a contact would be
//       named where their name on X is not a name ("delian"). "as": "link" has it shown as Messages shows a
//       link that is sent: a card with who posted it and its first words, that leads to the post on X (Dom,
//       4 Dec, of the post a conversation is about: "the embedded preview of the Tweet"). Its words are kept
//       whole all the same: what answers it quotes them.
//   { "by": "Garry Tan", "face": "drops/a-garrytan.jpg", "text": "LOL THANKS @SHRUGCAP", "shots": [...] }
//       a message typed in here: one Shrug kept as a screenshot (shrug.vc/drops), or one on a wall of its own
//       (eightsleep.vip/love). "face" and a shot's "src" are files under public/rooms, or an address to copy
//       one from. "re": { "by", "face", "text" } is the message it answers.
//   { "me": true, "text": "…" }      Shrug's own: blue, on the right
//   { "part": "Demo Day Socks", "when": "August 2019" }      a heading over the lines that follow
// and the tool writes src/data/rooms/<id>.json (everyone in the chat once, and its lines) with each
// person's picture and each photograph under public/rooms. A video is not copied: it is played from X's own
// address. It needs the network for the posts it has not read before; the build does not run it. A cache
// directory, if given, keeps what was read from X so that a second run asks for nothing twice.
//
// A long post. The feed gives a long post (X's "note") only as far as its first 280 letters or so. The whole of
// one is kept in tools/rooms/whole.json, by the post's number: who wrote it, its words, and where in them a
// name is called out or a link stands ("marks": { "at": [from, to], "name" } or { "at", "to", "shown" }). The
// words there are as api.fxtwitter.com/status/<number> answered (its tweet.raw_text), copied and not retyped;
// this tool takes a post's whole words only where they begin as the feed's own do and are by the same account,
// and stops if they do not. A long post with nothing kept there is cut at its last whole sentence, and says
// that there is more (" …").
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cache = process.argv[2]
const scripts = join(root, 'tools', 'rooms')
const pictures = join(root, 'public', 'rooms')
mkdirSync(pictures, { recursive: true })

const AGENT = 'Mozilla/5.0 (compatible; site-build)'
const get = (url) => execFileSync('curl', ['-sS', '-f', '-m', '40', '-A', AGENT, url], { maxBuffer: 64e6 })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

/** The feed asks for a token made from the post's number, as X's own embed makes it. */
const token = (id) => ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '')

async function read(id) {
  const kept = cache && join(cache, `${id}.json`)
  if (kept && existsSync(kept)) return JSON.parse(readFileSync(kept, 'utf8'))
  const body = get(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${token(id)}`).toString('utf8')
  if (kept) writeFileSync(kept, body)
  await wait(1000)
  return JSON.parse(body)
}

/** A picture, fetched once: its address as the site asks for it. One that is already a file under public/rooms is left as it is. */
function picture(name, from) {
  const file = join(pictures, name)
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, get(from))
  }
  return `/rooms/${name}`
}

/** How big a picture is, read from the file itself (WebP, JPEG or PNG). */
function sizeOf(file) {
  const out = execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1])\nprint(im.width, im.height)', file]).toString().trim().split(' ')
  return { w: Number(out[0]), h: Number(out[1]) }
}

const plain = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

/** A name as a contact has it: what the account calls itself, without the emoji and the asides after it. */
const named = (name) =>
  name
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️]/gu, '')
    .replace(/\s*(\/\/|\|).*$/, '')
    .replace(/,\s*EA$/, '')
    .replace(/\s+e\/acc$/i, '')
    .replace(/\s+/g, ' ')
    .trim()

/** Runs of typed words: a name that is called out (@someone) is kept apart, as Messages sets one in bold. */
function typed(text) {
  const runs = []
  let last = 0
  for (const m of text.matchAll(/(^|[^\w@/.])(@\w{1,15})\b/g)) {
    const at = m.index + m[1].length
    if (at > last) runs.push({ t: text.slice(last, at) })
    runs.push({ t: m[2], m: true })
    last = at + m[2].length
  }
  if (last < text.length) runs.push({ t: text.slice(last) })
  return runs
}

/** The whole of each long post that has been kept (tools/rooms/whole.json: see the head of this file). */
const WHOLE = existsSync(join(scripts, 'whole.json')) ? JSON.parse(readFileSync(join(scripts, 'whole.json'), 'utf8')) : {}

/** A post with its whole words, where the feed gave only the first of them and the rest has been kept. */
function entire(post) {
  const kept = WHOLE[post.id_str]
  if (!kept) return post
  // (the feed's words, without the names an answer is addressed to, as far as they are sure to go)
  const begins = plain(post.text ?? '')
    .replace(/^(@\w+\s+)+/, '')
    .slice(0, 200)
  const by = post.user?.screen_name
  if ((by && by.toLowerCase() !== kept.by.toLowerCase()) || begins.length < 100 || !kept.text.startsWith(begins)) throw new Error(`whole.json: what is kept for ${post.id_str} is not how that post begins`)
  const marks = kept.marks ?? []
  return {
    ...post,
    text: kept.text,
    // (the kept words have no names before them and nothing after them: only what is marked in them)
    in_reply_to_screen_name: undefined,
    note_tweet: undefined,
    entities: {
      user_mentions: marks.filter((m) => m.name).map((m) => ({ indices: m.at, screen_name: m.name })),
      urls: marks.filter((m) => m.to).map((m) => ({ indices: m.at, display_url: m.shown, expanded_url: m.to })),
    },
  }
}

/** What a post says, as runs: plain words, a name called out, or words that lead to a page. */
function words(given, drop = []) {
  const post = entire(given)
  const chars = Array.from(post.text ?? '')
  const e = post.entities ?? {}
  // (where the words begin and end is worked out from what is in them, and not from the feed's own account of
  //  it, which is out by a few letters after an emoji and in a post that is quoted: an answer begins after
  //  the names it is addressed to, and the address of a picture or of the post it quotes is taken out below)
  let from = 0
  if (post.in_reply_to_screen_name)
    for (const m of [...(e.user_mentions ?? [])].sort((a, b) => a.indices[0] - b.indices[0])) {
      if (chars.slice(from, m.indices[0]).join('').trim()) break
      from = m.indices[1]
    }
  const to = chars.length
  const marks = [
    ...(e.user_mentions ?? []).map((m) => ({ at: m.indices, t: `@${m.screen_name}`, m: true })),
    ...(e.urls ?? []).map((u) => (drop.some((gone) => u.expanded_url.includes(gone)) ? { at: u.indices, t: '' } : { at: u.indices, t: u.display_url, to: u.expanded_url.replace(/^http:\/\/x\.com/, 'https://x.com') })),
    ...(e.media ?? []).map((m) => ({ at: m.indices, t: '' })),
  ]
    .filter((m) => m.at[0] >= from && m.at[1] <= to)
    .sort((a, b) => a.at[0] - b.at[0])
  const runs = []
  const say = (t, mark) => {
    if (!t) return
    const lastRun = runs[runs.length - 1]
    if (!mark && lastRun && !lastRun.to && !lastRun.m) lastRun.t += t
    else runs.push(mark?.to ? { t, to: mark.to } : mark?.m ? { t, m: true } : { t })
  }
  let at = from
  for (const mark of marks) {
    say(plain(chars.slice(at, mark.at[0]).join('')))
    say(mark.t, mark)
    at = mark.at[1]
  }
  say(plain(chars.slice(at, to).join('')))
  // (a post that opens ". @someone" does so only to be seen by everyone on X: a message has no need of it)
  if (runs.length > 1 && !runs[0].to && !runs[0].m && /^\.\s*$/.test(runs[0].t)) runs.shift()
  // (two spaces after a full stop are how it was typed, and no more than one is shown)
  for (const run of runs) if (!run.to && !run.m) run.t = run.t.replace(/[ \t]{2,}/g, ' ')
  const first = runs[0]
  const end = runs[runs.length - 1]
  if (first && !first.to && !first.m) first.t = first.t.replace(/^\s+/, '')
  if (end && !end.to && !end.m) end.t = end.t.replace(/\s+$/, '')
  // (a long post is given by the feed only as far as its first few lines: it is kept to its last whole
  //  sentence, and says that there is more)
  if (post.note_tweet && end && !end.to && !end.m) {
    const whole = end.t.match(/^[\s\S]*[.!?…)"”](?=\s|$)/)?.[0]
    if (whole && whole.length < end.t.length) end.t = `${whole.replace(/\s+$/, '')} …`
    else if (!/[.!?…]$/.test(end.t)) end.t = `${end.t}…`
  }
  return runs.filter((run) => run.t)
}

const said = (runs) => runs.map((run) => run.t).join('')

/** A post's photographs and videos, at the size a conversation shows them. */
function shots(post) {
  return (post.mediaDetails ?? []).slice(0, 4).map((m) => {
    const key = m.media_url_https
      .split('/')
      .pop()
      .replace(/\.\w+$/, '')
    const base = m.media_url_https.replace(/\.\w+$/, '')
    const src = picture(`m-${key}.webp`, `${base}?format=webp&name=small`)
    const { w, h } = sizeOf(join(pictures, `m-${key}.webp`))
    if (m.type === 'photo') return { src, w, h, ...(m.ext_alt_text ? { alt: m.ext_alt_text } : null) }
    const files = (m.video_info?.variants ?? []).filter((v) => v.content_type === 'video/mp4').sort((a, b) => (a.bitrate ?? 0) - (b.bitrate ?? 0))
    const file = [...files].reverse().find((v) => (v.bitrate ?? 0) <= 2_600_000) ?? files[0]
    return { src, w, h, video: file?.url, ...(m.type === 'animated_gif' ? { loops: true } : null), ...(m.video_info?.duration_millis ? { seconds: Math.round(m.video_info.duration_millis / 1000) } : null) }
  })
}

/** The scripts that are conversations in Messages. (The others in the folder are the Hall of Fame's: see above.) */
const CHATS = ['drops', 'intelligence']

for (const file of readdirSync(scripts)
  .filter((name) => name.endsWith('.json') && CHATS.includes(name.replace(/\.json$/, '')))
  .sort()) {
  const id = file.replace(/\.json$/, '')
  const script = JSON.parse(readFileSync(join(scripts, file), 'utf8'))
  const names = script.names ?? {}
  /** Everyone in the chat, once each, in the order they first speak or are answered. */
  const people = []
  const person = (name, face) => {
    let at = people.findIndex((one) => one.name === name)
    if (at < 0) at = people.push({ name }) - 1
    if (face && !people[at].picture) people[at].picture = face
    return at
  }
  const poster = (user) => person(names[user.screen_name.toLowerCase()] ?? named(user.name), picture(`a-${user.id_str}.jpg`, user.profile_image_url_https.replace(/_normal(\.\w+)$/, '_x96$1')))
  /** A file under public/rooms, or an address one is copied from (kept under the name given after the bar: "a-x.jpg|https://…"). */
  const kept = (face) => {
    if (!face) return undefined
    if (!face.includes('|')) {
      if (!existsSync(join(pictures, face))) throw new Error(`${file}: no such picture, public/rooms/${face}`)
      return `/rooms/${face}`
    }
    const [name, from] = face.split('|')
    return picture(name, from)
  }

  const lines = []
  /** Which line each post became: an answer to a post that is itself in the chat is tied to that line. */
  const where = new Map()
  let heading = null
  for (const entry of script.lines) {
    if (entry.part) {
      heading = { part: entry.part, ...(entry.when ? { when: entry.when } : null) }
      continue
    }
    const line = { by: -1 }
    if (entry.post) {
      const number = String(entry.post).match(/(\d{6,})\s*$/)?.[1]
      if (!number) throw new Error(`${file}: not a post: ${entry.post}`)
      const post = await read(number)
      if (post.__typename !== 'Tweet') {
        console.warn(`${id}: left out (X says ${post.__typename ?? 'nothing'}): ${entry.post}`)
        continue
      }
      const quoted = post.quoted_tweet
      const drop = [...(quoted ? [`/status/${quoted.id_str}`] : []), '/i/article/']
      line.by = entry.me ? -1 : poster(post.user)
      const runs = words(post, drop)
      if (runs.length) line.text = runs
      const seen = shots(post)
      if (seen.length) line.shots = seen
      // (what it answers: the post it replies to, or the one it quotes)
      const before = entry.re === false ? null : (post.parent ?? quoted ?? null)
      if (before) {
        const at = where.get(before.id_str)
        const text = said(words(before, ['/i/article/', ...(before.quoted_tweet ? [`/status/${before.quoted_tweet.id_str}`] : [])]))
        // (where it is not in the chat itself, its words are kept here, with the first of its pictures)
        const seenBefore = before.mediaDetails?.[0]
        const shot = seenBefore
          ? picture(
              `m-${seenBefore.media_url_https
                .split('/')
                .pop()
                .replace(/\.\w+$/, '')}.webp`,
              `${seenBefore.media_url_https.replace(/\.\w+$/, '')}?format=webp&name=small`,
            )
          : undefined
        if (at !== undefined) line.re = { line: at }
        else if (text) line.re = { by: poster(before.user), text, ...(shot ? { shot } : null) }
      }
      where.set(post.id_str, lines.length)
      line.from = `https://x.com/${post.user.screen_name}/status/${post.id_str}`
      if (entry.as === 'link') line.link = true
      // (the picture at the head of such a card, where the post is given one: Dom, 9 Dec, "Add the final image into the
      // Sarah embed"; a path under public/)
      if (entry.photo) line.photo = String(entry.photo)
      else if (entry.as) throw new Error(`${file}: a post is shown "as" a link or as itself: ${JSON.stringify(entry)}`)
    } else {
      line.by = entry.me ? -1 : person(entry.by, kept(entry.face))
      if (entry.text) line.text = typed(entry.text)
      if (entry.shots?.length)
        line.shots = entry.shots.map((shot) => {
          const src = kept(shot.src)
          return { src, ...sizeOf(join(root, 'public', src)), ...(shot.alt ? { alt: shot.alt } : null) }
        })
      if (entry.re) {
        // (an answer to a message that is itself in the chat is tied to that line)
        const by = entry.re.me ? -1 : person(entry.re.by, kept(entry.re.face))
        const at = lines.findIndex((one) => one.by === by && said(one.text ?? []) === entry.re.text)
        line.re = at >= 0 ? { line: at } : { by, text: entry.re.text }
      }
      if (entry.from) line.from = entry.from
    }
    if (!line.text && !line.shots) throw new Error(`${file}: a line with nothing in it: ${JSON.stringify(entry)}`)
    if (entry.about) line.about = entry.about
    if (heading) Object.assign(line, heading)
    heading = null
    lines.push(line)
  }
  mkdirSync(join(root, 'src', 'data', 'rooms'), { recursive: true })
  writeFileSync(join(root, 'src', 'data', 'rooms', `${id}.json`), `${JSON.stringify({ people, lines }, null, 1)}\n`)
  console.log(`${id}: ${lines.length} lines from ${people.length} people, ${lines.filter((l) => l.shots).length} with pictures, ${lines.filter((l) => l.re).length} answers`)
}
