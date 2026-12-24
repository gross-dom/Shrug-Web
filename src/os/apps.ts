// The apps on the desktop: what each is called, how big its window opens and
// how small it can get. The windows themselves are in src/apps.
//
// Four of them are where things are sold and kept (design/v1, and Dom's notes after testing it): ArtStore,
// Books and Workspace each sell their own things and nothing else, and My VIP is what is a member's (their
// card, points, orders, address). All four show the store's own pages (store/) for what is bought
// or kept, so there is one checkout. An address can ask for each by name: `?open=artstore`, `books`,
// `workspace`, `vip`.

export type AppId =
  | 'messages'
  | 'notes'
  | 'terminal'
  | 'finder'
  | 'about'
  | 'profile'
  | 'wallpapers'
  | 'updates'
  | 'store'
  | 'preview'
  | 'mail'
  | 'quicktime'
  | 'photobooth'
  | 'spotify'
  | 'youtube'
  | 'netflix'
  | 'figma'
  | 'workspace'
  | 'books'
  | 'myvip'
  | 'weather'
  | 'investors'
  | 'portal'
  | 'arcade'
  | 'trash'
  | 'modretro'
  | 'bench'
  | 'apps'
  | 'notepad'
  | 'write'
  | 'halloffame'
  | 'dashboard'
  | 'admin'
  | 'folder'
  | 'room'
  | 'made'

export interface Size {
  w: number
  h: number
}

export interface AppSpec {
  id: AppId
  /** The name in the menu bar, the Dock and the window's label. */
  name: string
  /** One line for the Dock's label and assistive tech. */
  blurb: string
  /** The size the window opens at, given the room on the desktop. */
  size: (room: Size) => Size
  min: Size
  /** For a window that would sooner open narrower than lie on the desk's
   * icons: the least width it will open at beside them, on a desk too narrow
   * for its size there and too short to have it under them (wm.ts). Without
   * one a window opens at its size, on the icons if that is where it falls. */
  slim?: number
  /** For a window that is drawn for one size: it opens at that size or as near as the desk has room for,
   * and is not made shorter to keep clear of what is left out on the desk (wm.ts). On a desk with no clear
   * place as wide as it, it lies over the widget's edge, as a window on a Mac would. */
  whole?: boolean
  /** Where it opens, as an offset from centered. */
  nudge: { x: number; y: number }
  resizable: boolean
  /** How far the traffic lights' centers sit from the window's top and left
   * edges: 19 for the kit's 38px bar, 26 for its tall icon-and-label toolbar,
   * 30 for the store's 60px bar, which they sit in the middle of. A window with a bar of its own height
   * says where its middle is. */
  lightsY: number
  /** In the Dock, in this order. */
  dock: number | null
  /** In the Dock only while it has something open, after the rule at the end of the apps, in this order
   * (Preview: it is there when a document is, and not before). */
  guest?: number
}

/** A share of the desktop, kept between a smallest and a largest size. */
const fit = (share: Size, least: Size, most: Size) => (room: Size) => ({
  w: Math.round(Math.min(room.w - 48, most.w, Math.max(least.w, room.w * share.w))),
  h: Math.round(Math.min(room.h - 40, most.h, Math.max(least.h, room.h * share.h))),
})

