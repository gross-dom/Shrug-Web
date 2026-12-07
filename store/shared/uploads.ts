// What Shrug's team can upload from Settings, and how large (Dom, 7 Dec: "or even a direct upload from
// computer"; "Photo Booth needs an upload function"; "Titles etc should be addable to Netflix app and with a
// title and a PDF upload"). It is read by the desk, which says so before anything is sent, and by the server
// (api/upload.ts), which will not let the file store take anything else, whatever it is asked.
//
// An upload goes from the browser straight to the site's file store (Vercel Blob), so that a large file never
// passes through the server: the server only says yes to it, for one of the team, for one kind, at one path, up
// to one size. Each is kept under a folder of its kind, with a few random letters after its name, so that
// nothing uploaded is ever written over: a picture taken out of a list is still there for History to put back.

export type UploadKind = 'picture' | 'file' | 'document'

export const UPLOADS = {
  /** Pictures, which the desk has made smaller first. */
  picture: { folder: 'pictures', types: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], endings: ['jpg', 'jpeg', 'png', 'webp', 'gif'], most: 25 * 1024 * 1024, says: 'a picture (JPEG, PNG, WebP or GIF)' },
  /** Files: a PDF, which is read in the site as it is. */
  file: { folder: 'files', types: ['application/pdf'], endings: ['pdf'], most: 80 * 1024 * 1024, says: 'a PDF' },
  /** A document for Updates (8 Dec): a PDF on its way to Airtable, which is where a document is kept, and is
   * handed out only to whoever it is for (api/file.ts). It is in this folder only until Airtable has its own
   * copy, and is then deleted from it (api/documents.ts): nothing stays here. */
  document: { folder: 'documents', types: ['application/pdf'], endings: ['pdf'], most: 80 * 1024 * 1024, says: 'a PDF' },
} as const

/** How large one can be, in words: "25 MB". */
export const mostOf = (kind: UploadKind) => `${Math.round(UPLOADS[kind].most / 1024 / 1024)} MB`

/** A file's name as it is kept: its words in small letters, a hyphen between, and its ending. */
export function uploadName(name: string, ending: string) {
  const words =
    name
      .replace(/\.[A-Za-z0-9]{1,5}$/, '')
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60)
      .replace(/-+$/, '') || 'upload'
  return `${words}.${ending}`
}

/** Where one is kept: its kind's folder, and its name. */
export const uploadPath = (kind: UploadKind, name: string, ending: string) => `${UPLOADS[kind].folder}/${uploadName(name, ending)}`

/** The kind a path is, by its folder and its ending; or null where it is neither (or the two do not agree). */
export function kindOfPath(path: unknown): UploadKind | null {
  if (typeof path !== 'string') return null
  const found = /^([a-z]+)\/([a-z0-9][a-z0-9-]{0,63})\.([a-z0-9]{1,5})$/.exec(path)
  if (!found) return null
  for (const kind of ['picture', 'file', 'document'] as const) if (UPLOADS[kind].folder === found[1] && (UPLOADS[kind].endings as readonly string[]).includes(found[3]!)) return kind
  return null
}
