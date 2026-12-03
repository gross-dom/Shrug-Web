// YouTube's embedded player, as the site listens to it: the desk's window (apps/YouTube.tsx) and the phone's app
// (phone/apps/YouTube.tsx) both play Shrug's playlist in it. It was the desk's window's own until the phone had a
// YouTube too (Dom, 3 Dec), and was lifted here unchanged so that the two hear the player the same way.

/** Where YouTube's player is served from: the address it has for sites that set no cookies until it plays. */
export const HOST = 'https://www.youtube-nocookie.com'
/** What YouTube's player says when a video may not be played off its own site (or is gone). */
export const REFUSED = [100, 101, 150, 153]

/** The player's address for a video: it starts as it is shown (`autoplay`), with its sound off where asked. */
export const playerSrc = (id: string, muted: boolean) => `${HOST}/embed/${id}?autoplay=1${muted ? '&mute=1' : ''}&rel=0&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`

/** What YouTube's player has said each video is called, and whose it is: kept for the visit, by the video's id. */
export interface Said {
  title: string
  channel: string
}
const KEPT = 'shrug:videos.v1'
export function kept(): Record<string, Said> {
  try {
    const was = JSON.parse(window.sessionStorage.getItem(KEPT) ?? '{}') as Record<string, Said>
    return was && typeof was === 'object' ? was : {}
  } catch {
    return {}
  }
}
/** Keeps what the player has said, for the rest of the visit. */
export function keep(all: Record<string, Said>) {
  try {
    window.sessionStorage.setItem(KEPT, JSON.stringify(all))
  } catch {
    // No storage: it is told again the next time it is played
  }
}

/** What is said to the player to have it say what happens in it. */
export const LISTENING = JSON.stringify({ event: 'listening', id: 1, channel: 'widget' })

/** Listens to the player in `frame` while it plays the video `id`: it is asked to say what happens in it, and what
 * it says is passed on (the video may not be played here; it has ended; what it is called). Returns the way to stop. */
export function hearPlayer(frame: () => HTMLIFrameElement | null, id: string, on: { refused: () => void; ended: () => void; said: (said: Said) => void }) {
  let answered = false
  let ended = false
  const heard = (e: MessageEvent) => {
    if (e.origin !== HOST || e.source !== frame()?.contentWindow || typeof e.data !== 'string') return
    try {
      const told = JSON.parse(e.data) as { event?: string; info?: unknown }
      // (the player has answered: it is now asked to say when a video ends, and when one may not be played)
      if (!answered) {
        answered = true
        for (const what of ['onStateChange', 'onError']) frame()?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'addEventListener', args: [what], id: 1, channel: 'widget' }), HOST)
      }
      if (told.event === 'onError' && REFUSED.includes(Number(told.info))) on.refused()
      // A video that has ended
      const state = told.event === 'onStateChange' ? told.info : told.event === 'infoDelivery' ? (told.info as { playerState?: unknown } | null)?.playerState : undefined
      if (state === 0 && !ended) {
        ended = true
        on.ended()
      }
      // The player says what it is playing: its title, and whose it is
      const data = (told.info as { videoData?: { video_id?: unknown; title?: unknown; author?: unknown } } | null)?.videoData
      if (data && data.video_id === id && typeof data.title === 'string' && data.title.trim()) on.said({ title: data.title.trim().slice(0, 200), channel: typeof data.author === 'string' ? data.author.trim().slice(0, 120) : '' })
    } catch {
      // Not something of the player's
    }
  }
  window.addEventListener('message', heard)
  // (the player is told it is listened to, until it answers: it may not be ready the moment its page loads)
  const ask = setInterval(() => {
    if (answered) return clearInterval(ask)
    frame()?.contentWindow?.postMessage(LISTENING, HOST)
  }, 500)
  return () => {
    window.removeEventListener('message', heard)
    clearInterval(ask)
  }
}
