import { drawSections, WALLPAPER_SECTIONS, type SectionPicture } from '../data/wallpaper-sections'
import type { Adapter, Item } from '../os/content'
import { each } from './ids'

// Wallpapers: Dom's sections, and the pictures in each (data/wallpaper-sections.ts). They are two lists, and a
// section is made of both: so each is kept here as it was last set, and the sections the window reads are made
// again from the two, in place. Company Wallpapers is not one of them: it stays as it was built.

/** The sections the site was built with, in the order the window sets them out (src/apps/Wallpapers.tsx, ORDER). */
const ORDER = ['founders-and-quotes', 'tech-history', 'shrug-vault']
const BUILT_SECTIONS: Item[] = ORDER.flatMap((id) => WALLPAPER_SECTIONS.filter((section) => section.id === id)).map((section) => ({ id: section.id, shown: true, title: section.title }))
/** A size as a field holds it: a whole number of pixels, or 0 where it is not known. */
const pixels = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0)

/** What the site was built with, by id: a picture keeps what Settings does not set (the name of Dom's file). */
const BUILT = new Map<string, SectionPicture>()
const BUILT_PICTURES: Item[] = (() => {
  // (in the data's own order of sections, as the list has always had them)
  const all = WALLPAPER_SECTIONS.filter((section) => ORDER.includes(section.id)).flatMap((section) => section.pictures.map((picture) => ({ section: section.id, picture })))
  // (a picture's id is its title in small letters already: steve-jobs)
  const ids = each(all.map((one) => one.picture.id))
  ids.forEach((id, i) => BUILT.set(id, { ...all[i]!.picture }))
  return all.map(({ section, picture }, i): Item => ({ id: ids[i]!, shown: true, title: picture.title, section, quote: picture.quote ?? '', src: picture.src, small: picture.small === picture.src ? '' : picture.small, width: picture.width, height: picture.height, product: picture.product ?? '' }))
})()

/** The two lists as last set; null: as built. */
let sectionsSet: Item[] | null = null
let picturesSet: Item[] | null = null

function remake() {
  const pictures = picturesSet ?? BUILT_PICTURES
  drawSections(
    (sectionsSet ?? BUILT_SECTIONS).map((section) => ({
      id: section.id,
      title: String(section.title),
      pictures: pictures
        .filter((item) => item.section === section.id)
        .map((item): SectionPicture => {
          const src = String(item.src)
          return { id: BUILT.get(item.id)?.id ?? item.id, title: String(item.title), quote: String(item.quote).trim() || null, src, small: String(item.small).trim() || src, width: pixels(item.width), height: pixels(item.height), from: BUILT.get(item.id)?.from ?? '', product: String(item.product ?? '').trim() || null }
        }),
    })),
  )
}

/** Wallpapers: the sections, their names and their order. A new one is in the window once a picture is filed under it. */
export const sections: Adapter = {
  id: 'wallpapers.sections',
  built: () => BUILT_SECTIONS.map((section) => ({ ...section })),
  draw: (items) => {
    sectionsSet = items
    remake()
  },
}

/** Wallpapers: the pictures, each with the section it is in. */
export const wallpapers: Adapter = {
  id: 'wallpapers.pictures',
  built: () => BUILT_PICTURES.map((picture) => ({ ...picture })),
  draw: (items) => {
    picturesSet = items
    remake()
  },
}
