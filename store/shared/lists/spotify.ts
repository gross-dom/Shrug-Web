import type { Collection } from '../content.js'

/** Song (the Spotify window): the podcast episodes, each in one of Dom's three lists, and the playlists (the
 * desk's src/data/listening.ts). Each is played by Spotify's own player, from its link. */
export const SPOTIFY: Collection[] = [
  {
    id: 'spotify.episodes',
    app: 'spotify',
    name: 'Episodes',
    one: 'episode',
    title: 'title',
    line: 'show',
    most: 120,
    // (the bar at the foot opens on the first episode there is: it is never empty)
    least: 1,
    note: 'The podcast episodes, in the order each list plays them.',
    fields: [
      {
        id: 'list',
        name: 'List',
        kind: 'choice',
        choices: [
          { id: 'tech', name: 'Tech' },
          { id: 'culture', name: 'Culture' },
          { id: 'infrastructure', name: 'Infrastructure' },
        ],
      },
      { id: 'link', name: 'Spotify link', kind: 'link', of: 'spotify-episode', max: 200, placeholder: 'https://open.spotify.com/episode/…', hint: 'The episode’s address on Spotify, as Share, Copy Episode Link gives it. Without one it cannot be played.' },
      { id: 'title', name: 'Title', kind: 'text', max: 200, hint: 'As Spotify has it. Left empty, the window asks Spotify what it is called when it opens.' },
      { id: 'show', name: 'Show', kind: 'text', max: 100, hint: 'The podcast it is an episode of.' },
      { id: 'date', name: 'Date', kind: 'text', max: 20, placeholder: 'May 2022', hint: 'The month it came out.' },
      { id: 'length', name: 'Length', kind: 'text', max: 20, placeholder: '1 hr 10 min' },
      { id: 'cover', name: 'Cover', kind: 'picture', max: 300, placeholder: 'https://image-cdn-fa.spotifycdn.com/image/…', hint: 'The address of its cover picture. Left empty, the window uses the cover Spotify gives, where it gives one.' },
    ],
  },
  {
    id: 'spotify.playlists',
    app: 'spotify',
    name: 'Playlists',
    one: 'playlist',
    title: 'name',
    line: 'line',
    most: 30,
    note: 'The team’s playlists, in their order.',
    fields: [
      { id: 'link', name: 'Spotify link', kind: 'link', of: 'spotify-playlist', max: 200, placeholder: 'https://open.spotify.com/playlist/…', hint: 'The playlist’s address on Spotify, as Share, Copy link to playlist gives it. Without one it cannot be played.' },
      { id: 'name', name: 'Name', kind: 'text', max: 100, hint: 'As Spotify has it. Left empty, the window asks Spotify what it is called when it opens.' },
      { id: 'line', name: 'Line', kind: 'text', max: 120, hint: 'One line from the team on why this one. Left empty, it says “Playlist”.' },
      { id: 'cover', name: 'Cover', kind: 'picture', max: 300, hint: 'The address of its cover picture. Left empty, the window uses the cover Spotify gives, where it gives one.' },
    ],
  },
]
