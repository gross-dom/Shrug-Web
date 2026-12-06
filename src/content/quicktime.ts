import { FILMS, type Film } from '../data/films'
import type { Adapter, Item } from '../os/content'
import { each } from './ids'

/** QuickTime Player: the films (data/films.ts). */
export const quicktime: Adapter = {
  id: 'quicktime.films',
  built: () => {
    // (a film's id is its name in small letters already: film, study)
    const ids = each(FILMS.map((film) => film.id))
    return FILMS.map((film, i): Item => ({ id: ids[i]!, shown: true, name: film.name, src: film.src ?? '', poster: film.poster, length: film.length }))
  },
  draw: (items) =>
    void FILMS.splice(
      0,
      FILMS.length,
      ...items.map((item): Film => ({
        id: item.id,
        name: String(item.name),
        // (a draft is drawn as it is typed, before it is weighed: a length is never less than a second)
        length: typeof item.length === 'number' && Number.isFinite(item.length) ? Math.max(1, item.length) : 1,
        src: String(item.src).trim() || null,
        poster: String(item.poster),
      })),
    ),
}
