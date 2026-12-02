import type { Essay } from './essays'

// The Shrug Manifesto: "Tech Cultural Infrastructure", an essay by Niv (Dom, 2 Dec: "Add this to Essays", with the
// reading edition of it, a PDF, at shrug.vip/manifesto). Its words are the edition's, every one, in its order, as
// it prints them (its hyphens, its straight quotation marks): its three parts, each section's small heading and its
// heading, its paragraphs as it breaks them, and its pulled quotations, each with the small line it is set over.
// What belongs to the printed edition and not to the essay is left out: "An essay by Niv" and "A reading edition"
// over the title (who wrote it is the byline), its page numbers, its contents page, the line that says what the
// edition does with the argument ("This edition gives that argument room to breathe - one idea, one image, one turn
// of the thought at a time."), and its colophon (how the edition was designed, and where its pictures are from).
//
// Its photographs are the edition's own, each where it stands in it, out of the PDF's own image files at a web size
// (public/essays/tech-cultural-infrastructure). Their alt text says what is seen and names nobody from their face.
// The one-line captions that stand alone on the edition's picture pages are those pictures' captions. A part's
// picture is set before its heading, as the edition sets the heading on it.
//
// The essay prints no date of its own: the day it is dated here is the reading edition's, the day its file was made.

const AT = '/essays/tech-cultural-infrastructure'

