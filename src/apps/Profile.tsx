import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { onFile, type Order } from '../../store/shared/rules'
import { Card } from '../kit/parts/Card'
import { Window } from '../kit/window'
import { account, askLogIn } from '../os/account'
import { Face } from '../os/Face'
import { backend, loadShop, useShop, wantShop } from '../os/shop'
import { useStore } from '../os/store'
import { launchApp } from '../os/launch'
import { closeApp, wm } from '../os/wm'
import { orderName, standOf } from '../phone/apps/storebits'
import { paidOf } from '../../store/src/words'

// My Profile: the small window, as About Shrug is, of what is the person's own (Dom, 9 Dec: "Remove the cog from My
// VIP and design it as a simple modal like how we designed 'about shrug', and put it into the dropdown below dom ->
// below 'edit name and picture', call it 'My Profile'"). Opened from that row of the menu under their name
// (os/Account.tsx), and from wherever led to what was behind .VIP's cog: "Go to my VIP" once a cart is paid for,
// and an address that asks for .VIP's card or its settings (`?open=vip&at=card`, `at=settings`).
//
// Who they are, as the menu says it (their picture, their name, what kind of member), and then, in the sunken
// cards About's facts are in: their email and since when they have been a member; their orders, each with when, what
// was paid and where it stands; and where things are sent, changed in its place. All of it is what the store says of them (os/shop.ts),
// drawn by the desk itself, and nothing is worked out that it does not say. It is for someone logged in: anyone
// else who asks for it is let down the Log In sheet in its place.

const DONE: Order['status'][] = ['Refunded']

/** Opens My Profile; for someone known not to be logged in, the Log In sheet instead, and no window. */
export const openProfile = () => (account.get().status === 'anon' ? askLogIn(null) : launchApp('profile'))
const WHEN = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const when = (iso: string) => (Number.isFinite(Date.parse(iso)) ? WHEN.format(Date.parse(iso)) : '')

export function ProfileApp() {
  const isOpen = useStore(wm, (s) => s.wins.profile.open)
  const me = useStore(account, (s) => (s.status === 'member' ? s : null))
  const out = useStore(account, (s) => s.status === 'anon')
  const got = useShop()
  useEffect(() => {
    if (isOpen) wantShop()
  }, [isOpen])
  // (nobody logged in has a profile: opened before the desk knew who was here, and it was nobody, it is the Log In
  // sheet, once the window has gone and given the keyboard back; logged out while it is open, it only goes)
  const was = useRef(false)
  useEffect(() => {
    if (!isOpen) return void (was.current = false)
    if (me) return void (was.current = true)
    if (!out) return
    closeApp('profile')
    if (!was.current) setTimeout(() => askLogIn(null), 0)
  }, [isOpen, out, me])
  const mine = got && !got.visiting ? got.shop : null
  const orders = (mine?.orders ?? []).filter((order) => !DONE.includes(order.status))
  return (
    <Window className="app about profile" lightsSize="large" body={{ className: 'about__body profile__body' }}>
      {me && (
        <>
          <div className="profile__face">
            <Face picture={me.picture} name={me.name} size={84} />
          </div>
          <h1 className="about__name">{me.name || me.email}</h1>
          <p className="about__kind">{me.roles.length ? `${me.roles.join(' · ')}${me.funds.length ? ` · ${me.funds.join(', ')}` : ''}` : 'Member'}</p>
          <Card className="about__facts" flush pad="small" tone="sunken">
            <dl className="about__firm">
              <div className="about__fact about__fact--said">
                <dt>Email</dt>
                <dd className="about__value profile__email">{me.email}</dd>
              </div>
              {mine?.member.since && (
                <div className="about__fact about__fact--said">
                  <dt>Member since</dt>
                  <dd className="about__value">{mine.member.since}</dd>
                </div>
              )}
            </dl>
          </Card>
          <h2 className="profile__head">Orders</h2>
          <Card className="about__facts profile__orders" flush pad="small" tone="sunken" aria-busy={!mine || undefined}>
            {!mine ? (
              <p className="about__fact about__fact--said profile__none" aria-hidden="true">
                {' '}
              </p>
            ) : orders.length ? (
              <dl className="about__firm">
                {orders.map((order) => (
                  <div key={order.id} className="about__fact about__fact--said">
                    <dt>
                      {orderName(order)}
                      <small className="profile__note">{[when(order.placed), paidOf(order)].filter(Boolean).join(' · ')}</small>
                    </dt>
                    <dd className="about__value">{standOf(order, mine)}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="about__fact about__fact--said profile__none">None yet</p>
            )}
          </Card>
          <h2 className="profile__head">Shipping Address</h2>
          {mine ? <ShipTo shipTo={mine.member.shipTo} /> : <Card className="about__facts" flush pad="small" tone="sunken" aria-busy />}
        </>
      )}
    </Window>
  )
}

/** Where things are sent: shown, and changed in its place, as the phone's profile does it (phone/apps/Member.tsx). */
function ShipTo({ shipTo }: { shipTo: string }) {
  const [typing, setTyping] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState('')
  // (the editor is taller than the address it takes the place of, at the foot of a window of one size: the window is
  // taken to its foot as it opens, and again where a line is said in it, so that Cancel and Save are in sight)
  const editor = useRef<HTMLDivElement>(null)
  const open = typing !== null
  useLayoutEffect(() => {
    const body = editor.current?.closest('.profile__body')
    if (open && body) body.scrollTop = body.scrollHeight
  }, [open, said])
  const save = async () => {
    setBusy(true)
    setSaid('')
    const kept = await backend.address(typing ?? '')
    setBusy(false)
    if ('error' in kept) return setSaid(kept.error === 'address' ? 'A name and an address, on a line each.' : kept.error === 'offline' ? 'No connection.' : 'That did not save. Try again.')
    setTyping(null)
    void loadShop()
  }
  if (typing !== null)
    return (
      <Card className="about__facts profile__ship" flush pad="small" tone="sunken">
        <div ref={editor} className="profile__edit">
          <label>
            <span className="sr-only">Shipping address</span>
            <textarea rows={4} autoFocus value={typing} placeholder={'Name\nStreet address\nCity, State ZIP'} autoComplete="street-address" onChange={(e) => setTyping(e.target.value)} />
          </label>
          {said && (
            <p className="profile__said" role="alert">
              {said}
            </p>
          )}
          <div className="profile__acts">
            <button type="button" className="about__link" data-quiet="" disabled={busy} onClick={() => setTyping(null)}>
              Cancel
            </button>
            <button type="button" className="about__link" disabled={busy || !onFile(typing)} onClick={() => void save()}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </Card>
    )
  return (
    <Card className="about__facts profile__ship" flush pad="small" tone="sunken">
      <button type="button" className="about__fact profile__to" onClick={() => (setSaid(''), setTyping(shipTo))}>
        <span className="profile__lines">{onFile(shipTo) ? shipTo.split('\n').map((line, n) => <span key={n}>{line}</span>) : <span className="profile__quiet">None yet</span>}</span>
        <span className="about__value">{onFile(shipTo) ? 'Change' : 'Add'}</span>
      </button>
    </Card>
  )
}
