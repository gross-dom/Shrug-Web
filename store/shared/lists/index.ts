import type { Collection } from '../content.js'
import { NOTES } from './notes.js'
import { YOUTUBE } from './youtube.js'
import { SPOTIFY } from './spotify.js'
import { WEATHER } from './weather.js'
import { QUICKTIME } from './quicktime.js'
import { NETFLIX } from './netflix.js'
import { WALLPAPERS } from './wallpapers.js'

// Every list Shrug's team can edit in Settings (shared/content.ts says what a list is), an app to a file. The
// desk has the other half of each: what the list holds as the site was built, and how a saved list is drawn
// in its app (src/content). A list is in Settings once it is here and there.

export const COLLECTIONS: readonly Collection[] = [...NOTES, ...YOUTUBE, ...SPOTIFY, ...WEATHER, ...QUICKTIME, ...NETFLIX, ...WALLPAPERS]

export const collectionOf = (id: unknown): Collection | null => COLLECTIONS.find((collection) => collection.id === id) ?? null
export const collectionsOf = (app: string): Collection[] => COLLECTIONS.filter((collection) => collection.app === app)
