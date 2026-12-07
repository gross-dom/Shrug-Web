import type { Collection } from '../content.js'
import { MOST_POST, postIn } from '../tweet.js'

/** The companies the Hall of Fame's posts are filed under as the site was built (the desk's src/data/halloffame.ts). */
export const FILED_UNDER = ['Varda', 'ModRetro', 'Hadrian', 'Eight Sleep', 'Superhuman', 'Opal', 'Loyal', 'Anduril', 'Copilot', 'Antares', 'AMCA', 'Sandbox VR', 'MoonPay', 'Cameo', 'Superplastic', 'Liquid Death', 'W', 'Atoms', 'Feastables', 'Khloud']
/** A company's id among the choices: its name in small letters, a hyphen for anything else. */
export const filedId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** Hall of Fame: the categories its posts are filed under, and the posts, in the order its Portfolio tab has them (the desk's src/data/halloffame.ts). Closed to
 * the plain Add: a post is not typed in. The ones the site was built with were read from X with their pictures by
 * a tool (tools/modretro-tweets.mjs); since 7 Dec one of the team adds another by its link, "+ Add Tweet…" (Dom:
 * "a +add tweet button that lets the user link to the tweet"), and the server reads it from X (store/api/tweet.ts)
 * into `post`, which the form does not show: the post whole, as X sets it out, its pictures on X. Who posted it and
 * its first words are here to tell it by; they are as it was posted, and are not changed here. */
export const HALL_OF_FAME: Collection[] = [
  // (Dom, 7 Dec: "Categories to be added to the Hall of Fame app". What a post is filed under: the companies the
  // site was built with, by the id each had as a choice, and any the team adds)
  {
    id: 'halloffame.categories',
    app: 'halloffame',
    name: 'Categories',
    one: 'category',
    title: 'name',
    most: 60,
    least: 1,
    note: 'What a post is filed under: the names down the side of the window, which lists them by how many posts each has. A new one is in the window once a post is filed under it. One that is hidden hides its posts too.',
    fields: [{ id: 'name', name: 'Name', kind: 'text', max: 40, required: true }],
  },
  {
    id: 'halloffame.posts',
    app: 'halloffame',
    name: 'Posts',
    one: 'post',
    title: 'by',
    line: 'words',
    most: 200,
    closed: true,
    apart: true,
    note: 'Every post, in the order of the Portfolio tab: first the posts with no heading, then each category’s under its name, the categories in the order they first come. For You shows them all, shuffled. Add one with “+ Add Tweet…” and its link on X.',
    fields: [
      { id: 'about', name: 'Filed under', kind: 'ref', list: 'halloffame.categories', hint: 'The category it is listed under.' },
      { id: 'by', name: 'Posted by', kind: 'text', max: 80, fixed: true },
      { id: 'words', name: 'It begins', kind: 'text', max: 120, fixed: true, hint: 'A post is as it was posted on X: its words and pictures are not changed here.' },
      // (a post added by its link: the whole of it. Empty for the ones the site was built with)
      { id: 'post', name: 'Post', kind: 'data', max: MOST_POST, check: postIn },
    ],
  },
]
