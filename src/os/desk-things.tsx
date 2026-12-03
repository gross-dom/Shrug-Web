import type { ReactNode } from 'react'
import { openUpdates } from '../apps/Bench'
import { showFilm } from '../apps/QuickTime'
import { APPS, type AppId } from './apps'
import { dockPoint } from './dom'
import { AppIcon, FolderIcon, OnePagerIcon } from './icons'
import { createStore } from './store'
import { openOnePager } from './papers'
import { DESK_ICONS, focusWindow, openApp } from './wm'
import { newFolder } from './layout'

// What a folder made on the desk holds, as its window shows it (apps/Finder.tsx, FolderApp): each thing by its name,
// its picture and what it opens, as its icon on the desk or in the Dock has them. And which folder is being named.

/** The folder whose name is a field just now: one just made, or one being renamed (Surface.tsx draws the field). */
export const naming = createStore<string | null>(null)

const launch = (id: AppId) => (openApp(id, dockPoint(id)), focusWindow(id))

/** A thing that can be in a folder: its name, its picture and what pressing it does. */
export function deskThing(id: string): { name: string; icon: ReactNode; open: () => void } | null {
  if (id === 'portfolio') return { name: 'Portfolio', icon: <FolderIcon kind="disk" />, open: () => launch('finder') }
  if (id === 'wallpapers') return { name: 'Wallpapers', icon: <FolderIcon kind="pictures" />, open: () => launch('wallpapers') }
  if (id === 'one-pager') return { name: 'One-pager', icon: <OnePagerIcon />, open: openOnePager }
  if (!(id in APPS)) return null
  const app = id as AppId
  // (Updates and QuickTime Player open as they do from Apps: apps/Apps.tsx)
  const open = app === 'updates' ? openUpdates : app === 'quicktime' ? () => (showFilm(), launch('quicktime')) : () => launch(app)
  return { name: app === 'investors' ? 'Accredited Investors Only' : APPS[app].name, icon: <AppIcon id={app} />, open }
}

/** The desk's menu, let down where it was asked for: on the bare desk (`on` null) or on an icon there (Surface.tsx, DeskMenu). */
export const deskMenu = createStore<{ x: number; y: number; on: string | null } | null>(null)

/** Makes a folder on the desk (Dom, 2 Dec, evening: "Add create folder functionality on desktop with the ability to
 * name it"), where it was asked for (its icon's middle there, as a Mac puts one where the desk was pressed), or at the
 * end of the line down the right where it was asked for from a menu with no place; and its name is a field at once,
 * "untitled folder" chosen, to be typed over. */
export function makeFolder(at?: { x: number; y: number }) {
  const wide = DESK_ICONS.wide
  const tall = DESK_ICONS.pitch - DESK_ICONS.gap
  const spot = at ? { r: Math.round(Math.max(8, window.innerWidth - (at.x + wide / 2))), t: Math.round(Math.max(34, Math.min(window.innerHeight - 110 - tall, at.y - tall / 2))) } : undefined
  naming.set(newFolder(spot))
}

