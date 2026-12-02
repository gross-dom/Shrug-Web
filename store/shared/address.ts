import type { Address } from './rules'

// An address, asked for a part at a time. Checkout has a field for each part of where a thing goes (Dom, 1
// Dec: "break up title/name/search by postcode… to improve shipping delivery accuracy"), where it had one box
// to write the whole of it in. What is kept on file, and what the store is sent, is what it always was: a few
// lines of text, as they would be written on a parcel (Members → Ship to; `onFile` in rules.ts). So the parts
// are written out as those lines here (`linesOf`), and an address on file is read back into its parts
// (`partsOf`) for whoever would change it. Nothing here asks anything of anyone: there is no looking an
// address up from its postcode, which wants a service of somebody else's (and Shrug's key to it).
//
// What is checked is what is certain. Whoever it is for, a street and a city are wanted of every address. An
// American one has a state, which is one of a list that is known, and a ZIP code, which is five digits, or
// nine (ZIP+4). Of an address anywhere else only those first three are asked: countries write the rest every
// way there is, and some have no postcode at all.

/** The United States, which an address is taken to be in until it says otherwise. */
export const US = 'US'

/** An address with nothing in it yet. */
export const NO_ADDRESS: Address = { name: '', line1: '', line2: '', city: '', region: '', postcode: '', country: US }

// ---- Countries. The box that was here took an address anywhere, and Apple Pay gives one anywhere, so every
// country can be chosen: the list is the world's (ISO 3166, and Kosovo), and nothing is posted to more places
// than it was. Where Shrug sends only to some, this is the list to cut down. Each goes by its two letters, as
// a browser's saved address has it, and is written on the parcel by its name in English.

const CODES =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(
    ' ',
  )

const named = (() => {
  try {
    const names = new Intl.DisplayNames(['en'], { type: 'region' })
    return (code: string) => names.of(code) ?? code
  } catch {
    // (nothing here knows the countries' names: each goes by its letters)
    return (code: string) => code
  }
})()

