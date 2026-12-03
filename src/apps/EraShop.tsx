import { useEffect, useState } from 'react'
import { finishOf, fmtCents, fmtPoints, MOST_AT_ONCE, notOurs, pieceOf, pieces, POINTS, postageCents, priceCents, sellsMany, soldOut, waysOf, wayOf, type Order, type Product, type Shelf } from '../../store/shared/rules'
import { faceOf, shotsOf } from '../../store/src/pictures'
import { shipsWhen } from '../../store/src/words'
import { Window } from '../kit/window'
import { account, askLogIn, logOut } from '../os/account'
import { type AppId } from '../os/apps'
import { usDay } from './EraMailApp'
import { EraOrder } from './EraOrder'
import { dockPoint } from '../os/dom'
import { setEra } from '../os/era'
import { shop, useShelf, useShop, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { focusWindow, openApp, wm } from '../os/wm'
import '../styles/era-2002-web.css'

// The stores as 2002 had them (Dom, 28 Nov: "change the store apps design to look how design would have
// looked then, by removing functionality ie: checkout"). In that year a shop on the web was a page of
// tables: the shop's name in a serif at its head, tabs for its departments, a list down its left, small
// pictures in a ruled grid with their names as blue underlined links, grey bevelled buttons, Verdana at
// eleven. These are that, for ArtStore, Books and Workspace, on the same catalogue today's stores sell from
// (os/shop.ts): what there is, its pictures, what it costs, how many are left. (Of an art piece nothing is
// said of how many: Dom, 30 Nov. It is sold two ways, on acrylic and framed, each a product: the shelf lists
// a piece once, by its artwork, and its page has the way to choose in a menu, as a shop of that year had.)
//
// They have a checkout too, as a shop of that year had one (Dom, 30 Nov: "Allow the checkout inside Workspace
// 2002 version, rather than jumping back to the modern version, same with ArtStore and Books"): a product's
// page has a button to order it, and that is an order form on the same page (apps/EraOrder.tsx), which places
// the same order today's stores place. As in today's stores, a price is on a product's own page and not on
// the shelf.
//
// My VIP is "Your Account" in the same manner: who is logged in, their points, what they have ordered. Its
// card, its address and its orders in full are today's, and its button still goes there ("Keep My VIP
// redirecting").

type Room = Shelf | 'yours'

const SHOPS: { room: Room; app: AppId; name: string; says: string }[] = [
  { room: 'art', app: 'store', name: 'ArtStore', says: 'Tech culture art for your walls' },
  { room: 'books', app: 'books', name: 'Books', says: 'Beautifully designed reading material' },
  { room: 'chairs', app: 'workspace', name: 'Workspace', says: 'Your new daily driver' },
  // (with points off, store/shared/rules.ts, the account is their orders: Dom, 1 Dec)
  { room: 'yours', app: 'myvip', name: 'Your Account', says: POINTS ? 'Your points and orders' : 'Your orders' },
]

/** Another of the shops, or the account: its own window, opened or brought forward. */
const visit = (app: AppId) => (openApp(app, dockPoint(app)), focusWindow(app))

/** How a product stands, in a few words. */
function standing(product: Product): string {
  if (soldOut(product)) return 'Sold out'
  const ships = shipsWhen(product, true)
  if (ships) return `Pre-order. Ships ${ships}`
  if (product.editionOf && product.kind !== 'Art') return `Edition of ${product.editionOf}${product.left !== null ? `, ${product.left} left` : ''}`
  return 'In stock'
}

/** A chair's product is called "Workspace, Scuderia Red": on its own shelf it is the colour. (And an art piece
 * goes by its own name, without the way it is made: its page says which.) */
const nameOf = (product: Product) => pieceOf(product).replace(/^Workspace,\s*/, '')

export function EraShop({ room }: { room: Room }) {
  const here = SHOPS.find((s) => s.room === room)!
  const open = useStore(wm, (s) => s.wins[here.app].open)
  useEffect(() => {
    if (open) wantShop()
  }, [open])
  const shelf = useShelf(room === 'yours' ? 'art' : room)
  const [at, setAtProduct] = useState<string | null>(null)
  /** What is being ordered, once a product's Order button is pressed: which of its choices, and how many. */
  const [ordering, setOrdering] = useState<{ option: string; count: number } | null>(null)
  const setAt = (id: string | null) => (setOrdering(null), setAtProduct(id))
  const product = room === 'yours' ? null : (shelf?.products.find((p) => p.id === at) ?? null)
  /** What the shelf lists: everything, an art piece once. */
  // (the books that are somebody else's, bought on Amazon, were all written after 2002, and are not on that year's shelf)
  // (and the twenty-nine pieces of today's Own that came after the six, Dom's of 1 Dec, late, are not on it either: the
  // year is paused, and its shop keeps the six it was drawn with, the pieces that have a size said)
  const listed = pieces(shelf?.products ?? []).filter((p) => !notOurs(p) && (p.kind !== 'Art' || !!p.size))
  const got = useShop()

  return (
    <Window className="app esweb" title={here.name} lightsSize="large" body={{ className: 'esweb__body' }}>
      <div className="es scrolls" data-room={room} data-autofocus tabIndex={-1}>
        <div className="es-top">
          <button type="button" className="es-logo" onClick={() => setAt(null)} aria-label={`${here.name}: its front page`}>
            {room === 'yours' ? 'Shrug.VIP' : here.name}
            <small>{here.says}</small>
          </button>
        </div>
        <nav className="es-tabs" aria-label="The shops">
          {SHOPS.map((s) => (
            <button key={s.room} type="button" className="es-tab" aria-current={s.room === room ? 'page' : undefined} onClick={() => (s.room === room ? setAt(null) : visit(s.app))}>
              {s.name}
            </button>
          ))}
        </nav>
        {room === 'yours' ? (
          <Yours />
        ) : (
          <div className="es-body">
            <aside className="es-side" aria-label={`Everything in ${here.name}`}>
              <b>Browse</b>
              <ul>
                {listed.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="es-link" aria-current={waysOf(shelf?.products ?? [], p).some((way) => way.id === at) ? 'true' : undefined} onClick={() => setAt(p.id)}>
                      {nameOf(p)}
                    </button>
                  </li>
                ))}
              </ul>
            </aside>
            <main className="es-main">
              <p className="es-crumbs">
                <button type="button" className="es-link" onClick={() => setAt(null)}>
                  {here.name}
                </button>
                {product &&
                  (ordering ? (
                    <>
                      {' '}
                      &gt;{' '}
                      <button type="button" className="es-link" onClick={() => setOrdering(null)}>
                        {nameOf(product)}
                      </button>{' '}
                      &gt; Order Form
                    </>
                  ) : (
                    <> &gt; {nameOf(product)}</>
                  ))}
              </p>
              {!shelf ? (
                <p className="es-note">Opening the shop…</p>
              ) : shelf.down ? (
                <p className="es-note" role="status">
                  The shop is not answering just now.
                </p>
              ) : product && ordering && got ? (
                <EraOrder
                  key={`${product.id}:${ordering.option}:${ordering.count}`}
                  product={product}
                  shop={got.shop}
                  visiting={got.visiting}
                  option={ordering.option}
                  count={ordering.count}
                  store={here.name}
                  onBack={() => setOrdering(null)}
                  onShop={() => setAt(null)}
                  onAccount={() => visit('myvip')}
                />
              ) : product ? (
                <Page key={product.id} product={product} ways={waysOf(shelf.products, product)} turn={setAt} shop={here.name} visiting={shelf.visiting} back={() => setAt(null)} order={(option, count) => setOrdering({ option, count })} />
              ) : (
                <>
                  <h1>
                    {here.name} <small>{listed.length} items</small>
                  </h1>
                  <table className="es-grid">
                    <tbody>
                      {rowsOf(listed, 3).map((row, i) => (
                        <tr key={i}>
                          {row.map((p) => (
                            <td key={p.id}>
                              <button type="button" className="es-item" onClick={() => setAt(p.id)}>
                                <Picture product={p} />
                                <span className="es-link">{nameOf(p)}</span>
                              </button>
                              {/* (a piece is sold out only if both ways it is sold are) */}
                              <span className="es-item__how">{standing(waysOf(shelf.products, p).find((way) => !soldOut(way)) ?? p)}</span>
                            </td>
                          ))}
                          {row.length < 3 && Array.from({ length: 3 - row.length }, (_, n) => <td key={n} className="es-grid__none" />)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </main>
          </div>
        )}
        <p className="es-foot">
          Shrug.VIP
          {SHOPS.filter((s) => s.room !== room).map((s) => (
            <span key={s.room}>
              {' | '}
              <button type="button" className="es-link" onClick={() => visit(s.app)}>
                {s.name}
              </button>
            </span>
          ))}
          <br />
          Best viewed at 800 × 600.
        </p>
      </div>
    </Window>
  )
}

const rowsOf = <T,>(all: T[], n: number): T[][] => Array.from({ length: Math.ceil(all.length / n) }, (_, i) => all.slice(i * n, i * n + n))

/** A product's picture in a ruled frame: on the shelf, small, the one it goes by (an art piece's artwork, flat);
 * on its own page, large, its first photograph. A grey box with its name where it has none. */
function Picture({ product, large = false }: { product: Product; large?: boolean }) {
  const shot = large ? shotsOf(product)[0] : faceOf(product)
  return <span className={`es-pic${large ? ' es-pic--large' : ''}`}>{shot ? <img src={large ? shot.full : shot.small} alt="" loading="lazy" decoding="async" draggable={false} /> : <i>{nameOf(product)}</i>}</span>
}

/** A product's own page: its picture, what it is, what it costs, how it stands, and the button that orders it. */
function Page({ product, ways, turn, shop: name, visiting, back, order }: { product: Product; /** The ways it is sold (an art piece: on acrylic, and framed), and the way to the page of another. */ ways: Product[]; turn: (id: string) => void; shop: string; visiting: boolean; back: () => void; order: (option: string, count: number) => void }) {
  const gone = soldOut(product)
  const way = wayOf(product)
  const many = sellsMany(product)
  const [count, setCount] = useState(1)
  const [option, setOption] = useState(product.options[0] ?? '')
  const postage = postageCents(product)
  // (as in today's stores: a price that is a member's to see is a member's to order at, and asking for
  // something or keeping a place for it is a member's too, there being nothing paid to make an account by)
  const member = product.priceHidden || (visiting && !(way === 'buy' && priceCents(product) + postage > 0))
  return (
    <div className="es-page">
      <Picture product={product} large />
      <div className="es-page__about">
        <h1>{nameOf(product)}</h1>
        <table className="es-facts">
          <tbody>
            {ways.length > 1 && (
              <tr>
                <th scope="row">
                  <label htmlFor="es-way">Made</label>
                </th>
                <td>
                  <select id="es-way" className="es-input" value={product.id} onChange={(e) => turn(e.target.value)}>
                    {ways.map((way) => (
                      <option key={way.id} value={way.id}>
                        {finishOf(way)}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            )}
            {product.material && ways.length < 2 && (
              <tr>
                <th scope="row">Material</th>
                <td>{product.material}</td>
              </tr>
            )}
            {product.size && (
              <tr>
                <th scope="row">Size</th>
                <td>{product.size}</td>
              </tr>
            )}
            <tr>
              <th scope="row">Price</th>
              <td className="es-price">
                {way === 'request' ? (
                  'On request'
                ) : product.points !== null ? (
                  fmtCents(priceCents(product))
                ) : visiting ? (
                  // (some prices are a member's to see, as they are in today's store)
                  <button type="button" className="es-link" onClick={() => askLogIn('price')}>
                    Log in to see the price
                  </button>
                ) : (
                  'To be announced'
                )}
              </td>
            </tr>
            {way === 'buy' && !product.priceHidden && postage > 0 && (
              <tr>
                <th scope="row">Shipping</th>
                <td>{fmtCents(postage)}</td>
              </tr>
            )}
            <tr>
              <th scope="row">Availability</th>
              <td>{standing(product)}</td>
            </tr>
            {!gone && !member && product.options.length > 1 && (
              <tr>
                <th scope="row">
                  <label htmlFor="es-option">Choose</label>
                </th>
                <td>
                  <select id="es-option" className="es-input" value={option} onChange={(e) => setOption(e.target.value)}>
                    {product.options.map((one) => (
                      <option key={one} value={one}>
                        {one.replace(/\s#[0-9a-f]{3,8}$/i, '').trim()}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            )}
            {!gone && !member && many && (
              <tr>
                <th scope="row">
                  <label htmlFor="es-count">Quantity</label>
                </th>
                <td>
                  <select id="es-count" className="es-input" value={count} onChange={(e) => setCount(Number(e.target.value))}>
                    {Array.from({ length: Math.min(MOST_AT_ONCE, product.left ?? MOST_AT_ONCE) }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {product.description && <p>{product.description}</p>}
        <p className="es-order">
          {gone ? (
            <>This one is sold out.</>
          ) : member ? (
            <>
              <button type="button" className="es-btn" onClick={() => askLogIn(product.priceHidden ? 'price' : way === 'request' ? 'request' : null)}>
                Log in to {way === 'request' ? 'request' : way === 'reserve' ? 'reserve' : 'order'} »
              </button>
              <small>{product.priceHidden ? 'Its price is for members.' : 'This one is for members.'}</small>
            </>
          ) : (
            <button type="button" className="es-btn es-btn--go" onClick={() => order(option, many ? count : 1)}>
              {way === 'request' ? 'Request' : way === 'reserve' ? 'Reserve' : product.status === 'Pre-order' ? 'Pre-order now' : 'Order now'} »
            </button>
          )}
        </p>
        <p>
          <button type="button" className="es-link" onClick={back}>
            « Back to {name}
          </button>
        </p>
      </div>
    </div>
  )
}

const NONE: Order[] = []

/** Your Account: who is logged in, their points, and what they have ordered. */
function Yours() {
  const who = useStore(account, (s) => s)
  const orders = useStore(shop, (s) => (s.status === 'ready' ? s.orders : NONE))
  if (who.status !== 'member')
    return (
      <main className="es-main es-main--alone">
        <h1>Your Account</h1>
        <p>{who.status === 'checking' ? 'One moment…' : POINTS ? 'Log in to see your points and your orders.' : 'Log in to see your orders.'}</p>
        {who.status !== 'checking' && (
          <p>
            <button type="button" className="es-btn" onClick={() => askLogIn()}>
              Log In
            </button>
          </p>
        )}
      </main>
    )
  return (
    <main className="es-main es-main--alone">
      <h1>Your Account</h1>
      <table className="es-facts">
        <tbody>
          <tr>
            <th scope="row">Name</th>
            <td>{who.name || '(not given yet)'}</td>
          </tr>
          <tr>
            <th scope="row">Email</th>
            <td>{who.email}</td>
          </tr>
          {POINTS && (
            <tr>
              <th scope="row">Points</th>
              <td className="es-price">{fmtPoints(who.points)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <h2>Your orders</h2>
      {orders.length ? (
        <table className="es-table">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Item</th>
              <th scope="col">Placed</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td>{order.reference}</td>
                <td>
                  {order.productName}
                  {order.option ? `, ${order.option}` : ''}
                </td>
                <td>{usDay(order.placed)}</td>
                {/* (an order with nothing left to pay is kept as "Points", which is not a word to show with points off) */}
                <td>{!POINTS && order.status === 'Points' ? 'Ordered' : order.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>You have not ordered anything yet.</p>
      )}
      <p className="es-order">
        <button type="button" className="es-btn" onClick={() => setEra('now')}>
          My VIP today »
        </button>
        <button type="button" className="es-btn" onClick={() => void logOut()}>
          Log Out
        </button>
        <small>Your card, your address and your orders in full are on today’s desktop.</small>
      </p>
    </main>
  )
}
