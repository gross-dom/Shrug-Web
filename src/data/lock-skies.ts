// The moving skies behind the dataroom's logged-out screen (src/os/LockSky.tsx), one after another (Dom: "Use
// these moving backgrounds on rotation (they'll need to be optimised to play at high quality without long
// loading times)").
//
// THE LIST BELOW IS WRITTEN BY A TOOL, not by hand. Put the videos in a folder and run
//   node tools/lock-skies.mjs path/to/that/folder
// which makes each into public/lock/ (a WebM and an MP4 at 1080 and at 720, and its first frame as a JPEG) and
// writes MADE again from what is there. Commit this file and public/lock together. While MADE is empty the
// screen has the screen saver's sky, as it always had.

export type Sky = {
  id: string
  /** The first frame, 1920 across: the video begins on exactly it. */
  poster: string
  /** The first frame 24 across, as a data: address, shown blurred before anything has been fetched. */
  tiny: string
  /** The picture's average colour: what is under all of it. */
  ink: string
  /** How long the clip is. */
  seconds: number
  wide: { webm: string; mp4: string }
  /** For a small screen or a slow connection. */
  small: { webm: string; mp4: string }
}

const BASE = import.meta.env.BASE_URL

const sky = (id: string, seconds: number, ink: string, tiny: string): Sky => ({
  id,
  poster: `${BASE}lock/${id}.jpg`,
  tiny,
  ink,
  seconds,
  wide: { webm: `${BASE}lock/${id}-1080.webm`, mp4: `${BASE}lock/${id}-1080.mp4` },
  small: { webm: `${BASE}lock/${id}-720.webm`, mp4: `${BASE}lock/${id}-720.mp4` },
})

const MADE: Sky[] = []

// Two short skies for the check only (tests/checks/lock-sky.cjs, which makes their files into the build it runs
// against: they are never in public/lock). A build made with VITE_LOCK_SKIES_TEST=1 has them in place of MADE;
// every other build leaves them out.
const TEST: Sky[] = [
  sky('test-a', 6, '#2a3a7a', 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 9%22%3E%3Crect width=%2216%22 height=%229%22 fill=%22%232a3a7a%22/%3E%3C/svg%3E'),
  sky('test-b', 6, '#6a2a5a', 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 9%22%3E%3Crect width=%2216%22 height=%229%22 fill=%22%236a2a5a%22/%3E%3C/svg%3E'),
]

export const SKIES: Sky[] = import.meta.env.VITE_LOCK_SKIES_TEST === '1' ? TEST : MADE
