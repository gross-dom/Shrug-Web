import { useEffect, useState } from 'react'
import { holds, sizeOf, type DataroomFile } from '../../store/shared/dataroom'
import { Window } from '../kit/window'
import { openRoomFile } from '../os/dataroom'
import { DocumentIcon, PdfIcon } from '../os/icons'
import { useRoomFolder } from '../os/room-folder'
import { closeApp } from '../os/wm'
import '../styles/desk/investors.css'
import '../styles/desk/room.css'

// Someone's own folder in the dataroom, opened (os/room-folder.ts): a folder as a Mac opens one, in the design of
// the desk's other folders (apps/Bench.tsx, Portal.tsx). Its name in the bar, what is in it set out as icons with
// their names under them, and how many things at its foot. A README, if Shrug's team has written one, is read
// here, in the window; a PDF opens in Preview, as every document on the desk does.

export function RoomApp(): JSX.Element {
  const room = useRoomFolder()
  const [reading, setReading] = useState(false)
  // Taken away while it is open (the team has emptied it, or stopped looking at their desk): the window closes
  useEffect(() => {
    if (!room) closeApp('room')
  }, [room])
  const readme = room?.folder.readme ?? ''
  useEffect(() => {
    if (!readme) setReading(false)
  }, [readme])
  if (!room) return <></>
  const { folder, as } = room
  const count = holds(folder)
  const open = (file: DataroomFile) => openRoomFile(file, as)

  return (
    <Window className="app portal bench room" title={folder.name} lightsSize="large" barSize="tall" body={{ className: 'portal__body' }}>
      {reading ? (
        <div className="room__readme" data-room-readme>
          <div className="room__bar">
            <button type="button" className="room__back" onClick={() => setReading(false)}>
              <svg viewBox="0 0 12 12" aria-hidden>
                <path d="M7.5 2 3.5 6l4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {folder.name}
            </button>
            <span className="room__title">README</span>
          </div>
          <div className="room__words" tabIndex={0}>
            {folder.readme}
          </div>
        </div>
      ) : count ? (
        <ul className="bench__items" aria-label={`In ${folder.name}`}>
          {folder.readme && (
            <li>
              <button type="button" className="bench__item" data-room="readme" onClick={() => setReading(true)}>
                <span className="bench__icon">
                  <DocumentIcon />
                </span>
                <span className="bench__name">README</span>
              </button>
            </li>
          )}
          {folder.files.map((file) => (
            <li key={file.id}>
              <button type="button" className="bench__item" data-room={file.id} aria-label={`${file.name}${sizeOf(file.size) ? `, ${sizeOf(file.size)}` : ''}`} onClick={() => open(file)}>
                <span className="bench__icon">
                  <PdfIcon />
                </span>
                <span className="bench__name">{file.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="portal__empty" />
      )}
      <p className="portal__foot">{reading ? 'README' : `${count} ${count === 1 ? 'item' : 'items'}`}</p>
    </Window>
  )
}
