// Shrug's own photos on Photo Booth's wall, the strip under the camera (src/apps/PhotoBooth.tsx), beside what
// visitors post (os/wall.ts). They are set by Shrug's team in Settings, uploaded from their computer (Dom, 7 Dec:
// "Photo Booth needs an upload function for both the images on the made screen + the ones behind the Zoom icon";
// store/shared/lists/photobooth.ts, src/content/photobooth.ts), and written over this list in place. As the site
// was built there are none.

export interface BoothPhoto {
  id: string
  /** The photo. */
  src: string
  /** What it shows, for someone who cannot see it. */
  alt: string
  /** The name under it, where a visitor's photo has theirs. */
  by: string
}

/** Shrug's own, in their order. */
export const BOOTH_PHOTOS: BoothPhoto[] = []
