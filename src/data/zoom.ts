// The Zoom wall, in Photo Booth (src/apps/PhotoBooth.tsx): screenshots of calls that Shrug has put together
// (Dom, 30 Nov: "a grid of zoom screenshots that Niv has prepared"). They have not been supplied yet, so each
// is a place kept for one: a black square (Dom: "Just use placeholder black squares for the Zoom images for
// now"). To put one in, give its place the picture's address (a file under public/zoom/) and what it shows.

export interface ZoomShot {
  id: string
  /** The screenshot; none yet, for a place that is kept for one. */
  src?: string
  /** What it shows, for someone who cannot see it. */
  alt?: string
}

export const ZOOM_SHOTS: ZoomShot[] = Array.from({ length: 12 }, (_, n) => ({ id: `zoom-${n + 1}` }))
