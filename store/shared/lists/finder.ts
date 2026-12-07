import type { Collection } from '../content.js'

/** The verticals as the site was built with them (the desk's VERTICAL_ORDER in src/data/portfolio.ts), in their
 * order: what a company can be filed under. Each is known by its id whatever it is renamed to in Verticals. */
const VERTICALS = [
  { id: 'deep-tech', name: 'Deep tech' },
  { id: 'climate-and-energy', name: 'Climate and energy' },
  { id: 'creator', name: 'Creator' },
  { id: 'health', name: 'Health' },
  { id: 'consumer', name: 'Consumer' },
  { id: 'fintech', name: 'Fintech' },
  { id: 'web3', name: 'Web3' },
  { id: 'marketplaces', name: 'Marketplaces' },
  { id: 'ai', name: 'AI' },
  { id: 'products', name: 'Products' },
  { id: 'enterprise', name: 'Enterprise' },
  { id: 'social-is-hard-evan', name: '“Social is Hard” — Evan' },
  { id: 'other', name: 'Other' },
] as const

/** Portfolio: the companies, and the verticals they are filed under (the desk's src/data/portfolio.ts). A
 * company's logo is not set here: one it has stays with it, and a new company shows its initial on a plain
 * tile, as a company with no logo does. */
export const FINDER: Collection[] = [
  {
    id: 'finder.companies',
    app: 'finder',
    name: 'Companies',
    one: 'company',
    title: 'name',
    line: 'line',
    most: 200,
    least: 1,
    note: 'Every company, in Shrug’s order. Each vertical lists its own in this order too.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 40, required: true },
      { id: 'vertical', name: 'Vertical', kind: 'choice', choices: VERTICALS, hint: 'Named as the site was built. A vertical renamed in Verticals is shown by its new name.' },
      { id: 'link', name: 'Link', kind: 'link', max: 300, placeholder: 'https://…', hint: 'Its site, or its case study on shrug.notion.site. Left empty, it has no website button.' },
      { id: 'line', name: 'Line', kind: 'text', max: 90, hint: 'One line on what it does.' },
      { id: 'note', name: 'What became of it', kind: 'text', max: 60, placeholder: 'Acquired by …', hint: 'Only for a company with no link: it is said where the link would be.' },
    ],
  },
  {
    id: 'finder.verticals',
    app: 'finder',
    name: 'Verticals',
    one: 'vertical',
    title: 'name',
    most: VERTICALS.length,
    least: 1,
    closed: true,
    note: 'The verticals down the side of the window, in their order. One that is hidden hides its companies too. (A new one would need its companies filed under it, which the list of companies cannot do yet.)',
    fields: [{ id: 'name', name: 'Name', kind: 'text', max: 40, required: true }],
  },
]
