import { begin, register } from '../os/content'
import { notes } from './notes'
import { youtube } from './youtube'
import { modretro } from './modretro'
import { investorsFixed, investorsNew, investorsReturning, investorsScreens } from './investors'
import { write } from './write'
import { mail } from './mail'

// The desk's half of every list Shrug's team edits in Settings (os/content.ts says what that is; the other
// half, a list's fields and limits, is store/shared/lists). This is read before the desk is drawn (main.tsx):
// each list is told of, which reads what the site was built with, and then whatever this browser has kept of
// what the team has saved is drawn over it.

for (const adapter of [notes, youtube, modretro, investorsScreens, investorsFixed, investorsNew, investorsReturning, write, mail]) register(adapter)
begin()
