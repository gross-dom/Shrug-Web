import type { Collection } from '../content.js'

/** YouTube: the one playlist (the desk's src/data/videos.ts): what it is called, and its videos. */
export const YOUTUBE: Collection[] = [
  // (Dom, 8 Dec: "I should be able to change the name of the playlist from here")
  {
    id: 'youtube.playlist',
    app: 'youtube',
    name: 'Playlist',
    one: 'playlist',
    title: 'name',
    most: 1,
    least: 1,
    closed: true,
    single: true,
    fields: [{ id: 'name', name: 'Name', kind: 'text', max: 60, required: true }],
  },
  {
    id: 'youtube.videos',
    app: 'youtube',
    name: 'Videos',
    one: 'video',
    title: 'title',
    line: 'channel',
    most: 100,
    least: 1,
    note: 'The playlist, in the order it plays.',
    fields: [
      { id: 'link', name: 'YouTube link', kind: 'link', of: 'youtube', required: true, placeholder: 'https://www.youtube.com/watch?v=…', hint: 'The video’s address on YouTube, as its Share button gives it.' },
      { id: 'title', name: 'Title', kind: 'text', max: 160, hint: 'Left empty, the player says what it is called once it is played.' },
      { id: 'channel', name: 'Channel', kind: 'text', max: 100 },
    ],
  },
]
