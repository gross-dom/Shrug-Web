import { useEffect, useState, type CSSProperties } from 'react'
import { useStore } from './store'
import { showing, wallpaper } from './wallpaper'

// The desk's wallpaper, as it is drawn: the picture showing, and, when another is put on the desk (from the
// Wallpapers window, or the View menu), for a moment under it the one it is taking over from. A wallpaper
// is not put on the desk until its picture has arrived, so one fades into the next and the desk is never
// bare between them. The picture itself is named in a property and only
// used where the desktop's wallpaper shows (os.css): a phone in the hand never fetches any of them.
// (A picture is known here by its file: one of the colorways, or one from the Wallpapers window's sections.)

const picture = (src: string) => ({ '--picture': `url('${src}')` }) as CSSProperties

export function DeskWallpaper() {
  const at = useStore(wallpaper, (s) => showing(s).src)
  const id = useStore(wallpaper, (s) => showing(s).id)
  /** The wallpaper on the desk, and the one it faded in over (until the fade is done). */
  const [shown, setShown] = useState({ on: at, id, under: null as string | null, first: true })

  useEffect(() => {
    if (at === shown.on) return
    let live = true
    const arrive = () => {
      if (live) setShown((was) => ({ on: at, id, under: was.on, first: false }))
    }
    const fetched = new Image()
    fetched.src = at
    // Drawn only once it can be: decoded where the browser can say so, loaded where it cannot
    if (typeof fetched.decode === 'function') fetched.decode().then(arrive, arrive)
    else fetched.onload = fetched.onerror = arrive
    return () => {
      live = false
    }
  }, [at, id, shown.on])

  return (
    <>
      {shown.under !== null && <div key={shown.under} className="os__picture" style={picture(shown.under)} />}
      <div
        key={shown.on}
        className="os__picture"
        // The first is simply there, as the desk is; each one after it fades in over the last
        data-arriving={shown.first ? undefined : ''}
        data-wallpaper={shown.id}
        style={picture(shown.on)}
        onAnimationEnd={() => setShown((was) => (was.under === null ? was : { ...was, under: null }))}
      />
    </>
  )
}
