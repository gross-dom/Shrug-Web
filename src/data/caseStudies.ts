import { COMPANIES } from './portfolio'

// Case studies are private: the terminal lists them and asks for an access
// request instead of showing them.

export const CASE_STUDIES = ['Varda', 'RTFKT', 'Eight Sleep', 'Feastables', 'Superplastic', 'Superhuman']

export const caseDir = (name: string) => name.toLowerCase().split(' ').join('-') + '/'

export interface PublicStudy {
  name: string
  dir: string
  url: string
}

/** The case studies anyone can read: the companies whose link in the portfolio
 * is their case study (a page of Shrug's own on Notion) and not their site.
 * The two lists are kept apart on purpose: a private case study need not be
 * of a portfolio company, and a public one is not listed among the private. */
const publicInPortfolio = (): PublicStudy[] =>
  COMPANIES.filter((company) => company.url?.startsWith('https://shrug.notion.site/'))
    .map((company) => ({ name: company.name, dir: caseDir(company.name), url: company.url! }))
    .sort((a, b) => a.name.localeCompare(b.name))
export const PUBLIC_CASE_STUDIES: PublicStudy[] = publicInPortfolio()

// ---- As Shrug's team sets them in Settings ----

/** A case study as the list in Settings has it (src/content/terminal.ts): its name, its link, and whether
 * anyone can read it. */
export interface Study {
  name: string
  url: string | null
  public: boolean
}

/** The case studies as last set; null: as built (the private ones above, and the public ones the portfolio's links make). */
let studiesSet: Study[] | null = null

/** The case studies as they are set, or as built: the private ones, then the public ones. */
export const studiesAsSet = (): Study[] => studiesSet ?? [...CASE_STUDIES.map((name) => ({ name, url: null, public: false })), ...PUBLIC_CASE_STUDIES.map((study) => ({ name: study.name, url: study.url, public: true }))]

/** The case studies as Shrug's team has set them, written over the two lists above in place: a public one is
 * one with a link to read it at, in the order of the list; any other is private. */
export function drawStudies(next: Study[]) {
  studiesSet = next
  drawCaseStudies()
}

/** The two lists made again: from the case studies as set, or, where they never were, the private ones as
 * built and the public ones from the portfolio as it is now (Settings can change its links). */
export function drawCaseStudies() {
  if (!studiesSet) return void PUBLIC_CASE_STUDIES.splice(0, PUBLIC_CASE_STUDIES.length, ...publicInPortfolio())
  CASE_STUDIES.splice(0, CASE_STUDIES.length, ...studiesSet.filter((study) => !study.public || !study.url).map((study) => study.name))
  PUBLIC_CASE_STUDIES.splice(0, PUBLIC_CASE_STUDIES.length, ...studiesSet.flatMap((study) => (study.public && study.url ? [{ name: study.name, dir: caseDir(study.name), url: study.url }] : [])))
}
