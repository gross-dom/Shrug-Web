// The Zoom wall, in Photo Booth (src/apps/PhotoBooth.tsx): screenshots of calls that Shrug has put together
// (Dom, 30 Nov: "a grid of zoom screenshots that Niv has prepared"). They are set by Shrug's team in Settings,
// uploaded from their computer (Dom, 7 Dec: "Photo Booth needs an upload function for both the images on the made
// screen + the ones behind the Zoom icon"; store/shared/lists/photobooth.ts, src/content/photobooth.ts), and
// written over this list in place. As the site was built there are none: until Shrug has twelve, the wall keeps a
// place for each one it has not, a black square (Dom: "Just use placeholder black squares for the Zoom images for
// now"), so that the wall is the same shape whatever is on it.

export interface ZoomShot {
  id: string
  /** The screenshot. */
  src: string
  /** What it shows, for someone who cannot see it. */
  alt: string
}

/** Shrug's own, in their order. */
export const ZOOM_SHOTS: ZoomShot[] = []

/** How many places the wall keeps for Shrug's: black squares, for as many as it does not have. */
export const ZOOM_PLACES = 12
