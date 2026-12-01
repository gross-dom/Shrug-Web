// What is said of the art (Dom, 1 Dec: "Add size to the ArtStore details area (11x17 inches). Write a brief
// description about the contents of the art in a similar style to the chair descriptions."). One line for each
// piece, by its name, saying what is in it; and how large every piece is, on acrylic and framed alike. Four of
// the lines are Dom's own words (2 Dec); Outatime's is set the way his are, and so is An Extraordinary Life's
// (the sixth piece, of 1 Dec: "write a description that matches the format of the others"; it says what is
// printed on the piece and no more). A piece with no line here has none. The real catalogue's own Description,
// where Shrug writes one, is what the store shows in its place.

export const ART_LINES: Record<string, string> = {
  'america must win': 'A red and blue collage built around Scale AI’s Washington Post ad of January 2025: “America must win the AI War.”',
  'becoming steve jobs': 'Celebrating Steve on a scatter of photographs, washed in deep blue with a flash of red.',
  outatime: 'The California plate from Back to the Future over a dark collage of the Roadster, in orange and teal.',
  'return of the jedi': 'The film’s Japanese poster, over sepia photographs of a table of Mafia mid-game.',
  'tesla flying': 'The Roadster seen from behind, lifting off on its thrusters, in the middle of a neon collage of red and green.',
  'an extraordinary life': 'ESPN’s “Kobe Bryant: An Extraordinary Life” issue, over a scatter of photographs washed in red and gold.',
}

/** How large a piece is, whichever way it is made. */
export const ART_SIZE = '11 × 17 inches'
