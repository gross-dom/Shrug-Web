// What tools/company-wallpapers.cjs made for each company of src/data/company-wallpapers.ts: how large its
// wallpaper is (the picture's own size, at most 3840 on its long side), whether it is still a stand-in
// (true until Shrug has supplied the picture), and the file it was made from. Written by that tool: run it
// again when a company is added or a picture is supplied, and do not edit this by hand.

export const COMPANY_PICTURES: Record<string, { width: number; height: number; standIn: boolean; from: string }> = {
  ramp: { width: 2880, height: 1620, standIn: true, from: 'stand-in: its name in type on a plain ground' },
  openai: { width: 2880, height: 1620, standIn: true, from: 'stand-in: its name in type on a plain ground' },
  anthropic: { width: 2880, height: 1620, standIn: true, from: 'stand-in: its name in type on a plain ground' },
  anduril: { width: 2880, height: 1620, standIn: true, from: 'stand-in: vc/public/companies/anduril.webp, small on a plain ground' },
  'founders-fund': { width: 2880, height: 1620, standIn: true, from: 'stand-in: its name in type on a plain ground' },
}
