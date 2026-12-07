import { Fragment, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { SECTIONS_SET, WALLPAPER_SECTIONS, type SectionPicture, type WallpaperSection } from '../data/wallpaper-sections'
import { WALLPAPERS, type Wallpaper } from '../data/wallpapers'
import { Toggle } from '../kit/controls/Toggle'
import { Window } from '../kit/window'
import { focusFirst } from '../os/focus'
import { useStore } from '../os/store'
import { pickWallpaper, setWallpaper, setWallpaperAuto, wallpaper } from '../os/wallpaper'
import { useThen } from '../os/era'
import { EraNotYet } from './EraNotYet'

// The Wallpapers folder on the desk, opened: the desk's wallpapers as a photo library (it is laid out with
// the head, the tiles and the dark room for one picture that were drawn for VIP's window, and still go by
// its name: `vip…` in styles/apps.css). A press on one opens it large, where it can be put on the desk; the
// arrows step through the rest and Escape goes back to the grid. Nothing here is downloaded (Dom, 30 Nov:
// "Remove download functionality completely"). Each visit shows the next wallpaper (src/os/wallpaper.ts) until one is put on the desk by hand, and the switch
// in the bar sets it going again.
//
// Under the colorways are Dom's own sections of pictures, in his order and by his names (30 Nov: "to be
// uploaded into sections within the Wallpaper app"; src/data/wallpaper-sections.ts): Founders and Quotes,
// Shrug Vault, Tech History. A picture of theirs opens large in the same way, and can be put on the desk, where it stays until a colorway is put there or the desk is told to change each visit again
// (it is the colorways a visit moves on through). They stand where the design's twenty photographs by the
// team were to go, which were never supplied.
//
// Last of all is Company Wallpapers (Dom, 1 Dec; src/data/company-wallpapers.ts): Ramp, OpenAI, Anthropic,
// Anduril and Founders Fund, one wallpaper each. They are anyone's to put on the desk, as the rest are, and
// someone who logs in with an address at one of those companies finds theirs on the desk already
// (src/os/wallpaper.ts), and marked here as the one that is on it.
//
// The order down the window is Dom's (2 Dec: "Put company wallpapers last in the order. Start with Founders &
// Quotes, tech history, shrug vault, colorways, company wallpapers"): `ORDER`, below.

/** What the window sets out, in order: a section of pictures by its id, and the colorways among them. A
 * section this does not name (a new one) stands before the colorways. */
const ORDER = ['founders-and-quotes', 'tech-history', 'shrug-vault', 'colorways', 'company-wallpapers']
const COLORWAYS = 'colorways'
/** (Worked out as the window is drawn: Settings can re-arrange the sections, and make more. Once it has, the
 * sections stand in Settings' order, with the colorways and the companies' after them, as Dom's order has them.) */
const setOut = (): (number | typeof COLORWAYS)[] => {
  const named: (number | typeof COLORWAYS)[] = []
  for (const id of SECTIONS_SET ? [...SECTIONS_SET, COLORWAYS, 'company-wallpapers'] : ORDER) {
    const at = WALLPAPER_SECTIONS.findIndex((section) => section.id === id)
    if (id === COLORWAYS) named.push(COLORWAYS)
    else if (at >= 0) named.push(at)
  }
  const rest = WALLPAPER_SECTIONS.map((_, n) => n).filter((n) => !named.includes(n))
  const colours = named.indexOf(COLORWAYS)
  return [...named.slice(0, colours), ...rest, ...named.slice(colours)]
}

/** What a wallpaper is, for someone who is told it and not shown it. */
const describe = (w: Wallpaper) => `${w.name} wallpaper, ${w.width} by ${w.height} pixels`

/** Whether the desk shows the next wallpaper each visit: a switch in the window's bar. */
function Auto() {
  const auto = useStore(wallpaper, (s) => s.auto)
  return (
    <button type="button" className="walls-auto" role="switch" aria-checked={auto} onClick={() => setWallpaperAuto(!auto)}>
      <span>Change Each Visit</span>
      <Toggle on={auto} aria-hidden role="presentation" />
    </button>
  )
}

/** One wallpaper, large, in the grid's place. */
function Look({ index, onLook }: { index: number; onLook: (index: number | null) => void }) {
  const w = WALLPAPERS[index]!
  const on = useStore(wallpaper, (s) => s.at === index && !s.picked)
  const panel = useRef<HTMLDivElement>(null)

  // Opened, it has the keyboard: the arrows and Escape are heard here
  useEffect(() => {
    focusFirst(panel.current?.querySelector('.vip-look__close'))
  }, [])

  const step = (by: -1 | 1) => {
    if (WALLPAPERS[index + by]) onLook(index + by)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onLook(null)
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      step(e.key === 'ArrowRight' ? 1 : -1)
    }
  }

  return (
    <div ref={panel} className="vip-look walls-look" role="dialog" aria-label={`${describe(w)}. ${index + 1} of ${WALLPAPERS.length}.`} onKeyDown={keys}>
      <div className="vip-look__bar">
        <button type="button" className="vip-look__button vip-look__close" aria-label="Close" onClick={() => onLook(null)}>
          <X size={17} strokeWidth={2.4} aria-hidden />
        </button>
        <span className="vip-look__title">
          <b>{w.name}</b>
          <span>
            {w.width} × {w.height}
          </span>
        </span>
        {/* On the desk already, the button says so and does nothing more */}
        <button type="button" className="walls-act" data-on={on || undefined} aria-pressed={on} onClick={() => setWallpaper(index)}>
          {on && <Check size={14} strokeWidth={2.8} aria-hidden />}
          {on ? 'On the Desktop' : 'Set as Wallpaper'}
        </button>
      </div>
      <div className="vip-look__stage">
        <img key={w.src} className="vip-look__media" src={w.src} width={w.width} height={w.height} alt={describe(w)} draggable={false} />
        <button type="button" className="vip-look__button vip-look__step" data-side="back" aria-label="Previous" aria-disabled={index === 0 || undefined} onClick={() => step(-1)}>
          <ChevronLeft size={20} strokeWidth={2.4} aria-hidden />
        </button>
        <button type="button" className="vip-look__button vip-look__step" data-side="on" aria-label="Next" aria-disabled={index === WALLPAPERS.length - 1 || undefined} onClick={() => step(1)}>
          <ChevronRight size={20} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
    </div>
  )
}

