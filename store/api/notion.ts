import { pageRecords } from '../../api/_lib/notion-pages.js'
import { teamAsking } from './_lib/team.js'
import { json } from './_lib/http.js'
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

const SAYS = {
  link: 'That is not a link to a Notion page. In Notion, use Share → Publish, and copy the link it gives.',
  gone: 'Notion has no published page at that link. In Notion, use Share → Publish to put the page on the web, then copy its link.',
  notion: 'Notion did not answer. Try again in a minute.',
}

export async function GET(request: Request) {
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
