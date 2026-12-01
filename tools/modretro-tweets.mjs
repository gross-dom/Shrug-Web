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

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cache = process.argv[2]
const hall = process.argv[3] === 'halloffame'
const folder = hall ? 'hall' : 'modretro'
const pictures = join(root, 'public', folder)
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

/** A picture, fetched once: the file's name under public/modretro, as the window asks for it. */
function picture(name, url) {
  const file = join(pictures, name)
  if (!existsSync(file)) writeFileSync(file, get(url))
  return `/${folder}/${name}`
}

const plain = (text) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

/** Where an answer's own words begin: after the names it is addressed to. */
function begins(post) {
  const chars = Array.from(post.text ?? '')
  let from = 0
  if (post.in_reply_to_screen_name)
    for (const m of [...(post.entities?.user_mentions ?? [])].sort((a, b) => a.indices[0] - b.indices[0])) {
      if (chars.slice(from, m.indices[0]).join('').trim()) break
      from = m.indices[1]
    }
  return from
}

/** What a post says, as runs of words: plain, or leading somewhere (a person, a tag, a page). */
function words(post, drop = []) {
  const chars = Array.from(post.text ?? '')
  const e = post.entities ?? {}
  // (where the words begin and end is worked out from what is in them, and not from the feed's own account of
  //  it, which is out by a few letters after an emoji and in a post that is quoted: an answer begins after
  //  the names it is addressed to, and the address of a picture or of the post it quotes is taken out below)
  const from = begins(post)
  const to = chars.length
  const marks = [
    ...(e.user_mentions ?? []).map((m) => ({ at: m.indices, t: `@${m.screen_name}`, to: `https://x.com/${m.screen_name}` })),
    ...(e.hashtags ?? []).map((h) => ({ at: h.indices, t: `#${h.text}`, to: `https://x.com/hashtag/${encodeURIComponent(h.text)}` })),
    ...(e.symbols ?? []).map((s) => ({ at: s.indices, t: `$${s.text}`, to: `https://x.com/search?q=${encodeURIComponent(`$${s.text}`)}` })),
    ...(e.urls ?? []).map((u) => (drop.some((gone) => u.expanded_url.includes(gone)) ? { at: u.indices, t: '' } : { at: u.indices, t: u.display_url, to: u.expanded_url.replace(/^http:\/\/x\.com/, 'https://x.com') })),
    ...(e.media ?? []).map((m) => ({ at: m.indices, t: '' })),
  ]
    .filter((m) => m.at[0] >= from && m.at[1] <= to)
    .sort((a, b) => a.at[0] - b.at[0])
  const runs = []
  const say = (t, link) => {
    if (!t) return
    const last = runs[runs.length - 1]
    if (!link && last && !last.to) last.t += t
    else runs.push(link ? { t, to: link } : { t })
  }
  let at = from
  for (const mark of marks) {
    say(plain(chars.slice(at, mark.at[0]).join('')))
    say(mark.t, mark.to)
    at = mark.at[1]
  }
  say(plain(chars.slice(at, to).join('')))
  // (no space left hanging where a link was taken out of the end)
  if (runs.length && !runs[runs.length - 1].to) runs[runs.length - 1].t = runs[runs.length - 1].t.replace(/\s+$/, '')
  if (runs.length && !runs[0].to) runs[0].t = runs[0].t.replace(/^\s+/, '')
  return runs.filter((run) => run.t)
}

function person(user) {
  const badge = user.verified_type === 'Business' ? 'gold' : user.verified_type === 'Government' ? 'grey' : user.is_blue_verified || user.verified ? 'blue' : undefined
  return {
    name: user.name,
    handle: user.screen_name,
    picture: picture(`a-${user.id_str}.jpg`, user.profile_image_url_https.replace(/_normal(\.\w+)$/, '_x96$1')),
    ...(badge ? { badge } : null),
    ...(user.profile_image_shape === 'Square' ? { square: true } : null),
  }
}

