import { useEffect, useId } from 'react'
import { isWebAddress } from '../../store/shared/content'
import { Row } from '../kit/parts/Row'
import { Window } from '../kit/window'
import { useShownMade } from '../os/made'
import { closeApp } from '../os/wm'
import { SideLabel } from './ui'

// An app made on the desk, opened (Dom, 9 Dec: "This will load as the existing notes app once-clicked, with a note added
// containing the name/description and a link (as it would in notes, you can simply duplicate that app)"): the Notes window
// (apps/Notes.tsx), its layout and its styles, holding one note. Its title is the app's name, what it says is the app's
// description, and under that is its link, as a link in a note is drawn, opening in a tab of its own. The window is called
// by the app's name and wears its icon in the Dock (os/made.ts).

export function MadeApp() {
  const app = useShownMade()
  const titleId = useId()
  // Deleted (or hidden) while it is open, or opened with none to show: the window closes
  useEffect(() => {
    if (!app) closeApp('made')
  }, [app])
  if (!app) return null
  const paragraphs = app.description.split(/\n{2,}/).map((one) => one.trim()).filter(Boolean)
  // (a page on the web, and nothing else, as it was kept: store/shared/content.ts, `isWebAddress`)
  const link = app.link && isWebAddress(app.link) ? app.link : ''
  return (
    <Window
      className="app faq"
      title={app.name}
      sidebarWidth={264}
      lightsSize="large"
      barSize="tall"
      sidebar={
        <div className="side side--notes">
          <SideLabel count={1}>Notes</SideLabel>
          <div className="side__list scrolls">
            <Row className="faq-row" pad={10} aria-current selected title={app.name} preview={paragraphs[0] ?? link} />
          </div>
        </div>
      }
      body={{ className: 'faq__body scrolls', tabIndex: 0, role: 'group', 'aria-labelledby': titleId }}
    >
      <article className="faq__note" data-made-note={app.id}>
        <h2 id={titleId} className="faq__title">
          {app.name}
        </h2>
        <div className="answer faq__answer" data-made>
          {paragraphs.map((words, i) => (
            <p key={i}>{words}</p>
          ))}
          {link && (
            <p>
              <a className="answer__link" href={link} target="_blank" rel="noopener noreferrer" draggable={false} data-made-link>
                {link}
                <span className="sr-only">, opens in a new tab</span>
              </a>
            </p>
          )}
        </div>
      </article>
    </Window>
  )
}
