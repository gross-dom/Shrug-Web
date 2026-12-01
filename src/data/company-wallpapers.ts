import { COMPANY_PICTURES } from './company-pictures'
import type { SectionPicture, WallpaperSection } from './wallpaper-sections'

// Company Wallpapers (Dom, 1 Dec: "Add "Company Wallpapers" as a section and I'll add a bunch of company
// wallpapers that we can default to if a user logs in/ signs-up with a company email. For now we'll do Ramp,
// OpenAI, Anthropic, Anduril, Founders Fund."). The companies, in his order: each has one wallpaper, which
// is in the Wallpapers window for anyone to put on their desk, and is what the desk of someone who logs in
// with an address at that company shows until they choose one themselves (src/os/wallpaper.ts).
//
// THIS IS THE LIST TO EDIT. To add a company, give it a line here (an `id` in small letters and hyphens, its
// name as it is to be read, and every domain its people's addresses end in: one company can have several)
// and its picture, as below. To give a company another domain, add it to its `domains`.
//
// THE PICTURES. A company's wallpaper is two files, public/wallpapers/sections/company-wallpapers/<id>.webp
// (the desk's, at most 2880 across) and <id>-small.webp (the window's tile, 640 across), and both are made
// by one step from the picture Shrug supplies:
//   put the picture in a folder, named for the company's id (ramp.png, openai.jpg, founders-fund.png …)
//   node tools/company-wallpapers.cjs path/to/that/folder
// which also writes down its size (src/data/company-pictures.ts). Until Shrug has supplied one, a company's
// wallpaper is a STAND-IN made by that tool (`standIn` below): no logo is drawn or imitated and none was
// fetched; it is the company's name in the site's own type, white on a plain dark ground, or, where this
// repository already holds the company's own wordmark (Anduril's, among Shrug.VC's portfolio:
// vc/public/companies), that file set small on the same ground.

export interface WallpaperCompany {
  /** What its files are called. */
  id: string
  name: string
  /** What follows the @ in its people's addresses, in small letters. */
  domains: string[]
}

export const WALLPAPER_COMPANIES: WallpaperCompany[] = [
  { id: 'ramp', name: 'Ramp', domains: ['ramp.com'] },
  { id: 'openai', name: 'OpenAI', domains: ['openai.com'] },
  { id: 'anthropic', name: 'Anthropic', domains: ['anthropic.com'] },
  { id: 'anduril', name: 'Anduril', domains: ['anduril.com'] },
  { id: 'founders-fund', name: 'Founders Fund', domains: ['foundersfund.com'] },
]

/** A section's picture that is a company's: which company's it is, and whether it is still the stand-in. */
export interface CompanyPicture extends SectionPicture {
  standIn: boolean
}

const FOLDER = '/wallpapers/sections/company-wallpapers'

/** The section, as the Wallpapers window shows it: first after the colorways (src/data/wallpaper-sections.ts). */
export const COMPANY_SECTION: WallpaperSection & { pictures: CompanyPicture[] } = {
  id: 'company-wallpapers',
  title: 'Company Wallpapers',
  pictures: WALLPAPER_COMPANIES.map((company) => {
    const made = COMPANY_PICTURES[company.id]
    return { id: company.id, title: company.name, quote: null, src: `${FOLDER}/${company.id}.webp`, small: `${FOLDER}/${company.id}-small.webp`, width: made?.width ?? 2880, height: made?.height ?? 1620, from: made?.from ?? '', standIn: made?.standIn ?? true }
  }),
}

/** The company an address is at, by what follows its @: null for an address anywhere else. */
export function companyOf(email: string): WallpaperCompany | null {
  const at = email.lastIndexOf('@')
  const domain =
    at > 0
      ? email
          .slice(at + 1)
          .trim()
          .toLowerCase()
      : ''
  return (domain && WALLPAPER_COMPANIES.find((company) => company.domains.includes(domain))) || null
}

/** A company's wallpaper as the desk keeps one (`Picked`, src/os/wallpaper.ts): what it is called among the desk's pictures, and its file. */
export const wallpaperOf = (company: WallpaperCompany) => ({ id: `${COMPANY_SECTION.id}/${company.id}`, src: `${FOLDER}/${company.id}.webp` })
