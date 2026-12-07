import { begin, register } from '../os/content'
import { companies, verticals } from './finder'
import { halloffame } from './halloffame'
import { messages } from './messages'
import { notes } from './notes'
import { terminal } from './terminal'
import { youtube } from './youtube'

// The desk's half of every list Shrug's team edits in Settings (os/content.ts says what that is; the other
// half, a list's fields and limits, is store/shared/lists). This is read before the desk is drawn (main.tsx):
// each list is told of, which reads what the site was built with, and then whatever this browser has kept of
// what the team has saved is drawn over it.

for (const adapter of [notes, youtube, messages, companies, verticals, terminal, halloffame]) register(adapter)
begin()
