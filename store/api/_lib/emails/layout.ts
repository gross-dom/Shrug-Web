// How every email from the store is set out (Dom, 1 Dec: "We need automated emails for the following …").
//
// An email is written once, as a few plain pieces (a title, some words, a card of rows, a button), and is
// made from them twice here: as HTML, and as the plain text that goes with it. So the two always say the same
// thing, and nothing an email is told (a name, an address, a reason typed in Airtable) is ever put into the
// HTML as it came: every piece is escaped in this one place.
//
// The look is the store's, in an inbox: Shrug's name set as type (SHRUG in the heavy weight, VIP in the
// light, as the brand kit sets the wordmark; an inbox draws no outlines, so it is letters and there is no
// picture to fetch), one sans, sentence case, a rounded grey card of rows, one dark button. It is black on
// white, and the store's own dark where the reader's mail is dark. It is built the way mail programs need:
// tables, every style written on the thing it styles, no picture, nothing fetched.

/** An email, ready to hand to Resend. */
export interface Mail {
  subject: string
  html: string
  text: string
}

/** A piece of an email.
 *   title   what it is about, large
 *   head    a smaller heading, part way down
 *   words   a paragraph (`quiet`: said in grey)
 *   code    a line and the six digits it leads to, large and in a typewriter's letters
 *   rows    a card: a label and what it is, a line each (a value of several lines keeps them: an address)
 *   button  the one thing to press, and where it goes. One with nowhere to go is left out */
export type Piece = { is: 'title'; text: string } | { is: 'head'; text: string } | { is: 'words'; text: string; quiet?: boolean } | { is: 'code'; lead: string; code: string } | { is: 'rows'; rows: [label: string, value: string][] } | { is: 'button'; text: string; to: string }

export interface Letter {
  subject: string
  /** What an inbox shows after the subject, before the email is opened. */
  preheader: string
  pieces: Piece[]
  /** Why they are getting it, at its foot; nothing for an email that needs no saying (the sign-in code). */
  why?: string
  /** Where the site is: the name at the head leads there. */
  site?: string
  /** For an email that is not strictly about something they did: where it is turned off, and what is turned off. */
  stop?: { to: string; what: string }
}

/** The colors: black on white, and the store's own dark (store/src/styles.css) where the reader's mail is dark. */
export const LIGHT = { paper: '#ffffff', card: '#f5f5f7', ink: '#0b0c10', quiet: '#5f6269', line: '#e3e3e6', button: '#0b0c10', onButton: '#ffffff' }
export const DARK = { paper: '#0c0c0d', card: '#17171a', ink: '#f5f5f7', quiet: '#a1a1a8', line: '#2e2e33', button: '#f5f5f7', onButton: '#0c0c0d' }

const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif"
const MONO = 'ui-monospace,Menlo,Consolas,monospace'
/** How wide the column is, at its widest. */
const WIDE = 560

