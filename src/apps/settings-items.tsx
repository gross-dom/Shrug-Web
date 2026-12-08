import { ArrowDown, ArrowUp, Check, ChevronRight, GripVertical, X } from 'lucide-react'
import { Fragment, useEffect, useId, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { fieldProblem, inBrowser, inForm } from '../../store/shared/content'
import { APPS, type AppId } from '../os/apps'
import { addItem, addItems, collectionOf, content, fileItems, filedUnder, hasSections, listedUnder, listOf, moveItems, refOf, removeItems, savedOf, setField, setShown, titleOf, type Collection, type Field, type Item, type Value } from '../os/content'
import { dockPoint } from '../os/dom'
import { mayOpen, settings } from '../os/settings'
import { shop, wantShop } from '../os/shop'
import { createStore, useStore } from '../os/store'
import { MADE, shownMade } from '../os/made'
import { uploadFile, uploadPicture, wordsOf } from '../os/upload'
import { linkables } from '../os/walls'
import { focusWindow, openApp } from '../os/wm'
import { ImportButtons } from './settings-importers'

// The part of Settings that edits what an app shows (Dom's voice note of 4 Dec, and his note of 6 Dec: "Niv
// needs to be able to add/change/delete/re-arrange/and view"). An app's things are lists (os/content.ts): here
// is a list's box, a row to each thing, which can be added to, dragged into another order and opened; and the
// pane for one thing, its fields in grouped boxes as a pane of System Settings has them, drawn from the list's
// own fields (store/shared/lists), so that every list is edited the same way and none can be given anything
// its app cannot draw. A change is drawn at once in the real app beside this window, and is nobody else's
// until it is saved.

// A row can be ticked, and so can several (Dom, 7 Dec: "Enable multi-select and drag + multi select and
// delete (with a confirmation)", for the portfolio first and then, "unless stated", "a blanket improvement
// across each of the apps inside settings"): what is ticked is dragged together, and deleted together. A row
// ends in an x that deletes it. Deleting anything is asked about first.

/** What is asked before something is deleted: an alert over the window, as the Mac asks. */
interface Ask {
  title: string
  words: string
  /** The button that does it. */
  go: string
  then: () => void
}
export const asking = createStore<Ask | null>(null)
/** What a deletion is told of: it is not final at once. */
const NOT_FINAL = 'Nothing is final until you save, and History can put the list back after that.'

// A picture or a PDF can come from the team member's computer (Dom, 7 Dec: "or even a direct upload from
// computer"): a field of either kind has a Choose button beside its address, and takes a file dropped on it;
// and a list that is mostly pictures has Add Pictures…, which takes several at once and adds one thing to each.
// What is uploaded is kept in the site's file store, and the field is given its address (os/upload.ts), so that
// a list is still only words and addresses. Where else a file could come from (Dropbox, once Shrug has a key
// for it) would be another button beside Choose, handing the same `uploaded` a file.

/** What each kind of upload takes, as the computer's own chooser is told. */
const ACCEPTS = { picture: 'image/jpeg,image/png,image/webp,image/gif', file: 'application/pdf,.pdf' } as const
/** Whether what is being dragged over something is files from the computer (and not a row of the list). */
const hasFiles = (e: DragEvent) => [...e.dataTransfer.types].includes('Files')

/** A file from the computer, uploaded for a field: what the thing's fields are then given (the field itself, and
 * where it says so the picture's size and a smaller copy), and anything to say of it; or what went wrong. */
async function uploaded(field: Field, file: File, progress?: (part: number) => void): Promise<{ values: Record<string, Value>; note?: string } | { said: string }> {
  if (field.kind === 'file') {
    const got = await uploadFile(file, { progress })
    return got.ok ? { values: { [field.id]: got.url }, note: got.note } : { said: got.said }
  }
  const got = await uploadPicture(file, { longest: field.longest, clear: field.clear, progress })
  if (!got.ok) return { said: got.said }
  const values: Record<string, Value> = { [field.id]: got.url }
  if (field.sizes && got.width && got.height) Object.assign(values, { [field.sizes.width]: got.width, [field.sizes.height]: got.height })
  if (field.smaller) {
    // (the small copy is a second upload; failing it, the grid shows the picture itself, and not the copy of what was there)
    const small = await uploadPicture(file, { longest: field.smaller.longest, clear: field.clear })
    values[field.smaller.field] = small.ok ? small.url : ''
  }
  return { values }
}

/** The alert, when there is something to ask: over the whole window, with Cancel where the keys land. */
export function Asking() {
  const ask = useStore(asking, (s) => s)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ask) box.current?.querySelector<HTMLButtonElement>('[data-sets-ask-no]')?.focus()
  }, [ask])
  if (!ask) return null
  const away = () => asking.set(null)
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      away()
    }
    // (the keys stay inside it: there are two buttons, and Tab goes from one to the other)
    if (e.key === 'Tab') {
      e.preventDefault()
      const buttons = [...(box.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
      buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + 1) % buttons.length]?.focus()
    }
  }
  return (
    <div className="sets-ask" data-sets-ask onPointerDown={(e) => e.target === e.currentTarget && away()} onKeyDown={keys}>
      <div ref={box} className="sets-ask__box" role="alertdialog" aria-modal="true" aria-labelledby="sets-ask-title" aria-describedby="sets-ask-words">
        <h3 id="sets-ask-title" className="sets-ask__title">
          {ask.title}
        </h3>
        <p id="sets-ask-words" className="sets-ask__words">
          {ask.words}
        </p>
        <div className="sets-ask__buttons">
          <button type="button" className="sets-btn" data-sets-ask-no onClick={away}>
            Cancel
          </button>
          <button type="button" className="sets-btn sets-btn--away" data-sets-ask-yes onClick={() => (away(), ask.then())}>
            {ask.go}
          </button>
        </div>
      </div>
    </div>
  )
}

/** A list as it stands at the window, and as it was last saved: read as their words, so that a row is drawn again only when it changes. */
function useList(id: string): { items: Item[]; saved: Item[] } {
  const now = useStore(content, (s) => JSON.stringify(listOf(id, s)))
  const was = useStore(content, (s) => JSON.stringify(savedOf(id, s)))
  return useMemo(() => ({ items: JSON.parse(now) as Item[], saved: JSON.parse(was) as Item[] }), [now, was])
}

