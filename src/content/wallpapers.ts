import { WALLPAPER_SECTIONS, type SectionPicture } from '../data/wallpaper-sections'
import type { Adapter, Item } from '../os/content'
import { each } from './ids'

/** The sections whose pictures are a list in Settings: Dom's own folders (not Company Wallpapers). */
const SECTIONS = ['founders-and-quotes', 'shrug-vault', 'tech-history']
const sectionsHere = () => WALLPAPER_SECTIONS.filter((section) => SECTIONS.includes(section.id))
/** A size as a field holds it: a whole number of pixels, or 0 where it is not known. */
const pixels = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0)

/** What the site was built with, by id: a picture keeps what Settings does not set (the name of Dom's file). */
const BUILT = new Map<string, SectionPicture>()

/** Wallpapers: the pictures of Dom's sections (data/wallpaper-sections.ts), each with the section it is in. */
export const wallpapers: Adapter = {
  id: 'wallpapers.pictures',
  built: () => {
    const all = sectionsHere().flatMap((section) => section.pictures.map((picture) => ({ section: section.id, picture })))
    // (a picture's id is its title in small letters already: steve-jobs)
    const ids = each(all.map((one) => one.picture.id))
    ids.forEach((id, i) => BUILT.set(id, { ...all[i]!.picture }))
    return all.map(({ section, picture }, i): Item => ({ id: ids[i]!, shown: true, title: picture.title, section, quote: picture.quote ?? '', src: picture.src, small: picture.small === picture.src ? '' : picture.small, width: picture.width, height: picture.height }))
  },
  draw: (items) => {
    for (const section of sectionsHere())
      section.pictures.splice(
        0,
        section.pictures.length,
        ...items
          .filter((item) => item.section === section.id)
          .map((item): SectionPicture => {
            const src = String(item.src)
            return { id: BUILT.get(item.id)?.id ?? item.id, title: String(item.title), quote: String(item.quote).trim() || null, src, small: String(item.small).trim() || src, width: pixels(item.width), height: pixels(item.height), from: BUILT.get(item.id)?.from ?? '' }
          }),
      )
  },
}
