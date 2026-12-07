import type { Collection } from '../content.js'

/** The companies the Hall of Fame's posts are filed under as the site was built (the desk's src/data/halloffame.ts). */
export const FILED_UNDER = ['Varda', 'ModRetro', 'Hadrian', 'Eight Sleep', 'Superhuman', 'Opal', 'Loyal', 'Anduril', 'Copilot', 'Antares', 'AMCA', 'Sandbox VR', 'MoonPay', 'Cameo', 'Superplastic', 'Liquid Death', 'W', 'Atoms', 'Feastables', 'Khloud']
/** A company's id among the choices: its name in small letters, a hyphen for anything else. */
export const filedId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** Hall of Fame: the posts, in the order its Portfolio tab has them (the desk's src/data/halloffame.ts). Closed:
 * a post is read from X with its pictures by a tool (tools/modretro-tweets.mjs), which Settings cannot do. Who
 * posted it and its first words are here to tell it by; they are as it was posted, and are not changed here. */
export const HALL_OF_FAME: Collection[] = [
  {
    id: 'halloffame.posts',
    app: 'halloffame',
    name: 'Posts',
    one: 'post',
    title: 'by',
    line: 'words',
    most: 200,
    closed: true,
    note: 'In the order of the Portfolio tab: first the posts with no heading, then each company’s under its name, the companies in the order they first come. For You shows them all, shuffled.',
    fields: [
      { id: 'about', name: 'Filed under', kind: 'choice', choices: FILED_UNDER.map((name) => ({ id: filedId(name), name })) },
      { id: 'by', name: 'Posted by', kind: 'text', max: 80, hint: 'As it was posted, to tell it by: what is typed here is not shown anywhere.' },
      { id: 'words', name: 'It begins', kind: 'text', max: 120, hint: 'As it was posted, to tell it by: what is typed here is not shown anywhere.' },
    ],
  },
]
