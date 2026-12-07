import type { Collection } from '../content.js'

/** Photo Booth: Shrug's own pictures on its two walls (Dom, 7 Dec: "Photo Booth needs an upload function for both
 * the images on the made screen + the ones behind the Zoom icon"). They stand beside what visitors post, which
 * is not here: that is kept, and approved, in Airtable (the Shrug base, Photos), and goes on as it did. As the
 * site was built Shrug has none on either wall (the Zoom wall's twelve black squares are places kept for its
 * screenshots, and are drawn for as many as it does not have). */
export const PHOTOBOOTH: Collection[] = [
  {
    id: 'photobooth.wall',
    app: 'photobooth',
    name: 'Wall',
    one: 'photo',
    title: 'title',
    line: 'by',
    most: 60,
    pictures: 'src',
    note: 'Shrug’s own photos, shown before visitors’ photos.',
    fields: [
      { id: 'title', name: 'What it shows', kind: 'text', max: 160, required: true },
      { id: 'src', name: 'Photo', kind: 'picture', max: 400, required: true, longest: 1600 },
      { id: 'by', name: 'Name under it', kind: 'text', max: 40, start: 'Shrug' },
    ],
  },
  {
    id: 'photobooth.zoom',
    app: 'photobooth',
    name: 'Zoom Wall',
    one: 'screenshot',
    title: 'title',
    most: 60,
    pictures: 'src',
    note: 'The screenshots behind the Zoom button, shown after visitors’ screenshots.',
    fields: [
      { id: 'title', name: 'What it shows', kind: 'text', max: 160, required: true },
      { id: 'src', name: 'Screenshot', kind: 'picture', max: 400, required: true, longest: 1600 },
    ],
  },
]
