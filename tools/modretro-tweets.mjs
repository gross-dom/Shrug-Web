// The ModRetro window's posts (src/apps/ModRetro.tsx): what people have said about a ModRetro on X, saved by
// Shrug as a list of links (tools/modretro-tweets.txt, one to a line, in the order they are shown).
//
//   node tools/modretro-tweets.mjs [cache-dir]
//   node tools/modretro-tweets.mjs [cache-dir] halloffame
//
// The second reads two other lists the same way, for the Hall of Fame window (src/apps/HallOfFame.tsx). They
// were two group chats in Messages until Dom's note of 1 Dec ("Portfolio (in messages) should replace it,
// using actual tweets and content from the 'Creator Products' group chat to fill"): posts are not texts, so
// they are the Hall of Fame's now, and these two files are its sources.
//   tools/rooms/portfolio.json   the posts about the companies Shrug has backed, each with the company it is
//                                about. Written to src/data/halloffame.json, each post with its company
//                                (`about`), its pictures to public/hall.
//   tools/rooms/creators.json    what was said of the brands Shrug has backed creators in. A line with "post"
//                                is a post on X, read as every other is. A line with "by" and "text" has no
//                                post behind it: words Shrug kept as a screenshot (shrug.vc/drops) or that are
//                                on a wall of their own (eightsleep.vip/love). It is written as it was given
//                                (who, the words, the pictures, what it answers, the page it is from) and
//                                nothing is added to it: no handle, no day, no numbers. Its pictures are
//                                files under public/rooms, or an address one is copied from the first time
//                                ("creators/a-x.jpg|https://…"). Written to src/data/halloffame-brands.json,
//                                in the list's own order.
//
// For each link this reads the post as X publishes it for embedding on other sites (the same public feed its
// own embedded posts read, cdn.syndication.twimg.com: no account, no key), and writes
//   src/data/modretro.json   every post, set out for the window: who said it, when, what it says with its
//                            links marked, its pictures and videos, a post it quotes or answers, and how many
//                            liked and answered it at the time this was run
//   public/modretro/         each person's picture, each photograph and each video's still, at the sizes the
//                            window shows them
// A video is not copied: the window plays it from X's own address. Run it again when the list changes, or to
// bring the numbers up to date. It needs the network; the build does not run it. A cache directory, if given,
// keeps what was read from X so that a second run asks for nothing twice.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
// (a file in TypeScript, which Node reads as it is from 22.18)
import { AGENT, feedOf, insideOf, postOf } from '../store/shared/tweet.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cache = process.argv[2]
const hall = process.argv[3] === 'halloffame'
const folder = hall ? 'hall' : 'modretro'
const pictures = join(root, 'public', folder)
mkdirSync(pictures, { recursive: true })

const get = (url) => execFileSync('curl', ['-sS', '-f', '-m', '40', '-A', AGENT, url], { maxBuffer: 64e6 })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

async function read(id) {
  const kept = cache && join(cache, `${id}.json`)
  if (kept && existsSync(kept)) return JSON.parse(readFileSync(kept, 'utf8'))
  const body = get(feedOf(id)).toString('utf8')
  if (kept) writeFileSync(kept, body)
  await wait(1000)
  return JSON.parse(body)
}

/** A picture, fetched once: the file's name under public/modretro, as the window asks for it. */
function picture(name, url) {
  const file = join(pictures, name)
  if (!existsSync(file)) writeFileSync(file, get(url))
  return `/${folder}/${name}`
}

// (how a post is set out, its words, its people, its pictures and what it quotes, is store/shared/tweet.ts since
//  7 Dec, so that the server sets out a post the team adds in Settings the same way, its pictures left on X)

/** A post's number, from its link. */
function numberOf(link) {
  const id = link.match(/status\/(\d+)/)?.[1]
  if (!id) throw new Error(`not a post: ${link}`)
  return id
}

/** A post by its link, set out for the window; null, and said, where X no longer has it. */
async function fetched(link) {
  const raw = await read(numberOf(link))
  // (a long post inside it is read by itself too: only so does X say that its words were cut)
  const inside = []
  for (const id of insideOf(raw)) {
    try {
      inside.push(await read(id))
    } catch {
      console.warn(`not read by itself, so not known to be whole: ${id}, inside ${link}`)
    }
  }
  const post = postOf(raw, picture, inside)
  if (!post) console.warn(`left out (X says ${raw.__typename ?? 'nothing'}): ${link}`)
  return post
}

