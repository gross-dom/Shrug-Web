import { SETTABLE_APPS } from '../../store/shared/settings'
import type { Adapter, Item } from '../os/content'
import { rev } from '../os/content'
import { era } from '../os/era'
import { BUILT_NAMES, drawLooks, looks, setLooks } from '../os/looks'
import { madeApps, madeOf } from '../os/made'

// The desk's own two lists (store/shared/lists/apps.ts): each app's name and icon as Settings sets them (os/looks.ts),
// and the apps made on the desk with Create App (os/made.ts). Neither writes over an app's data: each is drawn into a
// store of its own, which what names an app, and the desk, read.

/** Names and Icons: as the site was built, a thing to each app Settings lists, with nothing set. */
export const appLooks: Adapter = {
  id: 'apps.looks',
  built: () => SETTABLE_APPS.map((id): Item => ({ id, shown: true, app: BUILT_NAMES[id], name: '', icon: '' })),
  draw: (items) => {
    const was = looks.get()
    setLooks(items)
    // (a window drawn from its app's name begins again where that name has changed, as a window does when its list does)
    const now = looks.get()
    const changed = SETTABLE_APPS.filter((id) => was.names[id] !== now.names[id] || was.icons[id] !== now.icons[id])
    if (changed.length) rev.set((r) => ({ ...r, ...Object.fromEntries(changed.map((id) => [id, (r[id] ?? 0) + 1])) }))
  },
}

/** Created Apps: none, as the site was built. */
export const appsMade: Adapter = {
  id: 'apps.made',
  built: () => [],
  draw: (items) => madeApps.set(madeOf(items)),
}

// (2002's desk, where design is paused, is drawn as it was built: no name or icon set in Settings)
const year = () => drawLooks(era.get().is !== '2002')
year()
era.subscribe(year)
