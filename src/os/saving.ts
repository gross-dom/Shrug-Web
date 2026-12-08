import { content, saveLists, unsavedCount } from './content'
import { save, settings, unsaved } from './settings'
import { createStore } from './store'

// Save, wherever it is pressed: Settings' own (its foot, src/apps/Settings.tsx) and the desk's (its menu, Dom, 9 Dec:
// "Add right click save on the desktop that saves the changes made (instead of needing to go to settings)"). It is the
// one thing: who sees each app and where it is (os/settings.ts), then every list that was changed (os/content.ts).

/** Whether there is anything changed and not saved. */
export const anyUnsaved = () => unsaved(settings.get()).length + unsavedCount(content.get()) > 0

/** Saves everything that is changed and not saved. */
export async function saveAll() {
  await save()
  await saveLists()
}

/** What the desk says of a save made from it, in the corner where a notification lands (os/Surface.tsx): that it was
 * saved, or the server's own words for why it was not. It goes by itself. */
export const deskSaid = createStore<{ ok: boolean; words: string; at: number } | null>(null)

/** The desk's Save: everything, and then a word in the corner. */
export async function saveFromDesk() {
  await saveAll()
  const said = settings.get().said ?? content.get().said
  deskSaid.set({ ok: !said, words: said ?? 'Saved', at: Date.now() })
}
