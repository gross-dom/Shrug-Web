// The books Shrug likes that are other people's (Read shows them after Shrug's own, and each is bought on
// Amazon: Dom, 1 Dec). What each one's page says of it under who it is by: a short description of the book
// (Dom, 1 Dec: "use the short description of the book found on Amazon"), set there as a paragraph to read.
//
// Each line is the book's own, as its page on Amazon has it, word for word (read there on 1 Dec; a full stop
// is put at the end of one that had none, and its quotation marks are curled). Each is kept by its book's own
// name in the demo's catalogue (`LOVED` in src/demo.ts): 'zero-to-one', 'the-messy-middle', … A book with no
// line here has none on its page: nothing is put in its place.
//
// These are the demo's. The real store reads a book's line from its own row (Products → Description:
// api/_lib/catalogue.ts), as it reads every product's.
export const LOVED_LINES: Record<string, string> = {
  'zero-to-one': 'The great secret of our time is that there are still uncharted frontiers to explore and new inventions to create. In Zero to One, legendary entrepreneur and investor Peter Thiel shows how we can find singular ways to create those new things.',
  'the-almanack-of-naval-ravikant': 'Getting rich is not just about luck; happiness is not just a trait we are born with. These aspirations may seem out of reach, but building wealth and being happy are skills we can learn.',
  'the-anthology-of-balaji': 'How do you thrive in an unknown future? When you can’t see past the world we have now, look to visionaries like Balaji Srinivasan. His ideas show us how to build a healthier, brighter, and more technologically-advanced humanity.',
  'read-write-own': 'A potent exploration of the power of blockchains to reshape the future of the internet—and how that affects us all—from influential technology entrepreneur and startup investor Chris Dixon.',
  'the-messy-middle': 'The Messy Middle is the indispensable guide to navigating the volatility of new ventures and leading bold creative projects by Scott Belsky, bestselling author, entrepreneur, Chief Product Officer at Adobe, and product advisor to many of today’s top start-ups.',
  'secrets-of-sand-hill-road': 'The ultimate insider guide to the world of venture capital that every entrepreneur needs to turn their startup into the next unicorn.',
  'measure-what-matters': 'Legendary venture capitalist John Doerr reveals how the goal-setting system of Objectives and Key Results (OKRs) has helped tech giants from Intel to Google achieve explosive growth—and how it can help any organization thrive.',
  'the-beginning-of-infinity': 'In this groundbreaking book, award-winning physicist David Deutsch argues that explanations have a fundamental place in the universe—and that improving them is the basic regulating principle of all successful human endeavor.',
  'the-everything-store': 'The authoritative account of the rise of Amazon and its intensely driven founder, Jeff Bezos, praised by the Seattle Times as “the definitive account of how a tech icon came to life.”',
  'who-is-michael-ovitz': 'Who is Michael Ovitz? He’s a striver who talked his way into the famous mailroom of the William Morris Agency without any connections, then worked his way out of the mailroom in record time.',
  'runnin-down-a-dream': 'Perfect for graduation or anyone who needs inspiration to step off the career conveyer belt, this book will teach you how to find your unique dream job and avoid a career you’ll regret.',
  'life-at-the-speed-of-play': 'An unconventional, hands-on guide to turning ideas into products that matter—and that people love—from the legendary Silicon Valley pioneer, founder of Zynga, and creator of Stanford Graduate School of Business’s product management course.',
  incorruptible: 'From Eric Ries, creator of The Lean Startup, comes a bold and urgently needed rethink of how organizations are built—and why success itself so often turns companies against the people and principles that made them worth building in the first place.',
}
