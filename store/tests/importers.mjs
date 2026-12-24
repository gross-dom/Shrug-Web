// Settings' importers on the server (Dom, 7 Dec), checked by themselves with nothing real behind them: Airtable
// is stood in for (who is asking), and so are X's feed and Notion, from what they answered when they were asked
// once by hand (tests/fixtures/tweets: five public posts, as cdn.syndication.twimg.com answered them on 7 Dec)
// or from pages made by hand (tests/fixtures/notion). Nothing here leaves the machine.
//   api/tweet.ts    "+ Add Tweet…" in Hall of Fame: a post's link → the post, set out as the Hall of Fame sets
//                   one out (shared/tweet.ts), its pictures on X
//   api/notion.ts   a published Notion page → its messages, who and what (shared/notion.ts)
// Held here: each is the team's and nobody else's, and says nothing to anybody else; a link that is not one is
// turned away before anything is asked of anyone; X is asked once for each post, and once for a long post inside it
// (whose words X cuts, and says so only of the post it is asked for), at the feed, as nobody in
// particular, and never by a copy of it elsewhere; what X answers is set out exactly as the tool that read the
// Hall of Fame's posts set them out (its pictures aside); a post that is gone, and X not answering, are each
// said plainly; what a saved list may hold of a post is weighed (its shape, its size, and its pictures on X's
// own https hosts); and a Notion page is read as the format shared/notion.ts says, and no other way.
//   node tests/importers.mjs
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..', '..')
const out = mkdtempSync(join(tmpdir(), 'shrug-importers-'))
await build({ entryPoints: ['api/tweet.ts', 'api/notion.ts', 'api/_lib/session.ts', 'api/_lib/airtable.ts', 'shared/tweet.ts', 'shared/notion.ts', 'shared/content.ts', 'shared/lists/index.ts'].map((from) => resolve(here, '..', from)), outdir: out, outbase: resolve(here, '..'), bundle: true, splitting: true, format: 'esm', platform: 'node', logLevel: 'error', outExtension: { '.js': '.mjs' } })
const made = (name) => import(pathToFileURL(join(out, `${name}.mjs`)).href)
Object.assign(process.env, { AIRTABLE_TOKEN: 'test', SESSION_SECRET: 'a-test-secret', TZ: 'UTC' })
process.env.AIRTABLE_KEEP_SECONDS = '0'
const tweetDoor = await made('api/tweet')
const notionDoor = await made('api/notion')
const { sessionCookie } = await made('api/_lib/session')
const { T, F } = await made('api/_lib/airtable')
const X = await made('shared/tweet')
const N = await made('shared/notion')
const rules = await made('shared/content')
const { collectionOf } = await made('shared/lists/index')

const fixture = (path) => JSON.parse(readFileSync(join(here, 'fixtures', path), 'utf8'))
const TWEETS = ['2118096457005949211', '2118131353019625784', '2100228173858558457', '1795533276381352030', '20']
/** The long post the second of them quotes, as X answers for it by itself: as it is inside the other, and with the
 * note that its words were cut, which X gives for no post but the one it is asked for. */
const QUOTED = '2118110394367812085'
const quotedAlone = { ...fixture('tweets/2118131353019625784.json').quoted_tweet, __typename: 'Tweet', note_tweet: { id: 'made for this check' } }

