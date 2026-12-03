// Notepad's pages from the Backend page (api/_lib/notion-pages.js): every Notion page it links to, read again
// on the site itself, so that a page linked from it is in Notepad without the site being built again (Dom,
// 3 Dec: "set up a daily checker to add new pages"). Vercel's network keeps the answer for a day: the first
// visitor after that is still answered at once, with what was kept, and the pages are read again behind them.
// The window (src/apps/Notepad.tsx) asks for it when it opens, and keeps the pages the build saved
// (src/data/write-pages.json) if there is no answer.
//
// It answers
//   { from, read, pages, skipped }   the Backend page's address, when it was read, its pages as Notepad sets
//                                    them out (src/data/pages.ts), and each page that could not be set out,
//                                    with why (a block Notepad has no way to show yet, say)

import { BACKEND, backendPages } from './_lib/notion-pages.js'

const DAY = 24 * 60 * 60

export async function GET(request) {
  // (asked for as it is, with nothing after it: to Vercel's network an address with a question after it is another
  //  address, kept apart, and each would have Notion read again. There is no such address here)
  if (request?.url && new URL(request.url, 'https://shrug.invalid').search) return new Response(JSON.stringify({ error: 'address' }), { status: 404, headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=0, s-maxage=${DAY}` } })
  try {
    const { pages, skipped } = await backendPages()
    return new Response(JSON.stringify({ from: BACKEND, read: new Date().toISOString(), pages, skipped }), {
      headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=0, s-maxage=${DAY}, stale-while-revalidate=${7 * DAY}` },
    })
  } catch (error) {
    // (the Backend page itself could not be read: nothing is kept, and the window keeps the pages it has)
    return new Response(JSON.stringify({ error: 'notion', why: error instanceof Error ? error.message : String(error) }), { status: 502, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
  }
}
