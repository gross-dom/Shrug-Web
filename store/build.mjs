// Builds the whole site into dist/: the card as its front page, and the store under /store/.
//
// The card (card/index.html) is one page, complete in itself: it signs a member in, and under their card is
// the way in to the store. As it is kept here it carries a stand-in for the server at its foot, for the
// click-through demo. For the real site that stand-in is taken out, so the page talks to the server in api/;
// for the demo (SHRUG_DEMO=1) it is left in, and the store is built with its own.
//
// Either way the card's page is told whether there are points, from the one place that is said (below).

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const demo = process.env.SHRUG_DEMO === '1'
const dist = resolve(here, 'dist')

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
await build({ configFile: resolve(here, 'vite.config.ts'), logLevel: 'warn' })

let card = readFileSync(resolve(here, 'card/index.html'), 'utf8')

// Whether there are points is said once, in the store's rules (shared/rules.ts, `POINTS`). The card's page
// stands alone and cannot ask there, so it is told here: the one word of its first script is written from
// the rules', each time the site is built.
const rule = /^export const POINTS(?:: boolean)? = (true|false)$/m.exec(readFileSync(resolve(here, 'shared/rules.ts'), 'utf8'))
const told = /^window\.SHRUG_POINTS = (?:true|false);$/m
if (!rule) throw new Error('shared/rules.ts has changed: could not find the switch for points (POINTS)')
if (!told.test(card)) throw new Error('card/index.html has changed: could not find where it is told whether there are points')
card = card.replace(told, `window.SHRUG_POINTS = ${rule[1]};`)

if (!demo) {
  const from = card.indexOf('<script>\n/* A stand-in for the server')
  const to = card.indexOf('</script>', from)
  if (from < 0 || to < 0) throw new Error('card/index.html has changed: could not find the demo stand-in')
  card = card.slice(0, from) + card.slice(to + '</script>'.length)
}

writeFileSync(resolve(dist, 'index.html'), card)
console.log(`${demo ? 'demo' : 'real'} site built: the card ${(card.length / 1024).toFixed(0)} KB, the store in dist/store/`)
