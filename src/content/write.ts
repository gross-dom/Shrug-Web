import { ESSAYS, type Essay, type EssayBlock } from '../data/essays'
import type { Adapter } from '../os/content'
import { each, slug } from './ids'

// Write: Shrug's essays (data/essays.ts). An essay's body is typed in Settings as plain words, a block to each run
// of lines with a blank line between (the field's hint, store/shared/lists/write.ts, says it to whoever types it):
//
//   PART I                           a line over a heading: the small line in capitals set over it
//   # The Gap                        a heading
//   Culture does not spread …        a line under a "# " heading: the sentence set under it
//
//   THE GAP
//   ## Tech has a marketing problem. a smaller heading, with the line over it
//
//   > Tech never built …             a quotation
//   — Someone                        who said it
//   THE MISSING LAYER                the small line in capitals it is set with
//
//   ![What it shows](/essays/x.webp 1400x934)
//   Its caption.                     a picture, its width by its height as it was made, and the line under it
//
//   Anything else is a paragraph.
//
// Every block an essay has today can be said so, and is read back as it was: an essay is drawn from what is typed.

/** A picture's line: what it shows, its address, and its measures if they are said. */
const PICTURE = /^!\[(.*)\]\((\S+)(?:\s+(\d{1,5})\s*[x×]\s*(\d{1,5}))?\)$/
/** A picture whose measures are not said is set as a photograph is: 3 wide to 2 tall. */
const SHAPE = { wide: 1400, tall: 934 }
/** Who said a quotation: the line under it that begins with a dash. */
const BY = /^(?:—|--)\s*/

/** An essay's body, as it is typed. */
export function bodyText(body: readonly EssayBlock[]): string {
  return body
    .map((block) => {
      if (block.kind === 'heading') return [block.over, `# ${block.text}`, block.line]
      if (block.kind === 'subheading') return [block.over, `## ${block.text}`]
      if (block.kind === 'quote') return [`> ${block.text}`, block.by && `— ${block.by}`, block.label]
      if (block.kind === 'picture') return [`![${block.alt}](${block.src} ${block.wide}x${block.tall})`, block.caption]
      return [block.text]
    })
    .map((lines) => lines.filter(Boolean).join('\n'))
    .join('\n\n')
}

/** What is typed, as an essay's body. No words are lost: a line a block cannot take is a paragraph of its own. */
export function bodyOf(text: string): EssayBlock[] {
  const body: EssayBlock[] = []
  const paragraph = (lines: string[]) => lines.length && body.push({ kind: 'paragraph', text: lines.join(' ') })
  for (const block of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean)
    if (!lines.length) continue
    const at = lines.findIndex((line) => /^#{1,2} \S/.test(line) || /^> \S/.test(line) || PICTURE.test(line))
    if (at < 0) {
      paragraph(lines)
      continue
    }
    const mark = lines[at]!
    const before = lines.slice(0, at)
    const after = lines.slice(at + 1)
    if (mark.startsWith('## ')) {
      const over = before.join(' ')
      body.push({ kind: 'subheading', ...(over ? { over } : {}), text: mark.slice(3).trim() })
      paragraph(after)
    } else if (mark.startsWith('# ')) {
      const over = before.join(' ')
      const line = after.join(' ')
      body.push({ kind: 'heading', ...(over ? { over } : {}), text: mark.slice(2).trim(), ...(line ? { line } : {}) })
    } else if (mark.startsWith('> ')) {
      paragraph(before)
      const by = after.find((line) => BY.test(line))?.replace(BY, '')
      const label = after.filter((line) => !BY.test(line)).join(' ')
      body.push({ kind: 'quote', text: mark.slice(2).trim(), ...(by ? { by } : {}), ...(label ? { label } : {}) })
    } else {
      paragraph(before)
      const [, alt, src, wide, tall] = PICTURE.exec(mark)!
      const caption = after.join(' ')
      const measured = Number(wide) > 0 && Number(tall) > 0
      body.push({ kind: 'picture', src: src!, alt: alt!.trim(), wide: measured ? Number(wide) : SHAPE.wide, tall: measured ? Number(tall) : SHAPE.tall, ...(caption ? { caption } : {}) })
    }
  }
  return body
}

/** What the site was built with, by id: an essay whose body is as it was keeps the body itself. */
const BUILT = new Map<string, { essay: Essay; text: string }>()

export const write: Adapter = {
  id: 'write.essays',
  built: () => {
    const ids = each(ESSAYS.map((essay) => slug(essay.id, 64)))
    return ESSAYS.map((essay, i) => {
      const text = bodyText(essay.body)
      BUILT.set(ids[i]!, { essay: { ...essay }, text })
      return { id: ids[i]!, shown: true, title: essay.title, subtitle: essay.subtitle ?? '', by: essay.by, date: essay.date, body: text }
    })
  },
  draw: (items) =>
    void ESSAYS.splice(
      0,
      ESSAYS.length,
      ...items.map((item): Essay => {
        const was = BUILT.get(item.id)
        const subtitle = String(item.subtitle)
        // (what can be said of a body in words is read back as it was; one that is as it was is the very same)
        const body = was && was.text === item.body ? was.essay.body : bodyOf(String(item.body))
        return { id: was?.essay.id ?? item.id, title: String(item.title), ...(subtitle ? { subtitle } : {}), by: String(item.by), date: String(item.date), body }
      }),
    ),
  // (My VIP's Write shelf is made of them)
  also: ['myvip'],
}
