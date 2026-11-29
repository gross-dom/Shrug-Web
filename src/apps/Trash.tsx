import { useEffect } from 'react'
import { Window } from '../kit/window'
import { useThen } from '../os/era'
import { useStore } from '../os/store'
import { closeApp, wm } from '../os/wm'
import '../styles/desk/investors.css'

// Trash: the last thing in the Dock of 2002 (Change Era), as it was the last thing in that Dock. It opens as
// the Finder's window on it did: its name in the bar, what is in it, and how many things at its foot. There
// is nothing in it. It is that year's alone: today's Dock has no Trash, so a window of it left open when the
// desk goes back to today is put away.
export function TrashApp() {
  const then = useThen()
  const open = useStore(wm, (s) => s.wins.trash.open)
  useEffect(() => {
    if (open && !then) closeApp('trash')
  }, [open, then])
  return (
    <Window className="app portal" title="Trash" lightsSize="large" barSize="tall" body={{ className: 'portal__body', role: 'group', 'aria-label': 'Trash: no items' }}>
      <div className="portal__empty" />
      <p className="portal__foot">0 items</p>
    </Window>
  )
}
