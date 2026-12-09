import { ChevronRight, History as HistoryGlyph, Inbox, LayoutGrid, Users } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Level } from '../../store/shared/events'
import { Window } from '../kit/window'
import { account, ACCOUNT_DEMO, isOwner, isTeam } from '../os/account'
import { APPS, type AppId } from '../os/apps'
import { collectionOf, collectionsOf, content, discardLists, editable, listedApart, listOf, loadLists, putBackSave, unsavedCount, type Saved } from '../os/content'
import { formatter } from '../os/dates'
import { dockPoint } from '../os/dom'
import { useThen } from '../os/era'
import { AppIcon } from '../os/icons'
import { heard, leftOf, published } from '../os/published'
import { discard, isMove, LEVELS_AS, load, lookAsLevel, lookAsPerson, mayOpen, placeName, placeOf, PLACES, putBack, savedPlace, savedSees, SEES, seesName, seesOf, SETTABLE, setPlace, setSees, settings, unsaved, type Change, type Place, type Sees } from '../os/settings'
import { useStore } from '../os/store'
import { focusWindow, openApp } from '../os/wm'
import { EraNotYet } from './EraNotYet'
import { folded } from './fold'
import { Asking, ItemPane, ItemsBox, SingleBox } from './settings-items'
import { LooksBox } from './settings-looks'
import { looks } from '../os/looks'
import { MADE } from '../os/made'
import { saveAll } from '../os/saving'
import { Importing } from './settings-importers'
// (the store's products, kept in Airtable: settings-products.tsx)
import { DocumentPane, DocumentsBox, type DocumentOpen } from './settings-documents'
import { DomainPane, DomainsBox, type DomainOpen } from './settings-domains'
// (the dataroom's list: who may log in to it, and the desk each is given)
import { PeoplePane, PersonPane, RequestsPane, type RoomOpen } from './settings-dataroom'
import { dataroom, loadPeople } from '../os/dataroom'
import { ProductPane, ProductsBox, type ProductOpen } from './settings-products'
import { isProductApp } from '../../store/shared/products'
import { isSettable as isSettableApp } from '../../store/shared/settings'
import { NOTED_NAMES, runsOf, type Noted } from '../../store/shared/noted'
import { earlier, heardHistory, mayBeMore, putBackNoted, showEarlier } from '../os/history'
import { noted } from '../os/noted'
import { SearchField, SideLabel } from './ui'
import '../styles/desk/settings.css'

// Settings (Dom's voice note of 4 Dec; his answers of 5 Dec): where Shrug's team sets what the site shows. It is
// after the Mac's System Settings, as he asked ("It should feel probably like system preferences… a left-sided
// sidebar with all of the apps"): a field to search and the list down the left, and one pane beside it, its
// controls in grouped boxes, a name at the left of each row and its control at the right.
//
// This is its first part, the highest level he named: who sees each app. A change is drawn at once on the desk
// of whoever makes it, in the real Dock and on the real desk beside this window, and on nobody else's; Save
// publishes it and Discard forgets it (Dom, 5 Dec: "As long as it can be previewed live, a save can publish").
// Since the team is shown every app, the desk can be looked at as someone of another level would have it
// ("View desk as"), which is what makes the change one that can be seen. History lists what was saved, and
// puts any of it back. What all of that is, and where it is kept, is os/settings.ts.
//
// Its sidebar lists the apps in two parts since 7 Dec (Dom: "Separate apps in the left side section by Public Apps +
// Hidden Apps, with anything that's not currently on the desktop added to the Hidden Apps section. Niv and team
// users should be able to drag/drop apps in and out of this folder at will, which will change the category that
// the apps end up in"): Public Apps are out, in the Dock or on the desktop, and Hidden Apps are in Apps, the
// folder in the desk's corner. A row dragged from one part to the other moves the app, for everybody once it is
// saved, and any of the team may; each app's own pane has the same choice as a pop-up, for the keyboard.
//
// It is Shrug's own: the window opens for Shrug's team and for nobody else (os/wm.ts, TEAM_ONLY). Who sees an
// app is an Owner's to change (os/account.ts, `isOwner`): the rest of the team are shown what is set, and its
// History, with the controls there and not theirs to work. In the demo a save is kept in the browser; on the
// real site the server keeps it for everybody, and says so when it has not (os/settings.ts).

