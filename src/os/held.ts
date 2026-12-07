import { FILMS } from '../data/films'
import { EPISODES, PLAYLISTS } from '../data/listening'
import { EXCHANGES, type Exchange } from '../data/mail'
import { TEMPLATED } from '../data/site'
import { VIDEOS } from '../data/videos'
import { DOCK_APPS, type AppId } from './apps'

// What is left out of the live site for now. Several of the v1 apps are built before what goes in them has
// been supplied: Mail's exchanges, the films, the episodes and playlists, the videos. The design gives those
// as rows whose words are in [square brackets]. A visitor never reads a note written for Shrug, so on the
// live site an app with nothing real in it yet has no icon: it is there the day its first real row is. The
// demo, which is built to be looked at before it is live, and the editor's view (?draft) have every app
// (data/site.ts, TEMPLATED). Only the desktop reads this: a phone has none of these apps.
//
// Mail is weighed apart, and not once (Dom, 8 Dec: "I don't actually see the Mail app. Has it gone?"): Shrug's
// team always has it, placeholders and all, so that they can see what they are filling in; anyone else has it
// once one of its exchanges, as it is drawn now (the team's saved list over what was built, src/content/mail.ts),
// is a real one, and is never shown one that is still a placeholder. Who is here is os/settings.ts's to say
// (`mayOpen`, which the Dock, the desk, Apps, the menus and opening an app all go by, on the phone as well as the
// desktop), and it asks `mailHeld`; the app lists only what `readable` gives whoever is reading.

const HELD: Partial<Record<AppId, boolean>> = TEMPLATED
  ? {}
  : {
      // (a film is its file, and a row to be listened to or watched is its link: with none supplied there is nothing to play)
      quicktime: FILMS.every((film) => !film.src),
      spotify: EPISODES.every((episode) => !episode.link) && PLAYLISTS.every((playlist) => !playlist.link),
      youtube: VIDEOS.every((video) => !video.id),
    }

/** Whether an app is left out for now, whoever is here. (Mail, which depends on who is, is `mailHeld`.) */
export const held = (id: AppId) => !!HELD[id]

/** The Dock's apps, less any that is left out. */
export const DOCK = DOCK_APPS.filter((id) => !held(id))

/** An exchange that is still the template's: who it is from is in [square brackets]. */
export const isPlaceholder = (exchange: Exchange) => exchange.from.trim().startsWith('[')

/** Whether Mail is left out for anyone but the team: on the live site, while every exchange it shows is a placeholder. */
export const mailHeld = () => !TEMPLATED && !EXCHANGES.some((exchange) => !isPlaceholder(exchange))

/** The exchanges Mail lists for whoever is here: on the live site, the team has every one, and anyone else only
 * the real ones. */
export const readable = (team: boolean): Exchange[] => (TEMPLATED || team ? EXCHANGES : EXCHANGES.filter((exchange) => !isPlaceholder(exchange)))
