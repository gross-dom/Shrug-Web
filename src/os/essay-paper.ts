import { ESSAYS, type Essay } from '../data/essays'
import { openPaper } from './papers'
import { pdfPaper } from './pdf-paper'
import { openEssay } from './write-docs'

// One of Shrug's essays, opened. An essay that is a PDF (Dom, 8 Dec: "Essays inside Write are going to be PDFs most
// likely") is read in Preview, in the site, as a Netflix title that is a PDF is (os/pdf-paper.ts), with Write left
// as it was behind it; the one the site was built with opens in Write itself, as a Pages document.

/** An essay that is a PDF, as Preview opens it. */
export const essayPaper = (essay: Essay & { pdf: string }) => pdfPaper(`write:${essay.id}`, essay.title, essay.pdf)

/** Opens an essay, by its id: in Preview, where it is a PDF ('preview'); in Write, where it is not ('write'). Null
 * where there is no such essay. */
export function readEssay(id: string): 'preview' | 'write' | null {
  const essay = ESSAYS.find((one) => one.id === id)
  if (!essay) return null
  if (essay.pdf) return (openPaper(essayPaper({ ...essay, pdf: essay.pdf })), 'preview')
  openEssay(id)
  return 'write'
}
