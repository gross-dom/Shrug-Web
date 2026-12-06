import type { Collection } from '../content.js'

/** QuickTime Player: the films (the desk's src/data/films.ts). A film is a file; one with none yet plays as a
 * stand-in, its poster with the player's clock running for its length. */
export const QUICKTIME: Collection[] = [
  {
    id: 'quicktime.films',
    app: 'quicktime',
    name: 'Films',
    one: 'film',
    title: 'name',
    most: 20,
    least: 1,
    note: 'The films in the player’s list, in the order it plays them.',
    fields: [
      { id: 'name', name: 'Name', kind: 'text', max: 60, required: true },
      { id: 'src', name: 'Video', kind: 'link', max: 400, placeholder: 'https://…/film.mp4', hint: 'The address of the film’s file: an .mp4 on this site (/films/…) or on a host that hands the file over, not a page on YouTube or Vimeo. Left empty, the film plays as a stand-in: its poster, for its length.' },
      { id: 'poster', name: 'Poster', kind: 'picture', max: 400, required: true, placeholder: '/wallpapers/graphite.webp', hint: 'The still it shows before it plays: a picture’s address, a path on this site or https://…. There is no upload yet.' },
      { id: 'length', name: 'Length in seconds', kind: 'number', min: 1, max: 36000, hint: 'Shown before the file has loaded, and how long a stand-in plays for. 300 is five minutes.' },
    ],
  },
]