// A list inside a list (Dom, 7 Dec: "If I click on a vertical I should be able to add/change/remove the listed
// categories from here"; and of Group Chat, "I need testimonials as one of the expandable sections"). A list
// whose things have others filed under them (store/shared/content.ts, the kind `ref`) is a list of sections:
// each row opens out, in place, to the things filed under it, which are listed, ticked, dragged and deleted
// as any list's are; and can be dragged from one section into another, or on to a section's row.

/** Where a thing opens: its list, itself, and the section it was opened from, to go back to. */
export type Opens = (list: string, item: string, from?: { list: string; item: string }) => void

/** Only the things filed under one of another list's: that list, the field that says which, and which (null:
 * the things filed under none there is). */
interface Within {
  list: string
  field: string
  is: string | null
}

/** What is being dragged, in whichever box it was taken hold of: so that another box of the same list (another
 * section's things) can take it, and so can a section's row. */
const dragging = createStore<{ list: string; ids: readonly string[] } | null>(null)
/** The sections that are opened out, by their list: kept while the page is, so that coming back from a thing
 * finds them as they were. */
const unfolded = createStore<Record<string, readonly string[]>>({})
const fold = (list: string, item: string) => unfolded.set((s) => ({ ...s, [list]: (s[list] ?? []).includes(item) ? (s[list] ?? []).filter((one) => one !== item) : [...(s[list] ?? []), item] }))
/** What things filed under nothing are listed as, in the list of sections. */
const LOOSE = ':none'

/** The things of a list that are filed under one of another's (or under none there is). */
const filedIn = (items: readonly Item[], field: string, is: string | null, known: readonly string[]) => items.filter((item) => (is === null ? !known.includes(String(item[field] ?? '')) : item[field] === is))

/** The sections of a list, as a pop-up names them: each one's id and its name. */
function useSections(list: string | undefined): { id: string; name: string }[] {
  const as = useStore(content, (s) => {
    const collection = list ? collectionOf(list) : null
    return collection ? JSON.stringify(listOf(collection.id, s).map((item, _, all) => ({ id: item.id, name: titleOf(collection, item, all) }))) : '[]'
  })
  return useMemo(() => JSON.parse(as) as { id: string; name: string }[], [as])
}

/** How many of something, in words: "7 companies", "1 company". */
const countOf = (collection: Collection, n: number) => `${n} ${n === 1 ? collection.one : (collection.many ?? collection.name.toLowerCase())}`

/** Under a section's name, how many things are filed under it. */
function Holds({ list, item }: { list: string; item: string }) {
  const says = useStore(content, (s) =>
    listedUnder(list, item)
      .map(({ collection, field }) => countOf(collection, field ? listOf(collection.id, s).filter((one) => one[field] === item).length : listOf(collection.id, s).length))
      .join(', '),
  )
  return <>{says}</>
}

/** What is listed under one section: its things, a box to each list that has any filed under it. */
function Under({ list, item, open, headed }: { list: string; item: string; open: Opens; headed?: boolean }) {
  return (
    <>
      {listedUnder(list, item).map(({ collection, field }) => (
        <ItemsBox key={collection.id} id={collection.id} open={open} within={field ? { list, field, is: item } : undefined} from={{ list, item }} nested={!headed} />
      ))}
    </>
  )
}

/** The things of a list that are filed under none of the sections there are: listed after the sections, to be
 * filed again (or, where the app has a place for them, under what it calls them). Nothing, where there are none. */
function Loose({ list, kid, field, open }: { list: string; kid: Collection; field: string; open: Opens }) {
  const sections = useSections(list)
  const none = kid.fields.find((one) => one.id === field)?.none
  const count = useStore(content, (s) => {
    const known = listOf(list, s).map((item) => item.id)
    return filedIn(listOf(kid.id, s), field, null, known).length
  })
  const isOpen = useStore(unfolded, (s) => (s[list] ?? []).includes(`${LOOSE}:${kid.id}`))
  const parent = collectionOf(list)!
  if (!count && !(none && sections.length)) return null
  return (
    <div className="sets-box sets-loose" data-sets-loose={kid.id}>
      <div className="sets-row sets-row--tall sets-item">
        <button type="button" className="sets-fold" aria-expanded={isOpen} aria-label={`${none ?? `In no ${parent.one}`}: ${isOpen ? 'close' : 'open out'}`} data-sets-fold onClick={() => fold(list, `${LOOSE}:${kid.id}`)}>
          <ChevronRight size={13} strokeWidth={2.6} aria-hidden />
        </button>
        <button type="button" className="sets-row__open sets-item__open" onClick={() => fold(list, `${LOOSE}:${kid.id}`)}>
          <span className="sets-item__words">
            <span className="sets-item__title">{none ?? `In no ${parent.one}`}</span>
            <span className="sets-item__line">
              {countOf(kid, count)}
              {none ? '' : `: not on the site until ${count === 1 ? 'it is' : 'they are'} filed under a ${parent.one}`}
            </span>
          </span>
        </button>
      </div>
      {isOpen && (
        <div className="sets-under" data-sets-under={LOOSE}>
          <ItemsBox id={kid.id} open={open} within={{ list, field, is: null }} nested />
        </div>
      )}
    </div>
  )
}

/** One list of an app's: its things, a row each. Or, `within`, only its things that are filed under one
 * section of another list's; `nested`, drawn under that section's row, without a name or a note of its own. */
