import { change, F, T } from './_lib/airtable.js'
import { DARK, esc, LIGHT } from './_lib/emails/layout.js'
import { stopFor } from './_lib/emails/stop.js'
import { json, read } from './_lib/http.js'
import { rowOf } from './_lib/members.js'
import { memberAsking, trouble } from './_lib/who.js'
import { hidden, POINTS } from '../shared/rules.js'

// A member turns the news on or off for themselves (Members → No emails): new arrivals, and, where there are
// points (shared/rules.ts), word of those.
//
// The link at the foot of such an email does the turning off too, for whoever it was sent to, with nobody
// signed in (/api/emails?e=…, made by _lib/emails/stop.ts; Airtable says of No emails, "Ticked from the link
// in an email's footer"). Following the link changes nothing: it brings up a page that asks, and the page's
// one button is what stops them. A mail program that looks ahead at the links in an email would otherwise
// turn a member's emails off for them. (A mail program's own Unsubscribe posts here, and that stops them at
// once: the email says so in its heading, as RFC 8058 has it.)

/** The small page the link in an email leads to: what is asked, what was done, or that the link is not one of ours. */
function page(state: 'ask' | 'done' | 'bad', email = ''): Response {
  const said = {
    // (with points off, shared/rules.ts, there are no emails about points to stop: it is the news that stops)
    ask: { title: 'Stop these emails?', words: `${POINTS ? 'Emails about points, and other news from Shrug.VIP,' : 'News from Shrug.VIP'} will stop coming to ${hidden(email)}. What is about an order of yours, and the codes you sign in with, will still come.` },
    done: { title: 'Done.', words: POINTS ? 'No more emails about points, or other news from Shrug.VIP. You can turn them back on in .VIP, under Settings.' : 'No more news from Shrug.VIP. You can turn it back on in .VIP, under Settings.' },
    bad: { title: 'This link doesn’t work.', words: 'You can turn emails off in .VIP’s Settings instead.' },
  }[state]
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="light dark">
<title>${esc(said.title)} Shrug VIP</title>
<style>
body{margin:0;background:${LIGHT.paper};color:${LIGHT.ink};font:16px/1.5 Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif}
main{max-width:496px;margin:0 auto;padding:36px 32px}
.name{margin:0 0 30px;font-size:17px;letter-spacing:.06em}.name b{font-weight:800}.name span{font-weight:300}
h1{margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:600;letter-spacing:-.02em}
p{margin:0 0 22px}
button,a.go{display:inline-block;border:0;border-radius:999px;padding:14px 28px;background:${LIGHT.button};color:${LIGHT.onButton};font:inherit;font-weight:600;text-decoration:none;cursor:pointer}
button:focus-visible,a:focus-visible{outline:3px solid ${LIGHT.quiet};outline-offset:3px}
@media (prefers-color-scheme:dark){body{background:${DARK.paper};color:${DARK.ink}}button,a.go{background:${DARK.button};color:${DARK.onButton}}button:focus-visible,a:focus-visible{outline-color:${DARK.quiet}}}
</style>
</head>
<body>
<main>
<p class="name"><b>SHRUG</b> <span>VIP</span></p>
<h1>${esc(said.title)}</h1>
<p>${esc(said.words)}</p>
${state === 'ask' ? '<form method="post"><button type="submit">Stop these emails</button></form>' : '<a class="go" href="/?open=vip&amp;at=settings">Open .VIP</a>'}
</main>
</body>
</html>`
  return new Response(html, { status: state === 'bad' ? 400 : 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex' } })
}

export async function GET(request: Request) {
  const email = stopFor(new URL(request.url).searchParams.get('e'))
  return email ? page('ask', email) : page('bad')
}

export async function POST(request: Request) {
  try {
    // By the link in an email: whoever holds it stops the emails to the address it was made for, and nothing else
    const token = new URL(request.url).searchParams.get('e')
    if (token !== null) {
      const email = stopFor(token)
      if (!email) return page('bad')
      const row = await rowOf(email)
      if (row) await change(T.members, row.id, { [F.member.noEmails]: true })
      // (an address with no account any more is sent nothing as it is: it is told the same)
      return page('done')
    }
    const who = await memberAsking(request)
    if ('refuse' in who) return who.refuse
    const on = (await read(request)).on !== false
    await change(T.members, who.row.id, { [F.member.noEmails]: !on })
    return json({ ok: true, emails: on })
  } catch (error) {
    return trouble('emails', error)
  }
}