export const APPS: Record<AppId, AppSpec> = {
  finder: {
    id: 'finder',
    name: 'Portfolio',
    blurb: 'Every company, by vertical',
    size: fit({ w: 0.62, h: 0.74 }, { w: 760, h: 500 }, { w: 1060, h: 700 }),
    min: { w: 420, h: 320 },
    nudge: { x: -70, y: -6 },
    resizable: true,
    lightsY: 26,
    dock: 0,
  },
  messages: {
    id: 'messages',
    name: 'Group Chat',
    blurb: 'What people say',
    size: fit({ w: 0.7, h: 0.84 }, { w: 820, h: 560 }, { w: 1180, h: 800 }),
    min: { w: 380, h: 360 },
    // It opens by itself as the visit begins, and on a small screen its 820
    // would cover the desk's icons before anyone had seen them. It keeps its
    // list beside the conversation down to 560 across (styles/apps.css)
    slim: 560,
    nudge: { x: 0, y: -4 },
    resizable: true,
    lightsY: 26,
    dock: 1,
  },
  // (it was FAQs: Dom, 1 Dec, "Change FAQs to Notes". What is in it is unchanged: the questions and their answers)
  notes: {
    id: 'notes',
    name: 'Notes',
    blurb: 'Questions about Shrug',
    size: fit({ w: 0.54, h: 0.66 }, { w: 700, h: 460 }, { w: 900, h: 620 }),
    min: { w: 400, h: 320 },
    nudge: { x: 90, y: 18 },
    resizable: true,
    lightsY: 26,
    dock: 2,
  },
  terminal: {
    id: 'terminal',
    name: 'Case Studies',
    blurb: 'Private. Ask nicely.',
    size: fit({ w: 0.47, h: 0.55 }, { w: 620, h: 400 }, { w: 800, h: 520 }),
    min: { w: 360, h: 240 },
    nudge: { x: -120, y: 40 },
    resizable: true,
    lightsY: 19,
    // (it is in Apps, and out of the Dock: Dom, 2 Dec, "Put Case Studies within the Apps app". It stands in the
    // Dock after the rule while it is open, and 2002's Dock, where design is paused, still keeps it in its place
    // there, after FAQs: os/layout.ts, dockOf)
    dock: null,
    guest: 6,
  },
  about: {
    id: 'about',
    name: 'About Shrug',
    blurb: 'About Shrug',
    // (as tall as what is in it, drawn in full: three facts, two rows that open windows, and the one-pager.
    // The steps it takes on a shorter desk are in apps.css, by this height)
    size: () => ({ w: 340, h: 444 }),
    min: { w: 340, h: 444 },
    nudge: { x: 0, y: -30 },
    resizable: false,
    lightsY: 19,
    dock: null,
  },
  // My Profile (Dom, 9 Dec: "design it as a simple modal like how we designed 'about shrug'… call it 'My Profile'"):
  // About's own window, a little taller for the orders under who they are (src/apps/Profile.tsx). What is in it
  // scrolls where there is more of it than the window holds
  profile: {
    id: 'profile',
    name: 'My Profile',
    blurb: 'Your orders and address',
    size: () => ({ w: 360, h: 480 }),
    min: { w: 360, h: 444 },
    nudge: { x: 0, y: -30 },
    resizable: false,
    lightsY: 19,
    dock: null,
  },
  // The VIP Store: the store's own pages (store/), in a window whose bar is the store's bar. 1120 by 720,
  // at which a product does not scroll, and no smaller than 960 by 640 (src/apps/Store.tsx). It takes nearly
  // all the desk's height, so that a 1440 by 900 screen, the one it was drawn on, has it at its full size
  store: {
    id: 'store',
    // (it was ArtStore: Dom, 30 Nov, "New names for apps: Song (Spotify), Own (Art), Read (Books)")
    name: 'Own',
    blurb: 'Art for your walls',
    size: fit({ w: 0.78, h: 0.95 }, { w: 960, h: 640 }, { w: 1120, h: 720 }),
    min: { w: 960, h: 640 },
    nudge: { x: 0, y: -6 },
    resizable: true,
    lightsY: 30,
    dock: 6,
  },
  // Books: Shrug's five books, after the Mac's own Books: a sidebar and a shelf of covers, and a book's own
  // page, which is the store's (src/apps/Books.tsx). A product's page does not scroll at 1120 by 720, so it
  // opens at the store's size
  books: {
    id: 'books',
    name: 'Read',
    blurb: 'Books from Shrug',
    size: fit({ w: 0.78, h: 0.95 }, { w: 960, h: 640 }, { w: 1120, h: 720 }),
    min: { w: 960, h: 640 },
    nudge: { x: 12, y: -2 },
    resizable: true,
    // (in the middle of its bar's height, as Own's and My VIP's are in theirs: every store's bar is 60 tall,
    // and the way back stands the same distance after the lights in each. Dom, 1 Dec. It was 26)
    lightsY: 30,
    dock: 7,
  },
  // My VIP: a store of everything sold and read here, picked for whoever is looking: Read, Write and Own as
  // three parts of one window, and what is a member's (their card, orders and address) behind its cog
  // (src/apps/MyVip.tsx; Dom, 1 Dec). It opens at the stores' size, and is no smaller than they are. Last in
  // the Dock
  myvip: {
    id: 'myvip',
    name: '.VIP',
    // (it said "Your card and orders" while it was a member's page and nothing else: that page is behind its cog now)
    blurb: 'Cart and checkout',
    size: fit({ w: 0.78, h: 0.95 }, { w: 960, h: 640 }, { w: 1120, h: 720 }),
    min: { w: 960, h: 640 },
    nudge: { x: -12, y: -6 },
    resizable: true,
    lightsY: 30,
    dock: 8,
  },
  // Workspace: the studio (design/v1-workspace). A color picker for the chair with one button: eight slabs,
  // and then the whole window in the color picked, with the chair on a turntable (src/apps/Workspace.tsx).
  // In the Dock between Mail and VIP Store
  // (the app is called WS: Dom, 1 Dec, "Workspace app is called WS". The chair is still Workspace's, and the
  // FAQ's own words for it are Dom's)
  workspace: {
    id: 'workspace',
    name: 'WS',
    blurb: 'The chair, in every color',
    size: fit({ w: 0.77, h: 0.95 }, { w: 900, h: 620 }, { w: 1100, h: 720 }),
    min: { w: 900, h: 620 },
    nudge: { x: 0, y: -4 },
    resizable: true,
    lightsY: 24,
    dock: 5,
  },
  // Mail: email exchanges, Niv's own and the Hall of Fame's, read-only, in a window driven as Superhuman is
  // (design/v1; src/apps/Mail.tsx). 1180 by 740, which was the size at which the twenty it began with were all on
  // the screen at once
  mail: {
    id: 'mail',
    name: 'Mail',
    blurb: 'Niv’s emails, and the Hall of Fame',
    size: fit({ w: 0.82, h: 0.97 }, { w: 860, h: 560 }, { w: 1180, h: 740 }),
    min: { w: 860, h: 560 },
    // (the widest window there is: with the desk's icons down one side and its widget at the other there is
    // no clear place for it on a 1440 screen, and its rows want its full height)
    whole: true,
    nudge: { x: 0, y: -4 },
    resizable: true,
    lightsY: 21,
    dock: 4,
  },
  // Wallpapers: the desk's wallpapers, to look at and to put on the desk. An app of its own since 8 Dec (Dom: "Can
  // we build wallpapers as a standalone app, instead of being a folder"): a window the size of the stores', whose
  // design it shares (apps/Wallpapers.tsx). It is out on the desk as it comes, and can be put in the Dock
  wallpapers: {
    id: 'wallpapers',
    name: 'Wallpapers',
    blurb: 'The desktop’s wallpapers',
    size: fit({ w: 0.78, h: 0.95 }, { w: 960, h: 640 }, { w: 1120, h: 720 }),
    min: { w: 720, h: 480 },
    nudge: { x: 0, y: -4 },
    resizable: true,
    lightsY: 30,
    dock: null,
  },
  // The Updates folder: documents for Shrug's LPs. It is always on the desk, with a lock: nobody but an LP
  // sees what is inside, not even the names of the files, and what an LP sees is theirs alone (os/account.ts).
  // Opened by someone who is not logged in, it lets down Log In instead (Surface.tsx)
  updates: {
    id: 'updates',
    name: 'Updates',
    blurb: 'For Shrug’s LPs',
    size: fit({ w: 0.53, h: 0.72 }, { w: 620, h: 440 }, { w: 760, h: 540 }),
    min: { w: 520, h: 360 },
    nudge: { x: 60, y: 24 },
    resizable: true,
    lightsY: 26,
    dock: null,
  },
  // Accredited Investors Only (Dom, 27 Nov): a few questions, one to a page, for anyone (1 Dec, evening: it
  // needs no account, and ends by asking for a real email address). The first is whether they have invested
  // with Shrug before; what follows goes by the answer, is sent to Shrug, and ends by opening the Updates
  // folder. It is on the desk. Its window is drawn for one size (src/apps/Investors.tsx)
  investors: {
    id: 'investors',
    name: 'Accredited Investors Only',
    blurb: 'A few questions, for accredited investors',
    size: fit({ w: 0.39, h: 0.8 }, { w: 520, h: 560 }, { w: 560, h: 660 }),
    min: { w: 520, h: 560 },
    whole: true,
    nudge: { x: -20, y: -6 },
    resizable: false,
    lightsY: 26,
    dock: null,
  },
  // Investor Portal (Dom, 27 Nov): a folder on the desk, with nothing in it yet (src/apps/Portal.tsx)
  portal: {
    id: 'portal',
    name: 'Investor Portal',
    blurb: 'Nothing in it yet',
    size: fit({ w: 0.46, h: 0.56 }, { w: 560, h: 380 }, { w: 760, h: 520 }),
    min: { w: 420, h: 300 },
    nudge: { x: 44, y: 18 },
    resizable: true,
    lightsY: 26,
    dock: null,
  },
  // Preview: the one viewer every document opens in (design/v1), after the Mac's own. The one-pager, which
  // is a file on the desk, and an LP's documents from Updates. It has no icon in the Dock until a document
  // is open; while one is, it is there after the Dock's rule (src/apps/Preview.tsx)
  preview: {
    id: 'preview',
    name: 'Preview',
    blurb: 'Documents',
    size: fit({ w: 0.7, h: 0.95 }, { w: 720, h: 560 }, { w: 980, h: 720 }),
    min: { w: 560, h: 420 },
    nudge: { x: -40, y: -6 },
    resizable: true,
    lightsY: 26,
    dock: null,
    guest: 1,
  },
  // QuickTime Player: the old brushed-metal player (design/v1). Its icon is on the desk, and it is in the
  // Dock, after the rule, only while it is open (unless it is dragged in). Its window opens as wide as its
  // picture, and can be made larger: the picture grows with it (src/apps/QuickTime.tsx)
  quicktime: {
    id: 'quicktime',
    name: 'QuickTime Player',
    blurb: 'Films',
    // (as tall as gives the picture a well of its own shape, sixteen by nine, with no black above and below it)
    size: () => ({ w: 748, h: 637 }),
    min: { w: 520, h: 470 },
    nudge: { x: 30, y: -10 },
    resizable: true,
    lightsY: 15,
    dock: null,
    guest: 2,
  },
  // Photo Booth, after the Mac's own: the camera, a photo taken through one of nine effects, and the wall
  // of everyone's along its foot (src/apps/PhotoBooth.tsx). On the desk
  photobooth: {
    id: 'photobooth',
    name: 'Photo Booth',
    blurb: 'Take a photo for the wall',
    size: fit({ w: 0.55, h: 0.85 }, { w: 620, h: 540 }, { w: 780, h: 660 }),
    min: { w: 620, h: 540 },
    nudge: { x: -20, y: 0 },
    resizable: true,
    lightsY: 20,
    dock: null,
  },
  // Spotify: the listening room. Podcasts Shrug's network is on, and playlists from the team, played by
  // Spotify's own player (src/apps/Spotify.tsx). On the desk
  spotify: {
    id: 'spotify',
    name: 'Song',
    blurb: 'The listening room',
    size: fit({ w: 0.8, h: 0.86 }, { w: 780, h: 520 }, { w: 1180, h: 720 }),
    min: { w: 780, h: 520 },
    nudge: { x: -10, y: 10 },
    resizable: true,
    lightsY: 32,
    // (in Apps, and not out on the desk: Dom, 2 Dec, "Please put Spotify inside the Apps folder". In the Dock after
    // the rule while it is open. 2002's desk still has its Jukebox: os/layout.ts, deskOf)
    dock: null,
    guest: 9,
  },
  // YouTube: one playlist, videos the team loves, played by YouTube's own player (src/apps/YouTube.tsx). On the desk
  youtube: {
    id: 'youtube',
    name: 'YouTube',
    blurb: 'Videos the team loves',
    size: fit({ w: 0.77, h: 0.85 }, { w: 860, h: 540 }, { w: 1100, h: 664 }),
    min: { w: 860, h: 540 },
    nudge: { x: 10, y: 6 },
    resizable: true,
    lightsY: 28,
    dock: null,
  },
  // Netflix (Dom, 3 Dec: "Create a Netflix app called Netflix that will contain the PDFs"; and 4 Dec: "Just keep the
  // Library - everything should open in-app rather than in a new window"; and later that day: "Change the Netflix app
  // to look exactly like Netflix"): the Library, set out as Netflix's home, each title read in this window
  // (src/apps/Netflix.tsx). On the desk beside YouTube, and sized as YouTube is; today's alone, and the desktop's alone
  netflix: {
    id: 'netflix',
    name: 'Netflix',
    blurb: 'The Library, to read',
    size: fit({ w: 0.77, h: 0.85 }, { w: 860, h: 540 }, { w: 1100, h: 664 }),
    min: { w: 860, h: 540 },
    nudge: { x: -10, y: 2 },
    resizable: true,
    // (in the middle of its bar's 60, where the stores' lights are in theirs)
    lightsY: 30,
    dock: null,
  },
  // Figma (Dom, 8 Dec: "New app: Figma. Clone Figma presentation mode, with a home button and view that lets the user
  // see multiple documents for viewing"): Figma's home, its tab row with the home button and a grid of the documents,
  // and a document opened in presentation mode (src/apps/Figma.tsx). On the desk after Netflix, sized as it is; today's
  // alone, and the desktop's alone
  figma: {
    id: 'figma',
    name: 'Figma',
    blurb: 'Decks, to present',
    size: fit({ w: 0.77, h: 0.85 }, { w: 860, h: 540 }, { w: 1100, h: 664 }),
    min: { w: 720, h: 460 },
    nudge: { x: 6, y: -2 },
    resizable: true,
    // (in the middle of its tab row's 38, as Figma's are: Dom's pictures, 9 Dec)
    lightsY: 19,
    dock: null,
  },
  // Weather, after the Mac's own: the widget on the desk opens it (src/apps/Weather.tsx). Like Preview it
  // has no icon of its own to open from: it is in the Dock, after the rule, while it is open
  weather: {
    id: 'weather',
    name: 'Weather',
    blurb: 'The forecast',
    size: fit({ w: 0.78, h: 0.92 }, { w: 780, h: 560 }, { w: 1070, h: 790 }),
    min: { w: 620, h: 460 },
    nudge: { x: 30, y: 4 },
    resizable: true,
    lightsY: 26,
    dock: null,
    guest: 3,
  },
  // Arcade: the game on the desk of 2002 (src/apps/Arcade.tsx). It is on that year's desk and no other, where
  // Photo Booth is today; like the other apps of the desk it is in the Dock, after the rule, while it is open
  arcade: {
    id: 'arcade',
    name: 'Arcade',
    blurb: 'Runway, a game',
    size: fit({ w: 0.56, h: 0.9 }, { w: 620, h: 560 }, { w: 780, h: 760 }),
    min: { w: 520, h: 460 },
    nudge: { x: -20, y: 4 },
    resizable: true,
    lightsY: 26,
    dock: null,
    guest: 4,
  },
  // ModRetro (Dom, 30 Nov): what people have said about a ModRetro on X, as a feed set out after X's own
  // (src/apps/ModRetro.tsx). On the desk, under ModRetro's own logo; it is today's alone, and 2002 has none.
  // It is called Chromatic since 9 Dec, after ModRetro's handheld, under a picture of one (Dom: "Update ModRetro
  // app to be called Chromatic and use the attached image"). Its name alone is new: what it is kept under
  // (`modretro`, in an address, in Settings and in what is saved) is as it was, and the things in it are ModRetro's
  modretro: {
    id: 'modretro',
    name: 'Chromatic',
    blurb: 'ModRetro’s things',
    size: fit({ w: 0.74, h: 0.92 }, { w: 660, h: 540 }, { w: 1020, h: 780 }),
    min: { w: 440, h: 420 },
    nudge: { x: -10, y: 0 },
    resizable: true,
    // (as Own's are: its bar is Own's bar. It was 26)
    lightsY: 30,
    dock: null,
  },
  // Bench (Dom, 30 Nov): a folder at the bottom right of the desk, with what is not out on it any more: QuickTime
  // Player, Updates, Weather and Investor Portal (src/apps/Bench.tsx). Since 1 Dec it is 2002's alone: on today's
  // desk Apps stands in its place and holds what it held, and whatever asks for the Bench there is given Apps
  // (os/wm.ts, openApp)
  bench: {
    id: 'bench',
    name: 'Bench',
    blurb: 'QuickTime Player, Updates, Weather and Investor Portal',
    size: fit({ w: 0.46, h: 0.5 }, { w: 560, h: 340 }, { w: 720, h: 440 }),
    min: { w: 420, h: 300 },
    nudge: { x: 60, y: 30 },
    resizable: true,
    lightsY: 26,
    dock: null,
  },
  // Apps (Dom, 1 Dec: "Apps (preview) app is a new app which looks like a search screen for apps. Add in the apps
  // that we currently have inside Bench"): after macOS 26's Apps. It is a panel over the desk and no window
  // (src/apps/Apps.tsx, os/apps-panel.ts), so it has no size to open at: this is its name, for its icon in the
  // desk's corner, for an address (`?open=apps`) and for the Terminal's `open apps`. Today's alone
  apps: {
    id: 'apps',
    name: 'Apps',
    blurb: 'Find an app and open it',
    size: () => ({ w: 820, h: 562 }),
    min: { w: 320, h: 200 },
    nudge: { x: 0, y: 0 },
    resizable: false,
    lightsY: 19,
    dock: null,
  },
  // Notepad (Dom, 30 Nov; it was called Write until 1 Dec: "Change Notion app name (Write) to Notepad"): pages,
  // set out as Notion sets them out, a list of them down the left and the one that is open beside it
  // (src/apps/Notepad.tsx). In Apps, under Notion's own mark (it was on the desk until 2 Dec); today's alone. (Its lights are level with the
  // middle of Notion's bar, which is 44 tall: Dom, 1 Dec, "Match the design of Notion exactly")
  notepad: {
    id: 'notepad',
    name: 'Notepad',
    blurb: 'Pages',
    size: fit({ w: 0.76, h: 0.92 }, { w: 780, h: 520 }, { w: 1120, h: 760 }),
    min: { w: 560, h: 420 },
    nudge: { x: 10, y: 0 },
    resizable: true,
    lightsY: 22,
    // (in Apps, and not out on the desk: Dom, 2 Dec, "Put Notepad within the Apps app". In the Dock after the
    // rule while it is open)
    dock: null,
    guest: 7,
  },
  // Write (Dom, 1 Dec: "New app called Write which is the actual mac app 'Pages' to contain Essays, change the
  // background app colour to blue"): Pages' own window, with a page to write on and Shrug's essays to read
  // (src/apps/Essays.tsx). In Apps, under Pages' icon on blue (it was on the desk beside Notepad until 2 Dec); today's alone. (It is not the
  // Write of 30 Nov, which is Notepad now. Its lights are 14 down, level with the name in Pages' bar)
  write: {
    id: 'write',
    name: 'Write',
    blurb: 'Essays, and a page to write on',
    size: fit({ w: 0.8, h: 0.95 }, { w: 880, h: 600 }, { w: 1180, h: 780 }),
    min: { w: 700, h: 460 },
    nudge: { x: -6, y: 0 },
    resizable: true,
    // (13 down, as Dom's Pages has its lights and its document's name: Dom, 3 Dec. styles/desk/essays.css)
    lightsY: 13,
    // (in Apps, and not out on the desk: Dom, 2 Dec, "Move Write app to inside the Apps folder". In the Dock
    // after the rule while it is open)
    dock: null,
    guest: 8,
  },
  // Hall of Fame (Dom, 30 Nov): what people have said on X about the companies Shrug has backed, as a feed set
  // out after X's own (src/apps/HallOfFame.tsx). On the desk, under X's own mark; today's alone
  halloffame: {
    id: 'halloffame',
    name: 'Hall of Fame',
    blurb: 'What people say about the portfolio',
    size: fit({ w: 0.74, h: 0.92 }, { w: 660, h: 540 }, { w: 1020, h: 780 }),
    min: { w: 440, h: 420 },
    nudge: { x: -10, y: 0 },
    resizable: true,
    lightsY: 26,
    dock: null,
  },
  // Dashboard (Dom, 1 Dec: "Can we build a basic dashboard for tracking all the important product bits?"): what
  // people do on the site, counted, on one screen (src/apps/Dashboard.tsx, os/track.ts). It is Shrug's own: it
  // opens for someone on Shrug's team and for nobody else (os/wm.ts, TEAM_ONLY), so it has no icon on the desk
  // and none kept in the Dock. The team opens it from their account's sheet in the menu bar, and like Preview it
  // is in the Dock, after the rule, while it is open. Today's alone, and the desktop's alone
  dashboard: {
    id: 'dashboard',
    name: 'Dashboard',
    blurb: 'What people do here, counted',
    size: fit({ w: 0.76, h: 0.94 }, { w: 860, h: 600 }, { w: 1080, h: 730 }),
    min: { w: 560, h: 420 },
    nudge: { x: 0, y: -4 },
    resizable: true,
    lightsY: 19,
    dock: null,
    guest: 5,
  },
  // Settings (Dom's voice note of 4 Dec, and his answers of 5 Dec): where Shrug's team sets what the site shows, in a
  // window after the Mac's System Settings: a sidebar of the apps, and one pane beside it (src/apps/Settings.tsx,
  // os/settings.ts). It is Shrug's own, as the Dashboard is: it opens for the team and for nobody else (os/wm.ts,
  // TEAM_ONLY), from their account's sheet in the menu bar, and is in the Dock, after the rule, while it is open. Its
  // id is `admin`: "settings" is a word an address has long used for About Shrug, and the phone for a page of .VIP's.
  // Today's alone, and the desktop's alone
  admin: {
    id: 'admin',
    name: 'Settings',
    blurb: 'What the site shows, and to whom',
    size: fit({ w: 0.6, h: 0.84 }, { w: 760, h: 520 }, { w: 880, h: 660 }),
    min: { w: 680, h: 440 },
    nudge: { x: 0, y: -4 },
    resizable: true,
    lightsY: 19,
    dock: null,
    guest: 11,
  },
  // A folder made on the desk, opened (Dom, 3 Dec: "Clicking on a folder in the desktop should open the folder app (aka
  // portfolio style design)"): Portfolio's window, the Finder's, shown the folder (src/apps/Finder.tsx, FolderApp;
  // os/folder-window.ts). There is one, showing the folder opened last. It is called by the folder it shows (its
  // frame, its lights, the Dock); this is its name where it shows none. In the Dock after the rule while it is open,
  // so that it can be put there and taken out again; opened from a folder's icon on the desk and from nowhere else.
  // Today's alone, and the desktop's alone
  folder: {
    id: 'folder',
    name: 'Folder',
    blurb: 'A folder on the desk',
    size: fit({ w: 0.5, h: 0.56 }, { w: 660, h: 400 }, { w: 860, h: 560 }),
    min: { w: 420, h: 300 },
    nudge: { x: 40, y: 20 },
    resizable: true,
    lightsY: 26,
    dock: null,
    guest: 10,
  },
  // Someone's own folder in the dataroom (Dom, 7 Dec: src/apps/Room.tsx, os/room-folder.ts): on the desk of whoever
  // Shrug's team has made one for, and of the team looking at their desk. It is called by the name the team gave
  // it; this is its name where it has none. In the Dock after the rule while it is open. Today's alone, and the
  // desktop's alone
  room: {
    id: 'room',
    name: 'Your Folder',
    blurb: 'What Shrug has put here for you',
    size: fit({ w: 0.46, h: 0.56 }, { w: 560, h: 380 }, { w: 760, h: 520 }),
    min: { w: 420, h: 300 },
    nudge: { x: 30, y: 26 },
    resizable: true,
    lightsY: 26,
    dock: null,
    guest: 11,
  },
  // An app made on the desk with Create App (Dom, 9 Dec: "This will load as the existing notes app once-clicked, with a
  // note added containing the name/description and a link"): a window after Notes', holding the one note (src/apps/Made.tsx;
  // os/made.ts). There is one, as there is one folder's window, showing the app opened last; it is called by that app's
  // name and wears its icon in the Dock. This is its name where it shows none. Today's alone, and the desktop's alone
  made: {
    id: 'made',
    name: 'App',
    blurb: 'Made on the desk',
    size: fit({ w: 0.5, h: 0.56 }, { w: 640, h: 400 }, { w: 820, h: 560 }),
    min: { w: 400, h: 300 },
    nudge: { x: 20, y: 10 },
    resizable: true,
    lightsY: 26,
    dock: null,
    guest: 10,
  },
  // Trash: the last thing in the Dock of 2002, and in no other (src/apps/Trash.tsx): an empty folder
  trash: {
    id: 'trash',
    name: 'Trash',
    blurb: 'Nothing in it',
    size: fit({ w: 0.42, h: 0.5 }, { w: 480, h: 340 }, { w: 620, h: 420 }),
    min: { w: 360, h: 240 },
    nudge: { x: 60, y: 20 },
    resizable: true,
    lightsY: 26,
    dock: null,
  },
}