export function ItemsBox({ id, open, within, from: section, nested }: { id: string; open: Opens; within?: Within; from?: { list: string; item: string }; nested?: boolean }) {
  const collection = collectionOf(id)!
  const { items, saved } = useList(id)
  const head = useId()
  /** The field its things are filed under another list's by, if they are; and that list's sections. */
  const ref = refOf(collection)
  const sections = useSections(within?.list ?? ref?.list)
  /** Whether its own things are sections: other lists' things are filed under them, and its rows open out. */
  const folds = hasSections(id)
  const kids = useMemo(() => filedUnder(id), [id])
  const opened = useStore(unfolded, (s) => (s[id] ?? []).join(' ')).split(' ')
  // (a list with only the one section shows it opened out, as it comes: there is nothing else to choose between)
  const only = folds && !within && items.length === 1 ? items[0]!.id : null
  useEffect(() => {
    if (only) unfolded.set((s) => (s[id] ? s : { ...s, [id]: [only] }))
  }, [id, only])
  /** The rows there are here: all of the list, or what of it is filed under the section. */
  const rows = useMemo(() => (within ? filedIn(items, within.field, within.is, sections.map((one) => one.id)) : items), [items, within?.field, within?.is, sections])
  /** A row's place in the whole list (the number of rows: the place after the last of them). */
  const placeOf = (i: number) => (i < rows.length ? items.findIndex((item) => item.id === rows[i]!.id) : rows.length ? items.findIndex((item) => item.id === rows[rows.length - 1]!.id) + 1 : items.length)
  /** The rows that are ticked. */
  const [picked, setPicked] = useState<readonly string[]>([])
  /** The row a run of them is counted from, with Shift held. */
  const from = useRef<string | null>(null)
  /** What is being dragged, wherever from: one row, or every ticked row when one of them is taken hold of. */
  const drag = useStore(dragging, (s) => s)
  /** …of this list's: it can be put down among these rows. */
  const dragged = drag?.list === id ? drag.ids : null
  /** …of a list filed under this one's things: it can be put down on one of these rows, to be filed under it. */
  const taken = drag ? (kids.find((kid) => kid.collection.id === drag.list) ?? null) : null
  /** Where what is dragged would land: before the row at this place (the number of rows: after the last). */
  const [over, setOver] = useState<number | null>(null)
  /** The section's row that what is dragged would be filed under. */
  const [into, setInto] = useState<string | null>(null)
  useEffect(() => {
    if (!drag) (setOver(null), setInto(null))
  }, [drag])
  const was = useMemo(() => new Map(saved.map((item, i) => [item.id, { at: i, as: JSON.stringify(item) }])), [saved])
  const full = items.length >= collection.most
  /** The picture field Add Pictures… fills, for a list that is mostly pictures. */
  const pictured = collection.pictures ? collection.fields.find((field) => field.id === collection.pictures) : undefined
  const chooser = useRef<HTMLInputElement>(null)
  /** Add Pictures… at work: how many of how many are through, how many were added, and what could not be. */
  const [adding, setAdding] = useState<{ done: number; of: number; added: number; said: string[] } | null>(null)
  const [dropping, setDropping] = useState(false)
  const busy = !!adding && adding.done < adding.of
  /** Several pictures, one thing to each, named from its file, added as each is uploaded: the team then sets each. */
  const addPictures = async (files: File[]) => {
    if (!pictured || !files.length || busy) return
    const room = Math.max(0, collection.most - listOf(id).length)
    const said = files.length > room ? [`${collection.name} can hold ${collection.most}: ${files.length - room} not added.`] : []
    const taking = files.slice(0, room)
    let added = 0
    setAdding({ done: 0, of: taking.length, added, said })
    for (const [n, file] of taking.entries()) {
      const got = await uploaded(pictured, file)
      if ('said' in got) said.push(`${file.name}: ${got.said}`)
      else added += addItems(id, [{ [collection.title]: wordsOf(file.name), ...got.values, ...(within ? { [within.field]: within.is ?? '' } : {}) }]).length
      setAdding({ done: n + 1, of: taking.length, added, said: [...said] })
    }
  }
  // (what was ticked and is no longer there is not ticked; and they are in the list's order)
  const chosen = useMemo(() => rows.filter((item) => picked.includes(item.id)).map((item) => item.id), [rows, picked])

  const pick = (item: string, shift: boolean) => {
    const a = rows.findIndex((one) => one.id === from.current)
    const b = rows.findIndex((one) => one.id === item)
    if (shift && a >= 0 && b >= 0) {
      const run = rows.slice(Math.min(a, b), Math.max(a, b) + 1).map((one) => one.id)
      setPicked([...new Set([...chosen, ...run])])
      return
    }
    setPicked(chosen.includes(item) ? chosen.filter((one) => one !== item) : [...chosen, item])
    from.current = item
  }
  /** Deleting is asked about first, whether it is one or several. What was filed under a section that is
   * deleted is kept: it is said so, and where it will be. */
  const remove = (ids: readonly string[]) => {
    const one = ids.length === 1 ? items.find((item) => item.id === ids[0]) : null
    if (!ids.length) return
    const held = kids.map((kid) => ({ kid, n: listOf(kid.collection.id).filter((item) => ids.includes(String(item[kid.field] ?? ''))).length })).filter((each) => each.n > 0)
    const kept = held.length ? `${held.map((each) => countOf(each.kid.collection, each.n)).join(' and ')} filed under ${ids.length === 1 ? 'it' : 'them'} will be kept, under no ${collection.one}, until filed under another. ` : ''
    asking.set({
      title: one ? `Delete “${titleOf(collection, one, items)}”?` : `Delete ${ids.length} from ${collection.name}?`,
      words: `${kept}${NOT_FINAL}`,
      go: 'Delete',
      then: () => (removeItems(id, ids), setPicked([])),
    })
  }

  const dragOver = (e: DragEvent, i: number) => {
    if (!dragged) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const box = e.currentTarget.getBoundingClientRect()
    setOver(e.clientY < box.top + box.height / 2 ? i : i + 1)
  }
  const drop = (e: DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (dragged && over !== null) {
      // (among a section's things, what is put down is filed under the section too: it may have come from another)
      if (within) fileItems(id, dragged, within.field, within.is ?? '', placeOf(over))
      else moveItems(id, dragged, over)
    }
    dragging.set(null)
    setOver(null)
  }
  const keys = (e: KeyboardEvent) => {
    if (!chosen.length || (e.target as HTMLElement).closest('input, textarea, select')) return
    // (the keys are for the box they are pressed in, and not for the list of sections it is under)
    if ((e.target as HTMLElement).closest('[data-sets-list]') !== e.currentTarget) return
    if (e.key === 'Escape') setPicked([])
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      remove(chosen)
    }
  }
  const add = () => {
    const made = addItem(id, within ? { [within.field]: within.is ?? '' } : {})
    if (made) open(id, made, section)
    // (a new section is opened out, to be filled)
    if (made && folds && !opened.includes(made)) fold(id, made)
  }
  /** The sections the ticked rows can be moved to, where the list's things are filed under another's. */
  const moveTo = ref && sections.length > 0 && (
    <label className="sets-btn sets-moveto">
      Move to…
      <select
        aria-label={`Move the selected to another ${collectionOf(ref.list!)?.one ?? 'section'}`}
        data-sets-move-to
        value=""
        onChange={(e) => {
          if (e.target.value === '') return
          fileItems(id, chosen, ref.id, e.target.value === LOOSE ? '' : e.target.value)
          setPicked([])
        }}
      >
        <option value="" disabled>
          Move to…
        </option>
        {sections.map((one) => (
          <option key={one.id} value={one.id}>
            {one.name}
          </option>
        ))}
        {ref.none && <option value={LOOSE}>{ref.none}</option>}
      </select>
    </label>
  )
  return (
    <section
      className="sets-items"
      data-sets-list={id}
      data-sets-within={within ? (within.is ?? LOOSE) : undefined}
      data-nested={nested || undefined}
      data-dropping={dropping || undefined}
      aria-labelledby={head}
      onKeyDown={keys}
      // (pictures dropped on a list that is mostly pictures are added to it, as Add Pictures… adds them)
      onDragOver={(e) => pictured && !busy && hasFiles(e) && (e.preventDefault(), (e.dataTransfer.dropEffect = 'copy'), setDropping(true))}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
      onDrop={(e) => {
        if (!pictured || !hasFiles(e)) return
        e.preventDefault()
        setDropping(false)
        void addPictures([...e.dataTransfer.files])
      }}
    >
      <header className="sets-items__head" data-picking={chosen.length || undefined}>
        {nested ? (
          <span id={head} className="sets-items__sub">
            {collection.name}
          </span>
        ) : (
          <h3 id={head} className="sets-sub">
            {collection.name}
          </h3>
        )}
        <span className="sets-items__count" data-sets-count aria-live="polite">
          {chosen.length ? `${chosen.length} of ${rows.length} selected` : rows.length}
        </span>
        {chosen.length > 0 ? (
          <>
            {chosen.length < rows.length && (
              <button type="button" className="sets-btn" data-sets-all onClick={() => setPicked(rows.map((item) => item.id))}>
                Select All
              </button>
            )}
            <button type="button" className="sets-btn" data-sets-none onClick={() => setPicked([])}>
              Deselect
            </button>
            {moveTo}
            <button type="button" className="sets-btn sets-btn--away" data-sets-remove-picked onClick={() => remove(chosen)}>
              Delete…
            </button>
          </>
        ) : (
          // (nothing is added to what is filed under no section, unless the app has a place for that)
          !collection.closed &&
          !(within && within.is === null && !ref?.none) && (
            <>
              {pictured && (
                <>
                  <input ref={chooser} type="file" accept={ACCEPTS.picture} multiple hidden tabIndex={-1} aria-hidden data-sets-pictures-file onChange={(e) => (void addPictures([...(e.target.files ?? [])]), (e.target.value = ''))} />
                  <button type="button" className="sets-btn" data-sets-add-pictures disabled={full || busy} title={full ? `${collection.name} can hold ${collection.most}` : undefined} onClick={() => chooser.current?.click()}>
                    Add Pictures…
                  </button>
                </>
              )}
              <button type="button" className="sets-btn" data-sets-add disabled={full} title={full ? `${collection.name} can hold ${collection.most}` : undefined} onClick={add}>
                {folds ? `New ${collection.one}` : `Add ${collection.one}`}
              </button>
            </>
          )
        )}
        {/* (an importer, where the list has one: "+ Add Tweet…", "Import PDF…", settings-importers.tsx) */}
        {!chosen.length && !(within && within.is === null) && <ImportButtons id={id} open={(item) => open(id, item, section)} begun={within ? { [within.field]: within.is ?? '' } : undefined} />}
      </header>
      {adding && (
        <div className="sets-items__adding" role="status" data-sets-adding>
          <span className="sets-items__adding-says">{busy ? `Uploading ${adding.done + 1} of ${adding.of}…` : `${adding.added === 1 ? `1 ${collection.one}` : `${adding.added} ${collection.name.toLowerCase()}`} added from your computer. Open each to set it.`}</span>
          {busy && <progress className="sets-field__progress" max={adding.of} value={adding.done} aria-hidden />}
          {adding.said.map((line) => (
            <span key={line} className="sets-field__under" data-problem>
              {line}
            </span>
          ))}
          {!busy && (
            <button type="button" className="sets-btn sets-items__ok" onClick={() => setAdding(null)}>
              OK
            </button>
          )}
        </div>
      )}
      {rows.length ? (
        <div className="sets-box" role="list" onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && (setOver(null), setInto(null))}>
          {rows.map((item, i) => {
            // (a numbered list's row is called by its place among the rows here: “Email 1”)
            const title = titleOf(collection, item, items)
            const before = was.get(item.id)
            const changed = !before || before.as !== JSON.stringify(item)
            // (a choice under the title is said as the form says it: “Logged in”, and not its id)
            const lined = collection.fields.find((field) => field.id === collection.line)
            const line = !lined ? '' : lined.kind === 'choice' ? (lined.choices?.find((choice) => choice.id === item[lined.id])?.name ?? '') : String(item[lined.id] ?? '')
            const ticked = chosen.includes(item.id)
            const isOpen = folds && opened.includes(item.id)
            /** The section it is filed under, where the list is not listed by its sections: said on the row, and a way to it. */
            const filed = ref && !within ? (sections.find((one) => one.id === item[ref.id]) ?? null) : null
            return (
              <Fragment key={item.id}>
                <div
                  className="sets-row sets-row--tall sets-item"
                  role="listitem"
                  data-sets-item={item.id}
                  data-hidden={!item.shown || undefined}
                  data-changed={changed || undefined}
                  data-picked={ticked || undefined}
                  data-dragged={dragged?.includes(item.id) || undefined}
                  data-over={into === item.id ? 'into' : over === i ? 'before' : over === i + 1 && i === rows.length - 1 ? 'after' : undefined}
                  draggable
                  onDragStart={(e) => {
                    // (a ticked row takes every ticked row with it; any other goes alone)
                    const moving = ticked ? chosen : [item.id]
                    e.stopPropagation()
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', moving.length > 1 ? `${moving.length} from ${collection.name}` : title)
                    dragging.set({ list: id, ids: moving })
                  }}
                  onDragOver={(e) => {
                    if (dragged) return dragOver(e, i)
                    if (!taken) return
                    // (something of a section's, over a section's row: it would be filed under it)
                    e.preventDefault()
                    e.dataTransfer.dropEffect = 'move'
                    setInto(item.id)
                  }}
                  onDrop={(e) => {
                    if (dragged) return drop(e)
                    if (!taken || !drag) return
                    e.preventDefault()
                    fileItems(taken.collection.id, drag.ids, taken.field, item.id)
                    dragging.set(null)
                    setInto(null)
                  }}
                  onDragEnd={() => (dragging.set(null), setOver(null), setInto(null))}
                >
                  <button type="button" className="sets-pick" role="checkbox" aria-checked={ticked} aria-label={`Select “${title}”`} data-sets-pick onClick={(e) => pick(item.id, e.shiftKey)}>
                    {ticked && <Check size={11} strokeWidth={3.2} aria-hidden />}
                  </button>
                  {folds ? (
                    <button type="button" className="sets-fold" aria-expanded={isOpen} aria-label={`${title}: ${isOpen ? 'close' : 'open out'}`} data-sets-fold onClick={() => fold(id, item.id)}>
                      <ChevronRight size={13} strokeWidth={2.6} aria-hidden />
                    </button>
                  ) : (
                    <span className="sets-item__grip" aria-hidden>
                      <GripVertical size={14} strokeWidth={2} />
                    </span>
                  )}
                  <button
                    type="button"
                    className="sets-row__open sets-item__open"
                    // (with Command or Shift held it is ticked, as a row of the Finder is; otherwise it opens)
                    onClick={(e) => (e.metaKey || e.ctrlKey || e.shiftKey ? pick(item.id, e.shiftKey) : open(id, item.id, section))}
                    aria-label={`${title}: edit`}
                  >
                    <span className="sets-item__words">
                      <span className="sets-item__title">{title}</span>
                      {folds ? (
                        <span className="sets-item__line" data-sets-holds>
                          <Holds list={id} item={item.id} />
                        </span>
                      ) : (
                        line && <span className="sets-item__line">{line}</span>
                      )}
                    </span>
                  </button>
                  {ref && !within && (
                    <button type="button" className="sets-item__in" data-sets-in={filed?.id ?? ''} disabled={!filed} title={filed ? `Shown in ${filed.name}` : undefined} onClick={() => filed && open(ref.list!, filed.id)}>
                      {filed ? filed.name : (ref.none ?? `In no ${collectionOf(ref.list!)?.one ?? 'section'}`)}
                    </button>
                  )}
                  {!item.shown && <span className="sets-item__says">Hidden</span>}
                  <span className="sets-item__moves">
                    <button type="button" className="sets-move" disabled={i === 0} aria-label={`Move “${title}” up`} data-sets-up onClick={() => moveItems(id, [item.id], placeOf(i - 1))}>
                      <ArrowUp size={13} strokeWidth={2.2} aria-hidden />
                    </button>
                    <button type="button" className="sets-move" disabled={i === rows.length - 1} aria-label={`Move “${title}” down`} data-sets-down onClick={() => moveItems(id, [item.id], placeOf(i + 1) + 1)}>
                      <ArrowDown size={13} strokeWidth={2.2} aria-hidden />
                    </button>
                  </span>
                  <button type="button" className="sets-move sets-item__x" aria-label={`Delete “${title}”`} data-sets-x onClick={() => remove([item.id])}>
                    <X size={14} strokeWidth={2.2} aria-hidden />
                  </button>
                </div>
                {isOpen && (
                  // (what a section holds is one more thing in the list its row is in: a list's own children are its things)
                  <div className="sets-under" role="listitem" aria-label={`In “${title}”`} data-sets-under={item.id} onDragOver={() => into && setInto(null)}>
                    <Under list={id} item={item.id} open={open} />
                  </div>
                )}
              </Fragment>
            )
          })}
        </div>
      ) : (
        // (where there are none, there is still somewhere to put one down)
        <p
          className="sets-note sets-none"
          role="status"
          data-over={over === 0 ? 'into' : undefined}
          onDragOver={(e) => {
            if (!dragged) return
            e.preventDefault()
            e.dataTransfer.dropEffect = 'move'
            setOver(0)
          }}
          onDragLeave={() => setOver(null)}
          onDrop={drop}
        >
          {nested ? 'None yet.' : 'Nothing here yet.'}
        </p>
      )}
      {folds && kids.filter((kid) => !collectionOf(kid.collection.id)?.under).map((kid) => <Loose key={kid.collection.id} list={id} kid={kid.collection} field={kid.field} open={open} />)}
      {/* (only what a list has to say of itself: how its rows are worked was said under every list until 8 Dec, when
          Dom asked for the explainers to go, list by list) */}
      {!nested && collection.note && <p className="sets-note">{collection.note}</p>}
    </section>
  )
}

