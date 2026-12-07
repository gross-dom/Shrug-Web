import { finder } from '../apps/state'
import { hostOf } from '../apps/portfolio-ui'
import { drawCaseStudies } from '../data/caseStudies'
import { remakeEditions } from '../data/editions'
import { drawFounders } from '../data/founders'
import { drawInvestors } from '../data/investors'
import { drawOnePager } from '../data/onepager'
import { companiesAsSet, drawCompanies, drawVerticals, VERTICAL_ORDER, VERTICALS, verticalsAsSet, type Company } from '../data/portfolio'
import type { AppId } from '../os/apps'
import type { Adapter } from '../os/content'
import { each, slug } from './ids'

/** A vertical's id in the list of verticals, which a company is filed under it by: made from the name it was built with. */
const verticalId = (of: string) => slug(of)
/** Each vertical the site was built with, by its id. */
const OF_ID = new Map<string, string>(VERTICAL_ORDER.map((of) => [verticalId(of), of]))
/** What the desk's data knows a vertical by: the name it was built with, or, for one made in Settings, its id. */
const keyOf = (id: string) => OF_ID.get(id) ?? id
/** What the site was built with, by id: a company keeps what Settings does not set (its key, its logos, its poster). */
const BUILT = new Map<string, Company>()

/** Everything else that is made from the portfolio, made again; and the window kept on the vertical it was
 * showing, by its name (or where it stood, for one renamed), and on the company picked, while there is one. */
function follow(draw: () => void) {
  const was = VERTICALS.map((vertical) => vertical.name)
  draw()
  const now = VERTICALS.map((vertical) => vertical.name)
  const placeOf = (at: number) => (at === -1 ? -1 : now.includes(was[at] ?? '') ? now.indexOf(was[at]!) : at < now.length ? at : -1)
  finder.set((s) => ({ ...s, vertical: placeOf(s.vertical), trail: s.trail.map(placeOf), picked: s.picked && companiesAsSet().some((company) => company.key === s.picked) ? s.picked : null }))
  drawFounders()
  drawCaseStudies()
  remakeEditions()
  drawInvestors()
  drawOnePager()
}

// (the Terminal and Messages name the companies; the Hall of Fame shows their logos; Netflix's "The Portfolio",
// the one-pager and the survey for investors are made of them)
const ALSO: AppId[] = ['terminal', 'messages', 'halloffame', 'netflix', 'preview', 'investors']

/** Portfolio: the companies (data/portfolio.ts). A new one has no logo: it shows its initial, as a company
 * with none does. Its key, which addresses name it by, is its name, or its name and its site's address where
 * another company has the name already. */
export const companies: Adapter = {
  id: 'finder.companies',
  built: () => {
    const list = companiesAsSet()
    const ids = each(list.map((company) => slug(company.key)))
    ids.forEach((id, i) => BUILT.set(id, { ...list[i]! }))
    return list.map((company, i) => ({ id: ids[i]!, shown: true, name: company.name, vertical: verticalId(company.vertical), link: company.url ?? '', line: company.blurb ?? '', note: company.note ?? '' }))
  },
  draw: (items) =>
    follow(() => {
      const keys = new Set(items.flatMap((item) => (BUILT.has(item.id) ? [BUILT.get(item.id)!.key] : [])))
      const keyFor = (name: string, url: string | null, id: string) => {
        const key = [name, url ? `${name} (${hostOf(url)})` : null, `${name} (${id})`].find((one): one is string => !!one && !keys.has(one))!
        keys.add(key)
        return key
      }
      drawCompanies(
        items.map((item): Company => {
          const was = BUILT.get(item.id)
          const url = String(item.link) || null
          return {
            key: was?.key ?? keyFor(String(item.name), url, item.id),
            name: String(item.name),
            // (one filed under no vertical there is, is in none: the window leaves it out until it is filed)
            vertical: keyOf(String(item.vertical)),
            url,
            blurb: String(item.line) || null,
            logo: was?.logo ?? null,
            logoLarge: was?.logoLarge ?? null,
            poster: was?.poster ?? null,
            note: String(item.note) || null,
          }
        }),
      )
    }),
  also: ALSO,
}

/** Portfolio: the verticals' names and their order. A new one is in the window once a company is filed under it. */
export const verticals: Adapter = {
  id: 'finder.verticals',
  built: () => verticalsAsSet().map((vertical) => ({ id: OF_ID.has(verticalId(vertical.of)) ? verticalId(vertical.of) : vertical.of, shown: true, name: vertical.name })),
  draw: (items) => follow(() => drawVerticals(items.map((item) => ({ of: keyOf(item.id), name: String(item.name) })))),
  also: ALSO,
}
