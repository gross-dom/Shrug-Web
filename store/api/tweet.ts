import { teamAsking } from './_lib/team.js'
import { json } from './_lib/http.js'
import { AGENT, feedOf, insideOf, onX, postIn, postOf, tweetIdOf } from '../shared/tweet.js'

// A post on X, read for Settings' "+ Add Tweet…" in Hall of Fame (the desktop site's src/apps/settings-importers.tsx;
// Dom, 7 Dec: "Categories to be added to the Hall of Fame app alongside a +add tweet button that lets the user link
// to the tweet"). One of the team pastes a post's link; this reads that one post from the public feed X publishes
// for embedding posts on other sites (cdn.syndication.twimg.com: no account, no key; the same feed
// tools/modretro-tweets.mjs read the Hall of Fame's posts from), and answers it set out as the Hall of Fame sets
// out a post (shared/tweet.ts), weighed as a saved list will weigh it, with its pictures and its video left on X,
// as their https addresses. Nothing is kept here: the post is the team's draft, until they save the list
// (api/content.ts weighs it again then).
//
//   GET ?url=<a post's link on x.com or twitter.com, or its number>      one of Shrug's team
//     200 { post }                  the post
//     400 { error: 'link' }         that is not a link to a post on X
//     404 { error: 'gone' }         X has no public post there: it is private, or taken down, or never was
//     502 { error: 'x' }            X did not answer, or answered with something that is not a post
//     403 { error: 'forbidden' }    anybody who is not of the team, all the same
//
// Polite to X: one request to the feed for each post added, and one for a long post it quotes or answers (which is how
// X says that its words were cut: shared/tweet.ts, insideOf), as a browser would ask, by nobody in particular
// (`AGENT`), and no two from here within a second of each other. Never by anyone else's copy of X.

const SAYS = {
  link: 'That is not a link to a post on X. Copy it from the post’s Share menu: it looks like https://x.com/name/status/1234…',
  gone: 'X has no public post at that link. It may be private, or taken down.',
  x: 'X did not answer. Try again in a minute.',
}

/** When this last asked X: no two within a second of each other, whoever asks. */
let asked = 0
const GAP = 1000

/** The feed's answer for a post, a second at least after the last. */
async function read(id: string) {
  const wait = asked + GAP - Date.now()
  if (wait > 0) await new Promise((done) => setTimeout(done, Math.min(wait, GAP)))
  asked = Date.now()
  return fetch(feedOf(id), { headers: { 'user-agent': AGENT, accept: 'application/json' }, signal: AbortSignal.timeout(15000) })
}

export async function GET(request: Request) {
  const who = await teamAsking(request, 'tweet')
  if ('refuse' in who) return who.refuse
  const id = tweetIdOf(new URL(request.url).searchParams.get('url') ?? '')
  if (!id) return json({ error: 'link', says: SAYS.link }, { status: 400 })
  let raw: unknown
  try {
    const answer = await read(id)
    if (answer.status === 404) return json({ error: 'gone', says: SAYS.gone }, { status: 404 })
    if (!answer.ok) return json({ error: 'x', says: SAYS.x }, { status: 502 })
    raw = await answer.json()
  } catch (error) {
    console.error('tweet', error instanceof Error ? error.message : error)
    return json({ error: 'x', says: SAYS.x }, { status: 502 })
  }
  // (one inside it that cannot be read by itself is shown as X gave it: the post is still theirs to add)
  const inside: unknown[] = []
  for (const one of insideOf(raw)) {
    try {
      const answer = await read(one)
      if (answer.ok) inside.push(await answer.json())
    } catch (error) {
      console.error('tweet', one, error instanceof Error ? error.message : error)
    }
  }
  // (X answers a private post, or one taken down, with a "tombstone" in its place)
  let post: ReturnType<typeof postOf>
  try {
    post = postOf(raw, onX, inside)
  } catch {
    return json({ error: 'x', says: 'X answered with a post the Hall of Fame cannot show.' }, { status: 502 })
  }
  if (!post) return json({ error: 'gone', says: SAYS.gone }, { status: 404 })
  const kept = postIn(post)
  if ('problem' in kept) {
    console.error('tweet', id, kept.problem)
    return json({ error: 'x', says: 'X answered with a post the Hall of Fame cannot show.' }, { status: 502 })
  }
  return json({ post: kept.value })
}
