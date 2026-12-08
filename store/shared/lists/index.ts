import type { Collection } from '../content.js'
import { APPS_OWN } from './apps.js'
import { FIGMA } from './figma.js'
import { FINDER } from './finder.js'
import { HALL_OF_FAME } from './halloffame.js'
import { INVESTORS } from './investors.js'
import { MAIL } from './mail.js'
import { MESSAGES } from './messages.js'
import { MODRETRO } from './modretro.js'
import { NETFLIX } from './netflix.js'
import { NOTEPAD } from './notepad.js'
import { NOTES } from './notes.js'
import { PHOTOBOOTH } from './photobooth.js'
import { QUICKTIME } from './quicktime.js'
import { SPOTIFY } from './spotify.js'
import { TERMINAL } from './terminal.js'
import { WALLPAPERS } from './wallpapers.js'
import { WEATHER } from './weather.js'
import { WRITE } from './write.js'
import { YOUTUBE } from './youtube.js'

// Every list Shrug's team can edit in Settings (shared/content.ts says what a list is), an app to a file. The
// desk has the other half of each: what the list holds as the site was built, and how a saved list is drawn
// in its app (src/content). A list is in Settings once it is here and there.

export const COLLECTIONS: readonly Collection[] = [
  ...NOTES,
  ...YOUTUBE,
  ...MESSAGES,
  ...FINDER,
  ...TERMINAL,
  ...HALL_OF_FAME,
  ...SPOTIFY,
  ...WEATHER,
  ...QUICKTIME,
  ...NETFLIX,
  ...FIGMA,
  ...WALLPAPERS,
  ...PHOTOBOOTH,
  ...MODRETRO,
  ...INVESTORS,
  ...WRITE,
  ...MAIL,
  ...NOTEPAD,
  ...APPS_OWN,
]

export const collectionOf = (id: unknown): Collection | null => COLLECTIONS.find((collection) => collection.id === id) ?? null
export const collectionsOf = (app: string): Collection[] => COLLECTIONS.filter((collection) => collection.app === app)

/** The lists whose things are filed under a list's (a vertical's companies): each with the field that says which. */
export const filedUnder = (id: string): { collection: Collection; field: string }[] =>
  COLLECTIONS.flatMap((collection) => {
    const field = collection.fields.find((one) => one.kind === 'ref' && one.list === id)
    return field ? [{ collection, field: field.id }] : []
  })
