import { SUPPLIED_PHOTOS } from './pictures'

// People Shrug knows whose address .VIP shows with their picture, at the left of "Viewing as" (Dom, 2 Dec:
// "Whitelisted people's emails should include a small avatar on the left of "Viewing" to increase the likelihood
// of people knowing that this is a feature. Start with trae@foundersfund.com and niv@shrug.vc because we have
// their images").
//
// THIS IS THE LIST TO EDIT: an address, in small letters, to the name its picture goes by in pictures.ts
// (SUPPLIED_PHOTOS, the files in public/people). A picture is only ever one tied to that person by name, in the
// data or by Shrug's word: never matched to a name by looking at a face.
// - Trae Stephens: his photograph, as people.ts names it.
// - Niv: the picture Dom supplied as his (2 Dec), public/people/niv.webp, used nowhere else.

const BASE = import.meta.env.BASE_URL

const PEOPLE_AT: Record<string, string> = {
  'trae@foundersfund.com': 'Trae Stephens',
  'niv@shrug.vc': 'Niv',
}

export const KNOWN_FACES: Record<string, string> = Object.fromEntries(Object.entries(PEOPLE_AT).map(([email, name]) => [email, `${BASE}people/${SUPPLIED_PHOTOS[name]}`]))

/** The picture of the person at an address, where Shrug has one; none for anyone else. */
export const knownFace = (email: string): string | null => KNOWN_FACES[email.trim().toLowerCase()] ?? null
