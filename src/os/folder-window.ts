import { layout, type Folder } from './layout'
import { useShownMade } from './made'
import { useRoomFolder } from './room-folder'
import { onClosed } from './reopen'
import { createStore, useStore } from './store'

// A folder made on the desk, opened: a window, in the design of Portfolio's, which is the Finder's (Dom, 3 Dec:
// "Clicking on a folder in the desktop should open the folder app (aka portfolio style design)", with a picture of a
// Finder window on his Mac of an empty folder, in place of the glass panel like Apps' it opened as until then). Its
// title is the folder's name and in it is what is in the folder, each its icon over its name, as Portfolio shows its
// companies (apps/Finder.tsx, FolderApp: the same window and the same styles, shown a different list).
//
// The window manager keeps one window for each app (os/wm.ts), so there is one folder window: it shows the folder
// opened last, as a Mac's Finder shows a folder opened from the desk in the window already open where it is asked to.
// What it showed before is kept as the Finder keeps it, a trail that Back and Forward walk. Closed, it begins again
// (os/reopen.ts): it is opened next on the folder that is opened then, with no trail behind it.

/** The folders the window has shown, in the order they were opened, and which of them it shows. */
export const folderWindow = createStore<{ trail: string[]; at: number }>({ trail: [], at: -1 })

/** The folder the window shows (its id), or null where it shows none: it was never opened on one, or it was closed. */
export const shownFolder = () => {
  const { trail, at } = folderWindow.get()
  return trail[at] ?? null
}

/** The window is to show this folder: where it shows another, that one is behind it in the trail, and what was ahead
 * of it is not, as a Finder's Back and Forward have it. (Opening the window is the caller's: Surface.tsx) */
export function showFolderIn(id: string) {
  folderWindow.set((s) => (s.trail[s.at] === id ? s : { trail: [...s.trail.slice(0, s.at + 1), id], at: s.at + 1 }))
}

/** Back (-1) or Forward (1) along the folders it has shown, where there is one that way that is still on the desk. */
export function stepFolder(by: -1 | 1) {
  const { trail, at } = folderWindow.get()
  const folders = layout.get().folders
  for (let to = at + by; to >= 0 && to < trail.length; to += by) if (folders.some((f) => f.id === trail[to])) return folderWindow.set({ trail, at: to })
}

/** Whether Back or Forward has a folder to go to. */
export const canStep = (by: -1 | 1, s = folderWindow.get(), folders = layout.get().folders) => {
  for (let to = s.at + by; to >= 0 && to < s.trail.length; to += by) if (folders.some((f) => f.id === s.trail[to])) return true
  return false
}

// (closed, it shows nothing until a folder is opened again: the rule every window keeps, Dom, 2 Dec)
onClosed('folder', () => folderWindow.set({ trail: [], at: -1 }))

/** The folder the window shows, as the desk has it now (its name as it is renamed); null where there is none, or it
 * has been deleted. */
export function useShownFolder(): Folder | null {
  const id = useStore(folderWindow, (s) => s.trail[s.at] ?? null)
  return useStore(layout, (s) => (id ? (s.folders.find((f) => f.id === id) ?? null) : null))
}

/** What a window is called where that is not its app's name: the folder window is called by the folder it shows,
 * in its frame, its lights and the Dock (os/WindowFrame.tsx, Dock.tsx). */
export function useWindowName(id: string): string | null {
  const folder = useShownFolder()
  // (and someone's own folder in the dataroom, by the name Shrug's team gave it: os/room-folder.ts)
  const room = useRoomFolder()
  // (and an app made on the desk's, by that app's name: os/made.ts)
  const made = useShownMade()
  return id === 'folder' ? (folder?.name ?? null) : id === 'room' ? (room?.folder.name ?? null) : id === 'made' ? (made?.name ?? null) : null
}
