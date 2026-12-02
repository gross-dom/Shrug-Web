import type { AppId } from './apps'
import { createStore } from './store'

// Apps (Dom, 1 Dec: "Apps (preview) app is a new app which looks like a search screen for apps. Add in the apps
// that we currently have inside Bench"). It is after macOS 26's Apps, which took Launchpad's place there: a sheet
// of glass in the middle of the screen with a field to search at its head and the apps under it, each its icon
// over its name (src/apps/Apps.tsx draws it). It stands where the Bench folder stood, in the desk's bottom right
// corner, and holds what the Bench held.
//
// It is a panel over the desk and not a window, as a Mac's is: it has no lights, it is not in the Dock while it
// is up, and it goes when something is opened from it, when Escape is pressed, or at a press anywhere else.
// So the window manager does not keep it: this is whether it is up, and what asks for it (its icon on the desk,
// an address that names it, `open apps` in the Terminal, the Go menu) comes through `openApp('apps')`
// (os/wm.ts), which lets it down.

/** The one thing in Apps that is a document and not an app: the one-pager, which opens in Preview. */
export const ONE_PAGER_FILE = 'one-pager'
export type InApps = AppId | typeof ONE_PAGER_FILE

/** What Apps holds. To list another app in it, add its id here, and that is all: its name, its icon and what
 * opens are the app's own (os/apps.ts, os/icons.tsx). The panel sets them out by name, as a Mac does. */
// (Case Studies, Notepad, Write and the one-pager are in it, and out of the Dock and off the desk: Dom, 2 Dec, "Move
// Write app to inside the Apps folder", "Put Case Studies within the Apps app", "Put One-Pager within the Apps app",
// "Put Notepad within the Apps app". The one-pager wears the icon it had on the desk, and opens in Preview as it did)
// (and Song since the evening of 2 Dec: Dom, "Please put Spotify inside the Apps folder")
export const IN_APPS: InApps[] = ['quicktime', 'updates', 'weather', 'portal', 'terminal', 'notepad', 'write', ONE_PAGER_FILE, 'spotify']

/** What was in the Dock or out on the desk until 2 Dec, and is in Apps now (os/layout.ts keeps it out of both). */
export const INTO_APPS: string[] = ['terminal', 'notepad', 'write', ONE_PAGER_FILE, 'spotify']

/** Whether the panel is up, and for what: Apps, or a folder made on the desk (its id), which opens as Apps does, the
 * same panel headed by the folder's name with what is in it (apps/Apps.tsx, FolderPanel; Dom, 2 Dec, evening). */
export const appsPanel = createStore<{ open: boolean; folder?: string }>({ open: false })

export const showApps = () => appsPanel.set((s) => (s.open && !s.folder ? s : { open: true }))
export const showFolder = (folder: string) => appsPanel.set((s) => (s.open && s.folder === folder ? s : { open: true, folder }))
export const hideApps = () => appsPanel.set((s) => (s.open ? { open: false } : s))
