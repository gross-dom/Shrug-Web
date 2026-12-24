import { Fragment, useEffect } from 'react'
import { keptName } from '../../../store/shared/rules'
import { faceOf } from '../../../store/src/pictures'
import { kindOf, MODRETRO_SITE, WARES, wareOf, type Ware } from '../../data/modretro-shop'
import { useShelf, wantShop } from '../../os/shop'
import { launchAt, push } from '../system'
import { Cell, List, NavStack, Screen, Section, useApp } from '../ui'
import { StoreSheets } from './Buying'
import { ProductPage } from './Product'
import { hallView, wareView } from './routes'
import { laid, Pic, StoreCard } from './storebits'
import '../../styles/phone/shop.css'
import '../../styles/phone/modretro.css'

// ModRetro, on the phone (Dom, 3 Dec: "Add ModRetro, Hall of Fame, YouTube, Mail, Contacts on the second page").
// The app is called Chromatic since 9 Dec, as on the desk (os/apps.ts): its name, and no more.
// On the desk it is a simplified store of ModRetro's own things (apps/ModRetro.tsx): a shelf, each thing with a
// page of its own that leads out to ModRetro's, and one thing of Shrug's among them, the book about the Chromatic,
// which is sold here as Read sells it. Here it is a store as the phone's stores are (Shop.tsx, Product.tsx): the
// shelf of cards under a large title, on the stores' pale gray, each card its picture and its name, the whole card
// the way in; and a thing's own screen with its picture, its words and its one button.
//
// The things, their order and their words are the desk's (data/modretro-shop.ts: read from modretro.com, with no
// price, which is ModRetro's to say). The book is the seventh, as it is on the desk, and opens on the phone's own
// page for a thing of the store's (Product.tsx), with checkout's tray over it (Buying.tsx), as it opens in Read.
// A thing of ModRetro's has "Go to ModRetro" under its words: the phone's small filled button, standing by itself
// (Dom, 3 Dec, of "Go to Amazon": "just be a small button rather than being inside a container"), which opens its
// page on modretro.com in a tab of its own, as the desk's does.

/** The book, by the name Shrug's catalogue has it under; and how many of ModRetro's things stand before it (the desk's, Dom, 2 Dec). */
const BOOK = 'chromatic'
const BEFORE_BOOK = 6
const WARE = wareView('')

function Shelf() {
  const shelf = useShelf('books')
  const book = shelf?.products.find((product) => keptName(product).trim().toLowerCase() === BOOK) ?? null
  const cover = book ? faceOf(book) : undefined
  const count = WARES.length + (book ? 1 : 0)
  // (the book's place among them, counted as a reader would, for a screen reader's "7 of 13")
  const place = (n: number) => `. ${n + 1} of ${count}`
  const bookCard = book && (
    <li>
      <StoreCard
        pic={
          cover ? (
            <Pic src={cover.small} srcSet={cover.set} sizes="92vw" alt="" loading="lazy" decoding="async" draggable={false} {...laid({ ground: cover.ground })} />
          ) : (
            <span className="st-drawn mdi-drawn" aria-hidden>
              {book.name}
            </span>
          )
        }
        name={book.name}
        under="Book · From Shrug"
        more={place(Math.min(BEFORE_BOOK, WARES.length))}
        onOpen={() => push(WARE + book.id)}
      />
    </li>
  )
  return (
    <Screen title="Chromatic" large tone="grouped" className="st mdi">
      <ol className="st-list">
        {WARES.map((ware, n) => (
          <Fragment key={ware.handle}>
            {n === BEFORE_BOOK && bookCard}
            <li>
              <StoreCard
                pic={<Pic src={ware.picture} alt="" width={ware.w} height={ware.h} loading={n < 2 ? 'eager' : 'lazy'} decoding="async" draggable={false} data-whole="" />}
                name={ware.name}
                under={`${kindOf(ware)} · From ModRetro`}
                more={place(n < BEFORE_BOOK || !book ? n : n + 1)}
                onOpen={() => push(WARE + ware.handle)}
              />
            </li>
          </Fragment>
        ))}
        {WARES.length <= BEFORE_BOOK && bookCard}
      </ol>
      {/* (what the desk has beside the shelf: the rest of ModRetro's shop, and what people have said of ModRetro, which
          is in Hall of Fame: Dom, "include a button 'Visit in the Hall of Fame' somewhere small") */}
      <List className="mdi-more">
        <Section>
          <Cell title="Everything else is at modretro.com" href={MODRETRO_SITE} chevron label="Everything else is at modretro.com (opens in a new tab)" />
          <Cell title="Visit in the Hall of Fame" chevron onClick={() => launchAt('halloffame', [hallView('modretro')])} />
        </Section>
      </List>
    </Screen>
  )
}

/** One of ModRetro's own things, on a screen of its own: its picture, its name and what it is, how ModRetro's own
 * description of it begins, and the one button, which leads to its page on modretro.com. No price. */
function WarePage({ ware }: { ware: Ware }) {
  return (
    <Screen title={ware.name} large subtitle={`${kindOf(ware)} · From ModRetro`} tone="grouped" className="st pd mdi">
      <div className="pd-gallery">
        <div className="pd-track" data-one>
          <figure className="pd-slide mdi-pic">
            <Pic src={ware.picture} alt={ware.name} width={ware.w} height={ware.h} decoding="async" draggable={false} data-whole="" />
          </figure>
        </div>
      </div>
      <div className="pd-info">
        {ware.about && <p className="pd-words">{ware.about}</p>}
        <p className="mdi-go">
          <a className="mdi-go__button" href={ware.url} target="_blank" rel="noopener noreferrer">
            Go to ModRetro
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      </div>
    </Screen>
  )
}

/** What the shelf has opened: a thing of ModRetro's, Shrug's book (the store's page for it), or something that is
 * not here (an old address), which says so. */
function Opened({ at }: { at: string }) {
  const shelf = useShelf('books')
  const ware = wareOf(at)
  if (ware) return <WarePage ware={ware} />
  const book = shelf?.products.find((product) => keptName(product).trim().toLowerCase() === BOOK) ?? null
  // (until the store has answered, the page is the store's own, opening; once it has, only its book is ModRetro's)
  if (!shelf || book?.id === at) return <ProductPage id={at} back="Chromatic" />
  return (
    <Screen title="Chromatic" tone="grouped" className="st">
      <p className="st-none">That is not in Chromatic just now.</p>
    </Screen>
  )
}

export function ModRetroApp() {
  const { active } = useApp()
  // (the store is asked for its shelf, for the book, as the desk's window asks it)
  useEffect(() => {
    if (active) wantShop()
  }, [active])
  return (
    <>
      <NavStack>{(view) => (view?.startsWith(WARE) ? <Opened at={view.slice(WARE.length)} /> : <Shelf />)}</NavStack>
      <StoreSheets />
    </>
  )
}