/** What the pane shows: every app, History, one app, one thing of one of an app's lists, one of a store's products,
 * or one of Dataroom Access's panes. */
type Pane = 'apps' | 'history' | AppId | { list: string; item: string; from?: { list: string; item: string } } | ProductOpen | DocumentOpen | DomainOpen | RoomOpen
/** The app a pane is of, if it is of one. */
const appOf = (pane: Pane): AppId | null => (typeof pane === 'object' ? ('room' in pane || 'person' in pane ? null : 'product' in pane ? pane.app : 'document' in pane ? 'updates' : 'whitelist' in pane ? 'myvip' : ((collectionOf(pane.list)?.app as AppId | undefined) ?? null)) : pane === 'apps' || pane === 'history' ? null : pane)

const launch = (id: AppId) => (openApp(id, dockPoint(id)), focusWindow(id))

/** The control every "Who sees it" is: a pop-up button, as a row in System Settings ends in one. */
function SeesPop({ app }: { app: AppId }) {
  const sees = useStore(settings, (s) => seesOf(app, s))
  const changed = useStore(settings, (s) => seesOf(app, s) !== savedSees(app, s))
  // (an Owner's to change: anyone else of the team is shown what it is set to)
  const owner = useStore(account, isOwner)
  return (
    <span className="sets-pop" data-changed={changed || undefined} data-locked={!owner || undefined}>
      <span className="sets-pop__says" aria-hidden>
        {seesName(sees)}
      </span>
      <Chevrons />
      <select aria-label={`Who sees ${APPS[app].name}`} data-sees={app} value={sees} disabled={!owner} onChange={(e) => setSees(app, e.target.value as Sees)}>
        {SEES.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.name}
          </option>
        ))}
      </select>
    </span>
  )
}

/** Where an app's icon is, as a pop-up: Public Apps (out, in the Dock or on the desktop) or Hidden Apps (in Apps).
 * It is any of the team's to change. */
function PlacePop({ app }: { app: AppId }) {
  const place = useStore(settings, (s) => placeOf(app, s))
  const changed = useStore(settings, (s) => placeOf(app, s) !== savedPlace(app, s))
  return (
    <span className="sets-pop" data-changed={changed || undefined}>
      <span className="sets-pop__says" aria-hidden>
        {placeName(place)}
      </span>
      <Chevrons />
      <select aria-label={`Where ${APPS[app].name} is`} data-place={app} value={place} onChange={(e) => setPlace(app, e.target.value as Place)}>
        {PLACES.map((choice) => (
          <option key={choice.id} value={choice.id}>
            {choice.name}
          </option>
        ))}
      </select>
    </span>
  )
}

/** The two small arrows a pop-up button ends in. */
const Chevrons = () => (
  <svg className="sets-pop__arrows" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M1.5 4.2 4 1.7l2.5 2.5M1.5 7.8 4 10.3l2.5-2.5" />
  </svg>
)

