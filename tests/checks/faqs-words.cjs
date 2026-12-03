// Dom's ten about Shrug.VIP (his message of 2 Dec), as a reader is shown them, for the checks that hold the
// site to them: his questions and his answers to the letter and in his order (his spellings and hyphens:
// "artefacts", "sign-up", "color"), the apostrophes curled as the site sets them, and a link as its words.
// It is typed here apart from src/data/faqs.ts on purpose: a check that read the site's own list would agree
// with whatever the list came to say.
// (Nine of his ten: points were taken out of the product on 1 Dec, and with them his fourth question, "What
// are points, and what can I do with them?". The second answer lost ", a pack of points" and the seventh
// ", or when their points go up", and not one other word of his is changed. Nothing here says points.)
// (And the first no longer begins "Firstly, welcome!": Dom, 2 Dec, "Remove 'Firstly, welcome!' from What is
// Shrug.VIP in Notes". The rest of it is as he wrote it.)
// (And the second's question is his shorter one of 3 Dec, "Who’s it for?", where it was "Who is it for, and do I
// need an invite?". Its answer is as it was.)
exports.FAQS = [
  {
    question: 'What is Shrug.VIP?',
    answer:
      'Shrug.VIP is a love letter to technology, culture and infrastructure. Every app is something we’ve made or collected over the years: stories, writing, artefacts, chairs, books, art, emails, and more. The best way to get started is by clicking around. We’re sure you’ll find something interesting.',
  },
  {
    question: 'Who’s it for?',
    answer:
      'Anyone can come in, look around and get involved without creating an account. Sign in and you become a member, with a card and first look at what drops next. If you’re a founder, co-investor or a friend of Shrug, then you’re already on the list and we’ve got an account waiting for you. Just use the email address we have saved.',
  },
  { question: 'What do Silver, Gold and Black cards mean?', answer: 'Your card shapes what you can see and what you can redeem, and it changes color as you get more involved.' },
  { question: 'Where do the products come from?', answer: 'Some we make ourselves, like our chair and our books. Some we make with the companies we back, and some come from artists and partners we admire. The products we make are designed to be functionally beautiful.' },
  { question: 'What is Workspace?', answer: 'Workspace is a serious ergonomic chair in colors no office catalog would print, from Scuderia Red to Pearl Lavender. You can browse the range of available products in the WS Store.' },
  { question: 'How will I know when something new drops?', answer: 'Members will receive updates when something new lands in the store. If you’re not a member yet, you can sign-up via the Log In button.' },
  { question: 'Who’s behind this?', answer: 'Shrug Capital, an early-stage venture firm. Find out about us, here: shrug.vc.' },
  { question: 'How do Shrug and VIP fit together?', answer: 'Shrug invests in founders. VIP turns what they build into culture: experiences, products, books, drops, things people want to keep.' },
  { question: 'I’m building something. How do I tell you about it?', answer: 'There are many ways to reach us within Shrug.VIP. Have a look around!' },
]

/** The two links his answers have, and no others: the fifth answer's "WS Store" opens the site's own
 * Workspace, and the seventh's "shrug.vc" goes to the address he gave it, in a tab of its own. (Counted from
 * nought here; they were the sixth and the eighth while there were ten.) */
exports.LINKS = { 4: { says: 'WS Store', app: 'workspace' }, 6: { says: 'shrug.vc', href: 'http://shrug.vc' } }

/** The fund's rules of engagement, which the one-pager lists under "How we work" and the Terminal keeps in its
 * hidden file. They are the fund's own words, from its answer on marketing: one of the ten that were the FAQs
 * until 2 Dec, kept for these two places to quote (`FUND_FAQS` in src/data/faqs.ts). */
exports.RULES = ['We don’t talk about ourselves publicly', 'We avoid taking pictures with celebrities', 'We don’t organize happy hours for networking', 'We don’t speak at conferences or attend them', 'There are no photos of Shrug dinners anywhere', 'We always come with gifts!']
