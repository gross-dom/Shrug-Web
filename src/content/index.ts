import { begin, register } from '../os/content'
import { appLooks, appsMade } from './apps'
import { figma } from './figma'
import { companies, verticals } from './finder'
import { categories, halloffame, voices } from './halloffame'
import { investorsDone, investorsFirst, investorsIntro, investorsLast, investorsNew, investorsReturning } from './investors'
import { mail, mailEmails, mailOptions } from './mail'
import { conversations, lines, messages } from './messages'
import { modretro } from './modretro'
import { netflix } from './netflix'
import { notepad } from './notepad'
import { folders, notes } from './notes'
import { boothWall, boothZoom } from './photobooth'
import { quicktime } from './quicktime'
import { spotifyEpisodes, spotifyPlaylists } from './spotify'
import { terminal } from './terminal'
import { sections, wallpapers } from './wallpapers'
import { weather } from './weather'
import { write } from './write'
import { youtube, youtubePlaylist } from './youtube'

// The desk's half of every list Shrug's team edits in Settings (os/content.ts says what that is; the other
// half, a list's fields and limits, is store/shared/lists). This is read before the desk is drawn (main.tsx):
// each list is told of, which reads what the site was built with, and then whatever this browser has kept of
// what the team has saved is drawn over it.

const ADAPTERS = [
  folders,
  notes,
  youtubePlaylist,
  youtube,
  conversations,
  lines,
  messages,
  companies,
  verticals,
  terminal,
  categories,
  halloffame,
  voices,
  spotifyEpisodes,
  spotifyPlaylists,
  weather,
  quicktime,
  netflix,
  figma,
  sections,
  wallpapers,
  boothWall,
  boothZoom,
  modretro,
  investorsIntro,
  investorsFirst,
  investorsNew,
  investorsReturning,
  investorsLast,
  investorsDone,
  write,
  mailOptions,
  mail,
  notepad,
  mailEmails,
  appLooks,
  appsMade,
]

for (const adapter of ADAPTERS) register(adapter)
begin()
