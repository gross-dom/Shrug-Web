// What is said of the art (Dom, 1 Dec: "Add size to the ArtStore details area (11x17 inches). Write a brief
// description about the contents of the art in a similar style to the chair descriptions."). One line for each
// piece, by its name, saying what is in it as a chair's line says what its color is (colors.ts); and how large
// every piece is, on acrylic and framed alike. The lines are the site's own, written from the pieces themselves:
// they name nobody who is only pictured, and say only what a piece shows or spells out. A piece with no line
// here has none (the sixth, until it has a name and a picture). The real catalogue's own Description, where
// Shrug writes one, is what the store shows in its place.

export const ART_LINES: Record<string, string> = {
  'america must win': 'America Must Win is a red and blue collage built around Scale AI’s Washington Post ad of January 2025: “America must win the AI War.”',
  'becoming steve jobs': 'Becoming Steve Jobs is the biography of that name on a scatter of photographs, washed in deep blue with a flash of red.',
  outatime: 'Outatime sets the California plate from Back to the Future over a dark collage of the Roadster, in orange and teal.',
  'return of the jedi': 'Return of the Jedi is the film’s Japanese poster, lightsaber raised, over sepia photographs of a table of players mid-game.',
  'tesla flying': 'Tesla Flying is the Roadster seen from behind, lifting off on its thrusters, in the middle of a neon collage of red and green.',
}

/** How large a piece is, whichever way it is made. */
export const ART_SIZE = '11 × 17 inches'
