// A post on X, as the Hall of Fame and ModRetro's posts set one out (the desk's src/data/modretro.ts says what
// each part is), made from what X publishes for embedding posts on other sites: the public feed its own
// embedded posts read, cdn.syndication.twimg.com, which needs no account and no key. Two things read it:
//
//   tools/modretro-tweets.mjs   at build time, by hand: every post in its lists, with each picture copied
//                               into the site (public/hall, public/modretro)
//   store/api/tweet.ts          on the server, one post at a time, for Settings' "+ Add Tweet…" in Hall of
//                               Fame (Dom, 7 Dec: "a +add tweet button that lets the user link to the tweet"):
//                               the pictures are left where X has them, as their https addresses
//
// The two set a post out the same way: this file. How a picture is kept is what each passes in (`picture`).
// And whatever a post is to be kept as in a saved list, `postIn` weighs it first: its shape, its sizes, and
// that every picture and video is on X's own https hosts. (Nothing is imported here, so that Node can run the
// tool on this file as it is.)

// ---- Which post a link is

/** A post's number from a link to it on x.com or twitter.com (www., mobile., or none), or a number by itself; or null. */
export function tweetIdOf(link: string): string | null {
  const said = String(link ?? '').trim()
  if (/^\d{1,25}$/.test(said)) return said
  let url: URL
  try {
    url = new URL(/^[a-z]+:\/\//i.test(said) ? said : `https://${said}`)
  } catch {
    return null
  }
  if (!/^https?:$/.test(url.protocol) || !/^(?:(?:www|mobile|m)\.)?(?:x|twitter)\.com$/i.test(url.hostname)) return null
  return /^\/(?:[A-Za-z0-9_]{1,15}|i(?:\/web)?)\/status(?:es)?\/(\d{1,25})(?:\/.*)?$/.exec(url.pathname)?.[1] ?? null
}

/** The feed asks for a token made from the post's number, as X's own embed makes it. */
export const tokenOf = (id: string) => ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, '')

/** Where the feed has a post. */
export const feedOf = (id: string) => `https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${tokenOf(id)}`

/** How whatever reads the feed says who it is: nobody in particular. */
export const AGENT = 'Mozilla/5.0 (compatible; site-build)'

// ---- A post, set out

export interface Run {
  t: string
  to?: string
}
export interface Poster {
  name: string
  handle: string
  picture: string
  badge?: 'blue' | 'gold' | 'grey'
  square?: boolean
}
export interface Media {
  kind: 'photo' | 'video' | 'gif'
  src: string
  w: number
  h: number
  alt?: string
  video?: string
  seconds?: number
}
export interface Quoted {
  id: string
  url: string
  at: string
  by: Poster
  text: Run[]
  more?: boolean
  replyTo?: string[]
  media: Media[]
  article?: { title: string; preview: string; cover?: string; w?: number; h?: number }
}
export interface Post extends Quoted {
  quoted?: Quoted
  above?: Quoted
  likes: number
  replies: number
}

/** How a picture is kept: given a name for it and X's address of it, the address the site will show it by. */
export type Keep = (name: string, url: string) => string

/** What the feed answers, as far as it is read here. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any

const plain = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')

/** Where an answer's own words begin: after the names it is addressed to. */
function begins(post: Raw) {
  const chars = Array.from(String(post.text ?? ''))
  let from = 0
  if (post.in_reply_to_screen_name)
    for (const m of [...(post.entities?.user_mentions ?? [])].sort((a: Raw, b: Raw) => a.indices[0] - b.indices[0])) {
      if (chars.slice(from, m.indices[0]).join('').trim()) break
      from = m.indices[1]
    }
  return from
}

