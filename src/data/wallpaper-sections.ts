// The Wallpapers window's sections of pictures, beside the colorways: Dom's own folders, as he named them
// ("Founders and Quotes", "Shrug Vault", "Tech History"), in their order. Each picture is made twice over, as
// the colorways are (src/data/wallpapers.ts): as the desk would show it (`src`, at most 2880 across, sRGB, with
// no camera data) and small for the grid (`small`, 640 across). Neither is offered to download (Dom, 30 Nov:
// "Remove download functionality completely"). `width` and `height` are the picture's own, at most 3840 on its
// long side. A Founders picture carries the words printed on it (`quote`), for someone who is told the picture
// and not shown it; Evan Spiegel's is left out (Dom, 30 Nov: "Remove the Spiegal image"). Titles in the Vault
// and Tech History are working ones, which Dom has kept. `from` is the file's name in Dom's folder.
//
// Ahead of them, first after the colorways, is Company Wallpapers (Dom, 1 Dec): one wallpaper for each of the
// companies whose people the desk knows by their address. It is put together in src/data/company-wallpapers.ts,
// which names the companies and says how each one's picture is supplied; it is first because it is the one
// section a desk is given a picture from without anyone choosing it.

import { COMPANY_SECTION } from './company-wallpapers'

export interface SectionPicture {
  id: string
  title: string
  quote: string | null
  src: string
  small: string
  width: number
  height: number
  from: string
  /** The thing it is a picture of, where a store sells it: by the name the store has it under ("Build the Future",
   * an art piece's own name, a chair's), or "Workspace" for the chairs as a whole. Its large view has one button
   * that leads there (Dom, 8 Dec: "If an image is linked to a product, there should be a singular CTA on the
   * fullscreen page where they can navigate to that product"). Set in Settings; LINKED, below, is what the site
   * was built with. */
  product?: string | null
}

export interface WallpaperSection {
  id: string
  title: string
  pictures: SectionPicture[]
}

/** The sections as Shrug's team has set them in Settings (src/content/wallpapers.ts), by id and in their order;
 * null: as built, and set out in the window's own order (src/apps/Wallpapers.tsx, ORDER). */
export let SECTIONS_SET: string[] | null = null
/** Dom's sections, set: written over the list below, in place, after the companies' section, which is not
 * Settings' to change. */
export function drawSections(next: WallpaperSection[]) {
  WALLPAPER_SECTIONS.splice(0, WALLPAPER_SECTIONS.length, COMPANY_SECTION, ...next)
  SECTIONS_SET = next.map((section) => section.id)
}

