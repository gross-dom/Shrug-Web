import type { Collection } from '../content.js'
import { MOST_POST, postIn } from '../tweet.js'

/** The companies the Hall of Fame's posts are filed under as the site was built (the desk's src/data/halloffame.ts). */
export const FILED_UNDER = ['Varda', 'ModRetro', 'Hadrian', 'Eight Sleep', 'Superhuman', 'Opal', 'Loyal', 'Anduril', 'Copilot', 'Antares', 'AMCA', 'Sandbox VR', 'MoonPay', 'Cameo', 'Superplastic', 'Liquid Death', 'W', 'Atoms', 'Feastables', 'Khloud']
/** How many people "Who's talking" lists. */
export const MOST_VOICES = 5
/** A handle on X as it is typed (with its @, or as their page's address), as X has it: "@naval" is "naval". */
export const handleOf = (typed: string) => (/^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/@?([A-Za-z0-9_]{1,15})/i.exec(typed.trim())?.[1] ?? /^@?([A-Za-z0-9_]{1,15})$/.exec(typed.trim())?.[1] ?? '')
/** A company's id among the choices: its name in small letters, a hyphen for anything else. */
export const filedId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** Hall of Fame: the companies its posts are filed under, the posts, in the order its Portfolio tab has them, and who is listed under "Who's talking" (the desk's src/data/halloffame.ts). Closed to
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
    name: 'Companies',
    one: 'company',
    title: 'name',
    most: 60,
    least: 1,
    note: 'The names down the side of the window. A new one shows once a post is filed under it. Hiding one hides its posts.',
    fields: [{ id: 'name', name: 'Name', kind: 'text', max: 40, required: true }],
  },
  {
    id: 'halloffame.posts',
    app: 'halloffame',
    name: 'Portfolio',
    one: 'post',
    many: 'posts',
    title: 'by',
    line: 'words',
    most: 200,
    closed: true,
    apart: true,
    note: 'Every post, in the order of the Portfolio tab. Add one with “+ Add Tweet…” and its link on X.',
    fields: [
      { id: 'about', name: 'Company', kind: 'ref', list: 'halloffame.categories' },
      { id: 'by', name: 'Posted by', kind: 'text', max: 80, fixed: true },
      { id: 'words', name: 'It begins', kind: 'text', max: 120, fixed: true },
      // (a post added by its link: the whole of it. Empty for the ones the site was built with)
      { id: 'post', name: 'Post', kind: 'data', max: MOST_POST, check: postIn },
    ],
  },
  // (Dom, 8 Dec: "Add the ability to change 'Who's talking'". As the site was built they are the five whose posts
  // here were liked the most, and they follow the posts until this list is changed)
  {
    id: 'halloffame.voices',
    app: 'halloffame',
    name: 'Who’s talking',
    one: 'person',
    title: 'name',
    line: 'handle',
    most: MOST_VOICES,
    note: 'The people listed beside the posts, in this order.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 60, required: true },
      { id: 'handle', name: 'X handle', kind: 'text', max: 40, required: true, placeholder: '@name' },
      { id: 'picture', name: 'Picture', kind: 'picture', longest: 192, hint: 'Only for someone with no post here.' },
    ],
  },
]
