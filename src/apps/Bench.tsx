import type { ReactNode } from 'react'
import { Window } from '../kit/window'
import { account, askLogIn, docsOf } from '../os/account'
import { APPS, type AppId } from '../os/apps'
import { dockPoint, IN_BENCH } from '../os/dom'
import { nameThen, useThen } from '../os/era'
import { held } from '../os/held'
import { AppIcon, FolderIcon } from '../os/icons'
import { useStore } from '../os/store'
import { focusWindow, openApp } from '../os/wm'
import { showFilm } from './QuickTime'
import '../styles/desk/investors.css'

// Bench (Dom, 30 Nov: "move Quicktime, Updates, the Weather widget (now just a weather app), Investor Portal
// inside a folder on the bottom right of the desktop called 'Bench'"). A folder, opened as a folder is on a
// Mac: its name in the bar, what is in it set out as icons with their names under them, and how many things
// at its foot. Each opens what it opened when it was out on the desk: QuickTime Player its first film, the
// Updates folder what is theirs to read (or Log In, for someone it has nothing for), Weather the forecast,
// and Investor Portal its empty window.
//
// Since 1 Dec it is 2002's alone, where design is paused and the desk is as it was drawn: on today's desk Apps
// stands in its place and holds the same four (apps/Apps.tsx; Dom, "Add in the apps that we currently have inside
// Bench"), and whatever asks for the Bench there is given Apps (os/wm.ts, openApp). `openUpdates` is both's.

/** Opens the Updates folder: with nothing in it that anyone may read, and nobody logged in, it lets down Log
 * In, which says what it was opened for. Otherwise the window opens: what is theirs to read, and what is locked. */
export function openUpdates() {
  if (account.get().status !== 'member' && !docsOf(account.get()).length) return askLogIn('updates')
  openApp('updates', dockPoint('updates'))
  focusWindow('updates')
}

const open = (id: AppId) => (openApp(id, dockPoint(id)), focusWindow(id))

export function BenchApp() {
  const then = useThen()
  const locked = useStore(account, (s) => !(s.status === 'member' && s.roles.includes('LP')))
  const items: { id: AppId; name: string; icon: ReactNode; open: () => void }[] = IN_BENCH.filter((id) => !held(id)).map((id) => ({
    id,
    name: nameThen(id, APPS[id].name, then),
    icon: id === 'updates' ? <FolderIcon locked={locked} kind="documents" /> : id === 'portal' ? <FolderIcon /> : <AppIcon id={id} />,
    open: id === 'updates' ? openUpdates : id === 'quicktime' ? () => (showFilm(), open('quicktime')) : () => open(id),
  }))
  return (
    <Window className="app portal bench" title="Bench" lightsSize="large" barSize="tall" body={{ className: 'portal__body' }}>
      <ul className="bench__items" aria-label="In Bench">
        {items.map((item) => (
          <li key={item.id}>
            <button type="button" className="bench__item" data-bench={item.id} aria-label={`${item.name}${item.id === 'updates' && locked ? ', locked' : ''}`} onClick={item.open}>
              <span className="bench__icon">{item.icon}</span>
              <span className="bench__name">{item.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="portal__foot">
        {items.length} {items.length === 1 ? 'item' : 'items'}
      </p>
    </Window>
  )
}
