import { remakeEditions } from '../data/editions'
import { drawFaqs, FAQS } from '../data/faqs'
import type { Adapter } from '../os/content'
import { each, slug } from './ids'

/** Notes: the questions and their answers (data/faqs.ts). An answer left empty is one still to be written. */
export const notes: Adapter = {
  id: 'notes.questions',
  built: () => {
    const ids = each(FAQS.map((faq) => slug(faq.question)))
    return FAQS.map((faq, i) => ({ id: ids[i]!, shown: true, question: faq.question, answer: faq.answer ?? '' }))
  },
  draw: (items) => {
    drawFaqs(items.map((item) => ({ question: String(item.question), answer: String(item.answer) || null })))
    // (the Library's "Frequently Asked" is made of them)
    remakeEditions()
  },
  // (the Terminal counts them, and Netflix's "Frequently Asked" is made of them)
  also: ['terminal', 'netflix'],
}