// ---- The stand-ins: Airtable (who is asking), X's feed, and Notion's published pages
const tables = Object.fromEntries(Object.values(T).map((id) => [id, []]))
let rowsMade = 0
const rec = (table, fields) => {
  const row = { id: `rec${String(++rowsMade).padStart(14, '0')}`, createdTime: new Date(Date.now() - 90 * 864e5).toISOString(), fields: { ...fields } }
  tables[table].push(row)
  return row
}
/** Every request that left the server, and how X and Notion are to answer the next. */
const sent = []
const x = { status: 200, body: null, throws: false, quoted: quotedAlone }
const notion = { status: 200, body: fixture('notion/messages.json') }
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const headers = new Headers(init.headers)
  sent.push({ host: url.host, url: url.href, method: init.method ?? 'GET', agent: headers.get('user-agent'), body: init.body })
  if (url.host === 'api.airtable.com') return new Response(JSON.stringify({ records: tables[url.pathname.split('/')[3]] ?? [] }), { headers: { 'content-type': 'application/json' } })
  if (url.host === 'cdn.syndication.twimg.com') {
    if (x.throws) throw new TypeError('fetch failed')
    if (x.status !== 200) return new Response('<!DOCTYPE html><title>X</title>', { status: x.status, headers: { 'content-type': 'text/html' } })
    const id = url.searchParams.get('id')
    const body = x.body ?? (id === QUOTED ? x.quoted : TWEETS.includes(id) ? fixture(`tweets/${id}.json`) : null)
    return body ? new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } }) : new Response('<!DOCTYPE html>', { status: 404 })
  }
  if (url.host.endsWith('.notion.site')) {
    if (notion.status !== 200) return new Response('{}', { status: notion.status })
    return new Response(JSON.stringify(notion.body), { headers: { 'content-type': 'application/json' } })
  }
  throw new Error(`unexpected request to ${url.host}`)
}