/** Every app, each with who sees it: the pane the window opens on. */
function AppsPane({ show }: { show: (pane: Pane) => void }) {
  const owner = useStore(account, isOwner)
  // (the apps made on the desk with Create App, where there are any: a list as any app's is. os/made.ts)
  const made = useStore(content, (s) => listOf(MADE, s).length > 0)
  // (where each app is, for the two boxes: Public Apps and Hidden Apps)
  const places = useStore(settings, (s) => SETTABLE.map((id) => placeOf(id, s)).join(' '))
  return (
    <section className="sets-pane" data-sets-pane="apps" aria-labelledby="sets-apps">
      <h2 id="sets-apps" className="sets-h">
        Apps
      </h2>
      <p className="sets-lede">{owner ? 'Choose who sees each app, and open one to change what it shows. Drag an app in the sidebar between Public Apps and Hidden Apps to move it onto the desktop or into the Apps folder. To see the desk as they will, choose them under View desk as. Nobody else sees a change until you save it.' : 'Who sees each app. Open one to change what it shows. Drag an app in the sidebar between Public Apps and Hidden Apps to move it onto the desktop or into the Apps folder. To see the desk as they do, choose them under View desk as. Only an Owner can change who sees an app.'}</p>
      {PLACES.map((place) => {
        const here = SETTABLE.filter((id, i) => places.split(' ')[i] === place.id)
        return (
          <div key={place.id} className="sets-placed" data-sets-placed={place.id}>
            <h3 className="sets-sub sets-placed__name">
              {place.name} <span className="sets-placed__where">{place.id === 'desk' ? 'In the Dock or out on the desktop' : 'In the Apps folder, in the corner of the desktop'}</span>
            </h3>
            {here.length ? (
              <div className="sets-box" role="list" aria-label={place.name}>
                {here.map((id) => (
                  <div key={id} className="sets-row" role="listitem" data-sets-app={id}>
                    <button type="button" className="sets-row__open" onClick={() => show(id)} aria-label={`${APPS[id].name}: its settings`}>
                      <span className="sets-row__icon">
                        <AppIcon id={id} />
                      </span>
                      <span className="sets-row__name">{APPS[id].name}</span>
                    </button>
                    <SeesPop app={id} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="sets-note" role="status">
                No apps here.
              </p>
            )}
          </div>
        )
      })}
      {made && <ItemsBox id={MADE} open={(list, item, from) => show({ list, item, from })} />}
    </section>
  )
}

/** Where an app's things are kept, for the apps whose things are not Settings' to change yet: so that whoever
 * is looking for them is told where they are. (The four stores' products are rows of Airtable, and are edited
 * here, in their app's pane: settings-products.tsx.) */
const ELSEWHERE: Partial<Record<AppId, string>> = {
  photobooth: 'The photographs posted to its walls are kept, and approved, in Airtable (the Shrug base, Photos).',
}

/** One app: what it is, who sees it, and a way to it. */
function AppPane({ id, show }: { id: AppId; show: (pane: Pane) => void }) {
  const spec = APPS[id]
  // (drawn again as its name or icon is set: os/looks.ts)
  useStore(looks, (s) => s)
  // (it opens for them as the desk stands: an app set for no one, or looked at as someone it is not for, is not there to open)
  const there = useStore(settings, () => mayOpen(id) === true)
  // (what the app shows that can be edited here: the lists that have both their halves, os/content.ts)
  const lists = collectionsOf(id).filter((collection) => editable(collection.id))
  // (…of which a list whose things are filed under another's sections is listed there, under each section's row)
  const apart = useStore(content, (s) => lists.filter((collection) => listedApart(collection, s)).map((collection) => collection.id).join(' ')).split(' ')
  return (
    <section className="sets-pane" data-sets-pane={id} aria-labelledby="sets-app">
      <button type="button" className="sets-back" onClick={() => show('apps')}>
        <ChevronRight size={14} strokeWidth={2.4} aria-hidden style={{ transform: 'scaleX(-1)' }} />
        Apps
      </button>
      <header className="sets-id">
        <span className="sets-id__icon">
          <AppIcon id={id} />
        </span>
        <span className="sets-id__words">
          <h2 id="sets-app" className="sets-id__name">
            {spec.name}
          </h2>
          <span className="sets-id__line">{spec.blurb}</span>
        </span>
      </header>
      {/* (its name and its icon: Dom, 9 Dec. settings-looks.tsx) */}
      {isSettableApp(id) && <LooksBox app={id} />}
      <div className="sets-box">
        <div className="sets-row">
          <span className="sets-row__name">Who sees it</span>
          <SeesPop app={id} />
        </div>
      </div>
      <p className="sets-note">This is a global change. Individual apps already have their own rules around visibility.</p>
      <div className="sets-box">
        <div className="sets-row">
          <span className="sets-row__name">Where it is</span>
          <PlacePop app={id} />
        </div>
      </div>
      <p className="sets-note">Public Apps are in the Dock or out on the desktop. Hidden Apps are in the Apps folder, in the corner of the desktop.</p>
      <div className="sets-box">
        <div className="sets-row">
          <span className="sets-row__name">{there ? 'See it as it stands' : 'Not on the desk as it stands'}</span>
          <button type="button" className="sets-btn" data-sets-open disabled={!there} onClick={() => launch(id)}>
            Open {spec.name}
          </button>
        </div>
      </div>
      {lists
        .filter((collection) => apart.includes(collection.id))
        .map((collection) =>
          // (a list that is one thing, the app's own settings, is a box of its fields: store/shared/content.ts, `single`)
          collection.single ? <SingleBox key={collection.id} id={collection.id} /> : <ItemsBox key={collection.id} id={collection.id} open={(list, item, from) => show({ list, item, from })} />,
        )}
      {/* (the store's products, in the app that sells them: WS, Own and Read. .VIP sells what Own and Read do, and
          says where they are changed: Dom, 8 Dec, "remove products from here and point to those apps") */}
      {isProductApp(id) && id !== 'myvip' && <ProductsBox app={id} open={show} />}
      {id === 'myvip' && <SoldIn show={show} />}
      {/* (…and the whitelist's domains, which are .VIP's to say: rows of Airtable's Domains) */}
      {id === 'myvip' && <DomainsBox open={show} />}
      {/* (Updates' documents, and who is shown each: rows of Airtable too) */}
      {id === 'updates' && <DocumentsBox open={show} />}
      {!lists.length && !isProductApp(id) && id !== 'updates' && (
        <p className="sets-note" data-sets-nothing>
          What {spec.name} shows cannot be changed here yet.{ELSEWHERE[id] ? ` ${ELSEWHERE[id]}` : ''}
        </p>
      )}
    </section>
  )
}

/** The apps whose products .VIP sells too: each product, and its price, is changed in the app that sells it. */
const SELLERS: readonly AppId[] = ['workspace', 'store', 'books']
function SoldIn({ show }: { show: (pane: Pane) => void }) {
  return (
    <section className="sets-items" data-sets-sold-in aria-label="Products">
      <header className="sets-items__head">
        <h3 className="sets-sub">Products</h3>
      </header>
      <div className="sets-box" role="list">
        {SELLERS.map((id) => (
          <div key={id} className="sets-row" role="listitem">
            <button type="button" className="sets-row__open" data-sets-seller={id} onClick={() => show(id)} aria-label={`${APPS[id].name}: its products`}>
              <span className="sets-row__icon">
                <AppIcon id={id} />
              </span>
              <span className="sets-row__name">{APPS[id].name}</span>
            </button>
          </div>
        ))}
      </div>
      <p className="sets-note">Products and their prices are changed in the app that sells them.</p>
    </section>
  )
}

const when = formatter({ month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

/** What was saved, the newest first; any of it can be put back. */
function HistoryPane() {
  const history = useStore(settings, (s) => s.history)
  const saves = useStore(content, (s) => s.history)
  // (and what was done to a product, which is Airtable's and is told to History in a line: os/noted.ts. Dom,
  // 9 Dec: "History didn't show the change I made (hiding items in 'read')")
  const notes = useStore(noted, (list) => list)
  // (and the pages before them, asked for with Show Earlier: os/history.ts)
  const before = useStore(earlier, (s) => s)
  const more = useStore(earlier, mayBeMore) && history.length + saves.length + notes.length > 0
  // (who sees an app, what an app shows, and its products, in the one list: the newest first)
  const all = useMemo(
    () =>
      [
        ...[...history, ...before.history].map((change) => ({ at: change.at, change })),
        ...[...saves, ...before.saves].map((save) => ({ at: save.at, save })),
        ...runsOf([...notes, ...before.notes]).map((note) => ({ at: note.at, note })),
      ].sort((a, b) => b.at - a.at),
    [history, saves, notes, before.history, before.saves, before.notes],
  )
  const owner = useStore(account, isOwner)
  // (a change can be put back where putting it back would change something: the app is not as it was before it)
  const now = useStore(settings, (s) => SETTABLE.map((id) => seesOf(id, s)).join(' '))
  const stands = useMemo(() => Object.fromEntries(SETTABLE.map((id, i) => [id, now.split(' ')[i]])) as Record<AppId, Sees>, [now])
  const places = useStore(settings, (s) => SETTABLE.map((id) => placeOf(id, s)).join(' '))
  const placed = useMemo(() => Object.fromEntries(SETTABLE.map((id, i) => [id, places.split(' ')[i]])) as Record<AppId, Place>, [places])
  return (
    <section className="sets-pane" data-sets-pane="history" aria-labelledby="sets-history">
      <h2 id="sets-history" className="sets-h">
        History
      </h2>
      <p className="sets-lede">Every saved change, the newest first. Put Back sets a thing as it was before the change; it is saved like any other.</p>
      {all.length ? (
        <div className="sets-box" role="list">
          {all.map((one) =>
            'note' in one ? (
              <NoteRow key={`note-${one.note.id}`} note={one.note} putting={before.putting} />
            ) : 'save' in one ? (
              <SaveRow key={`save-${one.save.id}`} save={one.save} />
            ) : (
              <ChangeRow key={one.change.id} change={one.change} owner={owner} stands={isMove(one.change) ? placed[one.change.app] : stands[one.change.app]} />
            ),
          )}
        </div>
      ) : (
        <p className="sets-empty" role="status">
          Nothing has been saved yet.
        </p>
      )}
      {more && (
        <div className="sets-earlier">
          <button type="button" className="sets-btn" data-sets-earlier disabled={before.asking} onClick={() => void showEarlier()}>
            Show Earlier
          </button>
        </div>
      )}
    </section>
  )
}

/** One saved change to who sees an app, or to where an app is. (Putting back who sees it is an Owner's; putting
 * an app back where it was is any of the team's, as moving it is.) */
function ChangeRow({ change, owner, stands }: { change: Change; owner: boolean; stands: Sees | Place }) {
  const move = isMove(change)
  return (
            <div className="sets-row sets-row--tall" role="listitem" data-sets-change={change.app}>
              <span className="sets-row__icon">
                <AppIcon id={change.app} />
              </span>
              <span className="sets-change">
                <span className="sets-change__what">
                  <b>{APPS[change.app].name}</b> {move ? `${placeName(change.from as Place)} → ${placeName(change.to as Place)}` : `${seesName(change.from as Sees)} → ${seesName(change.to as Sees)}`}
                </span>
                <span className="sets-change__who">
                  {change.by} · {when.format(change.at)}
                </span>
              </span>
              <button type="button" className="sets-btn" disabled={(!move && !owner) || stands === change.from} onClick={() => putBack(change)}>
                Put Back
              </button>
            </div>
  )
}

/** One change to something Airtable keeps (a product, a document of Updates, a whitelisted domain, one of the
 * dataroom's people), said in a line: whose it is, what was done, who did it and when. It is changed in Airtable
 * as it is changed in its pane; where the line kept what it wrote over, Put Back writes that there at once, and
 * History says so in a line of its own (os/history.ts; Dom, 11 Dec: "can we please make sure that we can revert
 * accidental changes"). A run of lines shown as one is put back as one. */
function NoteRow({ note, putting }: { note: Noted; putting: string | null }) {
  const app = note.app in APPS ? (note.app as AppId) : null
  return (
    <div className="sets-row sets-row--tall" role="listitem" data-sets-noted={note.app}>
      {/* (the dataroom is no app of the desk's: its lines have the glyph its People have in the side) */}
      <span className="sets-row__icon">{app ? <AppIcon id={app} /> : note.app === 'dataroom' ? <Users size={18} strokeWidth={1.8} aria-hidden /> : null}</span>
      <span className="sets-change">
        <span className="sets-change__what" title={note.what}>
          <b>{app ? APPS[app].name : (NOTED_NAMES[note.app] ?? 'Products')}</b> {note.what}
        </span>
        <span className="sets-change__who">
          {note.by} · {when.format(note.at)}
        </span>
      </span>
      {note.back && (
        <button type="button" className="sets-btn" data-sets-back={note.id} disabled={putting !== null} onClick={() => void putBackNoted(note)}>
          {putting === note.id ? 'Saving…' : 'Put Back'}
        </button>
      )}
    </div>
  )
}

/** One save of one of an app's lists: what it changed, and a way to put the list back as it was before it. */
function SaveRow({ save }: { save: Saved }) {
  const collection = collectionOf(save.collection)
  if (!collection) return null
  const app = collection.app as AppId
  const said = save.what.length > 2 ? `${save.what.slice(0, 2).join(', ')} and ${save.what.length - 2} more` : save.what.join(', ')
  return (
    <div className="sets-row sets-row--tall" role="listitem" data-sets-saved={save.collection}>
      <span className="sets-row__icon">
        <AppIcon id={app} />
      </span>
      <span className="sets-change">
        <span className="sets-change__what" title={save.what.join('\n')}>
          {/* (a list called what its app is called is named once: "Notes: …", not "Notes Notes: …") */}
          <b>{APPS[app].name}</b>
          {collection.name === APPS[app].name ? '' : ` ${collection.name}`}: {said || 'Saved'}
        </span>
        <span className="sets-change__who">
          {save.by} · {when.format(save.at)}
        </span>
      </span>
      <button type="button" className="sets-btn" onClick={() => void putBackSave(save)}>
        Put Back
      </button>
    </div>
  )
}

/** What is changed and not saved, with Save and Discard: at the pane's foot for as long as there is any. On the
 * real site it is also where a save that the server did not keep is spoken of. */
function Unsaved() {
  const sees = useStore(settings, (s) => unsaved(s).length)
  const things = useStore(content, (s) => unsavedCount(s))
  const count = sees + things
  const savingSees = useStore(settings, (s) => s.saving)
  const savingThings = useStore(content, (s) => s.saving)
  const saving = savingSees || savingThings
  const saidSees = useStore(settings, (s) => s.said)
  const saidThings = useStore(content, (s) => s.said)
  // (and a put back, or a page of History, that did not come: os/history.ts)
  const saidHistory = useStore(earlier, (s) => s.said)
  const said = saidSees ?? saidThings ?? saidHistory
  if (!count && !said) return null
  return (
    <div className="sets-unsaved" data-sets-unsaved={count} role="status">
      <span className="sets-unsaved__says">
        {said && (
          <span className="sets-unsaved__said" data-sets-said role="alert">
            {said}{' '}
          </span>
        )}
        {count ? (count === 1 ? '1 change not saved' : `${count} changes not saved`) : null}
      </span>
      <button type="button" className="sets-btn" data-sets-discard disabled={saving} onClick={() => (discard(), discardLists(), heardHistory())}>
        {count ? 'Discard' : 'OK'}
      </button>
      {count > 0 && (
        <button type="button" className="sets-btn sets-btn--go" data-sets-save disabled={saving} onClick={() => void saveAll()}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      )}
    </div>
  )
}

/** After a save the server kept (the real site alone): how long until it is everyone's, counted down, and then
 * that it is (Dom, 7 Dec: "hitting 'save' should message something like - waiting on a deploy, please
 * cmd+shift+refresh in X seconds (counting down)"). No save waits on a deploy: the server holds what it last read
 * for half a minute, which is the whole of the wait (os/published.ts). It stays until it is put away, or the
 * next save begins it again. */
function Published() {
  const at = useStore(published, (s) => s.at)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (at === null) return
    setNow(Date.now())
    const tick = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (leftOf(at, time) === 0) window.clearInterval(tick)
    }, 250)
    return () => window.clearInterval(tick)
  }, [at])
  if (at === null) return null
  const left = leftOf(at, now)
  return (
    <div className="sets-unsaved sets-live" data-sets-live={left} role="status">
      <span className="sets-live__dot" data-done={left === 0 ? true : undefined} aria-hidden="true" />
      <span className="sets-unsaved__says">
        {left > 0 ? (
          <>
            <b>Saved.</b> On the site for everyone in <span className="sets-live__left">{left}</span> {left === 1 ? 'second' : 'seconds'}. Then reload the site to see it (⌘⇧R).
          </>
        ) : (
          <>
            <b>Live now.</b> Everyone sees it on their next visit. A page that is already open needs a reload (⌘⇧R).
          </>
        )}
      </span>
      <button type="button" className="sets-btn" data-sets-live-ok onClick={heard}>
        OK
      </button>
    </div>
  )
}

/** The desk as another level would have it: a pop-up in the window's bar. */
function ViewAs() {
  const as = useStore(settings, (s) => s.as)
  // (or as one person of the dataroom's list: Dataroom Access, a person's pane)
  const person = useStore(settings, (s) => (s.asPerson ? s.asPerson.name || s.asPerson.email : null))
  return (
    <label className="sets-as" data-on={as || person ? true : undefined}>
      <span className="sets-as__says">View desk as</span>
      <span className="sets-pop">
        <span className="sets-pop__says" aria-hidden>
          {person ?? LEVELS_AS.find((level) => level.id === as)?.name ?? 'Myself'}
        </span>
        <Chevrons />
        <select data-sets-as value={person ? 'person' : (as ?? '')} onChange={(e) => (e.target.value === 'person' ? undefined : e.target.value ? lookAsLevel(e.target.value as Level) : lookAsPerson(null))}>
          <option value="">Myself</option>
          {person && <option value="person">{person}</option>}
          {LEVELS_AS.map((level) => (
            <option key={level.id} value={level.id}>
              {level.name}
            </option>
          ))}
        </select>
      </span>
    </label>
  )
}

function Body() {
  const [pane, setPane] = useState<Pane>('apps')
  // (the apps' names and icons as they are set here: os/looks.ts)
  useStore(looks, (s) => s)
  const [query, setQuery] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const q = folded(query.trim())
  const found = useMemo(() => SETTABLE.filter((id) => !q || folded(APPS[id].name).includes(q)), [q])
  // (which apps are not as they come, for the word at the end of their rows)
  const set = useStore(settings, (s) => SETTABLE.map((id) => seesOf(id, s)).join(' '))
  const sees = set.split(' ') as Sees[]
  // A pane begins at its top
  const at = typeof pane === 'object' ? ('room' in pane ? `room ${pane.room}` : 'person' in pane ? `person ${pane.person}` : 'product' in pane ? `product ${pane.product}` : 'document' in pane ? `document ${pane.document}` : 'whitelist' in pane ? `whitelist ${pane.whitelist}` : `${pane.list} ${pane.item}`) : pane
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
  }, [at])
  // On the real site, what is set is the server's to say: it is asked as the window opens (os/settings.ts,
  // os/content.ts)
  useEffect(() => void (load(), loadLists()), [])
  // (the dataroom's list is read as well, for how many requests are waiting)
  useEffect(() => void loadPeople(), [])
  const requests = useStore(dataroom, (s) => s.people.filter((each) => each.access === 'Requested').length)
  /** One of Dataroom Access's two rows. */
  const roomRow = (room: 'people' | 'requests', name: string, icon: JSX.Element, says?: string) => (
    <button key={room} type="button" className="side-item sets-side" aria-current={(typeof pane === 'object' && (('room' in pane && pane.room === room) || ('person' in pane && (pane.from ?? 'people') === room))) || undefined} data-sets-go={room} onClick={() => setPane({ room })}>
      <span className="side-item__icon">{icon}</span>
      <span className="side-item__name">{name}</span>
      {says && <span className="side-item__count" data-sets-requests-count>{says}</span>}
    </button>
  )
  const keptSees = useStore(settings, (s) => s.kept)
  const keptThings = useStore(content, (s) => s.kept)
  const kept = keptSees === false || keptThings === false ? false : keptSees
  // (how many things each app has that are changed and not saved, for the word at the end of its row)
  const drafted = useStore(content, (s) => Object.keys(s.draft).map((id) => collectionOf(id)?.app).join(' '))
  // (where each app is, for the sidebar's two parts; and which have been moved and not saved)
  const places = useStore(settings, (s) => SETTABLE.map((id) => placeOf(id, s)).join(' '))
  const moved = useStore(settings, (s) => SETTABLE.filter((id) => placeOf(id, s) !== savedPlace(id, s)).join(' '))
  const placeAt = (id: AppId) => places.split(' ')[SETTABLE.indexOf(id)] as Place
  /** The app whose row is being dragged, and the part it is over. */
  const [carried, setCarried] = useState<AppId | null>(null)
  const [over, setOver] = useState<Place | null>(null)
  const row = (id: 'apps' | 'history' | AppId, name: string, icon: JSX.Element, says?: string) => {
    const app = id !== 'apps' && id !== 'history' ? id : null
    return (
      <button
        key={id}
        type="button"
        className="side-item sets-side"
        aria-current={pane === id || appOf(pane) === id || undefined}
        data-sets-go={id}
        data-sets-drafted={drafted.split(' ').includes(id) || moved.split(' ').includes(id) || undefined}
        data-dragged={(app && carried === app) || undefined}
        // (an app's row can be dragged to the other part: Public Apps or Hidden Apps)
        draggable={!!app}
        onDragStart={
          app
            ? (e) => {
                e.dataTransfer.effectAllowed = 'move'
                e.dataTransfer.setData('text/plain', name)
                setCarried(app)
              }
            : undefined
        }
        onDragEnd={() => (setCarried(null), setOver(null))}
        onClick={() => setPane(id)}
      >
        <span className="side-item__icon">{icon}</span>
        <span className="side-item__name">{name}</span>
        {says && <span className="side-item__count">{says}</span>}
      </button>
    )
  }
  /** One part of the sidebar's apps: those that are out, or those in Apps. A row let go of on it is moved to it. */
  const part = (place: Place) => {
    const here = found.filter((id) => placeAt(id) === place)
    const takes = !!carried && placeAt(carried) !== place
    return (
      <div
        key={place}
        className="sets-part"
        data-sets-part={place}
        data-over={(takes && over === place) || undefined}
        onDragOver={(e) => {
          if (!takes) return
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          setOver(place)
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver((now) => (now === place ? null : now))}
        onDrop={(e) => {
          e.preventDefault()
          if (carried) setPlace(carried, place)
          setCarried(null)
          setOver(null)
        }}
      >
        <SideLabel count={q ? undefined : here.length}>{placeName(place)}</SideLabel>
        {here.map((id) => row(id, APPS[id].name, <AppIcon id={id} />, sees[SETTABLE.indexOf(id)] === 'everyone' ? undefined : seesName(sees[SETTABLE.indexOf(id)]!)))}
        {!here.length && !q && <p className="sets-part__none">Drag an app here</p>}
      </div>
    )
  }
  return (
    <Window
      className="app sets"
      title="Settings"
      sidebarWidth={244}
      sidebarStyle="floating"
      lightsSize="large"
      barSize="tall"
      toolbar={<ViewAs />}
      sidebar={
        <nav className="side sets__side" aria-label="Settings">
          <div className="side__top sets__search">
            <SearchField value={query} onChange={setQuery} label="Search apps" />
          </div>
          <div className="sets__list scrolls">
            {!q && (
              <>
                <SideLabel>Site</SideLabel>
                {row('apps', 'Apps', <LayoutGrid size={15} strokeWidth={2} aria-hidden />)}
                {row('history', 'History', <HistoryGlyph size={15} strokeWidth={2} aria-hidden />)}
              </>
            )}
            {(!q || found.length > 0) && PLACES.map((place) => part(place.id))}
            {!found.length && (
              <div className="side-empty" role="status">
                <b>No app called “{query.trim()}”</b>
              </div>
            )}
            {!q && (
              <div className="sets-room-side" data-sets-room>
                <SideLabel>Dataroom Access</SideLabel>
                {roomRow('people', 'People', <Users size={15} strokeWidth={2} aria-hidden />)}
                {roomRow('requests', 'Requests', <Inbox size={15} strokeWidth={2} aria-hidden />, requests ? String(requests) : undefined)}
              </div>
            )}
          </div>
        </nav>
      }
      body={{ className: 'sets__body' }}
    >
      <div ref={scroll} className="sets__scroll scrolls" tabIndex={-1} data-autofocus>
        {pane === 'apps' ? <AppsPane show={setPane} /> : pane === 'history' ? <HistoryPane /> : typeof pane === 'object' ? 'room' in pane ? pane.room === 'people' ? <PeoplePane open={setPane} /> : <RequestsPane open={setPane} /> : 'person' in pane ? <PersonPane key={at} open={pane} back={() => setPane({ room: pane.from ?? 'people' })} /> : 'product' in pane ? <ProductPane key={at} open={pane} back={() => setPane(pane.app)} opened={(product, said) => setPane({ ...pane, product, said })} /> : 'document' in pane ? <DocumentPane key={at} open={pane} back={() => setPane('updates')} /> : 'whitelist' in pane ? <DomainPane key={at} open={pane} back={() => setPane('myvip')} /> : <ItemPane key={at} list={pane.list} item={pane.item} from={pane.from} open={(list, item, from) => setPane({ list, item, from })} back={() => setPane(pane.from ?? appOf(pane) ?? 'apps')} /> : <AppPane id={pane} show={setPane} />}
        {ACCOUNT_DEMO ? <p className="sets-demo">This is the demo: what you save is kept in this browser, and goes nowhere else.</p> : kept === false ? <p className="sets-demo">There is nowhere to keep a change yet: the site’s database has not been set up.</p> : null}
      </div>
      <Published />
      <Unsaved />
      <Asking />
      <Importing />
    </Window>
  )
}

function SettingsToday() {
  // (it opens only for the team, os/wm.ts: this is what a reload shows until it is known who is here, and what
  // anyone else would be shown of it, which is nothing)
  const team = useStore(account, isTeam)
  if (team) return <Body />
  return (
    <Window className="app sets" title="Settings" lightsSize="large" barSize="tall" body={{ className: 'sets__body' }}>
      <p className="sets-empty" role="status">
        One moment…
      </p>
    </Window>
  )
}

/** (2002 has none: asked for there by its address, it says so as that system would) */
export function SettingsApp() {
  return useThen() ? <EraNotYet name="Settings" /> : <SettingsToday />
}