export const APP_IDS = Object.keys(APPS) as AppId[]

export const DOCK_APPS = APP_IDS.filter((id) => APPS[id].dock !== null).sort((a, b) => APPS[a].dock! - APPS[b].dock!)

/** The windows that are the desktop's alone, with nothing of theirs on a phone: an address that names one names nothing there.
 * (Case Studies is among them since 3 Dec, Dom: "Remove the Case Studies app", of the phone; and Write, Mail, ModRetro,
 * Hall of Fame and YouTube, which were, are phone apps now: src/phone/system.ts. Netflix, the desk's since 3 Dec, is the
 * desk's alone.) */
export const DESK_ONLY: AppId[] = ['terminal', 'quicktime', 'photobooth', 'spotify', 'netflix', 'figma', 'weather', 'investors', 'portal', 'arcade', 'trash', 'bench', 'apps', 'notepad', 'dashboard', 'admin', 'folder', 'made']

/** The apps that are in the Dock only while they have something open, after its rule. */
export const GUEST_APPS = APP_IDS.filter((id) => APPS[id].guest !== undefined).sort((a, b) => APPS[a].guest! - APPS[b].guest!)

/** The names an address can ask for besides the apps' own: `?open=portfolio,faqs` opens those, and
 * `/portfolio` (an address the site does not have) is sent to `?open=portfolio` (tools/page.ts). */