/** Every country, by its two letters and its name: the United States first, and the rest by name. */
export const COUNTRIES: { code: string; name: string }[] = [
  { code: US, name: named(US) },
  ...CODES.filter((code) => code !== US)
    .map((code) => ({ code, name: named(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en')),
]

/** A country's name, as it is written on a parcel. */
export const countryName = (code: string): string => COUNTRIES.find((country) => country.code === code)?.name ?? code

/** Which country a line of an address names, by its letters or its name; nothing, where it names none. */
const countryOf = (line: string): string | null => {
  const said = line.trim().toLowerCase()
  if (!said) return null
  if (/^(usa|u\.s\.a?\.?|united states of america)$/.test(said)) return US
  return COUNTRIES.find((country) => country.code.toLowerCase() === said || country.name.toLowerCase() === said)?.code ?? null
}

// ---- The states of the United States, as the post office writes them: two letters each. The fifty, the
// District, the territories, and the three the forces abroad are addressed through.

const STATES: Record<string, string> = Object.fromEntries(
  'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming|AS American Samoa|GU Guam|MP Northern Mariana Islands|PR Puerto Rico|VI U.S. Virgin Islands|AA Armed Forces Americas|AE Armed Forces Europe|AP Armed Forces Pacific'
    .split('|')
    .map((state) => [state.slice(0, 2), state.slice(3)]),
)

/** The states, by their two letters and their names, in the post office's order: what a select of them offers. */
export const US_STATES: [string, string][] = Object.entries(STATES)

/** A state's two letters, from its two letters or its name however they are typed ("ca", "California", "D.C.");
 * nothing, for what is no state. */
export const stateOf = (typed: string): string | null => {
  const said = typed.trim().replace(/\./g, '').replace(/\s+/g, ' ').toLowerCase()
  if (!said) return null
  if (said === 'washington dc') return 'DC'
  return Object.keys(STATES).find((code) => code.toLowerCase() === said || STATES[code]!.toLowerCase() === said) ?? null
}

/** A ZIP code as the post office writes it, from five digits or nine (ZIP+4, with its hyphen, a space, or
 * neither: a keypad of digits has no hyphen to type); nothing, for anything else. */
export const zipOf = (typed: string): string | null => {
  const zip = /^(\d{5})(?:[-\s]?(\d{4}))?$/.exec(typed.trim())
  return zip ? (zip[2] ? `${zip[1]}-${zip[2]}` : zip[1]!) : null
}

// ---- What is wrong with an address, and the address as it is kept

/** The parts of an address that are typed, in the order they are asked for. */
export type Part = 'name' | 'line1' | 'line2' | 'city' | 'region' | 'postcode'
export const PARTS: Part[] = ['name', 'line1', 'line2', 'city', 'region', 'postcode']

/** What is wrong with each part of an address, in words for whoever typed it: nothing is said of a part that
 * could be right. */
export function flawsOf(address: Address): Partial<Record<Part, string>> {
  const flaws: Partial<Record<Part, string>> = {}
  // (each is short enough for the one line there is for it: store/src/address.tsx)
  if (!address.name.trim()) flaws.name = 'Add who it is going to.'
  if (!address.line1.trim()) flaws.line1 = 'Add the street address.'
  if (!address.city.trim()) flaws.city = 'Add the city.'
  if (address.country === US) {
    if (!address.region.trim()) flaws.region = 'Add the state.'
    else if (!stateOf(address.region)) flaws.region = 'Use the state’s two letters, as in CA.'
    if (!address.postcode.trim()) flaws.postcode = 'Add the ZIP code.'
    else if (!zipOf(address.postcode)) flaws.postcode = 'A US ZIP code is five digits, or nine.'
  }
  return flaws
}

/** Whether an address has everything that is asked of it, and nothing that cannot be right. */
export const whole = (address: Address): boolean => Object.keys(flawsOf(address)).length === 0

const tidy = (text: string) => text.trim().replace(/\s+/g, ' ')

/** An address as it is kept on file and sent with an order: a few lines, as on a parcel. Whoever it is for;
 * the street; the apartment or suite, where there is one; the city, the state and the ZIP code on one line
 * ("San Francisco, CA 94110"); and the country, where that is not the United States. */
export function linesOf(address: Address): string {
  const here = address.country === US
  const region = here ? (stateOf(address.region) ?? tidy(address.region)) : tidy(address.region)
  const postcode = here ? (zipOf(address.postcode) ?? tidy(address.postcode)) : tidy(address.postcode)
  const place = [[tidy(address.city), region].filter(Boolean).join(', '), postcode].filter(Boolean).join(' ')
  return [tidy(address.name), tidy(address.line1), tidy(address.line2), place, here ? '' : countryName(address.country)].filter(Boolean).join('\n')
}

/** An address on file, read back into its parts, as nearly as its lines say them. Its first line is whoever
 * it is for, and its last the city's, after the country if it names one; between them is the street, and
 * anything after the street's first line is the apartment or suite. The city's line is read as an American
 * one is written ("San Francisco, CA 94110", with or without its commas); one that is not written so is the
 * city, whole, for whoever is changing it to put right. */
export function partsOf(shipTo: string | null | undefined): Address {
  const lines = (shipTo ?? '').split('\n').map(tidy).filter(Boolean)
  if (!lines.length) return { ...NO_ADDRESS }
  const name = lines.shift()!
  // (a country at its foot, where it has one: an address is at least a name, a street and a city without it)
  const abroad = lines.length > 2 ? countryOf(lines[lines.length - 1]!) : null
  if (abroad) lines.pop()
  const country = abroad ?? US
  const place = lines.length > 1 ? lines.pop()! : ''
  const [line1 = '', ...more] = lines
  const street = { name, line1, line2: more.join(', '), country }
  const zip = /^(.*?)[,\s]+(\d{5}(?:-\d{4})?)$/.exec(place)
  if (country === US && zip) {
    // "San Francisco, CA" or "San Francisco CA": the state is what follows the last comma, or the last word
    const before = zip[1]!.trim().replace(/,$/, '')
    const cut = before.includes(',') ? before.lastIndexOf(',') : before.lastIndexOf(' ')
    const state = cut > 0 ? stateOf(before.slice(cut + 1)) : null
    if (state) return { ...street, city: before.slice(0, cut).trim().replace(/,$/, ''), region: state, postcode: zip[2]! }
    return { ...street, city: before, region: '', postcode: zip[2]! }
  }
  // Anywhere else ("London SW1A 1AA", "Toronto, ON M5V 2T6") the city is what is before the first comma, and
  // the rest is left together after it: written out again, the line is as it was
  const comma = country === US ? -1 : place.indexOf(',')
  return comma > 0 ? { ...street, city: place.slice(0, comma).trim(), region: place.slice(comma + 1).trim(), postcode: '' } : { ...street, city: place, region: '', postcode: '' }
}
