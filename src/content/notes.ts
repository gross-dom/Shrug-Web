import { remakeEditions } from '../data/editions'
import { drawFolders, FAQS, FOLDERS, QUESTIONS, type Faq } from '../data/faqs'
import type { Adapter, Item } from '../os/content'
import { each, slug } from './ids'

// Notes: its categories, and the notes in each (data/faqs.ts). They are two lists, and a category is made of
// both: so each is kept here as it was last set, and the categories the window reads are made again from the
// two, in place. The questions (the category the site was built with) are what the Terminal, the Library and
// the phone read.

/** The two lists as last set; null: as built. */
let foldersSet: Item[] | null = null
let notesSet: Item[] | null = null
const BUILT_FOLDERS: Item[] = FOLDERS.map((folder) => ({ id: folder.id, shown: true, name: folder.name }))
const BUILT_NOTES: Item[] = (() => {
  const ids = each(FAQS.map((faq) => slug(faq.question)))
  return FAQS.map((faq, i) => ({ id: ids[i]!, shown: true, question: faq.question, folder: QUESTIONS, answer: faq.answer ?? '' }))
})()

function remake() {
  const notes = notesSet ?? BUILT_NOTES
  const noteOf = (item: Item): Faq => ({ question: String(item.question), answer: String(item.answer) || null })
  // (a category with nothing in it is left out, but for the questions, which everything else reads)
  drawFolders((foldersSet ?? BUILT_FOLDERS).map((folder) => ({ id: folder.id, name: String(folder.name), notes: notes.filter((note) => note.folder === folder.id).map(noteOf) })).filter((folder) => folder.notes.length > 0 || folder.id === QUESTIONS))
  // (the Library's "Frequently Asked" is made of the questions)
  remakeEditions()
}

/** Notes: the categories, their names and their order. A new one is in the window once a note is filed under it. */
export const folders: Adapter = {
  id: 'notes.folders',
  built: () => BUILT_FOLDERS.map((folder) => ({ ...folder })),
  draw: (items) => {
    foldersSet = items
    remake()
  },
  also: ['terminal', 'netflix'],
}

/** Notes: the notes, each under its category. A note left empty is one still to be written. */
export const notes: Adapter = {
  id: 'notes.questions',
  built: () => BUILT_NOTES.map((note) => ({ ...note })),
  draw: (items) => {
    notesSet = items
    remake()
  },
  // (the Terminal counts the questions, and Netflix's "Frequently Asked" is made of them)
  also: ['terminal', 'netflix'],
}