const M = F.member
const proved = new Date(Date.now() - 30 * 864e5).toISOString()
rec(T.members, { [M.name]: 'Olive Owner', [M.email]: 'olive@example.test', [M.role]: ['Team', 'Owner'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Ed Editor', [M.email]: 'ed@example.test', [M.role]: ['Team'], [M.confirmed]: proved })
rec(T.members, { [M.name]: 'Lee Example', [M.email]: 'lee@example.test', [M.role]: ['LP'], [M.funds]: ['Shrug 1'], [M.confirmed]: proved })
rec(T.members, { [M.email]: 'morgan@example.test', [M.displayName]: 'Morgan Member' })
const cookieOf = (email) => sessionCookie(email, 'text').split(';')[0]
const WHO = { olive: cookieOf('olive@example.test'), ed: cookieOf('ed@example.test'), lp: cookieOf('lee@example.test'), member: cookieOf('morgan@example.test'), forged: 'shrug_session=bm90LWEtc2Vzc2lvbg.forged' }

let failed = 0
const check = (name, ok, more = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && more ? `  ${more}` : ''}`)
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
/** Asks a door as someone (null: nobody signed in): what came back, and what left the server to anywhere but Airtable. */
async function ask(door, who, link, as = 'url') {
  const said = []
  const loud = console.error
  console.error = (...words) => said.push(words.map(String).join(' '))
  const from = sent.length
  try {
    const query = link === undefined ? '' : `?${as}=${encodeURIComponent(link)}`
    const res = await door.GET(new Request(`https://store.test/api/door${query}`, { headers: who ? { cookie: WHO[who] } : {} }))
    const text = await res.text()
    return { status: res.status, text, body: JSON.parse(text), headers: res.headers, out: sent.slice(from).filter((one) => one.host !== 'api.airtable.com'), said }
  } finally {
    console.error = loud
  }
}
const tweet = (who, link) => ask(tweetDoor, who, link)
const page = (who, link) => ask(notionDoor, who, link)
/** A page Notepad lists, asked for as the window asks (`?page=`). */
const notepadPage = (who, link) => ask(notionDoor, who, link, 'page')

// ==== A post on X

// ---- Which post a link is
const LINKS = [
  ['https://x.com/WillBruey/status/2118096457005949211', '2118096457005949211'],
  ['https://twitter.com/WillBruey/status/2118096457005949211?s=20&t=abc', '2118096457005949211'],
  ['https://mobile.twitter.com/WillBruey/status/2118096457005949211/photo/1', '2118096457005949211'],
  ['x.com/jack/status/20', '20'],
  ['https://www.x.com/i/web/status/20', '20'],
  ['  2118096457005949211 ', '2118096457005949211'],
  ['https://x.com/jack', null],
  ['https://example.com/jack/status/20', null],
  ['https://x.com.example.com/jack/status/20', null],
  ['https://api.fxtwitter.com/jack/status/20', null],
  ['javascript:alert(1)//x.com/a/status/1', null],
  ['hello', null],
  ['', null],
]
const misread = LINKS.filter(([link, id]) => X.tweetIdOf(link) !== id)
check(`a post's number is read from its link on x.com or twitter.com, or by itself, and from nothing else (${LINKS.length} ways)`, misread.length === 0, JSON.stringify(misread.map(([link, id]) => [link, id, X.tweetIdOf(link)])))

// ---- Who is answered
const refusals = []
for (const who of [null, 'forged', 'member', 'lp']) refusals.push({ who, ...(await tweet(who, 'https://x.com/jack/status/20')) })
check('a post is read for the team and nobody else (a visitor, a forged session, a member, an LP), and each is told the same thing, which says nothing', refusals.every((r) => r.status === 403 && r.text === '{"error":"forbidden"}'), JSON.stringify(refusals.map((r) => [r.who, r.status, r.text])))
check('…and X is asked nothing for any of them', refusals.every((r) => r.out.length === 0))

// ---- A link that is not one
const bad = []
for (const link of [undefined, '', 'hello', 'https://x.com/jack', 'https://example.com/a/status/1', 'https://api.fxtwitter.com/jack/status/20']) bad.push({ link, ...(await tweet('ed', link)) })
check('what is not a link to a post is turned away, with what to do, before X is asked anything', bad.every((r) => r.status === 400 && r.body.error === 'link' && /^That is not a link to a post on X\./.test(r.body.says) && r.out.length === 0), JSON.stringify(bad.map((r) => [r.link, r.status, r.out.length])))

// ---- A post
let got = await tweet('ed', 'https://x.com/zebulgar/status/2118131353019625784?s=46')
const want = X.postOf(fixture('tweets/2118131353019625784.json'), X.onX, [quotedAlone])
check('one of the team is answered the post, set out as the Hall of Fame sets one out, the post it quotes inside it', got.status === 200 && same(got.body, { post: want }) && got.body.post.quoted?.id === '2118110394367812085' && got.body.post.by.handle === 'zebulgar', got.text.slice(0, 300))
check('…the long post it quotes, whose words X has cut in the middle of a sentence, is marked as having more, and the post itself is not', got.body.post.quoted?.more === true && !('more' in got.body.post) && /Their size and$/.test(got.body.post.quoted.text.at(-1).t), JSON.stringify([got.body.post.more, got.body.post.quoted?.more]))
check('…X was asked once for it, and once for the long post it quotes, at its feed for embedded posts, with the number and its token, as nobody in particular', got.out.length === 2 && got.out[1].url.includes(`id=${QUOTED}&`) && got.out.every((one) => one.host === 'cdn.syndication.twimg.com' && one.agent === got.out[0].agent) && got.out[0].host === 'cdn.syndication.twimg.com' && got.out[0].url === `https://cdn.syndication.twimg.com/tweet-result?id=2118131353019625784&lang=en&token=${X.tokenOf('2118131353019625784')}` && got.out[0].agent === 'Mozilla/5.0 (compatible; site-build)', JSON.stringify(got.out))
const pictures = (post) => [post.by.picture, ...post.media.flatMap((m) => [m.src, m.video].filter(Boolean)), ...(post.quoted ? pictures(post.quoted) : []), ...(post.above ? pictures(post.above) : [])]
check('…its pictures are where X has them, at their https addresses', pictures(got.body.post).length >= 3 && pictures(got.body.post).every((src) => /^https:\/\/pbs\.twimg\.com\//.test(src)), JSON.stringify(pictures(got.body.post)))
check('…and nothing is kept: the answer is for no one else', /no-store/.test(got.headers.get('cache-control') ?? ''))
x.quoted = null
got = await tweet('ed', '2118131353019625784')
check('…and where X will not answer for the one it quotes, the post is still answered, as X gave it', got.status === 200 && got.body.post.quoted?.id === QUOTED && !('more' in got.body.post.quoted), got.text.slice(0, 200))
x.quoted = quotedAlone
got = await tweet('olive', 'https://x.com/celinehalioua/status/2100228173858558457')
const video = got.body.post?.media?.[0]
check('a post with a video: its still and its file, each on X, its shape and its length', got.status === 200 && video?.kind === 'video' && /^https:\/\/pbs\.twimg\.com\/amplify_video_thumb\//.test(video.src) && /^https:\/\/video\.twimg\.com\/.+\.mp4/.test(video.video) && video.w === 16 && video.h === 9 && video.seconds > 0, JSON.stringify(video))
got = await tweet('olive', '1795533276381352030')
check('an answer: who it answers, and the post it answers over it', got.status === 200 && same(got.body.post.replyTo, ['chuga', 'copilotmoney']) && got.body.post.above?.id === '1795517472810111132' && !/^@/.test(got.body.post.text[0].t), JSON.stringify(got.body.post?.text?.[0]))

// ---- Polite to X
const start = Date.now()
await tweet('ed', '20')
await tweet('ed', '20')
check('X is not asked twice within a second, whoever asks', Date.now() - start >= 1000, String(Date.now() - start))
check('…and nothing in all of this asked anywhere but X’s feed (never a copy of X elsewhere)', sent.every((one) => ['api.airtable.com', 'cdn.syndication.twimg.com', 'example.notion.site'].includes(one.host)), JSON.stringify([...new Set(sent.map((one) => one.host))]))

// ---- A post that is not there, and X not answering
got = await tweet('ed', 'https://x.com/someone/status/11')
check('a post X has not got: said plainly, as gone', got.status === 404 && got.body.error === 'gone' && /no public post/.test(got.body.says), got.text)
x.body = fixture('tweets/tombstone.json')
got = await tweet('ed', 'https://x.com/someone/status/12')
check('a post that is private or taken down (X answers a “tombstone”): the same', got.status === 404 && got.body.error === 'gone', got.text)
x.body = { __typename: 'Tweet', id_str: '13', text: 'x', user: { id_str: '1', name: 'A', screen_name: 'a', profile_image_url_https: 'http://example.com/a_normal.jpg' }, entities: {} }
got = await tweet('ed', '13')
check('what X answers that the Hall of Fame cannot show (a picture not on X) is not passed on', got.status === 502 && got.body.error === 'x' && !('post' in got.body), got.text)
x.body = null
x.status = 503
got = await tweet('ed', '20')
check('X answering with an error: said plainly, try again', got.status === 502 && got.body.error === 'x' && got.body.says === 'X did not answer. Try again in a minute.', got.text)
x.status = 200
x.throws = true
got = await tweet('ed', '20')
check('X not answering at all: the same', got.status === 502 && got.body.error === 'x', got.text)
x.throws = false

// ---- The same as the tool set them out (tools/modretro-tweets.mjs, which reads this same code since 7 Dec)
const hall = JSON.parse(readFileSync(join(root, 'src', 'data', 'halloffame.json'), 'utf8'))
const asBuilt = TWEETS.filter((id) => hall.some((one) => one.id === id)).map((id) => {
  const post = X.postOf(fixture(`tweets/${id}.json`), (name) => `/hall/${name}`, [quotedAlone])
  const was = hall.find((one) => one.id === id)
  // (how many liked and answered it has moved on since the site was built, and what it is filed under is the list's)
  const bare = (one) => JSON.stringify({ ...one, likes: 0, replies: 0, about: undefined })
  return { id, same: bare(post) === bare(was) }
})
check(`a post is set out exactly as the Hall of Fame’s own were, but for where its pictures are (${asBuilt.length} of its posts, read again)`, asBuilt.length === 4 && asBuilt.every((one) => one.same), JSON.stringify(asBuilt))
const sample = JSON.parse(readFileSync(join(root, 'src', 'data', 'tweet-sample.json'), 'utf8'))
check('the demo’s sample post (src/data/tweet-sample.json) is the first post on X, as this sets it out', same(sample, X.postIn(X.postOf(fixture('tweets/20.json'), X.onX)).value))

// ---- What a saved list may hold of a post (Hall of Fame's `post`, a field the form does not show)
const POSTS = collectionOf('halloffame.posts')
const one = X.postOf(fixture('tweets/2118131353019625784.json'), X.onX)
const item = (post, more = {}) => ({ id: post?.id ?? '1', shown: true, about: 'varda', by: 'delian', words: 'We are literally', post: typeof post === 'string' ? post : JSON.stringify(post), ...more })
const built = { id: '2118096457005949211', shown: true, about: 'varda', by: 'Will Bruey', words: 'There’s more…', post: '' }
let kept = rules.checkItems(POSTS, [item(one), built])
check('a list with a post added by its link, and one the site was built with, is kept: the post as it was, and nothing for the other', 'items' in kept && same(JSON.parse(kept.items[0].post), one) && kept.items[1].post === '', JSON.stringify(kept).slice(0, 200))
kept = rules.checkItems(POSTS, [item({ ...one, extra: '<script>', by: { ...one.by, evil: 1 } })])
check('…what a post has that is not a post’s is left out', 'items' in kept && !/extra|evil|script/.test(kept.items[0].post))
const UNKEPT = [
  ['a picture at an http address', { ...one, by: { ...one.by, picture: one.by.picture.replace('https:', 'http:') } }],
  ['a picture somewhere that is not X', { ...one, media: [{ kind: 'photo', src: 'https://example.com/a.webp', w: 1, h: 1 }] }],
  ['a picture that is a script', { ...one, by: { ...one.by, picture: 'javascript:alert(1)' } }],
  ['a video somewhere that is not X', { ...one, media: [{ kind: 'video', src: one.by.picture, w: 16, h: 9, video: 'https://example.com/v.mp4' }] }],
  ['a link in its words that is a script', { ...one, text: [{ t: 'hi', to: 'javascript:alert(1)' }] }],
  ['an address that is not the post’s', { ...one, url: 'https://example.com/jack/status/20' }],
  ['a handle that is not one', { ...one, by: { ...one.by, handle: 'not a handle' } }],
  ['five pictures', { ...one, media: Array.from({ length: 5 }, () => ({ kind: 'photo', src: one.by.picture, w: 1, h: 1 })) }],
  ['words past their limit', { ...one, text: [{ t: 'x'.repeat(4001) }] }],
  ['too large to keep', { ...one, media: Array.from({ length: 4 }, () => ({ kind: 'photo', src: one.by.picture, w: 1, h: 1, alt: 'x'.repeat(1000) })), text: Array.from({ length: 4 }, () => ({ t: 'x'.repeat(999), to: `https://example.com/${'y'.repeat(590)}` })) }],
  ['a number of likes that is not one', { ...one, likes: -1 }],
  ['no one who posted it', { ...one, by: undefined }],
  ['what is not JSON', '{"id":'],
  ['what is not a post', '"a post"'],
]
const wrongly = UNKEPT.filter(([, post]) => 'items' in rules.checkItems(POSTS, [item(post, { id: 'p1' })]))
check(`a post that is not as X sets one out is not kept (${UNKEPT.length} ways of not being one), and the form is told why`, wrongly.length === 0 && /^The post is not as X sets one out/.test(rules.checkItems(POSTS, [item(UNKEPT[0][1], { id: 'p1' })]).problem), JSON.stringify(wrongly.map(([name]) => name)))
check('…and a post is never larger than a saved post may be', JSON.stringify(one).length < X.MOST_POST && 'problem' in rules.checkItems(POSTS, [item(JSON.stringify(one) + ' '.repeat(X.MOST_POST), { id: 'p1' })]))
check('…a list kept by an older version, with no post in its things, is read as the site was built', same(rules.itemsIn(POSTS, [{ id: '20', shown: true, about: 'varda', by: 'jack', words: 'just' }])[0].post, ''))

// ==== A Notion page of messages

const PAGE = 'https://example.notion.site/Demo-Day-Socks-0123456789abcdef0123456789abcdef'
const asked = []
for (const who of [null, 'forged', 'member', 'lp']) asked.push({ who, ...(await page(who, PAGE)) })
check('a Notion page is read for the team and nobody else, each told the same thing, and Notion is asked nothing for them', asked.every((r) => r.status === 403 && r.text === '{"error":"forbidden"}' && r.out.length === 0), JSON.stringify(asked.map((r) => [r.who, r.status])))
const notPages = []
for (const link of [undefined, 'hello', 'https://example.com/page-0123456789abcdef0123456789abcdef', 'https://example.notion.site/no-number', `https://example.notion.site/${'a'.repeat(700)}0123456789abcdef0123456789abcdef`]) notPages.push({ link, ...(await page('ed', link)) })
check('what is not a Notion page’s link is turned away, with what to do, before Notion is asked', notPages.every((r) => r.status === 400 && r.body.error === 'link' && /Share → Publish/.test(r.body.says) && r.out.length === 0), JSON.stringify(notPages.map((r) => [r.link?.slice(0, 40), r.status])))

got = await page('ed', PAGE)
const said = (by, text, more = {}) => ({ by, text, ...more })
const MESSAGES = [
  said('Sam Example', 'LOL THANKS @SHRUGCAP'),
  said('Sam Example', 'and the stickers too'),
  said('Alex Example', 'Well played, @ShrugCap, well played.'),
  said('Alex Example', 'See https://shrug.vc/drops for the rest'),
  said('@jack', 'https://x.com/jack/status/20', { post: 'https://x.com/jack/status/20' }),
  said('Robin Example', 'Where do I get a pair?'),
  said('Shrug', 'Soon.', { me: true }),
  said('Shrug', 'Very soon.', { me: true }),
  said('Shrug', '10:30: the time is not a name', { me: true }),
  said('Me', 'inside two columns', { me: true }),
  said('Sam Example', 'Look at this post'),
]
const bare = (list) => (list ?? []).map(({ runs, ...rest }) => rest)
check('the team is answered the page’s messages, who said each and what, in the page’s order (“Name: message”, a name in bold or as a heading over the lines under it, a post’s link alone, Shrug’s own)', got.status === 200 && got.body.title === 'Demo Day Socks' && same(bare(got.body.messages), MESSAGES), JSON.stringify(bare(got.body.messages)))
check('…what is not a message (a picture, a page inside the page, a heading that is no name) is passed by and counted; a deleted block is not read at all', got.body.passed === 3 && !JSON.stringify(got.body).includes('never read') && !JSON.stringify(got.body).includes('Not read'), String(got.body.passed))
const runs = got.body.messages?.map((one) => one.runs)
check('…a link stays a link, and an address typed out is made one', same(runs?.[2], [{ t: 'Well played, ' }, { t: '@ShrugCap', to: 'https://x.com/ShrugCap' }, { t: ', well played.' }]) && same(runs?.[3], [{ t: 'See ' }, { t: 'https://shrug.vc/drops', to: 'https://shrug.vc/drops' }, { t: ' for the rest' }]) && same(runs?.[10], [{ t: 'Look at ' }, { t: 'this post', to: 'https://x.com/jack/status/20' }]), JSON.stringify([runs?.[2], runs?.[3], runs?.[10]]))
check('…Notion was asked at the page’s own published site, for that page', got.out.length === 1 && got.out[0].url === 'https://example.notion.site/api/v3/loadCachedPageChunkV2' && got.out[0].method === 'POST' && JSON.parse(got.out[0].body).page.id === '01234567-89ab-cdef-0123-456789abcdef', JSON.stringify(got.out.map((one) => one.url)))

notion.status = 403
got = await page('ed', PAGE)
check('a page that is not published (Notion refuses it): said plainly, with how to publish it', got.status === 404 && got.body.error === 'gone' && /Share → Publish/.test(got.body.says), got.text)
notion.status = 200
notion.body = { recordMap: { block: {} }, cursors: [] }
got = await page('ed', PAGE)
check('…and one Notion hands nothing over for: the same', got.status === 404 && got.body.error === 'gone', got.text)
notion.status = 502
got = await page('ed', PAGE)
check('Notion not answering: said plainly, try again', got.status === 502 && got.body.error === 'notion', got.text)
notion.status = 200

// ---- The reading itself (shared/notion.ts), on pages made here
const pageOf = (lines) => {
  const records = { p: { id: 'p', type: 'page', properties: { title: [['A page']] }, content: lines.map((_, i) => `l${i}`) } }
  lines.forEach((title, i) => (records[`l${i}`] = { id: `l${i}`, type: 'text', properties: { title: typeof title === 'string' ? [[title]] : title } }))
  return N.messagesIn(records, 'p', 'https://example.notion.site')
}
let read = pageOf(['Note: this is read as a name, as a colon after a few words is', 'What is this? It has no name before it', 'https://x.com/a/status/1 and words after'])
check('a line with a few words and a colon is a name; a line with no name before it is kept, with none', same(bare(read.messages).map((one) => one.by), ['Note', 'Note', 'Note']) && same(bare(pageOf(['What is this? It has no name before it']).messages), [{ by: '', text: 'What is this? It has no name before it' }]), JSON.stringify(bare(read.messages)))
check('…a post’s link with words beside it is a message with a link in it, and not a post', !('post' in read.messages[2]) && read.messages[2].runs[0].to === 'https://x.com/a/status/1')
read = pageOf([`Sam Example: ${'word '.repeat(600)}`])
check(`a message is no longer than ${N.MOST_SAID} characters, and says where it was cut`, read.messages[0].text.length <= N.MOST_SAID && read.messages[0].text.endsWith('…'), String(read.messages[0].text.length))
read = pageOf(Array.from({ length: N.MOST_MESSAGES + 5 }, (_, i) => `Sam Example: ${i}`))
check(`a page is read for ${N.MOST_MESSAGES} messages at most; the rest are counted as passed by`, read.messages.length === N.MOST_MESSAGES && read.passed === 5, `${read.messages.length} ${read.passed}`)
check('names: a few words, not a sentence, not an address, not a time', N.nameLike('Garry Tan') && N.nameLike('@ShrugCap') && N.nameLike('VC Starter Kit:') && !N.nameLike('This is a whole sentence of a line.') && !N.nameLike('https://x.com') && !N.nameLike('10') && !N.nameLike('One two three four five six'))

// ==== A page Notepad lists (Dom, 8 Dec: "I should be able to add Notion URLs here"): read for anybody, but only a
// page on Notion, and only one the saved list has (here there is no database, so no saved list: the team alone, who
// may see a page before it is saved, is answered)
const NOTEPAD = 'https://example.notion.site/A-Page-Of-Ours-0123456789abcdef0123456789abcdef'
const TOP = '01234567-89ab-cdef-0123-456789abcdef'
notion.body = { recordMap: { block: { [TOP]: { value: { id: TOP, type: 'page', properties: { title: [['A Page Of Ours']] }, format: { page_icon: '📄' }, content: ['b1', 'b2'] } }, b1: { value: { id: 'b1', type: 'header', properties: { title: [['A heading']] } } }, b2: { value: { id: 'b2', type: 'text', properties: { title: [['Some words, ', []], ['in bold', [['b']]]] } } } } }, cursors: [] }
const offNotion = []
for (const link of ['hello', 'https://example.com/A-Page-0123456789abcdef0123456789abcdef', 'http://example.notion.site/A-Page-0123456789abcdef0123456789abcdef', 'https://example.notion.com/A-Page-0123456789abcdef0123456789abcdef', 'https://notion.site.example.com/A-Page-0123456789abcdef0123456789abcdef', 'https://example.notion.site:8443/A-Page-0123456789abcdef0123456789abcdef', 'https://example.notion.site/no-number', `https://example.notion.site/${'a'.repeat(700)}0123456789abcdef0123456789abcdef`]) for (const who of [null, 'ed']) offNotion.push({ link, who, ...(await notepadPage(who, link)) })
check('Notepad: a link that is not a Notion page’s on notion.site or notion.so is turned away, whoever asks, before anything is asked of anyone', offNotion.every((r) => r.status === 400 && r.body.error === 'link' && r.out.length === 0 && r.headers.get('cache-control') === 'no-store'), JSON.stringify(offNotion.filter((r) => r.status !== 400 || r.out.length).map((r) => [r.link.slice(0, 50), r.who, r.status])))
const unlisted = []
for (const who of [null, 'member', 'lp']) unlisted.push({ who, ...(await notepadPage(who, NOTEPAD)) })
check('…a Notion page that Notepad does not list is not read for anybody who is not of the team: Notion is asked nothing', unlisted.every((r) => r.status === 404 && r.body.error === 'gone' && r.out.length === 0), JSON.stringify(unlisted.map((r) => [r.who, r.status, r.out.length])))
got = await notepadPage('ed', NOTEPAD)
check('…the team is answered the page, set out as Notepad sets out its own (its title, its icon, its blocks, where it is kept)', got.status === 200 && same(got.body.page, { id: 'a-page-of-ours', icon: '📄', title: 'A Page Of Ours', link: NOTEPAD, blocks: [{ kind: 'heading', level: 1, text: 'A heading' }, { kind: 'text', text: [{ t: 'Some words, ' }, { t: 'in bold', b: true }] }] }) && got.out.length === 1 && got.out[0].url === 'https://example.notion.site/api/v3/loadCachedPageChunkV2', got.text)
check('…and it is kept a day by Vercel’s network', /public/.test(got.headers.get('cache-control') ?? '') && /s-maxage=86400/.test(got.headers.get('cache-control') ?? ''), got.headers.get('cache-control'))
got = await notepadPage('ed', `${NOTEPAD}?pvs=4`)
check('…and by this server: asked again (whatever is after the address), Notion is not asked again', got.status === 200 && got.body.page?.title === 'A Page Of Ours' && got.out.length === 0, JSON.stringify(got.out))
const OTHER = 'https://other.notion.site/Another-Page-fedcba9876543210fedcba9876543210'
notion.status = 403
got = await notepadPage('ed', OTHER)
check('…one that is not published: gone, and not kept', got.status === 404 && got.body.error === 'gone' && got.headers.get('cache-control') === 'no-store', got.text)
notion.status = 502
got = await notepadPage('ed', OTHER)
check('…Notion not answering: said, and not kept', got.status === 502 && got.body.error === 'notion' && got.headers.get('cache-control') === 'no-store', got.text)
notion.status = 200
notion.body = { recordMap: { block: { 'fedcba98-7654-3210-fedc-ba9876543210': { value: { id: 'fedcba98-7654-3210-fedc-ba9876543210', type: 'page', properties: { title: [['A Table']] }, content: ['t1'] } }, t1: { value: { id: 't1', type: 'table' } } } }, cursors: [] }
got = await notepadPage('ed', OTHER)
check('…and one with a block Notepad has no way to show: said, and not kept', got.status === 422 && got.body.error === 'unreadable' && /table/.test(got.body.why) && got.headers.get('cache-control') === 'no-store', got.text)
check('…and nothing in all of this asked any host but Airtable and Notion’s published sites', sent.every((one) => ['api.airtable.com', 'cdn.syndication.twimg.com', 'example.notion.site', 'other.notion.site'].includes(one.host)), JSON.stringify([...new Set(sent.map((one) => one.host))]))

rmSync(out, { recursive: true, force: true })
console.log(failed ? `\n${failed} failed` : '\nall passed')
process.exit(failed ? 1 : 0)