/** What a section's picture is called on the desk: its section and itself. */
const keyOf = (section: WallpaperSection, picture: SectionPicture) => `${section.id}/${picture.id}`

/** What one is, for someone who is told it and not shown it: its name, and the words printed on it where it has any. */
const saysOf = (picture: SectionPicture) => (picture.quote ? `${picture.title}: ${picture.quote}` : picture.title)

/** One of a section's pictures, large, in the grid's place: to be put on the desk. */
function Shot({ section, index, onLook }: { section: WallpaperSection; index: number; onLook: (index: number | null) => void }) {
  const picture = section.pictures[index]!
  const key = keyOf(section, picture)
  const on = useStore(wallpaper, (s) => s.picked?.id === key)
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    focusFirst(panel.current?.querySelector('.vip-look__close'))
  }, [])
  const step = (by: -1 | 1) => {
    if (section.pictures[index + by]) onLook(index + by)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onLook(null)
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      step(e.key === 'ArrowRight' ? 1 : -1)
    }
  }
  return (
    <div ref={panel} className="vip-look walls-look walls-room" role="dialog" aria-label={`${picture.title}, from ${section.title}. ${index + 1} of ${section.pictures.length}.`} onKeyDown={keys}>
      <div className="vip-look__bar">
        <button type="button" className="vip-look__button vip-look__close" aria-label="Close" onClick={() => onLook(null)}>
          <X size={17} strokeWidth={2.4} aria-hidden />
        </button>
        <span className="vip-look__title">
          <b>{section.title}</b>
          <span>
            {index + 1} of {section.pictures.length}
          </span>
        </span>
      </div>
      <div className="vip-look__stage">
        <img key={picture.src} className="vip-look__media" src={picture.src} width={picture.width || undefined} height={picture.height || undefined} alt={saysOf(picture)} draggable={false} />
        <button type="button" className="vip-look__button vip-look__step" data-side="back" aria-label="Previous" aria-disabled={index === 0 || undefined} onClick={() => step(-1)}>
          <ChevronLeft size={20} strokeWidth={2.4} aria-hidden />
        </button>
        <button type="button" className="vip-look__button vip-look__step" data-side="on" aria-label="Next" aria-disabled={index === section.pictures.length - 1 || undefined} onClick={() => step(1)}>
          <ChevronRight size={20} strokeWidth={2.4} aria-hidden />
        </button>
      </div>
      <div className="walls-foot">
        <span>
          <b>{picture.title}</b>
          {/* (a picture added in Settings whose size was not given has none said) */}
          {picture.width > 0 && picture.height > 0 && (
            <small>
              {picture.width} × {picture.height}
            </small>
          )}
        </span>
        <span className="walls-foot__grow" />
        {/* On the desk already, the button says so and does nothing more */}
        <button type="button" className="walls-act walls-act--lead" data-on={on || undefined} aria-pressed={on} onClick={() => pickWallpaper({ id: key, src: picture.src })}>
          {on && <Check size={14} strokeWidth={2.8} aria-hidden />}
          {on ? 'On the Desktop' : 'Set as Wallpaper'}
        </button>
      </div>
    </div>
  )
}

