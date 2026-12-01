// The lettering that icons carry, as outlines: PDF and MOV on a file's badge. (W/S, Workspace's mark, was set
// here in Inter until 1 Dec: it is Workspace's own outline now, in data/ws-mark.ts.)
// Written by tools/lettering.py from the Inter the site ships (SIL Open Font License). Drawn as shapes
// and not set as type, an icon is the same on every machine, and a picture all through: nothing in it is
// read out as words or taken for a label. (VIP's letters, in logo.ts, are drawn the same way.)

export interface Lettering {
  /** Its outline: a thousand units to the em, from its own left edge, the baseline at nothing, y running down. */
  d: string
  /** How wide its ink is, how far it rises above the baseline and how far it falls below. */
  width: number
  rise: number
  fall: number
}

/** "PDF", weight 700. */
export const PDF: Lettering = { width: 1848.8, rise: 727.5, fall: 0.0, d: 'M0 0V-727.5H283.8Q366.7 -727.5 424.8 -696Q482.9 -664.5 513.4 -609.1Q544 -553.7 544 -481.9Q544 -409.8 513 -354.8Q482.1 -299.8 423.2 -268.7Q364.3 -237.6 280.4 -237.6H98V-357.9H256.7Q302.2 -357.9 331.8 -373.7Q361.4 -389.6 375.9 -417.5Q390.3 -445.5 390.3 -481.9Q390.3 -518.8 375.9 -546.4Q361.4 -574 331.7 -589.3Q302 -604.6 256.3 -604.6H149.2V0ZM903.7 0H715.3V-128.4H896.8Q967 -128.4 1014.5 -153.3Q1062.1 -178.1 1086.1 -230.4Q1110.2 -282.7 1110.2 -364.2Q1110.2 -445.5 1086 -497.5Q1061.7 -549.4 1014.6 -574.2Q967.4 -599.1 897.7 -599.1H711.9V-727.5H906.4Q1016 -727.5 1094.8 -684Q1173.5 -640.4 1216 -558.9Q1258.6 -477.5 1258.6 -364.2Q1258.6 -250.7 1216 -169Q1173.5 -87.4 1094.1 -43.7Q1014.6 0 903.7 0ZM797.1 -727.5V0H647.9V-727.5ZM1370.1 0V-727.5H1848.8V-603.8H1519.3V-400.7H1816.7V-279.1H1519.3V0Z' }
/** "MOV", weight 700. */
export const MOV: Lettering = { width: 2319.2, rise: 737.3, fall: 9.8, d: 'M0 0V-727.5H228.9L346.6 -393.5Q354 -370.3 363.5 -333.1Q373 -295.9 382.9 -252.9Q392.7 -209.9 401.3 -169.5Q409.8 -129 415.4 -99H386.2Q392 -128.3 400.4 -168.6Q408.8 -208.8 418.6 -251.9Q428.5 -295 438 -332.5Q447.4 -370.1 454.8 -393.5L571 -727.5H800.3V0H650.7V-343Q650.7 -366.8 651.5 -402.3Q652.3 -437.9 653.4 -479.1Q654.5 -520.3 655.5 -562.3Q656.5 -604.2 656.7 -641H666.4Q656.9 -600.5 645.6 -557.4Q634.3 -514.3 622.9 -473.7Q611.5 -433 601.2 -399.2Q590.9 -365.3 583.5 -343L463.1 0H337.5L215.2 -343Q207.8 -365.1 197.6 -398.6Q187.4 -432.1 175.7 -472.6Q164.1 -513 152.5 -556.3Q140.9 -599.6 130.3 -641H142Q142.4 -605.8 143.4 -564.3Q144.4 -522.8 145.4 -481.2Q146.5 -439.7 147.3 -403.6Q148.2 -367.5 148.2 -343V0ZM1251.3 9.8Q1154.9 9.8 1078 -34.2Q1001 -78.2 956.4 -161.7Q911.8 -245.1 911.8 -363.3Q911.8 -482.2 956.4 -565.8Q1001 -649.4 1078 -693.3Q1154.9 -737.3 1251.3 -737.3Q1347.8 -737.3 1424.5 -693.3Q1501.2 -649.4 1545.8 -565.8Q1590.5 -482.2 1590.5 -363.3Q1590.5 -244.9 1545.8 -161.4Q1501.2 -77.9 1424.5 -34.1Q1347.8 9.8 1251.3 9.8ZM1251.3 -122.6Q1307.9 -122.6 1350.1 -150.3Q1392.3 -177.9 1415.8 -231.7Q1439.2 -285.5 1439.2 -363.3Q1439.2 -441.7 1415.8 -495.7Q1392.3 -549.6 1350.1 -577.3Q1307.9 -605 1251.3 -605Q1194.9 -605 1152.6 -577.2Q1110.2 -549.4 1086.6 -495.4Q1063 -441.5 1063 -363.3Q1063 -285.5 1086.6 -231.9Q1110.2 -178.2 1152.6 -150.4Q1194.9 -122.6 1251.3 -122.6ZM1875.1 0 1620.2 -727.5H1785.9L1902.2 -376.6Q1923.1 -309.9 1944.5 -230.1Q1966 -150.3 1989.8 -55.8H1957.7Q1980.9 -151.4 2001.5 -230.7Q2022.1 -309.9 2042.2 -376.6L2154.6 -727.5H2319.2L2069.8 0Z' }

/** Where to put a piece of lettering so that it is set at `size`, centered on `x`, its baseline at `y`. */
export const set = (word: Lettering, size: number, x: number, y: number) => `translate(${(x - (word.width * size) / 2000).toFixed(2)} ${y}) scale(${size / 1000})`
