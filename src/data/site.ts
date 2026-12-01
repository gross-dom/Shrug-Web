// Site-wide facts and links.

/** This site's own address, where there is a browser to ask (the pages a phone is sent to are on it). */
const HERE = typeof window === 'undefined' ? '' : window.location.origin

export const SITE = {
  name: 'Shrug',
  legalName: 'Shrug Capital',
  mark: '¯\\_(ツ)_/¯',
  face: 'ツ',
  /** What Shrug is, in a sentence: under the name in About Shrug, and what a
   * search engine, a link preview or a browser that cannot draw the site
   * reads. This one says no more than the site's own testimonials
   * do; Shrug's own sentence belongs here. */
  line: 'Shrug Capital is an early-stage venture fund.',
  /** Where the site lives. The link preview's addresses are written from this (vite.config.ts). */
  url: 'https://www.shrug.vc/',
  onePager: 'https://docsend.com/view/4659mp7f5ci9zdxa',
  /** Where the store's own pages for each of the three stores are, on this site (store/). A phone followed
   * these as links, in a tab of their own, until 27 Nov; it has an app for each now, as the desktop has a
   * window (`app`), and nothing here is followed any more: a link that carries one of these addresses opens
   * the app instead (src/apps/chat-ui.tsx). */
  stores: [
    { app: 'workspace', name: 'Workspace', href: `${HERE}/vip/store/?k=chairs` },
    { app: 'store', name: 'Own', href: `${HERE}/vip/store/?k=art` },
    { app: 'books', name: 'Read', href: `${HERE}/vip/store/?k=books` },
  ] as const,
  /** How a visitor gets hold of Shrug for real: a number to text
   * (international form, '+1...') or an address to email. Neither is known
   * yet, so both are null and `reach` falls back on the one-pager. The day
   * one is written here, every place that offers a way to Shrug uses it.
   *
   * `inbox` is where a message written to Shrug on the phone is sent, with the
   * files that go with it (a deck, a one-pager: Messages, the compose button):
   * an address that takes a form by POST, the words as `text` and each file as
   * `files`, and answers 2xx once it has them. The site has one of its own to
   * use: /api/message (api/message.js), which sends what it is given to
   * Shrug by email. It is used when the site is built with
   * VITE_INBOX=/api/message, once that function has been given its sending
   * key (the file says what it needs). Until then there is no inbox: on the
   * live site a message says it was not delivered and nothing leaves the page,
   * and in the demo it is shown as delivered and says that nothing was sent. */
  contact: { sms: null as string | null, email: null as string | null, inbox: ((import.meta.env as { VITE_INBOX?: string } | undefined)?.VITE_INBOX || null) as string | null },
}

/** What About Shrug says of the firm (the window on the desktop). Each is said in the fund's own answers
 * (`FUND_FAQS` in faqs.ts, which were the site's FAQs until 2 Dec): if one changes there, it changes here. */
export const ABOUT = {
  facts: [
    { label: 'Started', value: '2017' },
    { label: 'Partners', value: 'Niv Dror, Dom Santry' },
    { label: 'Fund', value: 'V' },
  ],
  /** What it backs: a row of its own, under the others. */
  backs: 'Defense, space, energy, manufacturing and consumer brands',
}

export interface Reach {
  /** email: a message in the visitor's mail app. sms: a text. doc: neither is known, so the one-pager. */
  kind: 'email' | 'sms' | 'doc'
  /** What the button that goes there says. */
  label: string
  href: string
}

/** The way to Shrug, best first: an email, a text, and with neither the one-pager.
 * `words` go with the visitor as the message's body; `subject` is an email's. */
export function reach(words = '', subject = ''): Reach {
  const { email, sms } = SITE.contact
  const body = encodeURIComponent(words)
  if (email) {
    const query = [subject && `subject=${encodeURIComponent(subject)}`, words && `body=${body}`].filter(Boolean).join('&')
    return { kind: 'email', label: 'Email Shrug', href: `mailto:${email}${query ? `?${query}` : ''}` }
  }
  // "?&body=" is the one spelling both iOS and Android read
  if (sms) return { kind: 'sms', label: 'Text Shrug', href: `sms:${sms}${words ? `?&body=${body}` : ''}` }
  return { kind: 'doc', label: 'Read the One-pager', href: SITE.onePager }
}

/** There is a real way to write to Shrug (not only the one-pager). */
export const reachable = () => reach().kind !== 'doc'

/** The site is built to be shown round, not yet to go live: the demo, in which nothing is sent or charged
 * (src/os/account.ts). */
// (asked for with care: this file is also read when the site is built, where there is no such thing to ask)
export const DEMO = (import.meta.env as { VITE_ACCOUNT?: string } | undefined)?.VITE_ACCOUNT !== 'live'

/** The address asks for the editor's view (`?draft`): what Shrug has still to
 * supply (an FAQ's answer) is drawn as the note that says so.
 * Without it a visitor is shown a line written for them instead. */
export const DRAFT = typeof window !== 'undefined' && /[?&]draft(?![^&=]*=(0|false|off|no)(&|$))/i.test(window.location.search)

/** Whether what is still templated is shown. Mail's exchanges, the listening room's episodes, the videos, the
 * owners in Workspace: the design gives these as rows whose words are in [square brackets], for Shrug to
 * supply. A visitor never reads a note written for Shrug, so on the live site an app whose rows are all
 * still templated is left out, and its bracketed lines are not drawn. They are shown in the demo, which is
 * built to be looked at before it is live, and to the editor (`?draft`). */
export const TEMPLATED = DEMO || DRAFT