export function WallpapersApp() {
  // (in 2002, Change Era, there is no such window: that desk wears its own picture and no other. Asked for
  //  by an address there, it says so)
  return useThen() ? <EraNotYet name="Wallpapers" /> : <WallpapersToday />
}

function WallpapersToday() {
  const at = useStore(wallpaper, (s) => (s.picked ? -1 : s.at))
  /** The picture of a section that is on the desk, if one is. */
  const picked = useStore(wallpaper, (s) => s.picked?.id ?? null)
  /** The wallpaper opened large, or none: the grid. */
  const [look, setLook] = useState<number | null>(null)
  /** The picture of a section opened large (which section, and which of its pictures), or none. */
  const [shot, setShot] = useState<{ section: number; index: number } | null>(null)
  const browse = useRef<HTMLDivElement>(null)
  /** The tile that was open, to give the keyboard back to. */
  const left = useRef(-1)

  // Back at the grid: the keyboard is on the tile that was open
  useLayoutEffect(() => {
    if (look !== null) {
      left.current = look
      return
    }
    if (left.current < 0) return
    focusFirst(browse.current?.querySelector(`[data-tile="${left.current}"]`))
    left.current = -1
  }, [look])

  return (
    <Window
      className="app vip walls"
      title="Wallpapers"
      lightsSize="large"
      barSize="tall"
      toolbar={<Auto />}
      body={{
        className: `vip__body scrolls${look !== null || shot !== null ? ' vip__body--look' : ''}`,
        tabIndex: look !== null || shot !== null ? undefined : 0,
        role: 'group',
        'aria-label': 'Wallpapers',
      }}
    >
      <div ref={browse} className="vip__browse" style={look !== null || shot !== null ? { display: 'none' } : undefined}>
        <div className="vip__head">
          {/* (its name and no line under it: Dom, 2 Dec, "Remove subtitle underneath Wallpapers") */}
          <h2 className="vip__title">Wallpapers</h2>
        </div>
        {setOut().map((n) => {
          if (n === COLORWAYS)
            return (
              <Fragment key={COLORWAYS}>
                <h3 className="walls__head">
                  Colorways <small>{WALLPAPERS.length}</small>
                </h3>
                <div className="walls__grid">
                  {WALLPAPERS.map((w, index) => (
                    <button key={w.id} type="button" className="vip-tile vip-tile--open walls-tile" data-tile={index} data-on={index === at || undefined} onClick={() => setLook(index)}>
                      <img className="vip-tile__media" src={w.small} alt="" loading="lazy" draggable={false} />
                      <span className="vip-tile__cap">
                        <b>
                          {w.name}
                          <span className="sr-only">, wallpaper{index === at ? ', on the desktop now' : ''}. Open it.</span>
                        </b>
                      </span>
                      {index === at && (
                        <span className="walls-tile__on" aria-hidden>
                          <Check size={12} strokeWidth={3.2} />
                          On the Desktop
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </Fragment>
            )
          const section = WALLPAPER_SECTIONS[n]!
          // (a section whose pictures are all hidden in Settings is left out, and not shown as an empty one)
          if (!section.pictures.length) return null
          return (
            <Fragment key={section.id}>
              <h3 className="walls__head">
                {section.title} <small>{section.pictures.length}</small>
              </h3>
              <div className="walls__grid walls__grid--photos" data-section={section.id}>
                {section.pictures.map((picture, index) => {
                  const mine = picked === keyOf(section, picture)
                  return (
                    <button key={picture.id} type="button" className="vip-tile vip-tile--open walls-photo" data-photo={keyOf(section, picture)} data-on={mine || undefined} onClick={() => setShot({ section: n, index })}>
                      <img className="vip-tile__media" src={picture.small} alt="" loading="lazy" draggable={false} />
                      <span className="vip-tile__cap">
                        <b>
                          {picture.title}
                          <span className="sr-only">
                            , from {section.title}
                            {mine ? ', on the desktop now' : ''}. Open it.
                          </span>
                        </b>
                      </span>
                      {mine && (
                        <span className="walls-tile__on" aria-hidden>
                          <Check size={12} strokeWidth={3.2} />
                          On the Desktop
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </Fragment>
          )
        })}
      </div>
      {look !== null && <Look index={look} onLook={setLook} />}
      {shot !== null && <Shot section={WALLPAPER_SECTIONS[shot.section]!} index={shot.index} onLook={(index) => setShot(index === null ? null : { section: shot.section, index })} />}
    </Window>
  )
}
