import type { Collection } from '../content.js'

/** Terminal: the case studies it lists (the desk's src/data/caseStudies.ts). A private one is listed by its
 * name, and whoever asks to read it is asked to request access; a public one is a link to where it can be read. */
export const TERMINAL: Collection[] = [
  {
    id: 'terminal.studies',
    app: 'terminal',
    name: 'Case studies',
    one: 'case study',
    title: 'name',
    line: 'link',
    most: 40,
    least: 1,
    note: 'What `ls` lists in the Terminal: the private ones first, in this order, then the public ones.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 40, required: true, hint: 'Its folder in the Terminal is this name in small letters, a hyphen for each space.' },
      { id: 'public', name: 'Public', kind: 'switch', hint: 'On, anyone can open it at its link. Off, it is private: the Terminal asks for an access request.' },
      { id: 'link', name: 'Link', kind: 'link', max: 300, placeholder: 'https://shrug.notion.site/…', hint: 'Where a public one is read. One that is public with no link is listed as private.' },
    ],
  },
]