export const WALLPAPER_SECTIONS: WallpaperSection[] = [
  COMPANY_SECTION,
  {
    id: "founders-and-quotes",
    title: "Founders and Quotes",
    pictures: [
      { id: "marc-andreessen", title: "Marc Andreessen", quote: "“There are only two people in the history of the world who have built compelling brands where people care about the brand, care about the name on the building for commercial real estate in the history of the entire world.” And he said, “One of them is president of the United States, and the other is Adam Neumann.”", src: "/wallpapers/sections/founders-and-quotes/marc-andreessen.webp", small: "/wallpapers/sections/founders-and-quotes/marc-andreessen-small.webp", width: 3840, height: 2160, from: "BTF_01_4.jpg" },
      { id: "naval-ravikant", title: "Naval Ravikant", quote: "“But ordinary people can’t invest until it’s old, until it’s no longer interesting, until everybody has access to it. By the time a stock IPOs, most of the alpha is gone. The adventure is gone. Public market investors are literally last in line.”", src: "/wallpapers/sections/founders-and-quotes/naval-ravikant.webp", small: "/wallpapers/sections/founders-and-quotes/naval-ravikant-small.webp", width: 3840, height: 2160, from: "BTF_03_8.jpg" },
      { id: "steve-jobs", title: "Steve Jobs", quote: "“You have to be burning with an idea, or a problem, or a wrong that you want to right. If you’re not passionate enough from the start, you’ll never stick it out.”", src: "/wallpapers/sections/founders-and-quotes/steve-jobs.webp", small: "/wallpapers/sections/founders-and-quotes/steve-jobs-small.webp", width: 3840, height: 2160, from: "BTF_10_17.jpg" },
      { id: "jessica-livingston", title: "Jessica Livingston", quote: "“Nothing else you do will matter if you’re not making something people want.”", src: "/wallpapers/sections/founders-and-quotes/jessica-livingston.webp", small: "/wallpapers/sections/founders-and-quotes/jessica-livingston-small.webp", width: 3840, height: 2160, from: "BTF_11_18.jpg" },
      { id: "paul-graham", title: "Paul Graham", quote: "“‘Make something people want’ is the destination, but ‘Be relentlessly resourceful’ is how you get there.”", src: "/wallpapers/sections/founders-and-quotes/paul-graham.webp", small: "/wallpapers/sections/founders-and-quotes/paul-graham-small.webp", width: 3840, height: 2160, from: "BTF_12_19.jpg" },
      { id: "sam-altman", title: "Sam Altman", quote: "“Everything will feel broken all the time — the diversity and magnitude of the disasters will surprise you.”", src: "/wallpapers/sections/founders-and-quotes/sam-altman.webp", small: "/wallpapers/sections/founders-and-quotes/sam-altman-small.webp", width: 3840, height: 2160, from: "BTF_13_20.jpg" },
      { id: "x-com-paypal", title: "X.com and PayPal", quote: null, src: "/wallpapers/sections/founders-and-quotes/x-com-paypal.webp", small: "/wallpapers/sections/founders-and-quotes/x-com-paypal-small.webp", width: 3840, height: 2160, from: "BTF_19_39.jpg" },
      { id: "gwynne-shotwell", title: "Gwynne Shotwell", quote: "“Aim high. We have achieved everything we have wanted to, never in the timeline. We fail on timeline, but that feels like the right fail to make as opposed to not achieving what you’re trying to achieve technically.”", src: "/wallpapers/sections/founders-and-quotes/gwynne-shotwell.webp", small: "/wallpapers/sections/founders-and-quotes/gwynne-shotwell-small.webp", width: 3840, height: 2160, from: "BTF_21_46.jpg" },
      { id: "lulu-cheng-meservey", title: "Lulu Cheng Meservey", quote: "“The good news is that going direct and building a movement, while not easy, are skills that can be developed with discipline and time.”", src: "/wallpapers/sections/founders-and-quotes/lulu-cheng-meservey.webp", small: "/wallpapers/sections/founders-and-quotes/lulu-cheng-meservey-small.webp", width: 3840, height: 2160, from: "BTF_36_79.jpg" },
      { id: "phil-knight", title: "Phil Knight", quote: "“Nike is more than a shoe company. What is it? Well, it’s basically, I suppose, a company that provides inspiration and innovation for every athlete in the world. That’s our goal.”", src: "/wallpapers/sections/founders-and-quotes/phil-knight.webp", small: "/wallpapers/sections/founders-and-quotes/phil-knight-small.webp", width: 3840, height: 2160, from: "BTF_38_85.jpg" },
      { id: "scott-belsky", title: "Scott Belsky", quote: "“It’s not about ideas. It’s about making ideas happen.”", src: "/wallpapers/sections/founders-and-quotes/scott-belsky.webp", small: "/wallpapers/sections/founders-and-quotes/scott-belsky-small.webp", width: 3840, height: 2160, from: "BTF_39_100.jpg" },
      { id: "dylan-field", title: "Dylan Field", quote: "“Eliminate the gap between imagination and reality.”", src: "/wallpapers/sections/founders-and-quotes/dylan-field.webp", small: "/wallpapers/sections/founders-and-quotes/dylan-field-small.webp", width: 3840, height: 2160, from: "BTF_40_102.jpg" },
      { id: "paypal-mafia", title: "The PayPal Mafia", quote: null, src: "/wallpapers/sections/founders-and-quotes/paypal-mafia.webp", small: "/wallpapers/sections/founders-and-quotes/paypal-mafia-small.webp", width: 3840, height: 2160, from: "Paypal Mafia - 1.jpg" },
    ],
  },
  {
    id: "shrug-vault",
    title: "Shrug Vault",
    pictures: [
      { id: "ali-book-spread", title: "The Ali Book Spread", quote: null, src: "/wallpapers/sections/shrug-vault/ali-book-spread.webp", small: "/wallpapers/sections/shrug-vault/ali-book-spread-small.webp", width: 2160, height: 1620, from: "065 - Muhammad-Ali-book-spread.jpg" },
      { id: "the-paint-booth", title: "The Paint Booth", quote: null, src: "/wallpapers/sections/shrug-vault/the-paint-booth.webp", small: "/wallpapers/sections/shrug-vault/the-paint-booth-small.webp", width: 2120, height: 1414, from: "5F4A0489.jpg" },
      { id: "the-imac-desk", title: "The iMac Desk", quote: null, src: "/wallpapers/sections/shrug-vault/the-imac-desk.webp", small: "/wallpapers/sections/shrug-vault/the-imac-desk-small.webp", width: 3840, height: 2560, from: "5F4A2447 copy.jpg" },
      { id: "the-launch-wall", title: "The Launch Wall", quote: null, src: "/wallpapers/sections/shrug-vault/the-launch-wall.webp", small: "/wallpapers/sections/shrug-vault/the-launch-wall-small.webp", width: 2738, height: 1826, from: "5F4A5134.jpg" },
      { id: "the-car-wall", title: "The Car Wall", quote: null, src: "/wallpapers/sections/shrug-vault/the-car-wall.webp", small: "/wallpapers/sections/shrug-vault/the-car-wall-small.webp", width: 3840, height: 2936, from: "5F4A5198_3ebdb551.jpg" },
      { id: "five-chairs-at-night", title: "Five Chairs at Night", quote: null, src: "/wallpapers/sections/shrug-vault/five-chairs-at-night.webp", small: "/wallpapers/sections/shrug-vault/five-chairs-at-night-small.webp", width: 3840, height: 2561, from: "5F4A6146.jpg" },
      { id: "the-yellow-chair", title: "The Yellow Chair", quote: null, src: "/wallpapers/sections/shrug-vault/the-yellow-chair.webp", small: "/wallpapers/sections/shrug-vault/the-yellow-chair-small.webp", width: 3840, height: 2561, from: "5F4A6399.jpg" },
      { id: "the-talk-wall", title: "The Talk Wall", quote: null, src: "/wallpapers/sections/shrug-vault/the-talk-wall.webp", small: "/wallpapers/sections/shrug-vault/the-talk-wall-small.webp", width: 3840, height: 2560, from: "IMG_4481.jpg" },
      { id: "orange-on-purple", title: "Orange on Purple", quote: null, src: "/wallpapers/sections/shrug-vault/orange-on-purple.webp", small: "/wallpapers/sections/shrug-vault/orange-on-purple-small.webp", width: 2305, height: 1301, from: "OrangeReserve_Purple copy.jpg" },
    ],
  },
  {
    id: "tech-history",
    title: "Tech History",
    pictures: [
      { id: "grumpy-cat", title: "Grumpy Cat", quote: null, src: "/wallpapers/sections/tech-history/grumpy-cat.webp", small: "/wallpapers/sections/tech-history/grumpy-cat-small.webp", width: 1200, height: 801, from: "52H7iWQPkD3buHSTOccXGSdMgaJ4IsolICNhQ3z8QK0XuxOwvqhT6m1RqLjsf7iDHS35yIzYhc8kreOABscUSK34LN469M0WqTN6xUps83LRdv4KAIMxtQXIwuVixPP_zk-0oXbg6RK5XMhgumiYsdj1CI6PzvVAIm0Cd2lxgztzq9pZ-S0uC3G_lKQjf5a5.jpeg" },
      { id: "books-and-boxes", title: "Books and Boxes", quote: null, src: "/wallpapers/sections/tech-history/books-and-boxes.webp", small: "/wallpapers/sections/tech-history/books-and-boxes-small.webp", width: 1280, height: 719, from: "AC5G_E1FGHGde3QtP9-rIu4XHSsLX5fQ35rfo6YwnDebTXxX33_KgToCrlYQdY0AWdf0FgBGE4aH-oalzLdBeuhUKnbWOyDFs0zz2pjPgBoBGlNyGONP8NWQ38agsGctwtGUv_OzmVj8MhnMquRSsLwkiHXSxGbZ5WktUmzzIWmjhO3mKGe3HGQGAaIhBatp.jpeg" },
      { id: "bliss", title: "Bliss", quote: null, src: "/wallpapers/sections/tech-history/bliss.webp", small: "/wallpapers/sections/tech-history/bliss-small.webp", width: 1920, height: 1200, from: "Bckground.jpeg" },
      { id: "bullet-time", title: "Bullet Time", quote: null, src: "/wallpapers/sections/tech-history/bullet-time.webp", small: "/wallpapers/sections/tech-history/bullet-time-small.webp", width: 800, height: 533, from: "Beuplw6d6oM__asVn3_ZtJWzNAMx_3eeu9dDCThLuRyeCCayOHl_bfIPzY0L6oXfkiLE_F98zlldXlRE14UKDOlAmWXei2GRIaF2bRYFJ-ZW_FmiLDHiKZmzrzbG73Kpa9iklbxx7LqIN5q3DrRCo2VXeVeRep3ECpoCEkTsPz4bij0jy3gqTpg2BLzruOJ_.jpeg" },
      { id: "the-hologram", title: "The Hologram", quote: null, src: "/wallpapers/sections/tech-history/the-hologram.webp", small: "/wallpapers/sections/tech-history/the-hologram-small.webp", width: 1024, height: 759, from: "GReVrAXt5LmtxwoMD104oBuNAf5jgEuV4ups0U9EdW4QtckBLby2a_1yq2Tf2ByH1_8mAMhBK5ptVqObNWpVejFJ0_KC8UNQtdOV9yYj2wgGp4FHa2adPXXB-M3Yrxro-uYP_VC_vkq4IvWd__sAJdZfRZJdq_ae66ux8yVaMtlbpFwg8ihUloHpks94XC08.jpeg" },
      { id: "the-dinner", title: "The Dinner", quote: null, src: "/wallpapers/sections/tech-history/the-dinner.webp", small: "/wallpapers/sections/tech-history/the-dinner-small.webp", width: 2560, height: 1665, from: "LbyA27aS7TCHkDAPFewuJQK1eJYkHXpaQOfbGVRDHpWkkF2lN6pxlD0nEZdb1FoljfIeL2zUVAlxFn0RTDkwmjD8yfX0nouyhxxRCcX0MjXcTi1DpXcf_RcI0TBaI3nkhUl9KHVM5_Si9zhqQmtt8osg4NkPPsTzmGWu4lCkj8xHoXR5SDi3hVzN79XWiO0_.jpeg" },
      { id: "the-lan-party", title: "The LAN Party", quote: null, src: "/wallpapers/sections/tech-history/the-lan-party.webp", small: "/wallpapers/sections/tech-history/the-lan-party-small.webp", width: 1024, height: 576, from: "N4zX5UXmZPkdvd0rBa1inwpXhlsJXZDMIcx1i4V2LIVnIb2QHZzguH-RE9ohUVce65C-0YGoEt-RMukhGNYTdLpSQLC6T9FGcaQMP7mKymoeKOlCZI_0cYnGe068VS2-Jht9oi0QV1MHx6-G9WTXB3BxEky_u-CTBzDTMrFrNXEWbbf2Fm5D2r5FU5V2rJhc.jpeg" },
      { id: "the-stage-demo", title: "The Stage Demo", quote: null, src: "/wallpapers/sections/tech-history/the-stage-demo.webp", small: "/wallpapers/sections/tech-history/the-stage-demo-small.webp", width: 1280, height: 960, from: "OXDxQSQj6J8M7bfuyDm2rdc_gK1qM9J7DtD0A_VgjASVUA2VrnDkb-YzPFeR0GOfSw8rhlNSXIFOvoliuCDWrkC4BcbehhV4BsgKFTCvkVl7xjL69Leyuh2OmI-haO4cgtL8YAdIAyKsQn7MJsJUoMVyRTKPr-K6Gd_s9K72eTQFGrFkPHoATsKHvQs0bT7R.jpeg" },
      { id: "the-big-screen", title: "The Big Screen", quote: null, src: "/wallpapers/sections/tech-history/the-big-screen.webp", small: "/wallpapers/sections/tech-history/the-big-screen-small.webp", width: 1920, height: 1547, from: "U9RGC55rpwKl44v-Ag9w8kDSJnpojnDwmf1jhOrGpgQVZgNm-or0TV82wZMqT-HSvqw9QqA8tUUCnaBycJMjM2xF4idFDvQtNJ2l9AGMayOoSx0pY3U2I-TnvBVqeXwCNgrF6pfuR0Xx02A9WghFzmOi1N0pNv_b12iu5kHfSghzAWy2T03rJvR42Lq5gK0C.jpeg" },
      { id: "the-laser-show", title: "The Laser Show", quote: null, src: "/wallpapers/sections/tech-history/the-laser-show.webp", small: "/wallpapers/sections/tech-history/the-laser-show-small.webp", width: 3840, height: 2880, from: "Ue3qyADCrjfK3BwfRKHY_JwsNJtNbW5LM_MbAoExgIW0_jnRXIPaopmwHAtIzyM6sOD-RZztsfltMhiZt7gS06grdK45EIeNMbMTxRtdJqd2pVkWaLFS3nRk8GVT961A4-a7B2m1sdkc7ssCsICYTTa46PewW_gJU_KilH8uy0Nm2K3GPno4n-r5VNfaDncr.jpeg" },
      { id: "the-phone", title: "The Phone", quote: null, src: "/wallpapers/sections/tech-history/the-phone.webp", small: "/wallpapers/sections/tech-history/the-phone-small.webp", width: 3840, height: 2557, from: "VasVvC1ng5usMFb9t65M0OWInOEIXJzp7Umd2Kvp1C-_UmHh5M2EARpmzLNuzSjbEO_Wd0c2djyrGVCHEjja6kcG2JyqsTUimICMbPQsZFxpmclI_sqUa2dhV-57RJhHZyMghYu0PtqA__DWIwrrzqZXQ97MM6C7VOPV9_adCEEzNqxwhzriPVhTBi5iqAtw.jpeg" },
      { id: "the-selfie", title: "The Selfie", quote: null, src: "/wallpapers/sections/tech-history/the-selfie.webp", small: "/wallpapers/sections/tech-history/the-selfie-small.webp", width: 1190, height: 858, from: "XP_KYfu7sJKEKa2_D1OFnn02R8aY5_08AApAi-tgiLfrIJy_Q9TNgUF6ULXxoJe-JO6Xz22vhPZPfy5SdQdSW96LPfp2eSyaTg5dY55Yhr_tkgNqfFNJcRp6RfrwYyBKJXOWNfGUjUcXwA6lfjuC-7J-M1FcoXypvtidS6E1EZy8uYmw5-YAGfotbri56M_7.jpeg" },
      { id: "the-black-hole", title: "The Black Hole", quote: null, src: "/wallpapers/sections/tech-history/the-black-hole.webp", small: "/wallpapers/sections/tech-history/the-black-hole-small.webp", width: 600, height: 493, from: "YU-eWt5_M74QdhtJPuIPhouOxAwfpduCpX-q7lR0RMl0FPpbrsJZmI3I2HFoXBTlYj-hUV68UDlB9vcWAGbOeI8eYH3ByR2BOnaO3ZKulxM64JBIC9KSCGQmZzgemtLPqnA_hItB0HctKFFOvuqJnSfnWhyn_UP4ap-8La2AtR02QEiDsTSMKb8Z4OeI2Ojl.jpeg" },
      { id: "the-virtual-singer", title: "The Virtual Singer", quote: null, src: "/wallpapers/sections/tech-history/the-virtual-singer.webp", small: "/wallpapers/sections/tech-history/the-virtual-singer-small.webp", width: 1280, height: 720, from: "gZHUQp1X0FY0OXL2RGisN_qKMZcJ7L4UamGvFQN_xXwm9JCY-hQdLH4lGEp3QwfMMcii-P4TBTxSQaZU5u7wMO5pG9VAwIRoCcUhzL4oslbFhWnKkbCd7DYory9z4QppLZWo--c7DOWVTj1LlcDKmxBKEjJ5nlBnycNElcfwQ_U6t8XaucTQ6JpxRnjhgLhu.jpeg" },
      { id: "the-time-cover", title: "The TIME Cover", quote: null, src: "/wallpapers/sections/tech-history/the-time-cover.webp", small: "/wallpapers/sections/tech-history/the-time-cover-small.webp", width: 791, height: 593, from: "lADkrWwXYPsIB1WueDBlbafWyIsLYhKQY5TJOxb-8PjG86L35JGbKmJcaMTQIvojwm4LNGHEawnS-QwXN7BRrxJRCcngfz_uIfRUc1yqt7vVJlvNRi2gJUL7VH0tYwT3wXI0XN0VZniNwvxLiK5lY8GNdtt_mKPD6oWS-qo28O-K6w3GlRECtV0YSJQ7GARJ.jpeg" },
      { id: "man-versus-machine", title: "Man Versus Machine", quote: null, src: "/wallpapers/sections/tech-history/man-versus-machine.webp", small: "/wallpapers/sections/tech-history/man-versus-machine-small.webp", width: 2048, height: 1307, from: "sU_ETQibwdRr6aHbcdHZ2WwQHMS3BxpitQK6ZIsxV8u-3AEId2R7P3Tv7KBG2MVCz9VtE1GX2Qv-aTJ6WgkEt7Uh5Kkk459c-LBbaISF_6qTDnmCLAgrBr_C746xFKEcLAinReIkgQfSOrst0j1iWn1_NKaUjYuLqkGEajEg3XrLllAZ4DrKFEQEgRO8FpZb.jpeg" },
      { id: "the-guest-badge", title: "The Guest Badge", quote: null, src: "/wallpapers/sections/tech-history/the-guest-badge.webp", small: "/wallpapers/sections/tech-history/the-guest-badge-small.webp", width: 708, height: 531, from: "yw93JcKJUedpeSbwpcovvONL2jVDGHIziBHE4i83KIf2vYPkvNhi1Q3tQWqgiS_WzS6gllCwoysqAPs1ti7hdUztUmbg-yNroi8oWH3GMcY-xNzkc_YpJ4hz1qr6hxTsP4JEbK1orjmXCZPrrWst37J7WnnoobaSSp4Ah7yZnjonFu8QsqrdMYkUNWMH9AEV.jpeg" },
    ],
  },
]

/** What the built pictures are of. Founders and Quotes are the spreads of Build the Future (their files are
 * named for it), and four of the Vault's are of Workspace's chairs. Nothing else is linked until it is in Settings. */
const LINKED: Record<string, string> = {
  'founders-and-quotes': 'Build the Future',
  'shrug-vault/the-paint-booth': 'Workspace',
  'shrug-vault/five-chairs-at-night': 'Workspace',
  'shrug-vault/the-yellow-chair': 'Workspace',
  'shrug-vault/orange-on-purple': 'Workspace',
}
for (const section of WALLPAPER_SECTIONS) for (const picture of section.pictures) picture.product = LINKED[`${section.id}/${picture.id}`] ?? LINKED[section.id] ?? null