/** A list that is one thing (store/shared/content.ts, `single`): something of the app's own that is set once.
 * Its fields in a box, in the app's pane; changed, it waits for Save as any list does. */
export function SingleBox({ id }: { id: string }) {
  const collection = collectionOf(id)!
  const { items } = useList(id)
  const head = useId()
  const item = items[0]
  if (!item) return null
  const fields = collection.fields.filter((field) => inForm(field, item))
  const short = fields.filter((field) => field.kind !== 'long')
  const long = fields.filter((field) => field.kind === 'long')
  const set = (field: string) => (value: Value) => setField(id, item.id, field, value)
  return (
    <section className="sets-items" data-sets-single={id} aria-labelledby={head}>
      <header className="sets-items__head">
        <h3 id={head} className="sets-sub">
          {collection.name}
        </h3>
      </header>
      {short.length > 0 && (
        <div className="sets-box">
          {short.map((field) => (
            <FieldRow key={field.id} field={field} value={item[field.id] as Value} set={set(field.id)} also={(values) => Object.entries(values).forEach(([other, value]) => setField(id, item.id, other, value))} />
          ))}
        </div>
      )}
      {long.map((field) => (
        <div key={field.id} className="sets-box">
          <FieldRow field={field} value={item[field.id] as Value} set={set(field.id)} />
        </div>
      ))}
      {collection.note && <p className="sets-note">{collection.note}</p>}
    </section>
  )
}

