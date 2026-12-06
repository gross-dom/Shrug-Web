import type { Collection } from '../content.js'

/** YouTube: the one playlist (the desk's src/data/videos.ts). */
export const YOUTUBE: Collection[] = [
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
