import { youtubeId } from '../../store/shared/content'
import { PLAYLIST, VIDEOS, type Video } from '../data/videos'
import type { Adapter } from '../os/content'
import { each } from './ids'

const TONES = ['#8a6a2a', '#35508f', '#7a3f2f', '#3f7a4a', '#4a3b8f', '#2f6f7a', '#8f3b55', '#5a5f6a']
const idOf = (video: Video, i: number) => (video.id ? `yt.${video.id}` : `row-${i + 1}`)
/** What the site was built with, by id: a video keeps what Settings does not set (its color, its length). */
const BUILT = new Map<string, Video>()

/** YouTube: the playlist (data/videos.ts). A video is its link; what it is called is YouTube's, or what is typed. */
export const youtube: Adapter = {
  id: 'youtube.videos',
  built: () => {
    const ids = each(VIDEOS.map(idOf))
    ids.forEach((id, i) => BUILT.set(id, { ...VIDEOS[i]! }))
    return VIDEOS.map((video, i) => ({ id: ids[i]!, shown: true, link: video.id ? `https://www.youtube.com/watch?v=${video.id}` : '', title: video.title ?? '', channel: video.channel ?? '' }))
  },
  draw: (items) =>
    void VIDEOS.splice(
      0,
      VIDEOS.length,
      ...items.map((item, i): Video => {
        const was = BUILT.get(item.id)
        return { id: youtubeId(String(item.link)), title: String(item.title) || null, channel: String(item.channel) || null, length: was?.length ?? null, why: was?.why ?? null, tone: was?.tone ?? TONES[i % TONES.length]! }
      }),
    ),
}

/** What the playlist was called as the site was built. */
const NAMED = PLAYLIST.name

/** YouTube: what its playlist is called (data/videos.ts, PLAYLIST), which is one thing. */
export const youtubePlaylist: Adapter = {
  id: 'youtube.playlist',
  built: () => [{ id: 'playlist', shown: true, name: PLAYLIST.name }],
  draw: (items) => void (PLAYLIST.name = String(items[0]?.name ?? '') || NAMED),
}
