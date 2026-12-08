import type { Collection } from '../content.js'

/** The desk's own two lists, kept with the apps' lists so that Save, History and the server's checks are theirs too.
 * Their app is Apps (the desk's `apps`), which Settings shows no pane for: Settings draws them itself.
 *
 * Names and Icons (Dom, 9 Dec: "Add the ability to change app names and app icons inside Settings"): a thing to each
 * app Settings lists, by the app's id. Its name, where one is given, is the app's name wherever the app is named, on
 * the desk and on the phone; and its icon, where one is uploaded, is the app's icon. Left empty, the app is as it was
 * built. Nothing is added to it: a thing is there for each app.
 *
 * Created Apps (Dom, 9 Dec: "a right click on the desktop function called "Create App" … where Niv can upload an app
 * icon, give it a name, add in a description and a link"): a thing to each app made on the desk, which is on
 * everybody's desk once it is saved, and opens as a note in a window after Notes' (the desk's src/apps/Made.tsx).
 * Its link is a page on the web and nothing else. */
export const APPS_OWN: Collection[] = [
  {
    id: 'apps.looks',
    app: 'apps',
    name: 'Names and Icons',
    one: 'app',
    title: 'app',
    most: 60,
    closed: true,
    fields: [
      // (the app's own name, as it was built: what History calls the thing by)
      { id: 'app', name: 'App', kind: 'text', max: 40, fixed: true },
      { id: 'name', name: 'Name', kind: 'text', max: 30 },
      { id: 'icon', name: 'Icon', kind: 'picture', max: 400, longest: 256 },
    ],
  },
  {
    id: 'apps.made',
    app: 'apps',
    name: 'Created Apps',
    one: 'app',
    title: 'name',
    line: 'link',
    most: 24,
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 30, required: true },
      { id: 'icon', name: 'Icon', kind: 'picture', max: 400, longest: 256 },
      { id: 'description', name: 'Description', kind: 'long', max: 2000 },
      { id: 'link', name: 'Link', kind: 'link', of: 'web', placeholder: 'https://…' },
    ],
  },
]
