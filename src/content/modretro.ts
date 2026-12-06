import { WARES, type Ware } from '../data/modretro-shop'
import type { Adapter } from '../os/content'
import { each, slug } from './ids'

/** What the site was built with, by id: a product keeps what Settings does not set (its picture's measures). */
const BUILT = new Map<string, Ware>()

/** ModRetro: its things on the shelf (data/modretro-shop.ts). A thing is its handle, the last part of its address
 * on modretro.com, by which the desk's address names its page (`?open=modretro&at=m64`); a new one's is its id. */
export const modretro: Adapter = {
  id: 'modretro.products',
  built: () => {
    const ids = each(WARES.map((ware) => slug(ware.handle, 64)))
    ids.forEach((id, i) => BUILT.set(id, { ...WARES[i]! }))
    return WARES.map((ware, i) => ({ id: ids[i]!, shown: true, name: ware.name, kind: ware.kind, picture: ware.picture, link: ware.url, about: ware.about ?? '' }))
  },
  draw: (items) =>
    void WARES.splice(
      0,
      WARES.length,
      ...items.map((item): Ware => {
        const was = BUILT.get(item.id)
        // (its picture is drawn whole in a square, whatever its shape: the measures are only what the page is told
        // of it before it has come, and a new picture's are not known)
        const same = was?.picture === item.picture
        const ware: Ware = { handle: was?.handle ?? item.id, name: String(item.name), kind: String(item.kind), picture: String(item.picture), w: same ? was!.w : 1000, h: same ? was!.h : 1000, url: String(item.link) }
        if (item.about) ware.about = String(item.about)
        return ware
      }),
    ),
}