/** One of the Hall of Fame's two lists (tools/rooms/<name>.json): its lines, in their order. */
const listOf = (name) => JSON.parse(readFileSync(join(root, 'tools', 'rooms', `${name}.json`), 'utf8')).lines

/** The posts to read: their links, and for the Hall of Fame the company each is about. */
const listed = hall
  ? listOf('portfolio')
      .filter((line) => typeof line.post === 'string')
      .map((line) => ({ link: line.post, about: line.about ?? '' }))
  : readFileSync(join(root, 'tools', 'modretro-tweets.txt'), 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((link) => ({ link, about: '' }))
const posts = []
for (const { link, about } of listed) {
  if (posts.some((post) => post.id === numberOf(link))) continue
  const post = await fetched(link)
  if (post) posts.push(hall ? { ...post, about } : post)
}
writeFileSync(join(root, 'src', 'data', `${hall ? 'halloffame' : 'modretro'}.json`), `${JSON.stringify(posts, null, 1)}\n`)
console.log(`${posts.length} posts, ${posts.filter((p) => p.media.some((m) => m.video)).length} with a video`)

// ---- The brands' list, for the Hall of Fame: posts on X, and words that have no post behind them

if (hall) {
  const kept = join(root, 'public', 'rooms')
  /** A picture that was given with the words: a file under public/rooms, or an address it is copied from the first time ("creators/a-x.jpg|https://…"). */
  const given = (file) => {
    if (!file) return undefined
    const [name, from] = file.split('|')
    const at = join(kept, name)
    if (!existsSync(at)) {
      if (!from) throw new Error(`creators.json: no such picture, public/rooms/${name}`)
      mkdirSync(dirname(at), { recursive: true })
      writeFileSync(at, get(from))
    }
    return `/rooms/${name}`
  }
  /** How big a picture is, read from the file itself. */
  const sizeOf = (src) => {
    const out = execFileSync('python3', ['-I', '-c', 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1])\nprint(im.width, im.height)', join(root, 'public', src)])
      .toString()
      .trim()
      .split(' ')
    return { w: Number(out[0]), h: Number(out[1]) }
  }
  /** Words as they were typed, a name that is called out (@someone) kept apart: the window sets one in blue. */
  const typed = (text) => {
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
  const lines = listOf('creators')
  /** Each person's picture, where one of their own lines gives it: the one a line that answers them shows. */
  const faces = new Map()
  for (const line of lines) if (line.by && line.face && !faces.has(line.by)) faces.set(line.by, given(line.face))
  const who = (name) => ({ name, ...(faces.get(name) ? { picture: faces.get(name) } : null) })
  const brands = []
  for (const [n, line] of lines.entries()) {
    const about = line.about ?? ''
    if (typeof line.post === 'string') {
      if (brands.some((had) => had.id === numberOf(line.post))) continue
      const post = await fetched(line.post)
      if (post) brands.push({ ...post, about })
      continue
    }
    if (!line.by || !line.text) throw new Error(`creators.json: a line with neither a post nor words: ${JSON.stringify(line)}`)
    // (where it is from, as it was noted: the page, and after a comma which of Shrug's screenshots, which is Shrug's own note and is not kept)
    const page = String(line.from ?? '')
      .split(',')[0]
      .trim()
    if (!/^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/.test(page)) throw new Error(`creators.json: where is this from? ${JSON.stringify(line)}`)
    brands.push({
      said: `said-${n}`,
      about,
      by: who(line.by),
      text: typed(line.text),
      shots: (line.shots ?? []).map((shot) => {
        const src = given(shot.src)
        return { src, ...sizeOf(src), ...(shot.alt ? { alt: shot.alt } : null) }
      }),
      ...(line.re ? { re: { by: who(line.re.by), text: line.re.text } } : null),
      from: { name: page, url: `https://${page}` },
    })
  }
  writeFileSync(join(root, 'src', 'data', 'halloffame-brands.json'), `${JSON.stringify(brands, null, 1)}\n`)
  console.log(`the brands: ${brands.filter((one) => one.id).length} posts and ${brands.filter((one) => one.said).length} that have no post behind them`)
}
