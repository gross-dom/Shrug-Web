import { useEffect, useState } from 'react'
import { Window } from '../kit/window'
import { useStore } from '../os/store'
import { FAHRENHEIT, PLACES, degrees, forecastPage, isGray, readWeather, sourceOf, type Place, type Told } from '../os/weather'
import { wm } from '../os/wm'
import '../styles/era-2002-web.css'

// The weather as 2002 had it (Change Era). That system had no Weather: the forecast was a page on the web,
// and a page of the time was a table. So in that year the window is a page in a browser: the places down a
// table, each with what it is now, its sky in a word and a small picture, and the day's high and low. The
// forecasts are the same ones today's Weather shows (os/weather.ts), from the same services, which are named
// at the page's foot as they ask to be.

type Row = { place: Place; told: Told | null; failed: boolean }

/** A sky in three pictures, as a forecast page had: sun, cloud, rain. */
function Sky({ says }: { says: string }) {
  const wet = /rain|drizzle|shower|thunder|snow|sleet/i.test(says)
  const gray = wet || isGray(says)
  return (
    <svg className="es-sky" viewBox="0 0 24 20" width="24" height="20" aria-hidden>
      {!gray && <circle cx="12" cy="10" r="5.5" fill="#ffcc00" stroke="#b37a00" strokeWidth="1" />}
      {!gray && <path d="M12 1v2.5M12 16.5V19M3 10h2.5M18.5 10H21M5.6 3.6l1.8 1.8M16.6 14.6l1.8 1.8M5.6 16.4l1.8-1.8M16.6 5.4l1.8-1.8" stroke="#b37a00" strokeWidth="1.2" />}
      {gray && <path d="M6.5 14.5a4 4 0 0 1 .6-7.9 5.2 5.2 0 0 1 9.9 1.3 3.4 3.4 0 0 1-.5 6.6z" fill="#cfd4da" stroke="#6b7480" strokeWidth="1" />}
      {wet && <path d="M8 16.2l-1 2.6M12 16.2l-1 2.6M16 16.2l-1 2.6" stroke="#2a5fc0" strokeWidth="1.4" />}
    </svg>
  )
}

export function EraWeather() {
  const open = useStore(wm, (s) => s.wins.weather.open)
  const [rows, setRows] = useState<Row[]>(() => PLACES.map((place) => ({ place, told: null, failed: false })))
  useEffect(() => {
    if (!open) return
    let gone = false
    PLACES.forEach((place) => {
      readWeather(place, true).then(
        (told) => !gone && setRows((was) => was.map((row) => (row.place.id === place.id ? { place, told, failed: false } : row))),
        () => !gone && setRows((was) => was.map((row) => (row.place.id === place.id ? { place, told: null, failed: true } : row))),
      )
    })
    return () => {
      gone = true
    }
  }, [open])
  const unit = FAHRENHEIT ? '°F' : '°C'
  const sources = [...new Map(PLACES.map((place) => [sourceOf(place).name, sourceOf(place)])).values()]
  const clock = (place: Place) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: place.zone }).format(new Date())

  return (
    <Window className="app esweb" title="Weather" lightsSize="large" body={{ className: 'esweb__body' }}>
      <div className="es scrolls" data-room="weather" data-autofocus tabIndex={-1}>
        <div className="es-top">
          <span className="es-logo">
            Weather
            <small>The forecast, where Shrug is</small>
          </span>
        </div>
        <main className="es-main">
          <h1>Today’s forecast</h1>
          <table className="es-table">
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Local time</th>
                <th scope="col" className="es-num">
                  Now
                </th>
                <th scope="col">Sky</th>
                <th scope="col" className="es-num">
                  High
                </th>
                <th scope="col" className="es-num">
                  Low
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ place, told, failed }) => {
                const day = told?.days.find((d) => d.high !== null || d.low !== null)
                return (
                  <tr key={place.id}>
                    <th scope="row">
                      <a className="es-link" href={forecastPage(place)} target="_blank" rel="noopener noreferrer">
                        {place.name}
                      </a>
                    </th>
                    <td>{clock(place)}</td>
                    {told ? (
                      <>
                        <td className="es-num es-price">
                          {degrees(told.now.temp)}
                          {unit}
                        </td>
                        <td>
                          <Sky says={told.now.says} /> {told.now.says}
                        </td>
                        <td className="es-num">{day?.high != null ? `${degrees(day.high)}${unit}` : '–'}</td>
                        <td className="es-num">{day?.low != null ? `${degrees(day.low)}${unit}` : '–'}</td>
                      </>
                    ) : (
                      <td colSpan={4} className="es-note">
                        {failed ? 'The forecast did not arrive.' : 'Asking…'}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="es-note">A place’s name opens its forecast at the service that makes it.</p>
        </main>
        <p className="es-foot">
          Forecasts: {sources.map((source, i) => `${i ? '; ' : ''}${source.the ? 'the ' : ''}${source.name}${source.licence ? ` (${source.licence})` : ''}`).join('')}.
          <br />
          Best viewed at 800 × 600.
        </p>
      </div>
    </Window>
  )
}
