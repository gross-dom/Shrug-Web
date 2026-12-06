import { begin, register } from '../os/content'
import { notes } from './notes'
import { youtube } from './youtube'
import { spotifyEpisodes, spotifyPlaylists } from './spotify'
import { weather } from './weather'
import { quicktime } from './quicktime'
import { netflix } from './netflix'
import { wallpapers } from './wallpapers'

// The desk's half of every list Shrug's team edits in Settings (os/content.ts says what that is; the other
// half, a list's fields and limits, is store/shared/lists). This is read before the desk is drawn (main.tsx):
// each list is told of, which reads what the site was built with, and then whatever this browser has kept of
// what the team has saved is drawn over it.

for (const adapter of [notes, youtube, spotifyEpisodes, spotifyPlaylists, weather, quicktime, netflix, wallpapers]) register(adapter)
begin()
