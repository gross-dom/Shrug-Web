import { useEffect, useState } from 'react'
import { fmtCents, fmtPoints, priceCents, soldOut, type Order, type Product, type Shelf } from '../../store/shared/rules'
import { shotsOf } from '../../store/src/pictures'
import { shipsWhen } from '../../store/src/words'
import { Window } from '../kit/window'
import { account, askLogIn, logOut } from '../os/account'
import { type AppId } from '../os/apps'
import { usDay } from './EraMail'
import { dockPoint } from '../os/dom'
import { setEra } from '../os/era'
import { shop, useShelf, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { focusWindow, openApp, wm } from '../os/wm'
import '../styles/era-2002-web.css'

// The stores as 2002 had them (Dom, 28 Nov: "change the store apps design to look how design would have
// looked then, by removing functionality ie: checkout"). In that year a shop on the web was a page of
// tables: the shop's name in a serif at its head, tabs for its departments, a list down its left, small
// pictures in a ruled grid with their names as blue underlined links, grey bevelled buttons, Verdana at
// eleven. These are that, for ArtStore, Books and Workspace, on the same catalogue today's stores sell from
// (os/shop.ts): what there is, its pictures, what it costs, how many are left.
//
// What they do not have is a checkout. Paying is today's (a card form, a wallet, points, an address on
// file), and a page of 2002 that took a card would be a page pretending. So a product's page says what it
// costs and that it is ordered today, and its button goes there: the desk is put back to today, with the
// same store open. As in today's stores, a price is on a product's own page and not on the shelf.
//
// My VIP is "Your Account" in the same manner: who is logged in, their points, what they have ordered.

type Room = Shelf | 'yours'

const SHOPS: { room: Room; app: AppId; name: string; says: string }[] = [
  { room: 'art', app: 'store', name: 'ArtStore', says: 'Tech culture art for your walls' },
  { room: 'books', app: 'books', name: 'Books', says: 'Beautifully designed reading material' },
  { room: 'chairs', app: 'workspace', name: 'Workspace', says: 'Your new daily driver' },
  { room: 'yours', app: 'myvip', name: 'Your Account', says: 'Your points and orders' },
]

/** Another of the shops, or the account: its own window, opened or brought forward. */
const visit = (app: AppId) => (openApp(app, dockPoint(app)), focusWindow(app))

/** How a product stands, in a few words. */
function standing(product: Product): string {
  if (soldOut(product)) return 'Sold out'
  const ships = shipsWhen(product, true)
  if (ships) return `Pre-order. Ships ${ships}`
  if (product.editionOf) return `Edition of ${product.editionOf}${product.left !== null ? `, ${product.left} left` : ''}`
  return 'In stock'
}

/** A chair's product is called "Workspace, Scuderia Red": on its own shelf it is the colour. */
const nameOf = (product: Product) => product.name.replace(/^Workspace,\s*/, '')

export function EraShop({ room }: { room: Room }) {
  const here = SHOPS.find((s) => s.room === room)!
  const open = useStore(wm, (s) => s.wins[here.app].open)
  useEffect(() => {
    if (open) wantShop()
  }, [open])
  const shelf = useShelf(room === 'yours' ? 'art' : room)
  const [at, setAt] = useState<string | null>(null)
  const product = room === 'yours' ? null : (shelf?.products.find((p) => p.id === at) ?? null)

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
                {(shelf?.products ?? []).map((p) => (
                  <li key={p.id}>
                    <button type="button" className="es-link" aria-current={p.id === at ? 'true' : undefined} onClick={() => setAt(p.id)}>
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
                {product && <> &gt; {nameOf(product)}</>}
              </p>
              {!shelf ? (
                <p className="es-note">Opening the shop…</p>
              ) : shelf.down ? (
                <p className="es-note" role="status">
                  The shop is not answering just now.
                </p>
              ) : product ? (
                <Page product={product} shop={here.name} visiting={shelf.visiting} back={() => setAt(null)} />
              ) : (
                <>
                  <h1>
                    {here.name} <small>{shelf.products.length} items</small>
                  </h1>
                  <table className="es-grid">
                    <tbody>
                      {rowsOf(shelf.products, 3).map((row, i) => (
                        <tr key={i}>
                          {row.map((p) => (
                            <td key={p.id}>
                              <button type="button" className="es-item" onClick={() => setAt(p.id)}>
                                <Picture product={p} />
                                <span className="es-link">{nameOf(p)}</span>
                              </button>
                              <span className="es-item__how">{standing(p)}</span>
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

/** A product's first picture, small, in a ruled frame; a grey box with its name where it has none. */
function Picture({ product, large = false }: { product: Product; large?: boolean }) {
  const shot = shotsOf(product)[0]
  return <span className={`es-pic${large ? ' es-pic--large' : ''}`}>{shot ? <img src={large ? shot.full : shot.small} alt="" loading="lazy" decoding="async" draggable={false} /> : <i>{nameOf(product)}</i>}</span>
}

/** A product's own page: its picture, what it is, what it costs, how it stands, and where it is ordered. */
function Page({ product, shop: name, visiting, back }: { product: Product; shop: string; visiting: boolean; back: () => void }) {
  const gone = soldOut(product)
  return (
    <div className="es-page">
      <Picture product={product} large />
      <div className="es-page__about">
        <h1>{nameOf(product)}</h1>
        <table className="es-facts">
          <tbody>
            <tr>
              <th scope="row">Price</th>
              <td className="es-price">
                {product.points !== null ? (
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
            <tr>
              <th scope="row">Availability</th>
              <td>{standing(product)}</td>
            </tr>
          </tbody>
        </table>
        {product.description && <p>{product.description}</p>}
        <p className="es-order">
          {gone ? (
            <>This one is sold out.</>
          ) : (
            <>
              <button type="button" className="es-btn" onClick={() => setEra('now')}>
                Order today »
              </button>
              <small>Ordering is on today’s desktop: this takes you there, with {name} open.</small>
            </>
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
        <p>{who.status === 'checking' ? 'One moment…' : 'Log in to see your points and your orders.'}</p>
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
          <tr>
            <th scope="row">Points</th>
            <td className="es-price">{fmtPoints(who.points)}</td>
          </tr>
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
                <td>{order.status}</td>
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
