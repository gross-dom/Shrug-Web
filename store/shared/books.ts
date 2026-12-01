// What each of Shrug's own books is, in a line (Dom, 1 Dec: "WS Catalog is an exploration of Workspace, and
// it's colours", "In Plain Sight is a book exploring the founders and companies pushing boundaries in tech,
// culture and beyond", "Build the Future is a book exploring the revolutionary founders of the 21st century",
// "Chromatic is a cinematic book that celebrates the ModRetro team and the launch of the Chromatic", each with
// "Please write a description based on this"). Each line says what he said of the book and nothing he did
// not: what is added is from the book's own photographs (Build the Future's spreads are photographs and
// quotations) or from Shrug's own words about the chair's colors (the FAQs).
//
// By the book's name, in small letters. The demo's catalogue gives each its line (store/src/demo.ts); the real
// catalogue's are Products → Description in Airtable, which are Shrug's to paste these into.

export const BOOK_LINES: Record<string, string> = {
  chromatic: 'A cinematic book that celebrates the ModRetro team and the launch of the Chromatic: the people behind it, and the moment it arrived.',
  'build the future': 'A book exploring the revolutionary founders of the 21st century, in photographs and in their own words.',
  'in plain sight': 'A book exploring the founders and companies pushing boundaries in tech, culture and beyond: the people building what comes next, in plain sight.',
  'ws catalog': 'An exploration of Workspace and its colors: the chair, and the shades no office catalog would print.',
}
