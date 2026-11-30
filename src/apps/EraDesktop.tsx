import { useEffect, useState } from 'react'
import { WALLPAPER_SECTIONS } from '../data/wallpaper-sections'
import { WALLPAPERS } from '../data/wallpapers'
import { Window } from '../kit/window'
import { barSays, eraPicture, setEraPicture } from '../os/era'
import { useStore } from '../os/store'
import { setWallpaper, setWallpaperAuto, wallpaper } from '../os/wallpaper'
import '../styles/era-2002-prefs.css'

// Wallpapers in 2002, as that system chose a desktop picture (Dom, 30 Nov: "App layouts. Please work through
// all of them one-by-one"; the picture of it is the Aqua Screenshot Library's, Mac OS X 10.2, the Desktop pane
// of System Preferences). It had been today's window in that year's dress: a grid of tiles, one opened large,
// buttons to put it on the desk and to download it. That system had one small window for it, and this is
// that window: its bar says "Desktop"; under it the toolbar every pane had (Show All, and the four panes kept
// to hand), which here is a picture of one and does nothing; then, on the stripes, the picture the desk has
// now in a small well with its name beside it; a pop-up to choose which collection is shown; the collection
// in a white strip that is scrolled sideways, a press on one putting it on the desk at once; and at the foot
// whether the desk changes its picture, which here is each visit.
//
// The collections are that system's own (its one picture, which 2002's desk wears until another is chosen:
// os/era.ts) and Shrug's five colorways. What today's window has besides (a picture opened large, its file
// to download, Dom's sections of pictures) is today's; one of those put on the desk there is still on it
// here, and is named in the well.

/** That system's own desktop picture, by the name its pane gave it. */
const OWN = { name: 'Aqua Blue', src: '/wallpapers/retro-mac/10-2-jaguar.jpg' }

const COLLECTIONS = [
  { id: 'apple', name: 'Apple Background Images' },
  { id: 'shrug', name: 'Shrug Colorways' },
] as const
type Collection = (typeof COLLECTIONS)[number]['id']

const TOOLS: { id: string; label: string; w: number; h: number }[] = [
  { id: 'show-all', label: 'Show All', w: 37, h: 36 },
  { id: 'displays', label: 'Displays', w: 39, h: 36 },
  { id: 'sound', label: 'Sound', w: 37, h: 36 },
  { id: 'network', label: 'Network', w: 40, h: 36 },
  { id: 'startup-disk', label: 'Startup Disk', w: 39, h: 36 },
]

export function EraDesktop() {
  const at = useStore(wallpaper, (s) => s.at)
  const auto = useStore(wallpaper, (s) => s.auto)
  /** Whether the desk wears one of Shrug's: until one is chosen it wears that system's own. */
  const ours = useStore(eraPicture, (e) => e.own)
  /** A picture from one of today's sections, put on the desk in today's window: the desk still has it here. */
  const picked = useStore(wallpaper, (s) => s.picked?.id ?? null)
  const theirs = picked ? WALLPAPER_SECTIONS.flatMap((section) => section.pictures.map((picture) => ({ key: `${section.id}/${picture.id}`, picture }))).find((one) => one.key === picked)?.picture : null
  const [shown, setShown] = useState<Collection>(ours ? 'shrug' : 'apple')
  const now = !ours ? OWN : theirs ? { name: theirs.title, src: theirs.small } : { name: WALLPAPERS[at]!.name, src: WALLPAPERS[at]!.small }
  // (the window's bar has the pane's name, while this is what the window is)
  useEffect(() => {
    barSays('wallpapers', 'Desktop')
    return () => barSays('wallpapers', null)
  }, [])
  const pictures = shown === 'apple' ? [{ key: 'own', name: OWN.name, src: OWN.src, on: !ours, put: () => setEraPicture(false) }] : WALLPAPERS.map((w, i) => ({ key: w.id, name: w.name, src: w.small, on: ours && !picked && i === at, put: () => (setWallpaper(i), setEraPicture(true)) }))
  /** The desk changes its picture (each visit, to the next of Shrug's): only where there is another to change to. */
  const changes = shown === 'shrug'
  return (
    <Window className="app prefs2002" title="Desktop" lightsSize="large" body={{ className: 'prefs2002__body' }}>
      <div className="dp">
        {/* (the toolbar every pane of System Preferences had: a picture of it, kept from the keyboard and from assistive technology) */}
        <div className="dp-tools" aria-hidden>
          {TOOLS.map((tool, i) => (
            <span key={tool.id} className="dp-tool" data-first={i === 0 || undefined}>
              <span>
                <img src={`/icons/2002/prefs-${tool.id}.png`} alt="" width={tool.w} height={tool.h} draggable={false} />
              </span>
              {tool.label}
            </span>
          ))}
        </div>
        <div className="dp-pane scrolls" data-autofocus tabIndex={-1}>
          <h2 id="dp-now">Current Desktop Picture:</h2>
          <div className="dp-current" role="group" aria-labelledby="dp-now">
            <span className="dp-well">
              <img src={now.src} alt="" draggable={false} />
            </span>
            <span className="dp-name" aria-live="polite">
              {now.name}
            </span>
          </div>
          <h2 id="dp-choose">Select an image from the collections.</h2>
          <label className="dp-row">
            <span>Collection:</span>
            <select className="dp-popup" value={shown} onChange={(e) => setShown(e.target.value as Collection)}>
              {COLLECTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="dp-strip" role="group" aria-labelledby="dp-choose" tabIndex={0}>
            {pictures.map((picture) => (
              <button key={picture.key} type="button" className="dp-pic" aria-pressed={picture.on} aria-label={`${picture.name}${picture.on ? ', on the desktop now' : ''}`} onClick={picture.put}>
                <img src={picture.src} alt="" loading="lazy" draggable={false} />
              </button>
            ))}
          </div>
          <div className="dp-foot">
            <label className="dp-check" data-off={!changes || undefined}>
              <input type="checkbox" checked={changes && auto && ours} disabled={!changes} onChange={(e) => (setWallpaperAuto(e.target.checked), e.target.checked && setEraPicture(true))} />
              Change picture:
            </label>
            <select className="dp-popup" disabled aria-label="How often" value="visit" onChange={() => {}}>
              <option value="visit">every visit</option>
            </select>
            <label className="dp-check" data-off>
              <input type="checkbox" checked={false} disabled readOnly />
              Random order
            </label>
          </div>
        </div>
      </div>
    </Window>
  )
}
