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

const MADE: Sky[] = [
  sky('golden-gate', 24, '#7a645b', 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAHAAbAAD/2wBDAAgICAkICQsLCwsLCw0MDQ0NDQ0NDQ0NDQ0ODg4REREODg4NDQ4OEBARERITEhERERETExQUFBgYFxccHB0iIin/xABwAAEBAAAAAAAAAAAAAAAAAAAFAwEBAQAAAAAAAAAAAAAAAAAAAgQQAAIBAgUCAwkBAAAAAAAAAAECAwQRIQASMQVBknETYaOCFGLhQlIi01MRAAEEAQUBAQAAAAAAAAAAAAEAAwIR0RKRBIEhE6H/wAARCAAOABgDASIAAhEAAxEA/9oADAMBAAIRAxEAPwBebkKRMJCfUhGYDtByNPW8XKcJdxcHy5dJv82i2RuR5CTjqqaSR3njcWSnIARPeufX7cclVXKU0dPTVUNKoV5SJFbqNiFUMVXURid9szsRdiAfoegFY8WzY0js4CrXtGzMIzHiTZ2OAAC7gXbqbYdMleW/+9N7T+eTpKrXOZQCv7Gy6tQC6jZcAosPDN/jn/FO365U3OVfk5fmUYDi163HYm9wv//Z'),
  sky('sky-ann0060', 24, '#485436', 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAHAAbAAD/2wBDAAgICAkICQsLCwsLCw0MDQ0NDQ0NDQ0NDQ0ODg4REREODg4NDQ4OEBARERITEhERERETExQUFBgYFxccHB0iIin/xAByAAACAwEAAAAAAAAAAAAAAAAHAwUEAAYBAQEBAAAAAAAAAAAAAAAAAAMBBBAAAgEDAwIEBwEAAAAAAAAAAQIRBAMSIQAxQQVRkSIT0XFSYRRC4jMRAQABBAIDAQAAAAAAAAAAAAECQQAhEQQDYfDRUf/AABEIAA4AGAMBIgACEQADEQD/2gAMAwEAAhEDEQA/ABpTDNgJ67ItJ3Go7bQLat4qX4dx4QSI4kziCTHG+BpIQhiJxkx8um79f329UWlt+2EQZAa5NA0H6jXU9eu83MJTSoO/ljxpnVCc6uC93O/fepd76f6KHkjFmBPpIj7ciIncV71r6bvn/O11Fxqi3ZdiWDsbS5GWGAU6nmIeBqdq/DXwHmfhsSMQ/PfDde3btrnILf8A/9k='),
  sky('sky-gl-g010', 24, '#5d4d59', 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAHAAbAAD/2wBDAAgICAkICQsLCwsLCw0MDQ0NDQ0NDQ0NDQ0ODg4REREODg4NDQ4OEBARERITEhERERETExQUFBgYFxccHB0iIin/xABzAAADAQAAAAAAAAAAAAAAAAADBQQGAQEBAAAAAAAAAAAAAAAAAAADBBAAAgIBAQcDBQEAAAAAAAAAAgEDEQASBIExIaFxUQWRkyJBUvEyExEAAQMDAgcBAAAAAAAAAAAAAQADAhEhBJKxkXESYjNSE+H/wAARCAAOABgDASIAAhEAAxEA/9oADAMBAAIRAxEAPwDObLsHBP8Az760n75aXpgRXbiNv76hKtxWrzKRTyCKIZJBp8qf763hTnKS2TNt3bZW+e6ulY0msgnyCnKu5Sxex4i0L8Nk0mjjjT/i/OuIa7aUKyOx/NfNHiaUi5/U+OA1F5eL8p+w0/qnLrZJPSb9xX//2Q=='),
  sky('sky-h004', 24, '#8a9284', 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAHAAbAAD/2wBDAAgICAkICQsLCwsLCw0MDQ0NDQ0NDQ0NDQ0ODg4REREODg4NDQ4OEBARERITEhERERETExQUFBgYFxccHB0iIin/xAB0AAEBAQEBAAAAAAAAAAAAAAAHAQIDBgEBAQAAAAAAAAAAAAAAAAAAAgMQAAECBAMGBwEBAAAAAAAAAAECESEEAAMxoQVhklMjFRLRwjJi0iJBURMRAAEDAgcBAAAAAAAAAAAAAAASUQERkeFxIfADAvFh/8AAEQgADgAYAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8A9t/tLJV296XxgCc2qJm5UvzMPafChyT1mfF0LF0qKfxZUUnYwUIV0nNbm1q9RSGiElg/9gBm521JPI+j4AT1+5C2vUpC2QDdicGSo+Wp1SQ4itxfxoZ6pfU3MuhsPuYZ1vqc3x72+aaJebhpG/T/2Q=='),
  sky('sky-lw-l001', 24, '#bc875e', 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAgAAHAAbAAD/2wBDAAgICAkICQsLCwsLCw0MDQ0NDQ0NDQ0NDQ0ODg4REREODg4NDQ4OEBARERITEhERERETExQUFBgYFxccHB0iIin/xABuAAEBAQEAAAAAAAAAAAAAAAAFAwYEAQEBAQAAAAAAAAAAAAAAAAAFAgMQAAIBAgMFCQEBAAAAAAAAAAIBEQMAEjEFgQQhURNxMpFhklQUQaFTQhEAAgMAAwEAAAAAAAAAAAAAAgEAAxGRYUES/8AAEQgADgAYAwEiAAIRAAMRAP/aAAwDAQACEQMRAD8AUqdemIFMj9i2sflGS2Q7oGImzxVMJf5cjh5IFhTe3h23m9G1DedXrPrNIU00Ky/b25mNCnMeFhHfcBfLIt6cdGqtrcXEGZ7yISbaS7zhwlzUoVHPO4/JD3I3xarXPehwyxFNEknHFZNtZ2H0qn9T9RXsN5EtZtSHUPgqf//Z'),
]

// Two short skies for the check only (tests/checks/lock-sky.cjs, which makes their files into the build it runs
// against: they are never in public/lock). A build made with VITE_LOCK_SKIES_TEST=1 has them in place of MADE;
// every other build leaves them out.
const TEST: Sky[] = [
  sky('test-a', 6, '#2a3a7a', 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 9%22%3E%3Crect width=%2216%22 height=%229%22 fill=%22%232a3a7a%22/%3E%3C/svg%3E'),
  sky('test-b', 6, '#6a2a5a', 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 9%22%3E%3Crect width=%2216%22 height=%229%22 fill=%22%236a2a5a%22/%3E%3C/svg%3E'),
]

export const SKIES: Sky[] = import.meta.env.VITE_LOCK_SKIES_TEST === '1' ? TEST : MADE
