import type { Collection } from '../content.js'

/** Notepad: its pages, in the sidebar's order (the desk's src/data/pages.ts). Dom, 8 Dec: "I should be able to add
 * Notion URLs here, and change their names in the sidebar." A page the site was built with keeps what it says; one
 * added by its link is read from Notion by the server when Notepad opens (api/notion.ts, `?page=`). */
export const NOTEPAD: Collection[] = [
  {
    id: 'notepad.pages',
    app: 'notepad',
    name: 'Pages',
    one: 'page',
    title: 'name',
    most: 40,
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 80, hint: 'What the sidebar calls it. Left empty, the page’s own title.' },
      { id: 'link', name: 'Notion link', kind: 'link', of: 'notion', max: 600, hint: 'Its address on Notion. It must be published to the web.' },
    ],
  },
]
