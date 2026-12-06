import { drawPlaces, PLACES, type Place } from '../os/weather'
import type { Adapter, Item } from '../os/content'
import { each } from './ids'

/** A number as a field holds it, kept inside its bounds (a draft is drawn as it is typed, before it is weighed). */
const within = (value: unknown, least: number, most: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(most, Math.max(least, value)) : 0)

/** Weather: its places (os/weather.ts). The widget on the desk is San Francisco's whatever they are. */
export const weather: Adapter = {
  id: 'weather.places',
  built: () => {
    // (a place's id is its name in small letters already: san-francisco)
    const ids = each(PLACES.map((place) => place.id))
    return PLACES.map((place, i): Item => ({ id: ids[i]!, shown: true, name: place.name, lat: place.lat, lon: place.lon, zone: place.zone, service: place.service ?? 'nws' }))
  },
  draw: (items) =>
    drawPlaces(
      items.map((item): Place => ({
        id: item.id,
        name: String(item.name).trim() || 'Place',
        lat: within(item.lat, -90, 90),
        lon: within(item.lon, -180, 180),
        zone: String(item.zone),
        ...(item.service === 'met' ? { service: 'met' as const } : {}),
      })),
    ),
}
