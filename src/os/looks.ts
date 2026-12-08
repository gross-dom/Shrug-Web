import { isSettable } from '../../store/shared/settings'
import { APPS, type AppId } from './apps'
import { createStore, useStore } from './store'

// An app's name and icon as Shrug's team has set them in Settings (Dom, 9 Dec: "Add the ability to change app names
// and app icons inside Settings"; the list is store/shared/lists/apps.ts, Names and Icons, and its desk half
// src/content/apps.ts). A name given there is written over the app's own (`APPS[id].name`, which everything that names
// an app reads as it is drawn), and the name it was built with is kept here, so that a name left empty is that one
// again. The desk's parts that are always there (the desk's icons, the Dock, the menu bar, a window's frame, Apps,
// Settings, the phone's Home Screen) read `looks` as well, so that they are drawn again when a name or an icon changes.
// An icon uploaded there is drawn in place of the app's own, cut to the same rounded square (os/icons.tsx, phone/icons.tsx).
//
// 2002's desk, where design is paused, is as it was built: no name or icon set here is drawn there.

/** Each app's name as it was built. */
export const BUILT_NAMES = Object.fromEntries(Object.keys(APPS).map((id) => [id, APPS[id as AppId].name])) as Record<AppId, string>

export interface Looks {
  /** The names set, by app: only those that are set. */
  names: Partial<Record<AppId, string>>
  /** The icons uploaded, by app: their addresses. */
  icons: Partial<Record<AppId, string>>
  /** Whether they are drawn: not in 2002. */
  on: boolean
}

export const looks = createStore<Looks>({ names: {}, icons: {}, on: true })

/** The names and icons set, from the list's things (its desk half draws them here). */
export function setLooks(items: readonly { id: string; name?: unknown; icon?: unknown }[]) {
  const names: Partial<Record<AppId, string>> = {}
  const icons: Partial<Record<AppId, string>> = {}
  for (const item of items) {
    if (!isSettable(item.id)) continue
    const name = typeof item.name === 'string' ? item.name.trim() : ''
    const icon = typeof item.icon === 'string' ? item.icon.trim() : ''
    if (name) names[item.id] = name
    if (icon) icons[item.id] = icon
  }
  looks.set((s) => ({ ...s, names, icons }))
}

/** Drawn or not: 2002's desk is as it was built. */
export const drawLooks = (on: boolean) => looks.set((s) => (s.on === on ? s : { ...s, on }))

// (each app's name, as it is to be read now, written over its own)
looks.subscribe(() => {
  const { names, on } = looks.get()
  for (const id of Object.keys(BUILT_NAMES) as AppId[]) APPS[id].name = (on && names[id]) || BUILT_NAMES[id]
})

/** The icon uploaded for an app, where there is one and it is drawn. */
export const iconOf = (id: string, s: Looks = looks.get()): string | null => (s.on ? (s.icons[id as AppId] ?? null) : null)
/** The name set for an app, where there is one and it is drawn (its name is then this wherever it is read). */
export const nameOf = (id: string, s: Looks = looks.get()): string | null => (s.on ? (s.names[id as AppId] ?? null) : null)

/** For the parts that name apps: a number that changes whenever a name or an icon does, so that they are drawn again. */
export const useLooks = () => useStore(looks, (s) => s)
