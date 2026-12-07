import type { Collection } from '../content.js'

/** Portfolio: the companies, and the verticals they are filed under (the desk's src/data/portfolio.ts). A
 * company is in a vertical by the vertical's id, which for the thirteen the site was built with is made from
 * the name each was built with ("deep-tech"), whatever it is called now. A company's logo is not set here: one
 * it has stays with it, and a new company shows its initial on a plain tile, as a company with no logo does. */
export const FINDER: Collection[] = [
  {
    id: 'finder.verticals',
    app: 'finder',
    name: 'Verticals',
    one: 'vertical',
    title: 'name',
    most: 40,
    least: 1,
    // (Dom, 8 Dec: "Remove 'the verticals down the side...' write-up explainer")
    fields: [{ id: 'name', name: 'Name', kind: 'text', max: 40, required: true }],
  },
  {
    id: 'finder.companies',
    app: 'finder',
    name: 'Companies',
    one: 'company',
    title: 'name',
    line: 'line',
    most: 200,
    least: 1,
    apart: true,
    note: 'Every company, in Shrug’s order.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 40, required: true },
      { id: 'vertical', name: 'Shown in', kind: 'ref', list: 'finder.verticals' },
      { id: 'link', name: 'Link', kind: 'link', max: 300, placeholder: 'https://…', hint: 'Its site, or its case study on shrug.notion.site. Left empty, it has no website button.' },
      { id: 'line', name: 'Line', kind: 'text', max: 90, hint: 'One line on what it does.' },
      { id: 'note', name: 'What became of it', kind: 'text', max: 60, placeholder: 'Acquired by …', hint: 'Only for a company with no link: written where the link shows.' },
    ],
  },
]