export const ALIASES: Record<string, AppId> = {
  chat: 'messages',
  'group-chat': 'messages',
  portfolio: 'finder',
  contacts: 'finder',
  wallet: 'finder',
  files: 'finder',
  settings: 'about',
  faqs: 'notes',
  faq: 'notes',
  'case-studies': 'terminal',
  // (VIP was the store; it is what is a member's now, and the store that was the VIP Store is ArtStore)
  vip: 'myvip',
  'my-vip': 'myvip',
  'vip-store': 'store',
  shop: 'store',
  art: 'store',
  artstore: 'store',
  'art-store': 'store',
  'book-store': 'books',
  bookstore: 'books',
  inbox: 'mail',
  email: 'mail',
  chair: 'workspace',
  film: 'quicktime',
  films: 'quicktime',
  'photo-booth': 'photobooth',
  game: 'arcade',
  runway: 'arcade',
  podcasts: 'spotify',
  videos: 'youtube',
  // (Netflix holds the Library, which Dom calls the PDFs: by those words too. Until 4 Dec, when the documents that
  // open in Preview went from it, "documents" was one of them)
  library: 'netflix',
  pdfs: 'netflix',
  forecast: 'weather',
  accredited: 'investors',
  'accredited-investors': 'investors',
  invest: 'investors',
  apply: 'investors',
  'investor-portal': 'portal',
  'mod-retro': 'modretro',
  // (ModRetro is called Chromatic since 9 Dec: by that name too, and the address goes on saying `modretro`, as Own's
  // goes on saying `artstore`)
  chromatic: 'modretro',
  tweets: 'halloffame',
  'hall-of-fame': 'halloffame',
  hall: 'halloffame',
  twitter: 'halloffame',
  x: 'halloffame',
  notion: 'notepad',
  // (Write is after Apple's Pages, and holds the essays)
  pages: 'write',
  essays: 'write',
  essay: 'write',
  // (WS is what Workspace is called: by its letters too)
  ws: 'workspace',
  // (Apps, by what a Mac called it before and by the word in its own field)
  launchpad: 'apps',
  applications: 'apps',
  // (the apps' newer names: Own was ArtStore, Read was Books, Song was Spotify)
  own: 'store',
  read: 'books',
  song: 'spotify',
  // (Settings, the team's: `settings` itself is About Shrug's, above)
  'team-settings': 'admin',
  // (the one-pager is a file that opens in Preview: asked for by its own name, that is what opens, on it)
  'one-pager': 'preview',
  onepager: 'preview',
}