/** What a post says, as runs of words: plain, or leading somewhere (a person, a tag, a page). */
function words(post: Raw, drop: string[] = []): Run[] {
  const chars = Array.from(String(post.text ?? ''))
  const e = post.entities ?? {}
  // (where the words begin and end is worked out from what is in them, and not from the feed's own account of
  //  it, which is out by a few letters after an emoji and in a post that is quoted: an answer begins after
  //  the names it is addressed to, and the address of a picture or of the post it quotes is taken out below)
  const from = begins(post)
  const to = chars.length
  const marks: { at: [number, number]; t: string; to?: string }[] = [
    ...(e.user_mentions ?? []).map((m: Raw) => ({ at: m.indices, t: `@${m.screen_name}`, to: `https://x.com/${m.screen_name}` })),
    ...(e.hashtags ?? []).map((h: Raw) => ({ at: h.indices, t: `#${h.text}`, to: `https://x.com/hashtag/${encodeURIComponent(h.text)}` })),
    ...(e.symbols ?? []).map((s: Raw) => ({ at: s.indices, t: `$${s.text}`, to: `https://x.com/search?q=${encodeURIComponent(`$${s.text}`)}` })),
    ...(e.urls ?? []).map((u: Raw) => (drop.some((gone) => u.expanded_url.includes(gone)) ? { at: u.indices, t: '' } : { at: u.indices, t: u.display_url, to: u.expanded_url.replace(/^http:\/\/x\.com/, 'https://x.com') })),
    ...(e.media ?? []).map((m: Raw) => ({ at: m.indices, t: '' })),
  ]
    .filter((m) => m.at[0] >= from && m.at[1] <= to)
    .sort((a, b) => a.at[0] - b.at[0])
  const runs: Run[] = []
  const say = (t: string, link?: string) => {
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
  if (runs.length && !runs[runs.length - 1]!.to) runs[runs.length - 1]!.t = runs[runs.length - 1]!.t.replace(/\s+$/, '')
  if (runs.length && !runs[0]!.to) runs[0]!.t = runs[0]!.t.replace(/^\s+/, '')
  return runs.filter((run) => run.t)
}

function person(user: Raw, picture: Keep): Poster {
  const badge = user.verified_type === 'Business' ? 'gold' : user.verified_type === 'Government' ? 'grey' : user.is_blue_verified || user.verified ? 'blue' : undefined
  return {
    name: user.name,
    handle: user.screen_name,
    picture: picture(`a-${user.id_str}.jpg`, String(user.profile_image_url_https).replace(/_normal(\.\w+)$/, '_x96$1')),
    ...(badge ? { badge: badge as Poster['badge'] } : null),
    ...(user.profile_image_shape === 'Square' ? { square: true } : null),
  }
}

/** A post's pictures and videos. One alone is kept large; several are kept at the size a grid shows them. */
function media(post: Raw, picture: Keep): Media[] {
  const all: Raw[] = post.mediaDetails ?? []
  return all.map((m) => {
    const key = String(m.media_url_https)
      .split('/')
      .pop()!
      .replace(/\.\w+$/, '')
    const base = String(m.media_url_https).replace(/\.\w+$/, '')
    const size = all.length === 1 && m.type === 'photo' ? 'medium' : 'small'
    const still = picture(`m-${key}-${size}.webp`, `${base}?format=webp&name=${size}`)
    const shape = { w: m.original_info?.width ?? 16, h: m.original_info?.height ?? 9 }
    if (m.type === 'photo') return { kind: 'photo', src: still, ...shape, ...(m.ext_alt_text ? { alt: m.ext_alt_text } : null) }
    // (a video: the file that plays anywhere, as sharp as 720 lines and no sharper)
    const files = (m.video_info?.variants ?? []).filter((v: Raw) => v.content_type === 'video/mp4').sort((a: Raw, b: Raw) => (a.bitrate ?? 0) - (b.bitrate ?? 0))
    const file = [...files].reverse().find((v: Raw) => (v.bitrate ?? 0) <= 2_600_000) ?? files[0]
    const [aw, ah] = m.video_info?.aspect_ratio ?? [shape.w, shape.h]
    return { kind: m.type === 'animated_gif' ? 'gif' : 'video', src: still, w: aw, h: ah, video: file?.url, ...(m.video_info?.duration_millis ? { seconds: Math.round(m.video_info.duration_millis / 1000) } : null) }
  })
}

function shaped(post: Raw, whole: boolean, picture: Keep, read: readonly Raw[]): Post {
  const by = person(post.user, picture)
  const url = `https://x.com/${post.user.screen_name}/status/${post.id_str}`
  const quoted = post.quoted_tweet
  const article = post.article
  const drop = [...(quoted ? [`/status/${quoted.id_str}`] : []), ...(article ? ['/i/article/'] : [])]
  // (who a reply answers: the people named before what it says)
  const from = begins(post)
  const replyTo: string[] | undefined = post.in_reply_to_screen_name ? [...new Set<string>([post.in_reply_to_screen_name, ...(post.entities?.user_mentions ?? []).filter((m: Raw) => m.indices[1] <= from).map((m: Raw) => m.screen_name)])] : undefined
  const out: Raw = {
    id: post.id_str,
    url,
    at: post.created_at,
    by,
    text: words(post, drop),
    ...([post, ...read.filter((one) => one?.id_str === post.id_str)].some((one) => one.note_tweet) ? { more: true } : null),
    ...(replyTo ? { replyTo } : null),
    media: media(post, picture),
  }
  if (article) {
    const cover = article.cover_media?.media_info
    out.article = {
      title: article.title,
      preview: (article.preview_text ?? '').split('\n')[0],
      ...(cover?.original_img_url
        ? {
            cover: picture(
              `m-${String(cover.original_img_url)
                .split('/')
                .pop()!
                .replace(/\.\w+$/, '')}-medium.webp`,
              `${String(cover.original_img_url).replace(/\.\w+$/, '')}?format=webp&name=medium`,
            ),
            w: cover.original_img_width,
            h: cover.original_img_height,
          }
        : null),
    }
  }
  if (whole) {
    if (quoted) out.quoted = shaped(quoted, false, picture, read)
    if (post.parent) out.above = shaped(post.parent, false, picture, read)
    out.likes = post.favorite_count ?? 0
    out.replies = post.conversation_count ?? 0
  }
  return out as Post
}

/** What the feed answered for a post, set out as the windows show one; or null where it is no post (X says
 * "TweetTombstone" for one that is private or taken down). `picture` says how each picture is kept, and `read` is
 * what the feed answered for the posts inside it (insideOf), where they were read. */
export function postOf(raw: unknown, picture: Keep, read: readonly unknown[] = []): Post | null {
  const post = raw as Raw
  if (!post || typeof post !== 'object' || post.__typename !== 'Tweet' || !post.user || !post.id_str) return null
  return shaped(post, true, picture, read as Raw[])
}

/** X cuts what a long post says at 280 of its letters (some count for two), and says that it has (`note_tweet`,
 * which is the window's "Show more") only of the post it is asked for: of one inside it, that it quotes or answers,
 * it gives the cut words and nothing to say so, and they stop in the middle of a sentence. So those are to be read by
 * themselves too: these are their numbers, but for any too short to have been cut. */
export function insideOf(raw: unknown): string[] {
  const post = raw as Raw
  return [post?.quoted_tweet, post?.parent].filter((one: Raw) => one?.id_str && !one.note_tweet && String(one.text ?? '').length >= 130).map((one: Raw) => String(one.id_str))
}

/** A picture left where X has it: its https address. */
export const onX: Keep = (_name, url) => url

// ---- A post, weighed before it is kept

/** The most a post may come to, as JSON, in a saved list (Hall of Fame keeps a few hundred: shared/content.ts, MOST_BYTES). */
export const MOST_POST = 16_000

/** An address of X's own for a picture or a video: https, on twimg.com. Nothing else is shown from a post. */
const ON_X = /^https:\/\/(?:pbs|video|abs)\.twimg\.com\/[^\s<>"'\\]+$/
/** A page a post's words may lead to: the web's, and nothing that runs. */
const PAGE = /^https?:\/\/[^\s<>"'\\]+$/

type Got<T> = { value: T } | { problem: string }
class Wrong extends Error {}
const no = (what: string): never => {
  throw new Wrong(what)
}

const words_ = (raw: unknown, most: number, what: string): string => (typeof raw === 'string' && raw.length <= most ? raw : no(what))
const count = (raw: unknown, most: number, what: string): number => (typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= most ? raw : no(what))
const picture_ = (raw: unknown, what: string): string => (typeof raw === 'string' && raw.length <= 600 && ON_X.test(raw) ? raw : no(`${what} is not a picture on X`))
const flag = (raw: unknown) => (raw === true ? { yes: true as const } : null)

function runsIn(raw: unknown): Run[] {
  if (!Array.isArray(raw) || raw.length > 200) return no('its words')
  let all = 0
  return raw.map((run: Raw) => {
    if (!run || typeof run !== 'object') return no('its words')
    const t = words_(run.t, 4000, 'its words')
    all += t.length
    if (all > 4000) no('its words are too long')
    if (run.to === undefined) return { t }
    const to = words_(run.to, 600, 'a link in its words')
    if (!PAGE.test(to)) no('a link in its words')
    return { t, to }
  })
}

function posterIn(raw: Raw): Poster {
  if (!raw || typeof raw !== 'object') return no('who posted it')
  const badge = raw.badge === undefined ? undefined : ['blue', 'gold', 'grey'].includes(raw.badge) ? (raw.badge as Poster['badge']) : no('the mark after the name')
  return {
    name: words_(raw.name, 100, 'the name of who posted it'),
    handle: /^[A-Za-z0-9_]{1,15}$/.test(raw.handle) ? raw.handle : no('the handle of who posted it'),
    picture: picture_(raw.picture, 'the picture of who posted it'),
    ...(badge ? { badge } : null),
    ...(raw.square === true ? { square: true } : null),
  }
}

function mediaIn(raw: unknown): Media[] {
  if (!Array.isArray(raw) || raw.length > 4) return no('its pictures')
  return raw.map((m: Raw) => {
    if (!m || typeof m !== 'object' || !['photo', 'video', 'gif'].includes(m.kind)) return no('its pictures')
    return {
      kind: m.kind,
      src: picture_(m.src, 'one of its pictures'),
      w: count(m.w, 100_000, 'a picture’s size') || 1,
      h: count(m.h, 100_000, 'a picture’s size') || 1,
      ...(m.alt !== undefined ? { alt: words_(m.alt, 1000, 'a picture’s description') } : null),
      ...(m.video !== undefined ? { video: picture_(m.video, 'its video') } : null),
      ...(m.seconds !== undefined ? { seconds: count(m.seconds, 86_400, 'how long its video is') } : null),
    }
  })
}

function quotedIn(raw: Raw): Quoted {
  if (!raw || typeof raw !== 'object') return no('the post it quotes')
  const id = /^\d{1,25}$/.test(raw.id) ? raw.id : no('its number')
  const by = posterIn(raw.by)
  const url = raw.url === `https://x.com/${by.handle}/status/${id}` ? raw.url : no('its address')
  const at = typeof raw.at === 'string' && raw.at.length <= 40 && !Number.isNaN(Date.parse(raw.at)) ? raw.at : no('when it was posted')
  const article = raw.article
  return {
    id,
    url,
    at,
    by,
    text: runsIn(raw.text),
    ...(flag(raw.more) ? { more: true } : null),
    ...(raw.replyTo !== undefined ? { replyTo: Array.isArray(raw.replyTo) && raw.replyTo.length <= 10 && raw.replyTo.every((h: unknown) => typeof h === 'string' && /^[A-Za-z0-9_]{1,15}$/.test(h)) ? (raw.replyTo as string[]) : no('who it answers') } : null),
    media: mediaIn(raw.media),
    ...(article !== undefined
      ? {
          article: {
            title: words_(article?.title, 300, 'its article'),
            preview: words_(article?.preview, 1000, 'its article'),
            ...(article.cover !== undefined ? { cover: picture_(article.cover, 'its article’s picture'), w: count(article.w ?? 0, 100_000, 'its article’s picture'), h: count(article.h ?? 0, 100_000, 'its article’s picture') } : null),
          },
        }
      : null),
  }
}

/** A post as it would be kept, made again from only what a post has, or what is wrong with it. */
export function postIn(raw: unknown): Got<Post> {
  try {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { problem: 'It is not a post.' }
    const from = raw as Raw
    const post: Post = {
      ...quotedIn(from),
      ...(from.quoted !== undefined ? { quoted: quotedIn(from.quoted) } : null),
      ...(from.above !== undefined ? { above: quotedIn(from.above) } : null),
      likes: count(from.likes, 1e10, 'how many liked it'),
      replies: count(from.replies, 1e10, 'how many answered it'),
    }
    if (JSON.stringify(post).length > MOST_POST) return { problem: 'The post is too large to keep.' }
    return { value: post }
  } catch (error) {
    if (error instanceof Wrong) return { problem: `The post is not as X sets one out: ${error.message}.` }
    throw error
  }
}

/** The start of what a post says, to tell it by in Settings. */
export function beginsWith(text: readonly Run[], most = 100) {
  const chars = [...text.map((run) => run.t).join('').replace(/\s+/g, ' ').trim()]
  return chars.length > most ? `${chars.slice(0, most).join('').trimEnd()}…` : chars.join('')
}