/** A switch, as a row of System Settings ends in one. */
function Switch({ on, label, set, name }: { on: boolean; label: string; set: (on: boolean) => void; name: string }) {
  return (
    <button type="button" className="sets-switch" role="switch" aria-checked={on} aria-label={label} data-sets-field={name} onClick={() => set(!on)}>
      <span className="sets-switch__knob" aria-hidden />
    </button>
  )
}

/** The words a field is given, as tall as what is in them. */
function Words({ field, value, set, labelled }: { field: Field; value: string; set: (value: string) => void; labelled: string }) {
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(420, Math.max(88, el.scrollHeight + 2))}px`
  }, [value])
  return <textarea ref={area} className="sets-words" aria-labelledby={labelled} data-sets-field={field.id} value={value} placeholder={field.placeholder} spellCheck onChange={(e) => set(e.target.value)} />
}

/** A field that names something a store sells (a wallpaper's "Links to"; os/walls.ts): the stores' things to choose
 * from, each under its store, and None. What it holds already is always among them, so that a thing no longer sold
 * is not dropped by opening the form. */
function ProductRow({ field, value, set, label }: { field: Field; value: string; set: (value: Value) => void; label: string }) {
  const groups = useStore(shop, (s) => (s.status === 'ready' ? s.products : null))
  useEffect(() => {
    wantShop()
  }, [])
  const offered = useMemo(() => linkables(groups ?? []), [groups])
  const known = value === '' || offered.some((group) => group.names.some((name) => name.toLowerCase() === value.toLowerCase()))
  return (
    <div className="sets-row sets-field">
      <span id={label} className="sets-row__name">
        {field.name}
      </span>
      <span className="sets-pop">
        <span className="sets-pop__says" aria-hidden>
          {value || 'None'}
        </span>
        <svg className="sets-pop__arrows" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M1.5 4.2 4 1.7l2.5 2.5M1.5 7.8 4 10.3l2.5-2.5" />
        </svg>
        <select aria-labelledby={label} data-sets-field={field.id} value={value} onChange={(e) => set(e.target.value)}>
          <option value="">None</option>
          {!known && <option value={value}>{value}</option>}
          {offered.map((group) => (
            <optgroup key={group.store} label={group.store}>
              {group.names.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </span>
    </div>
  )
}

/** The field that says which of another list's things this one is filed under: a pop-up of them (Dom, 7 Dec:
 * "Add 'Shown in' and a link to the vertical it's a part of"; and on 8 Dec, "Remove the 'open' button next to
 * Shown in": the list's own row still leads to the vertical). */
function RefRow({ field, value, set }: { field: Field; value: Value; set: (value: Value) => void }) {
  const label = useId()
  const sections = useSections(field.list)
  const parent = collectionOf(field.list)
  const now = sections.find((one) => one.id === value) ?? null
  /** (filed under one that is no longer there: said, until it is filed again) */
  const gone = value !== '' && !now
  const none = field.none ?? (field.required ? null : '—')
  return (
    <div className="sets-row sets-field">
      <span id={label} className="sets-row__name">
        {field.name}
        {(field.hint || gone || (value === '' && !field.none)) && (
          <span className="sets-field__under" data-problem={gone || (value === '' && !field.none) ? true : undefined}>
            {gone || (value === '' && !field.none) ? `It is in no ${parent?.one ?? 'section'}: choose one, or it is not on the site.` : field.hint}
          </span>
        )}
      </span>
      <span className="sets-pop">
        <span className="sets-pop__says" aria-hidden>
          {now?.name ?? (value === '' ? (field.none ?? '—') : 'Removed')}
        </span>
        <svg className="sets-pop__arrows" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M1.5 4.2 4 1.7l2.5 2.5M1.5 7.8 4 10.3l2.5-2.5" />
        </svg>
        <select aria-labelledby={label} data-sets-field={field.id} value={gone ? ':gone' : String(value)} onChange={(e) => e.target.value !== ':gone' && set(e.target.value)}>
          {gone && (
            <option value=":gone" disabled>
              Removed
            </option>
          )}
          {(none !== null || value === '') && <option value="">{none ?? '—'}</option>}
          {sections.map((one) => (
            <option key={one.id} value={one.id}>
              {one.name}
            </option>
          ))}
        </select>
      </span>
    </div>
  )
}

/** One field of a thing: its name at the left and its control at the right; or, for paragraphs, its name above them.
 * `also` sets the thing's other fields (an uploaded picture's size, and its small copy). */
function FieldRow({ field, value, set, also }: { field: Field; value: Value; set: (value: Value) => void; also?: (values: Record<string, Value>) => void }) {
  const label = useId()
  // (data an importer filled in, a post read from X, say: it is not a field of the form, and is not shown)
  if (field.kind === 'data') return null
  const problem = value === '' ? null : fieldProblem(field, value)
  if ((field.kind === 'picture' || field.kind === 'file') && !field.fixed) return <UploadRow field={field} value={String(value)} problem={problem} set={set} also={also} label={label} />
  const most = field.kind === 'text' || field.kind === 'long' ? field.max : undefined
  // (how many characters of how many, once most are used: not for a field so short that it is always nearly full)
  const count = most && most >= 40 && typeof value === 'string' && value.length > most * 0.8 ? `${value.length} / ${most}` : null
  const under = (problem || field.hint || count) && (
    <span className="sets-field__under" data-problem={problem ? true : undefined} role={problem ? 'alert' : undefined}>
      {problem ?? field.hint}
      {count && !problem && <span className="sets-field__count">{count}</span>}
    </span>
  )
  // Not set here: said, as a row of System Settings says what a Mac is called
  if (field.fixed)
    return (
      <div className="sets-row sets-field sets-field--typed">
        <span id={label} className="sets-field__name">
          {field.name}
        </span>
        <span className="sets-field__control">
          <span className="sets-field__said" aria-labelledby={label} data-sets-field={field.id} data-sets-fixed>
            {String(value)}
          </span>
          {field.hint && <span className="sets-field__under">{field.hint}</span>}
        </span>
      </div>
    )
  if (field.kind === 'ref') return <RefRow field={field} value={value} set={set} />
  if (field.products) return <ProductRow field={field} value={String(value)} set={set} label={label} />
  if (field.kind === 'switch')
    return (
      <div className="sets-row sets-field">
        <span id={label} className="sets-row__name">
          {field.name}
          {under}
        </span>
        <Switch on={value === true} label={field.name} name={field.id} set={set} />
      </div>
    )
  if (field.kind === 'choice')
    return (
      <div className="sets-row sets-field">
        <span id={label} className="sets-row__name">
          {field.name}
          {under}
        </span>
        <span className="sets-pop">
          <span className="sets-pop__says" aria-hidden>
            {field.choices?.find((choice) => choice.id === value)?.name ?? '—'}
          </span>
          <svg className="sets-pop__arrows" viewBox="0 0 8 12" width="8" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M1.5 4.2 4 1.7l2.5 2.5M1.5 7.8 4 10.3l2.5-2.5" />
          </svg>
          <select aria-labelledby={label} data-sets-field={field.id} value={String(value)} onChange={(e) => set(e.target.value)}>
            {field.choices?.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.name}
              </option>
            ))}
          </select>
        </span>
      </div>
    )
  if (field.kind === 'long')
    return (
      <div className="sets-field sets-field--long">
        <span id={label} className="sets-field__name">
          {field.name}
        </span>
        <Words field={field} value={String(value)} set={set} labelled={label} />
        {under}
      </div>
    )
  return (
    <div className="sets-row sets-field sets-field--typed">
      <span id={label} className="sets-field__name">
        {field.name}
      </span>
      <span className="sets-field__control">
        {field.kind === 'number' ? (
          <input
            className="sets-input"
            type="number"
            step="any"
            aria-labelledby={label}
            data-sets-field={field.id}
            value={typeof value === 'number' && Number.isFinite(value) ? value : ''}
            min={field.min}
            max={field.max}
            onChange={(e) => set(e.target.value === '' ? (field.min ?? 0) : Number(e.target.value))}
          />
        ) : (
          <input className="sets-input" type="text" inputMode={field.kind === 'text' ? undefined : 'url'} aria-labelledby={label} data-sets-field={field.id} value={String(value)} placeholder={field.placeholder} spellCheck={field.kind === 'text'} autoComplete="off" onChange={(e) => set(e.target.value)} />
        )}
        {under}
      </span>
    </div>
  )
}

/** A picture's or a PDF's field: its address, which can be typed or pasted, and beside it Choose File… (Choose
 * PDF…), which uploads one from the computer and fills the address in; a file dropped on the row does the same.
 * How far it has gone, and what went wrong, are said under it; a picture is shown under it once it is there. */
function UploadRow({ field, value, problem, set, also, label }: { field: Field; value: string; problem: string | null; set: (value: Value) => void; also?: (values: Record<string, Value>) => void; label: string }) {
  const chooser = useRef<HTMLInputElement>(null)
  /** Uploading: how far, from 0 to 1 (null before that is known); false when nothing is going. */
  const [sending, setSending] = useState<number | null | false>(false)
  /** What was said of the last one. */
  const [said, setSaid] = useState<{ words: string; wrong?: boolean } | null>(null)
  const [dropping, setDropping] = useState(false)
  const kind = field.kind === 'file' ? 'file' : 'picture'
  const busy = sending !== false
  const take = async (file: File | undefined) => {
    if (!file || busy) return
    setSaid(null)
    setSending(null)
    const got = await uploaded(field, file, (part) => setSending(part))
    setSending(false)
    if ('said' in got) return setSaid({ words: got.said, wrong: true })
    set(got.values[field.id]!)
    const rest = Object.fromEntries(Object.entries(got.values).filter(([other]) => other !== field.id))
    if (Object.keys(rest).length) also?.(rest)
    setSaid({ words: got.note ?? `${file.name} is uploaded.` })
  }
  // (an upload kept in this browser, the demo's, is a long data address: the field says so, and does not show it)
  const kept = inBrowser(value)
  const under = busy ? (
    <span className="sets-field__under" role="status" data-sets-uploading>
      {sending ? `Uploading… ${Math.round(sending * 100)}%` : 'Uploading…'}
    </span>
  ) : said ? (
    <span className="sets-field__under" data-problem={said.wrong || undefined} role={said.wrong ? 'alert' : 'status'} data-sets-upload-said>
      {said.words}
    </span>
  ) : (
    (problem || field.hint) && (
      <span className="sets-field__under" data-problem={problem ? true : undefined} role={problem ? 'alert' : undefined}>
        {problem ?? field.hint}
      </span>
    )
  )
  return (
    <div
      className="sets-row sets-field sets-field--typed"
      data-dropping={dropping || undefined}
      onDragOver={(e) => !busy && hasFiles(e) && (e.preventDefault(), e.stopPropagation(), (e.dataTransfer.dropEffect = 'copy'), setDropping(true))}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
      onDrop={(e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        e.stopPropagation()
        setDropping(false)
        void take(e.dataTransfer.files[0])
      }}
    >
      <span id={label} className="sets-field__name">
        {field.name}
      </span>
      <span className="sets-field__control">
        <span className="sets-field__line">
          <input
            className="sets-input"
            type="text"
            inputMode="url"
            aria-labelledby={label}
            data-sets-field={field.id}
            value={kept ? '' : value}
            placeholder={kept ? (kind === 'file' ? 'A PDF from your computer, kept in this browser' : 'A picture from your computer, kept in this browser') : field.placeholder}
            spellCheck={false}
            autoComplete="off"
            disabled={busy}
            onChange={(e) => (setSaid(null), set(e.target.value))}
          />
          <input ref={chooser} type="file" accept={ACCEPTS[kind]} hidden tabIndex={-1} aria-hidden data-sets-file={field.id} onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ''))} />
          <button type="button" className="sets-btn" data-sets-choose={field.id} disabled={busy} aria-label={`${kind === 'file' ? 'Choose PDF' : 'Choose File'} for ${field.name}`} onClick={() => chooser.current?.click()}>
            {busy ? 'Uploading…' : kind === 'file' ? 'Choose PDF…' : 'Choose File…'}
          </button>
        </span>
        {busy && <progress className="sets-field__progress" max={1} value={sending ?? undefined} aria-hidden />}
        {kind === 'picture' && value && !problem && !busy && <img className="sets-field__picture" src={value} alt="" loading="lazy" />}
        {under}
      </span>
    </div>
  )
}

/** One thing of a list: its fields, what is filed under it where it is a section, whether it is shown, a way
 * to it in its app, and a way to be rid of it. */
export function ItemPane({ list, item: itemId, back, from, open }: { list: string; item: string; back: () => void; from?: { list: string; item: string }; open: Opens }) {
  const collection = collectionOf(list) as Collection
  const app = collection.app as AppId
  /** The section it was opened from, by name: where Back goes. */
  const cameFrom = useStore(content, (s) => {
    const of = from ? collectionOf(from.list) : null
    const one = of ? listOf(of.id, s).find((each) => each.id === from!.item) : null
    return of && one ? titleOf(of, one, listOf(of.id, s)) : null
  })
  const sectioned = hasSections(list)
  const now = useStore(content, (s) => JSON.stringify(listOf(list, s).find((one) => one.id === itemId) ?? null))
  const item = useMemo(() => JSON.parse(now) as Item | null, [now])
  /** What it is called: its title, or, in a numbered list, its place among its section's (“Email 2”). */
  const title = useStore(content, (s) => {
    const one = listOf(list, s).find((each) => each.id === itemId)
    return one ? titleOf(collection, one, listOf(list, s)) : ''
  })
  const isNew = useStore(content, (s) => !savedOf(list, s).some((one) => one.id === itemId))
  const there = useStore(settings, () => mayOpen(app) === true)
  /** One of the apps made on the desk (os/made.ts). */
  const made = list === MADE
  // (it is gone: removed, or discarded before it was ever saved)
  useEffect(() => {
    if (!item) back()
  }, [item, back])
  if (!item) return null
  // (a field few things have is shown only where it, or the field it goes by, holds something, or where the thing
  // is of its kind: store/shared/content.ts, `quiet` and `when`)
  const fields = collection.fields.filter((field) => inForm(field, item))
  const short = fields.filter((field) => field.kind !== 'long')
  const long = fields.filter((field) => field.kind === 'long')
  return (
    <section className="sets-pane" data-sets-pane="item" data-sets-editing={item.id} aria-labelledby="sets-item">
      <button type="button" className="sets-back" onClick={back}>
        <ChevronRight size={14} strokeWidth={2.4} aria-hidden style={{ transform: 'scaleX(-1)' }} />
        {cameFrom ?? APPS[app].name}
      </button>
      <h2 id="sets-item" className="sets-h">
        {title}
      </h2>
      <p className="sets-lede">
        {isNew ? `A new ${collection.one} in ${APPS[app].name}.` : `One ${collection.one} in ${APPS[app].name}.`} What you change is drawn in the app at once, for you alone, until you save it.
      </p>
      {short.length > 0 && (
        <div className="sets-box">
          {short.map((field) => (
            <FieldRow key={field.id} field={field} value={item[field.id] as Value} set={(value) => setField(list, item.id, field.id, value)} also={(values) => Object.entries(values).forEach(([other, value]) => setField(list, item.id, other, value))} />
          ))}
        </div>
      )}
      {long.map((field) => (
        <div key={field.id} className="sets-box">
          <FieldRow field={field} value={item[field.id] as Value} set={(value) => setField(list, item.id, field.id, value)} />
        </div>
      ))}
      {/* (a section: what is filed under it, to add to, change, remove and re-arrange from here) */}
      {sectioned && <Under list={list} item={item.id} open={open} headed />}
      <div className="sets-box">
        <div className="sets-row">
          <span className="sets-row__name">Shown on the site</span>
          <Switch on={item.shown} label="Shown on the site" name="shown" set={(on) => setShown(list, item.id, on)} />
        </div>
      </div>
      {made ? (
        // (an app made on the desk is opened itself: os/made.ts)
        <div className="sets-box">
          <div className="sets-row">
            <span className="sets-row__name">{item.shown ? 'See it on the desk' : 'Not on the desk as it stands'}</span>
            <button type="button" className="sets-btn" disabled={!item.shown} onClick={() => (shownMade.set(item.id), openApp('made', dockPoint('made')), focusWindow('made'))}>
              Open {title}
            </button>
          </div>
        </div>
      ) : (
        <div className="sets-box">
          <div className="sets-row">
            <span className="sets-row__name">{there ? 'See it in the app' : 'The app is not on the desk as it stands'}</span>
            <button type="button" className="sets-btn" disabled={!there} onClick={() => (openApp(app, dockPoint(app)), focusWindow(app))}>
              Open {APPS[app].name}
            </button>
          </div>
        </div>
      )}
      <div className="sets-foot">
        <button
          type="button"
          className="sets-btn sets-btn--away"
          data-sets-remove
          onClick={() =>
            asking.set({
              title: `Delete “${title}”?`,
              words: NOT_FINAL,
              go: 'Delete',
              then: () => {
                removeItems(list, [item.id])
                back()
              },
            })
          }
        >
          Delete {collection.one}…
        </button>
      </div>
    </section>
  )
}
