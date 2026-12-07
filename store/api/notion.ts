import { page as notepadPage, pageRecords, type NotepadPage } from '../../api/_lib/notion-pages.js'
import { publishedLately } from './_lib/items.js'
import { teamAsking } from './_lib/team.js'
import { json } from './_lib/http.js'
import { isNotionPage } from '../shared/content.js'
import { messagesIn } from '../shared/notion.js'

// A Notion page of messages, read for Settings (the desktop site's src/os/importers.ts, `importNotion`, and its
// sheet, `ImportMessages`; Dom, 7 Dec: "if it's not on iMessage it should be through a Notion page similar to the
// screenshotted one I shared previously"). One of the team pastes the link of a page Shrug has published to the
// web; this reads it as Notepad reads its pages (api/_lib/notion-pages.js: the page's own public address, no
// account, no key) and answers its messages, who said each and what (shared/notion.ts says how a page is read,
// and what it has to look like). Nothing is kept here: the messages are handed to whoever asked, to add.
//
//   GET ?url=<a published Notion page's link>      one of Shrug's team
//     200 { title, messages: [{ by, text, runs, post?, me? }], passed }
//     400 { error: 'link' }         that is not a Notion page's link
//     404 { error: 'gone' }         Notion has no published page there (not published to the web, or no such page)
//     502 { error: 'notion' }       Notion did not answer
//     403 { error: 'forbidden' }    anybody who is not of the team, all the same
//
// And a page Notepad lists, read for anybody (Dom, 8 Dec: "I should be able to add Notion URLs here, and change their
// names in the sidebar"): a page the team has added in Settings by its link (shared/lists/notepad.ts) is read here as
// the window opens, and set out as Notepad sets out the pages the site was built with (api/_lib/notion-pages.js,
// `page`), so that it is drawn as they are. Only a page on notion.site or notion.so is asked for, and only one
// Notepad's saved list has: this is no way to have the server read anything else (the team may also read a page
// they have not saved yet, to see it as they add it). The answer is kept a day, by Vercel's network as the daily
// reading of the Backend page is (api/notepad-pages.js), and by this server between.
//
//   GET ?page=<a published Notion page's link>     anybody
//     200 { page: { id, icon, title, link, blocks } }
//     400 { error: 'link' }         that is not a Notion page's link
//     404 { error: 'gone' }         not a page Notepad lists, or Notion has no published page there
//     422 { error: 'unreadable' }   a block Notepad has no way to show yet (a picture, a table, a toggle…)
//     502 { error: 'notion' }       Notion did not answer

const SAYS = {
  link: 'That is not a link to a Notion page. In Notion, use Share → Publish, and copy the link it gives.',
  gone: 'Notion has no published page at that link. In Notion, use Share → Publish to put the page on the web, then copy its link.',
  notion: 'Notion did not answer. Try again in a minute.',
}

const DAY = 24 * 60 * 60
/** The pages read for Notepad here, by their address, each for a day; and the most kept at once. */
const READ = new Map<string, { at: number; page: NotepadPage }>()
const KEEP_MOST = 60
/** The most a link may be, as the importer holds it. */
const LONGEST = 600

/** A page's address as it is compared: where it is, and nothing after it. */
const plainOf = (link: string) => {
  const url = new URL(link)
  return `${url.origin}${url.pathname}`
}

const noStore = { 'cache-control': 'no-store' }
const kept = { 'cache-control': `public, max-age=0, s-maxage=${DAY}, stale-while-revalidate=${7 * DAY}` }

async function forNotepad(request: Request, link: string): Promise<Response> {
  if (link.length > LONGEST || !isNotionPage(link)) return json({ error: 'link' }, { status: 400, headers: noStore })
  const asked = plainOf(link)
  const listed = ((await publishedLately())['notepad.pages'] ?? []).some((item) => isNotionPage(String(item.link)) && plainOf(String(item.link)) === asked)
  if (!listed && 'refuse' in (await teamAsking(request, 'notion'))) return json({ error: 'gone' }, { status: 404, headers: noStore })
  const had = READ.get(asked)
  if (had && Date.now() - had.at < DAY * 1000) return json({ page: had.page }, { headers: kept })
  try {
    const page = await notepadPage(asked)
    READ.delete(asked)
    READ.set(asked, { at: Date.now(), page })
    if (READ.size > KEEP_MOST) READ.delete(READ.keys().next().value!)
    return json({ page }, { headers: kept })
  } catch (error) {
    const status = (error as { status?: number }).status
    const name = (error as { name?: string }).name
    const said = error instanceof Error ? error.message : String(error)
    // (Notion answers a page that is not published, or not there, by refusing it, or with no page)
    if ((status && status >= 400 && status < 500) || /^Notion has no published page/.test(said)) return json({ error: 'gone' }, { status: 404, headers: noStore })
    if (status || name === 'TypeError' || name === 'TimeoutError' || name === 'AbortError') {
      console.error('notion', said)
      return json({ error: 'notion' }, { status: 502, headers: noStore })
    }
    // (read, and not a page Notepad can set out: a block it has no way to show, or no title)
    return json({ error: 'unreadable', why: said.slice(0, 300) }, { status: 422, headers: noStore })
  }
}

export async function GET(request: Request) {
  const pageAsked = new URL(request.url).searchParams.get('page')
  if (pageAsked !== null) return forNotepad(request, pageAsked.trim())
  const who = await teamAsking(request, 'notion')
  if ('refuse' in who) return who.refuse
  const link = (new URL(request.url).searchParams.get('url') ?? '').trim()
  let page: Awaited<ReturnType<typeof pageRecords>>
  try {
    page = link.length <= 600 ? await pageRecords(link) : null
  } catch (error) {
    const status = (error as { status?: number }).status
    // (Notion answers a page that is not published, or not there, by refusing it)
    if (status && status >= 400 && status < 500) return json({ error: 'gone', says: SAYS.gone }, { status: 404 })
    console.error('notion', error instanceof Error ? error.message : error)
    return json({ error: 'notion', says: SAYS.notion }, { status: 502 })
  }
  if (!page) return json({ error: 'link', says: SAYS.link }, { status: 400 })
  if (page.records[page.id]?.type !== 'page') return json({ error: 'gone', says: SAYS.gone }, { status: 404 })
  return json(messagesIn(page.records, page.id, page.origin))
}
