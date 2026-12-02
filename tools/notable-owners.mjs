import { existsSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// Workspace's Notable Owners, with the pages that are left out really left out (src/data/notable-owners.ts).
//
// The document is a picture of each page of Dom's PDF (public/workspace/notable-owners/NN.webp, NN-m.webp,
// NN-s.webp), and src/data/notable-owners.json says what there is: every page's number, size and words, and
// "leftOut", the numbers of the pages a visitor is not to be shown. That list is the one place a page is left
// out, and this is what makes it so everywhere: a page listed there
//   - is not in the data the site's script is given (its number, its size and its words are taken out of the
//     JSON as it is read, so nothing of it is in what a visitor fetches);
//   - has no pictures in the site that is built (they are taken out of the build's folder once public/ has been
//     copied into it);
//   - and is not served by the dev server either (its pictures answer 404).
// The pictures themselves stay in public/, in the repo, so a page is put back by taking its number out.

const here = dirname(fileURLToPath(import.meta.url))
const DATA = resolve(here, '../src/data/notable-owners.json')
/** Where the pictures are, under public/ and so under the site's own address. */
const FOLDER = 'workspace/notable-owners'
/** A page's pictures, by its number: 05.webp, 05-m.webp, 05-s.webp. */
export const picturesOf = (n) => ['', '-m', '-s'].map((tail) => `${String(n).padStart(2, '0')}${tail}.webp`)

/** The numbers of the pages left out, as the list has them now. */
export const leftOut = () => {
  const list = existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')).leftOut : []
  return Array.isArray(list) ? list.filter((n) => Number.isInteger(n)) : []
}

/** The data as the site's script is given it: without the pages left out. */
export const shown = (text) => {
  const data = JSON.parse(text)
  const out = Array.isArray(data.leftOut) ? data.leftOut : []
  return JSON.stringify({ ...data, pages: data.pages.filter((page) => !out.includes(page.n)) })
}

/** Takes the pictures of the pages left out from a folder the site has been built into. Says which files went. */
export const prune = (dir, out = leftOut()) => {
  const gone = []
  for (const name of out.flatMap(picturesOf)) {
    const file = join(dir, FOLDER, name)
    if (!existsSync(file)) continue
    rmSync(file)
    gone.push(name)
  }
  return gone
}

/** A plugin for vite.config.ts. */
export function notableOwners() {
  let outDir = resolve(here, '../dist')
  return {
    name: 'shrug:notable-owners',
    enforce: 'pre',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    // (the JSON as it is on disk has every page: the script is given the ones that are shown)
    transform(code, id) {
      return id.split('?')[0] === DATA ? { code: shown(code), map: null } : null
    },
    closeBundle() {
      prune(outDir)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const asked = new RegExp(`/${FOLDER}/(\\d+)(?:-[ms])?\\.webp$`).exec((req.url ?? '').split('?')[0] ?? '')
        if (!asked || !leftOut().includes(Number(asked[1]))) return next()
        res.statusCode = 404
        res.end()
      })
    },
  }
}
