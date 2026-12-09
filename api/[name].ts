// The store's server, served by this site: a request for /api/<name> is handed to store/api/<name>.ts
// (store/README.md, What the real site needs). It is one file and not one for each, because Vercel's Hobby
// plan allows a deployment twelve functions and the store's server is more than twice that. The two that are the
// desktop's own, message.js and notepad-pages.js, are files of their own, and Vercel asks a file by its own
// name before it asks this one.
import * as address from '../store/api/address.js'
import * as content from '../store/api/content.js'
import * as dashboard from '../store/api/dashboard.js'
import * as dataroom from '../store/api/dataroom.js'
import * as documents from '../store/api/documents.js'
import * as domains from '../store/api/domains.js'
import * as emails from '../store/api/emails.js'
import * as event from '../store/api/event.js'
import * as file from '../store/api/file.js'
import * as history from '../store/api/history.js'
import * as link from '../store/api/link.js'
import * as me from '../store/api/me.js'
import * as order from '../store/api/order.js'
import * as pay from '../store/api/pay.js'
import * as phone from '../store/api/phone.js'
import * as products from '../store/api/products.js'
import * as profile from '../store/api/profile.js'
import * as promo from '../store/api/promo.js'
import * as settings from '../store/api/settings.js'
import * as signout from '../store/api/signout.js'
import * as start from '../store/api/start.js'
import * as store from '../store/api/store.js'
import * as stripe from '../store/api/stripe.js'
import * as text from '../store/api/text.js'
import * as upload from '../store/api/upload.js'
import * as verify from '../store/api/verify.js'
import * as wall from '../store/api/wall.js'
// (Settings' importers: a post on X for Hall of Fame, a Notion page of messages)
import * as notion from '../store/api/notion.js'
import * as tweet from '../store/api/tweet.js'
// (the dataroom's door: on the deployment that is the dataroom's, nothing is handed on for anyone who is not in)
import { mayAsk } from '../store/api/_lib/dataroom.js'

type Method = 'GET' | 'POST'
type Answers = (request: Request) => Response | Promise<Response>

const served = new Map<string, Partial<Record<Method, Answers>>>(
  Object.entries({ address, content, dashboard, dataroom, documents, domains, emails, event, file, history, link, me, notion, order, pay, phone, products, profile, promo, settings, signout, start, store, stripe, text, tweet, upload, verify, wall }),
)

/** Which of them was asked for: the last part of the path. (Vercel may hand this file the path as it was
 * asked, /api/start, or as its own with the name beside it, /api/[name]?name=start: either is read.) */
function asked(request: Request) {
  const url = new URL(request.url)
  const last = url.pathname.split('/').filter(Boolean).pop() ?? ''
  return served.has(last) ? last : (url.searchParams.get('name') ?? last)
}

const answer = (method: Method) => async (request: Request) => {
  const name = asked(request)
  const one = served.get(name)
  if (!one) return Response.json({ error: 'not found' }, { status: 404 })
  // The dataroom (store/api/_lib/dataroom.ts): there, whoever is not in is answered nothing by any door but the
  // few that are how one gets in. ("Who am I" answers them as it answers anybody who is nobody.)
  if (!(await mayAsk(request, name))) return name === 'me' ? Response.json({ status: 'anon' }) : Response.json({ error: 'anon' }, { status: 401 })
  const does = one[method]
  // (as Vercel itself answers a file that has no such method)
  if (!does) return new Response(null, { status: 405, headers: { allow: Object.keys(one).join(', ') } })
  return does(request)
}

export const GET = answer('GET')
export const POST = answer('POST')