/** Anything, made safe to put in HTML. */
export const esc = (said: unknown): string =>
  String(said ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

/** An address a link may go to: the web's, and nothing else. Anything else is no link at all. */
export const linkOf = (to: unknown): string => (typeof to === 'string' && /^https?:\/\/[^\s<>"']+$/i.test(to.trim()) ? to.trim() : '')

/** Words as plain text carries them: the marks a typeface draws put back to the ones a keyboard has. */
const plain = (said: string): string =>
  said
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, ' - ')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')

const lines = (said: string): string[] =>
  String(said ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

// ---- As HTML

const cell = (inside: string, pad: string) => `<tr><td class="e-pad" style="padding:${pad}">${inside}</td></tr>`
const type = (size: number, tall: number, color: string, more = '') => `margin:0;font-family:${SANS};font-size:${size}px;line-height:${tall}px;color:${color};word-break:break-word;overflow-wrap:anywhere;${more}`

function pieceHtml(piece: Piece): string {
  // (words with nothing in them are no piece at all: an email leaves out what it was not told)
  if ((piece.is === 'title' || piece.is === 'head' || piece.is === 'words') && !piece.text.trim()) return ''
  if (piece.is === 'title') return cell(`<h1 class="e-ink e-title" style="${type(30, 36, LIGHT.ink, 'font-weight:600;letter-spacing:-0.02em;')}">${esc(piece.text)}</h1>`, '0 32px 14px')
  if (piece.is === 'head') return cell(`<h2 class="e-ink" style="${type(20, 26, LIGHT.ink, 'font-weight:600;letter-spacing:-0.01em;')}">${esc(piece.text)}</h2>`, '14px 32px 8px')
  if (piece.is === 'words') return cell(`<p class="${piece.quiet ? 'e-quiet' : 'e-ink'}" style="${type(16, 24, piece.quiet ? LIGHT.quiet : LIGHT.ink)}">${esc(piece.text)}</p>`, '0 32px 16px')
  if (piece.is === 'code')
    return cell(`<p class="e-ink" style="${type(16, 24, LIGHT.ink)}">${esc(piece.lead)}</p>`, '0 32px 6px') + cell(`<p class="e-ink" style="margin:0;font-family:${MONO};font-size:34px;line-height:42px;font-weight:700;letter-spacing:0.08em;color:${LIGHT.ink}">${esc(piece.code)}</p>`, '0 32px 16px')
  if (piece.is === 'rows') {
    const rows = piece.rows.filter(([, value]) => lines(value).length)
    if (!rows.length) return ''
    const inside = rows
      .map(([label, value], n) => {
        const edge = n ? `border-top:1px solid ${LIGHT.line};` : ''
        // (what it is may be one long word, an email address: it is broken where it must be, so that a phone's width holds it)
        return (
          `<tr><td class="e-quiet e-line" valign="top" style="padding:12px 12px 12px 0;${edge}font-family:${SANS};font-size:15px;line-height:22px;color:${LIGHT.quiet};white-space:nowrap">${esc(label)}</td>` +
          `<td class="e-ink e-line" valign="top" align="right" style="padding:12px 0;${edge}font-family:${SANS};font-size:15px;line-height:22px;color:${LIGHT.ink};text-align:right;word-break:break-word;overflow-wrap:anywhere">${lines(value).map(esc).join('<br>')}</td></tr>`
        )
      })
      .join('')
    return cell(
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="e-card" bgcolor="${LIGHT.card}" style="background:${LIGHT.card};border-radius:16px"><tr><td style="padding:4px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${inside}</table></td></tr></table>`,
      '6px 32px 22px',
    )
  }
  const to = linkOf(piece.to)
  if (!to) return ''
  // (the cell is the button, so that Outlook, which gives a link no padding, still draws one: it is told the
  // padding on the cell, and everything else on the link)
  return cell(
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="e-button" align="center" bgcolor="${LIGHT.button}" style="background:${LIGHT.button};border-radius:999px;mso-padding-alt:14px 28px"><a class="e-on-button" href="${esc(to)}" style="display:block;padding:14px 28px;font-family:${SANS};font-size:16px;line-height:22px;font-weight:600;color:${LIGHT.onButton};text-decoration:none;border-radius:999px">${esc(piece.text)}</a></td></tr></table>`,
    '4px 32px 22px',
  )
}

/** What an inbox shows after the subject: there, and not drawn. The marks after it are nothing at all, so
 * that the email's first words are not run on after it. */
const preheaderHtml = (said: string) => `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${esc(said)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>`

function htmlOf(letter: Letter): string {
  const site = linkOf(letter.site)
  const name = `<span style="font-weight:800">SHRUG</span> <span style="font-weight:300">VIP</span>`
  const mark = `font-family:${SANS};font-size:17px;line-height:22px;letter-spacing:0.06em;color:${LIGHT.ink};text-decoration:none`
  const head = site ? `<a class="e-ink" href="${esc(site)}" style="${mark}">${name}</a>` : `<span class="e-ink" style="${mark}">${name}</span>`
  const stop = letter.stop && linkOf(letter.stop.to) ? ` <a class="e-quiet" href="${esc(linkOf(letter.stop.to))}" style="color:${LIGHT.quiet};text-decoration:underline">${esc(letter.stop.what)}</a>.` : ''
  const foot = type(13, 20, LIGHT.quiet)
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(letter.subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0;padding:0}
@media (prefers-color-scheme:dark){
.e-paper{background:${DARK.paper}!important}
.e-card{background:${DARK.card}!important}
.e-ink{color:${DARK.ink}!important}
.e-quiet{color:${DARK.quiet}!important}
.e-line{border-color:${DARK.line}!important}
.e-button{background:${DARK.button}!important}
.e-on-button{color:${DARK.onButton}!important}
}
@media (max-width:480px){
.e-pad{padding-left:20px!important;padding-right:20px!important}
.e-title{font-size:27px!important;line-height:33px!important}
}
</style>
</head>
<body class="e-paper" style="margin:0;padding:0;background:${LIGHT.paper};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%">
${preheaderHtml(letter.preheader)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="e-paper" bgcolor="${LIGHT.paper}" style="background:${LIGHT.paper}"><tr><td align="center" style="padding:0">
<!--[if mso]><table role="presentation" width="${WIDE}" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:${WIDE}px;margin:0 auto">
${cell(head, '36px 32px 30px')}
${letter.pieces.map(pieceHtml).filter(Boolean).join('\n')}
${cell(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="e-line" style="border-top:1px solid ${LIGHT.line};padding:18px 0 0"><p class="e-quiet" style="${foot}">Shrug VIP</p>${letter.why || stop ? `<p class="e-quiet" style="${foot}">${esc(letter.why ?? '')}${stop}</p>` : ''}</td></tr></table>`, '14px 32px 40px')}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`
}

// ---- As plain text

function pieceText(piece: Piece): string {
  if (piece.is === 'title' || piece.is === 'head' || piece.is === 'words') return piece.text.trim()
  if (piece.is === 'code') return `${piece.lead} ${piece.code}.`
  if (piece.is === 'rows')
    return piece.rows
      .map(([label, value]) => {
        const said = lines(value)
        // (one line beside its label; several, an address, under it)
        return !said.length ? '' : said.length === 1 ? `${label}: ${said[0]}` : `${label}:\n${said.map((line) => `  ${line}`).join('\n')}`
      })
      .filter(Boolean)
      .join('\n')
  const to = linkOf(piece.to)
  return to ? `${piece.text}: ${to}` : ''
}

function textOf(letter: Letter): string {
  const stop = letter.stop && linkOf(letter.stop.to) ? `${letter.stop.what}: ${linkOf(letter.stop.to)}` : ''
  const foot = ['Shrug VIP', letter.why ?? '', stop].filter(Boolean).join('\n')
  return plain([...letter.pieces.map(pieceText).filter(Boolean), foot].join('\n\n'))
}

/** A letter, as the email it is: its subject, its HTML, and the same in plain text. */
export const mailOf = (letter: Letter): Mail => ({ subject: letter.subject.replace(/\s+/g, ' ').trim(), html: htmlOf(letter), text: textOf(letter) })
