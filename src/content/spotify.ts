import { spotifyOf } from '../../store/shared/content'
import { EPISODES, LISTS, PLAYLISTS, type Episode, type Playlist } from '../data/listening'
import type { Adapter, Item } from '../os/content'
import { each } from './ids'

const TONES = ['#4a3b8f', '#8f3b55', '#2f6f7a', '#8a6a2a', '#3f7a4a', '#7a3f2f', '#35508f']
/** Words as the data has them: an empty field is none. */
const orNull = (value: unknown) => String(value ?? '').trim() || null

/** What the site was built with, by id: an episode keeps what Settings does not set (its tone, its id in the window). */
const BUILT_EPISODES = new Map<string, Episode>()
const BUILT_PLAYLISTS = new Map<string, Playlist>()

/** Song: the episodes (data/listening.ts). An episode is its link; its words are Spotify's, written on its row
 * or, where its title is left empty, asked of Spotify when the window opens (os/listening.ts). */
export const spotifyEpisodes: Adapter = {
  id: 'spotify.episodes',
  built: () => {
    // (an episode's id is its id on Spotify already: episode-<id>)
    const ids = each(EPISODES.map((episode) => episode.id))
    ids.forEach((id, i) => BUILT_EPISODES.set(id, { ...EPISODES[i]! }))
    return EPISODES.map((episode, i): Item => ({ id: ids[i]!, shown: true, list: LISTS[episode.list]?.id ?? LISTS[0]!.id, link: episode.link ?? '', title: episode.title ?? '', show: episode.show ?? '', date: episode.date ?? '', length: episode.length ?? '', cover: episode.cover ?? '' }))
  },
  draw: (items) =>
    void EPISODES.splice(
      0,
      EPISODES.length,
      ...items.map((item, i): Episode => {
        const was = BUILT_EPISODES.get(item.id)
        return {
          id: was?.id ?? item.id,
          list: Math.max(0, LISTS.findIndex((list) => list.id === item.list)),
          link: orNull(item.link),
          title: orNull(item.title),
          show: orNull(item.show),
          date: orNull(item.date),
          length: orNull(item.length),
          cover: orNull(item.cover),
          tone: was?.tone ?? TONES[i % TONES.length]!,
        }
      }),
    ),
}

/** A playlist's id among the list's things: its id on Spotify, where it has a link. */
const playlistId = (playlist: Playlist) => {
  const on = playlist.link ? spotifyOf(playlist.link) : null
  return on ? `playlist-${on.id}` : playlist.id
}

/** Song: the playlists (data/listening.ts). */
export const spotifyPlaylists: Adapter = {
  id: 'spotify.playlists',
  built: () => {
    const ids = each(PLAYLISTS.map(playlistId))
    ids.forEach((id, i) => BUILT_PLAYLISTS.set(id, { ...PLAYLISTS[i]! }))
    return PLAYLISTS.map((playlist, i): Item => ({ id: ids[i]!, shown: true, link: playlist.link ?? '', name: playlist.name ?? '', line: playlist.line ?? '', cover: playlist.cover ?? '' }))
  },
  draw: (items) =>
    void PLAYLISTS.splice(
      0,
      PLAYLISTS.length,
      ...items.map((item): Playlist => ({ id: BUILT_PLAYLISTS.get(item.id)?.id ?? item.id, link: orNull(item.link), name: orNull(item.name), line: orNull(item.line), cover: orNull(item.cover) })),
    ),
}