export const MANIFESTO: Essay = {
  id: 'tech-cultural-infrastructure',
  title: 'Tech Cultural Infrastructure',
  subtitle: 'The physical identity layer tech never built.',
  by: 'Niv',
  date: '2026-08-14',
  body: [
    { kind: 'picture', src: `${AT}/cover.webp`, alt: 'In black and white, a man holds open a large book titled Build The Future, Collector’s Edition, in front of his face, under a bright light.', wide: 1000, tall: 1499 },
    { kind: 'quote', text: 'Ideas become culture when people can see them, hold them, give them, and live with them.' },
    { kind: 'quote', text: 'Tech built the infrastructure of the modern world, but not the symbols, objects, rituals, and places that make a culture feel close enough to belong to.', label: 'THE ARGUMENT' },

    { kind: 'picture', src: `${AT}/gap.webp`, alt: 'A yellow handheld game console lies on a panel lit pink and blue, on a wall of illustrated magazine and book covers.', wide: 1000, tall: 1349 },
    { kind: 'heading', over: 'PART I', text: 'The Gap', line: 'Culture does not spread through infrastructure alone. It moves through symbols.' },
    { kind: 'subheading', over: 'THE PHYSICAL IDENTITY LAYER', text: 'The physical identity layer tech never built' },
    { kind: 'paragraph', text: "I've spent over a decade inside the industry - celebrating launches, investing early, writing about products, builders, and trends before they were well understood. One thing has become clear: culture doesn't spread through LP letters and blog posts - it spreads with movements, and movements need symbols." },
    { kind: 'paragraph', text: 'Fashion, art, books, toys, video games - things people frame and gift to celebrate - are how culture is codified. Studios create anthems and music videos, and Disney embeds products into the culture.' },
    { kind: 'quote', text: "Culture doesn't spread through LP letters and blog posts - it spreads with movements, and movements need symbols.", label: 'THE PREMISE' },
    { kind: 'subheading', over: 'THE GAP', text: 'Tech has a marketing problem.' },
    { kind: 'paragraph', text: 'There are industries that specialize in making culture sellable at every price point. Pokemon, sports cards, collectibles, movies, documentaries, places to watch them. Tech has Slack, group chats, DMs, and employee apparel. There is a gap in how ideas are embedded into culture.' },
    { kind: 'paragraph', text: 'Tech culture should be shoppable outside of Apple Stores and Tesla showrooms.' },
    { kind: 'picture', src: `${AT}/objects.webp`, alt: 'A white shelf of cubbies against a brick wall, holding books, figures, a ball and keepsakes, with a row of curved pieces in bright colors along its top.', wide: 1400, tall: 934, caption: 'Objects people frame, gift, collect, and remember.' },
    { kind: 'subheading', over: 'THE MISSING LAYER', text: 'We built reach. We neglected meaning.' },
    { kind: 'paragraph', text: 'Tech never built its own cultural infrastructure. We built the algorithms that dictate reach and neglected the physical layer culture flows through. The recognition, awards, jerseys, and merchandise people rally behind and use to express what they care about barely exist.' },
    { kind: 'paragraph', text: "Our industry is missing the forest for the trees when it comes to mainstream mindshare and making a connection. Relevant AI ads aren't it. The infrastructure exists and doesn't get leveraged." },
    { kind: 'quote', text: 'Tech never built its own cultural infrastructure.', label: 'THE MISSING LAYER' },
    { kind: 'subheading', over: 'VISIBILITY', text: 'Ideas flow through products people see.' },
    { kind: 'paragraph', text: 'Nike launches new products every day and markets them by being visible. We are as influenced by people walking down the street as we are by celebrities and creators.' },
    { kind: 'paragraph', text: 'When ModRetro launched the Chromatic - the best version of your childhood, made playable - they secured GameStop as a launch partner. Ideas flow through products people see. Posters on the wall matter. Kids should know about Palmer Luckey for any one of his companies.' },
    { kind: 'picture', src: `${AT}/stories.webp`, alt: 'Boxed handheld game consoles in many colors stand behind an open book that shows a row of them, under neon light.', wide: 1400, tall: 934, caption: 'Products can carry stories into the room.' },
    { kind: 'subheading', over: 'REAL-WORLD REACH', text: 'The posters on the wall matter.' },
    { kind: 'paragraph', text: "The posters on the wall, games, toys, and books all matter. Kids grow up and want to be 'like Mike' or MrBeast, work at a rocket factory or an AI lab, or discover the next bio breakthrough - but those posters don't exist. Kids' books can tell stories about builders." },
    { kind: 'paragraph', text: "Tesla sells products from the future that are symbols people relate to. SpaceX started around an idea of inspiration and created multiple categories in the process. These foundations shape perceptions, and our industry has mostly taken a 'specs and features' approach to explaining itself more broadly." },
    { kind: 'paragraph', text: "Instagram ads and X drops don't touch hearts and minds like real-world storefronts. People get to walk in and build familiarity, like they do with every other brand they know." },
    { kind: 'quote', text: 'The best advertising surfaces are products people use and see.', label: 'PRODUCTS ARE THE MARKETING' },

    { kind: 'picture', src: `${AT}/pros.webp`, alt: 'An office chair with a lime-green frame stands in front of a lime-green sports car.', wide: 1400, tall: 841 },
    { kind: 'heading', over: 'PART II', text: 'The Pro Athletes of Tech', line: 'The work is elite. The culture around it should feel that way.' },
    { kind: 'subheading', over: 'THE PROS', text: 'Treat builders like pros at their craft.' },
    { kind: 'paragraph', text: "It takes multiple touch points to make a connection - that's why the products we use and spend most of our day around carry more weight than their function. Ramp could sell the coolest skateboard ramp at Target and sponsor Tony Hawk's skatepark project in Ramp yellow, earning more visibility than any billboard." },
    { kind: 'paragraph', text: "Every person working at Ramp, OpenAI, Anduril, or Palantir - fueling our nuclear renaissance, landing rockets, making design everybody's business, creating intelligence, designing apps billions of people rely on - is a pro at their craft. It's time we start treating them like it." },
    { kind: 'picture', src: `${AT}/legible.webp`, alt: 'A hand holds open a book: a black-and-white portrait of a man on the left page, and a short quotation on the right.', wide: 1400, tall: 934, caption: 'The people become legible when their stories have a physical form.' },
    { kind: 'subheading', over: 'INSPIRATION AT EVERY LEVEL', text: 'The product is the marketing.' },
    { kind: 'paragraph', text: "Athletes have Nike, and Nike realized it doesn't only sell shoes: it gives athletes inspiration and motivation at every level. 'Just do it' is everywhere. The product is the marketing." },
    { kind: 'paragraph', text: "Apple's 'Think Different' focuses on the people and what you can achieve with the tools it sells. The Apple Store is one of the most important contributions to making tech feel familiar." },
    { kind: 'quote', text: 'Tech being misunderstood is an opportunity of a generation.', label: 'THE OPENING' },
    { kind: 'subheading', over: 'SYMBOLS', text: 'The relationship between tech and culture needs symbols.' },
    { kind: 'paragraph', text: "'It's time to build' is too important to only be a blog post. The monopoly on tech culture is not going to be Hasbro. Our industry is doing the work of a century." },
    { kind: 'paragraph', text: "'This is probably the best time maybe ever to be starting your career' - but parents need to know what that future may be so they don't fear it. The benefits of intelligence being accessible to all will not be reported in media headlines about layoffs." },
    { kind: 'paragraph', text: "Products and the storytelling around them paint better pictures. The alternative is tech's narrative in the media becoming reality, and most Americans have yet to form a lasting opinion." },
    { kind: 'picture', src: `${AT}/signal.webp`, alt: 'In black and white, a child’s hands hold a book titled Build The Future, Collector’s Edition.', wide: 1400, tall: 934, caption: 'The message becomes an object, and the object becomes a signal.' },
    { kind: 'subheading', over: 'A FULL UNIVERSE', text: 'For a message to stick, it benefits from a physical form.' },
    { kind: 'paragraph', text: 'Music videos, podcasts, and lobbying efforts all have their role, as do coffee-table books in every room and lobby, coffee shops, and D.C. storefronts. For a message to stick, it benefits from a physical form.' },
    { kind: 'paragraph', text: "When we are young, we call products 'toys,' and there are ways to do 'marketing' through them for every age group, around things people want." },
    { kind: 'paragraph', text: "Tech has depth that most people don't know: the history, rivalries, characters, breakthroughs, institutions, and legacies - a full universe known only to techies. It will be essential to speak the language of culture as change accelerates and tech's influence continues to increase." },

    { kind: 'picture', src: `${AT}/symbols.webp`, alt: 'An old translucent iMac on a desk plays a video of a man talking, beside a license plate that reads OUTATIME, a tumbler and a Rubik’s Cube, in blue and orange light.', wide: 1400, tall: 743 },
    { kind: 'heading', over: 'PART III', text: 'What Happened to Our Symbols?', line: 'Artifacts make eras memorable - and the future feel close enough to join.' },
    { kind: 'subheading', over: 'IDENTITY', text: 'Bring tech culture into homes.' },
    { kind: 'paragraph', text: 'Gear, merch, and quality products people want to own - made relatable with colors, words, and objects that carry meaning beyond function - are mission critical. There should be places to buy them.' },
    { kind: 'paragraph', text: 'Making tech relatable has to be taken seriously, with the taste and intentionality it deserves - a big focus for Jobs, Jony, and the translucent era of consumer electronics we remember so fondly.' },
    { kind: 'paragraph', text: "It's time to bring tech culture into homes beyond smart speakers and iPhones. Products are all around us; making products relevant - identity manufactured at the speed of culture - is a way to bring tech closer to all." },
    { kind: 'quote', text: 'Identity manufactured at the speed of culture is a way to bring tech closer to all.', label: 'THE OPPORTUNITY' },
    // (the edition's file has three photographs side by side in one image here, and its page shows the middle one: that one alone)
    { kind: 'picture', src: `${AT}/close.webp`, alt: 'A small child in a store aisle hugs a large plush Pikachu.', wide: 680, tall: 952, caption: 'Culture is learned through the things we hold close.' },
    { kind: 'subheading', over: 'MEMORY', text: 'Artifacts define how eras are remembered.' },
    { kind: 'paragraph', text: "When my daughter asks what Google Glass was - or why the iMac looks different from the MacBook - I'm reminded that artifacts define how eras are remembered." },
    { kind: 'paragraph', text: 'The Silicon Valley of the 2000s I got to know when immigrating here was a point of pride. Attending the same high school as Steve and Woz made it feel closer, while being a total outsider at the very heart of it.' },
    { kind: 'paragraph', text: "People need to feel like they are part of the future to support it. We haven't done enough to extend outward, and there are clear incentives for actively doing so through multiple approaches." },
    { kind: 'picture', src: `${AT}/wall.webp`, alt: 'A child reaches up to touch a framed print on the wall: four panels in different colors, each with the same cartoon cat.', wide: 1024, tall: 696, caption: 'A symbol on the wall becomes part of a childhood.' },
    { kind: 'subheading', over: 'THE BRIDGE OUTWARD', text: 'Now we need to build bridges.' },
    { kind: 'paragraph', text: "Tech built the infrastructure of the modern world. Now we need to build bridges - to speak the language of culture like the best brands in the world. For them, it's core to the business." },
    { kind: 'paragraph', text: "With a technology-first approach, it doesn't require as many people to build tech's cultural infrastructure at nationwide scale - then globally." },
    { kind: 'paragraph', text: "The heroes are real, and the stories haven't been told." },
    { kind: 'quote', text: 'People need to feel like they are part of the future to support it.', label: 'THE PHYSICAL LAYER' },
    { kind: 'picture', src: `${AT}/bridge.webp`, alt: 'A stack of hardcover books on a table, among them Chromatic, Acquired, Jobs in His Own Words, Build Vibe Own and The Psychology of Premium Branding.', wide: 1400, tall: 934 },
    { kind: 'quote', text: "The heroes are real, and the stories haven't been told.", label: 'THE PHYSICAL LAYER IS THE BRIDGE' },
  ],
}
