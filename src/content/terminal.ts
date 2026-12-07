import { drawStudies, studiesAsSet } from '../data/caseStudies'
import { drawOnePager } from '../data/onepager'
import type { Adapter } from '../os/content'
import { each, slug } from './ids'

/** Terminal: the case studies (data/caseStudies.ts), private and public. */
export const terminal: Adapter = {
  id: 'terminal.studies',
  built: () => {
    const list = studiesAsSet()
    const ids = each(list.map((study) => slug(study.name)))
    return list.map((study, i) => ({ id: ids[i]!, shown: true, name: study.name, public: study.public, link: study.url ?? '' }))
  },
  draw: (items) => {
    drawStudies(items.map((item) => ({ name: String(item.name), url: String(item.link) || null, public: item.public === true })))
    // (the one-pager names the private ones)
    drawOnePager()
  },
  also: ['preview'],
}
