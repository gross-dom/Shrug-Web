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

/** What Apps holds. To list another app in it, add its id here, and that is all: its name, its icon and what
 * opens are the app's own (os/apps.ts, os/icons.tsx). The panel sets them out by name, as a Mac does. */
export const IN_APPS: AppId[] = ['quicktime', 'updates', 'weather', 'portal']

export const appsPanel = createStore<{ open: boolean }>({ open: false })

export const showApps = () => appsPanel.set((s) => (s.open ? s : { open: true }))
export const hideApps = () => appsPanel.set((s) => (s.open ? { open: false } : s))
