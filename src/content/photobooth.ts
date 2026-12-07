import { BOOTH_PHOTOS, type BoothPhoto } from '../data/booth'
import { ZOOM_SHOTS, type ZoomShot } from '../data/zoom'
import type { Adapter, Item } from '../os/content'

// Photo Booth's two walls, as far as they are Shrug's own (data/booth.ts, data/zoom.ts): what visitors post is
// theirs, and is kept and approved in Airtable (os/wall.ts), not here.

/** The wall under the camera: Shrug's own photos, before what visitors post. */
export const boothWall: Adapter = {
  id: 'photobooth.wall',
  built: () => BOOTH_PHOTOS.map((photo): Item => ({ id: photo.id, shown: true, title: photo.alt, src: photo.src, by: photo.by })),
  draw: (items) => void BOOTH_PHOTOS.splice(0, BOOTH_PHOTOS.length, ...items.map((item): BoothPhoto => ({ id: item.id, src: String(item.src), alt: String(item.title), by: String(item.by).trim() || 'Shrug' }))),
}

/** The Zoom wall: Shrug's own screenshots, after the ones visitors add. */
export const boothZoom: Adapter = {
  id: 'photobooth.zoom',
  built: () => ZOOM_SHOTS.map((shot): Item => ({ id: shot.id, shown: true, title: shot.alt, src: shot.src })),
  draw: (items) => void ZOOM_SHOTS.splice(0, ZOOM_SHOTS.length, ...items.map((item): ZoomShot => ({ id: item.id, src: String(item.src), alt: String(item.title) }))),
}
