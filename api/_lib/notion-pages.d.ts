// What notion-pages.js offers to the server's TypeScript (store/api/notion.ts). Only what it reads is said here.

export interface How {
  post?: (url: string, body: unknown) => Promise<unknown>
  cache?: { get: (id: string) => Promise<unknown> | unknown; set: (id: string, blocks: unknown) => Promise<unknown> | unknown }
}

export const BACKEND: string
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function pageRecords(link: string, how?: How): Promise<{ id: string; origin: string; records: Record<string, any> } | null>

/** A published page, set out for Notepad (src/data/pages.ts, `Page`): Notepad's pages added in Settings are read with it (store/api/notion.ts, `?page=`). */
export interface NotepadPage {
  id: string
  icon: string
  title: string
  link: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  blocks: any[]
}
export function page(link: string, how?: How): Promise<NotepadPage>