/** A post's pictures and videos. One alone is kept large; several are kept at the size a grid shows them. */
function media(post) {
  const all = post.mediaDetails ?? []
  return all.map((m) => {
    const key = m.media_url_https
      .split('/')
      .pop()
      .replace(/\.\w+$/, '')
    const base = m.media_url_https.replace(/\.\w+$/, '')
    const size = all.length === 1 && m.type === 'photo' ? 'medium' : 'small'
    const still = picture(`m-${key}-${size}.webp`, `${base}?format=webp&name=${size}`)
    const shape = { w: m.original_info?.width ?? 16, h: m.original_info?.height ?? 9 }
    if (m.type === 'photo') return { kind: 'photo', src: still, ...shape, ...(m.ext_alt_text ? { alt: m.ext_alt_text } : null) }
    // (a video: the file that plays anywhere, as sharp as 720 lines and no sharper)
    const files = (m.video_info?.variants ?? []).filter((v) => v.content_type === 'video/mp4').sort((a, b) => (a.bitrate ?? 0) - (b.bitrate ?? 0))
    const file = [...files].reverse().find((v) => (v.bitrate ?? 0) <= 2_600_000) ?? files[0]
    const [aw, ah] = m.video_info?.aspect_ratio ?? [shape.w, shape.h]
    return { kind: m.type === 'animated_gif' ? 'gif' : 'video', src: still, w: aw, h: ah, video: file?.url, ...(m.video_info?.duration_millis ? { seconds: Math.round(m.video_info.duration_millis / 1000) } : null) }
  })
}

function shaped(post, { whole }) {
  const by = person(post.user)
  const url = `https://x.com/${post.user.screen_name}/status/${post.id_str}`
  const quoted = post.quoted_tweet
  const article = post.article
  const drop = [...(quoted ? [`/status/${quoted.id_str}`] : []), ...(article ? ['/i/article/'] : [])]
  // (who a reply answers: the people named before what it says)
  const from = begins(post)
  const replyTo = post.in_reply_to_screen_name ? [...new Set([post.in_reply_to_screen_name, ...(post.entities?.user_mentions ?? []).filter((m) => m.indices[1] <= from).map((m) => m.screen_name)])] : undefined
  const out = {
    id: post.id_str,
    url,
    at: post.created_at,
    by,
    text: words(post, drop),
    ...(post.note_tweet ? { more: true } : null),
    ...(replyTo ? { replyTo } : null),
    media: media(post),
  }
  if (article) {
    const cover = article.cover_media?.media_info
    out.article = {
      title: article.title,
      preview: (article.preview_text ?? '').split('\n')[0],
      ...(cover?.original_img_url
        ? {
            cover: picture(
              `m-${cover.original_img_url
                .split('/')
                .pop()
                .replace(/\.\w+$/, '')}-medium.webp`,
              `${cover.original_img_url.replace(/\.\w+$/, '')}?format=webp&name=medium`,
            ),
            w: cover.original_img_width,
            h: cover.original_img_height,
          }
        : null),
    }
  }
  if (whole) {
    if (quoted) out.quoted = shaped(quoted, { whole: false })
    if (post.parent) out.above = shaped(post.parent, { whole: false })
    out.likes = post.favorite_count ?? 0
    out.replies = post.conversation_count ?? 0
  }
  return out
}

/** A post's number, from its link. */
function numberOf(link) {
  const id = link.match(/status\/(\d+)/)?.[1]
  if (!id) throw new Error(`not a post: ${link}`)
  return id
}

/** A post by its link, set out for the window; null, and said, where X no longer has it. */
async function fetched(link) {
  const post = await read(numberOf(link))
  if (post.__typename !== 'Tweet') {
    console.warn(`left out (X says ${post.__typename ?? 'nothing'}): ${link}`)
    return null
  }
  return shaped(post, { whole: true })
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
