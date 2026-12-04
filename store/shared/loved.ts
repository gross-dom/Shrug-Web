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
  // The books of 3 Dec (read on 4 Dec). Each is the part of its page's description that says in short what the
  // book is: its opening, where that does, and otherwise the first paragraph that does (a line of praise, a
  // badge such as "NEW YORK TIMES BESTSELLER", a question put to the reader or a scene set before it is passed
  // over), and a long paragraph is kept to its opening sentences. The words are the page's; a dash of another
  // kind is set as the others here are. The 1% Diary has no page there, and so no line
  'breakfast-with-pops': 'It’s time for an approachable introduction to venture capital (VC). Over the last 70 years, VC has exploded from a tight-knit West Coast club into a massive global industry, with thousands of new firms and investors. Breakfast With Pops is a quick, accessible introduction to this once-opaque industry.',
  'what-you-do-is-who-you-are': 'Ben Horowitz, a leading venture capitalist, modern management expert, and New York Times bestselling author, combines lessons both from history and from modern organizational practice with practical and often surprising advice to help executives build cultures that can weather both good and bad times.',
  'the-hard-thing-about-hard-things': 'Ben Horowitz, cofounder of the venture capital firm Andreessen Horowitz and one of Silicon Valley’s most respected and experienced entrepreneurs, offers essential leadership advice on building and running a startup—practical wisdom for managing the toughest problems business school doesn’t cover, based on his popular ben’s blog.',
  'pattern-breakers': 'Based on extensive research and real-world examples, this book upends accepted wisdom about how to achieve success when launching a startup or creating a new product.',
  'the-power-law': 'From the New York Times bestselling author of More Money Than God comes the astonishingly frank and intimate story of Silicon Valley’s dominant venture-capital firms—and how their strategies and fates have shaped the path of innovation and the global economy.',
  'return-to-the-little-kingdom': 'In 1984, The Little Kingdom: The Private Story of Apple Computer told the story of Apple’s first decade alongside the histories of Steve Jobs and Steve Wozniak. Now, completely revised and expanded, Return to the Little Kingdom is the definitive biography of Apple and its founders from the very beginning.',
  'jony-ive': 'Leander Kahney, the bestselling author of Inside Steve’s Brain, offers a detailed portrait of a creative genius. He shows us how Jony Ive went from an English art school student with dyslexia to the man whose immense insights have altered the pattern of our lives.',
  'the-book-of-elon': 'This isn’t a biography or a cheesy self-help book. Instead, through Musk’s own words, you will feel personally mentored to lead a rich life full of purpose, passion, and prosperity.',
  'steve-jobs': 'Walter Isaacson’s “enthralling” (The New Yorker) worldwide bestselling biography of Apple cofounder Steve Jobs.',
  'shop-different': 'Shop Different is not a traditional business book. It is an insider account of one of the most important retail successes of our time, a guide for anyone trying to lead through technological change, and, in the age of artificial intelligence, a profound reminder of what it means to be human.',
  'built-to-grow': 'Based on 20 years of sales experience, Built to Grow is the go-to-market field guide for startup founders.',
  'high-growth-handbook': 'High Growth Handbook is the playbook for growing your startup into a global brand.',
  'the-singularity-is-near': 'Celebrated futurist Ray Kurzweil presents an “elaborate, smart, and persuasive” (The Boston Globe) view of the future course of human development.',
  'the-score-takes-care-of-itself': 'The last lecture on leadership by the NFL’s greatest coach will inspire, inform, and enlighten leaders in all professions.',
  'the-launch-pad': 'A behind-the-scenes look at how tomorrow’s hottest startups are being primed for greatness.',
  'the-diversity-myth': 'This is a powerful exploration of the debilitating impact that politically correct “multiculturalism” has had upon higher education and academic freedom in the United States.',
  'unicorn-team': 'Unlock the secrets to building a values-driven Unicorn Team and revolutionize your leadership approach! A Fortune 500 consultant shares practical insights and actionable strategies essential for entrepreneurs, executives, and aspiring leaders.',
  'how-to-create-a-mind': 'The bold futurist and renowned author of The Singularity Is Near explores the limitless potential of reverse-engineering the human brain.',
  'cinema-speculation': 'The long-awaited first work of nonfiction from the author of the #1 New York Times bestselling Once Upon a Time in Hollywood: a deliriously entertaining, wickedly intelligent cinema book as unique and creative as anything by Quentin Tarantino.',
  'founders-at-work': 'Founders at Work: Stories of Startups’ Early Days is a collection of interviews with founders of famous technology companies about what happened in the very earliest days. These people are celebrities now. What was it like when they were just a couple friends with an idea?',
  'the-book-with-no-pictures': 'A #1 New York Times bestseller, this innovative and wildly funny read-aloud by award-winning humorist/actor B.J. Novak will turn any reader into a comedian—a perfect gift for any special occasion!',
  girlboss: 'In the New York Times bestseller that the Washington Post called “Lean In for misfits,” Sophia Amoruso shares how she went from dumpster diving to founding one of the fastest-growing retailers in the world.',
  'virgil-abloh-figures-of-speech': 'The essential volume on the great fashion designer, entrepreneur and Louis Vuitton artistic director, back in print.',
  'the-lean-startup': 'Most startups fail. But many of those failures are preventable. The Lean Startup is a new approach being adopted across the globe, changing the way companies are built and new products are launched.',
  'so-good-they-cant-ignore-you': 'In this eye-opening account, Cal Newport debunks the long-held belief that “follow your passion” is good advice. Not only is the cliché flawed-preexisting passions are rare and have little to do with how most people end up loving their work-but it can also be dangerous, leading to anxiety and chronic job hopping.',
  'the-creative-act': 'From the legendary music producer, a master at helping people connect with the wellsprings of their creativity, comes a beautifully crafted book many years in the making that offers that same deep wisdom to all of us.',
  'steve-jobs-in-exile': 'Drawing on previously unpublished materials and new interviews with the key players, Geoffrey Cain reveals the untold story of Steve Jobs’s “lost decade”—the formative years that shaped the icon we thought we knew.',
}
