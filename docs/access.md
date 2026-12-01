# Who may open what

There are four levels of access. Anyone can make an account; what Shrug adds on top is its list.

| Level | Who |
| --- | --- |
| **Visitor** | Nobody logged in |
| **Member** | Logged in. Anyone can make an account, with an email and a phone number |
| **Whitelisted** | A member on Shrug's list: Shrug has given them a Role (Founder, Investor or LP). Shrug lists a person, or a whole email domain (everyone at `ramp.com`). This column is someone on the list who is not an LP |
| **LP of a fund** | Whitelisted, with the Role LP, and in one fund or more. They read the updates of the funds they are in |

This table is read off the code (where each rule lives is at the foot), and `tests/checks/access.cjs` logs in at each level and holds it. If the two ever disagree, one of them is wrong.

## The table

| | Visitor | Member | Whitelisted | LP of a fund |
| --- | --- | --- | --- | --- |
| **Make an account, log in** | Yes | – | – | – |
| **Points** | None | 200 to begin with | 200 to begin with (an account listed by its domain) | What Shrug has given them (8,400 in the demo) |
| **My VIP** (card, points, orders, address) | Asked to log in | Standard card, says Member | Their card (silver in the demo), says their Role | Their card (gold in the demo), says LP and their funds |
| **Updates: the folder** | Opens | Opens | Opens | Opens. Its lock in the Bench is gone, and the account menu has Open Updates |
| **Updates: Shrug Capital Update** (the general one) | Reads it, and may save it | The same | The same | The same |
| **Updates: Update 1, 2, 3, 4** (each written for one fund's LPs) | Named, locked | Named, locked | Named, locked | Reads and saves their own funds'. Another fund's is named, and they may Request it |
| **Accredited Investors Only** (desktop) | Asked to log in. It opens once they are in | Opens | Opens | Opens. The questions are the same for every level |
| **Investor Portal** (an empty folder for now) | Opens | Opens | Opens | Opens |
| **Mail: 13 of the 20 exchanges** | Reads them | Reads them | Reads them | Reads them |
| **Mail: the 7 about an investment** | Listed with a lock, nothing of what they say. Opened, asked to log in | Reads them | Reads them | Reads them |
| **Workspace: the chair** | Shown | Shown | Shown | Shown |
| **Workspace: a chair's price** | Its MSRP, on the chair's own page, which "Learn More" opens: $1,200 for Matte Leather and $1,300 for any other color in the demo. The page says that members pay less, with the way to log in for that price | The VIP price, on the chair's own page, under the MSRP struck through: $1,000 for Matte Leather and $1,100 for any other color in the demo | The same | The same |
| **Workspace: buying a chair** | Pays its MSRP by card, and the payment makes their account. No points to use | Pays the VIP price by card, less any points they use. Points take no chair under its floor ($500 in the demo) | The same | The same. In the demo their 8,400 points take a chair down to its floor |
| **Own (art) and Read (books): shelves and prices** | Shown | Shown | Shown | Shown |
| **Buying art or a book** | Pays by card, and the payment makes their account. No points to use | Pays by card, less any points they use | The same | The same |
| **Asking for, reserving or claiming something free** | Asked to log in | Yes | Yes | Yes |
| **Read: the Library's free previews** | Reads them | Reads them | Reads them | Reads them |
| **Read: a Library book that costs points** | Told what it costs. Asked to log in to unlock it | Unlocks it with points | The same | The same |
| **Photo Booth: the window, the camera, the wall of photos** | Yes | Yes | Yes | Yes |
| **Photo Booth: taking a photo, flagging, opening the Zoom wall** | Asked to log in | Yes | Yes | Yes |
| **Photo Booth: what they post** (a photo, or a Zoom screenshot of their own) | Nothing: asked to log in | Waits for Shrug. They see it among the others, marked "Awaiting approval"; nobody else sees it until Shrug approves it | On the wall for everyone at once | The same |
| **The game in 2002 (Change Era): its 300 points** | Plays. Asked to log in to collect | Collects, once | The same | The same |
| **Something in the store that Shrug keeps to a group** (Products → Visible to) | Not shown | Not shown | Shown, if their Role's group is ticked | Shown, if LPs or their fund is ticked |

Everything else is open to everyone: Portfolio, Group Chat, FAQs, Case Studies (its private ones are private to everyone alike), the one-pager, Wallpapers, Song, YouTube, ModRetro, Hall of Fame, Write, Weather, QuickTime Player.

Notes on the table:

- **Member and whitelisted differ very little today.** Someone on the list has their Role on their card and in their account menu, the card Shrug gives them in place of the standard one, and is shown anything Shrug keeps to their group. Nothing in the demo's store is kept to a group, so in the demo the two see the same things.
- **Only an LP is ever handed a fund's update.** A Role that is not LP opens no fund's update, whatever is ticked in Airtable.
- **A phone** has the same Updates folder and the same rules for prices, points and My VIP. It has no Accredited Investors Only, Investor Portal, Mail or Photo Booth. **2002** (Change Era) goes by the same rules.
- **A chair has two prices** (1 Dec): what it costs someone who is not logged in, its MSRP, and a lower one for a member, the VIP price. A visitor is never sent a member's price. On a phone a chair has no page of its own: its price is said at checkout, the MSRP to a visitor, and the VIP price under the MSRP struck through to a member. In 2002 a visitor is shown the MSRP as its price, and a member the VIP price, with the MSRP as its list price on the order form. A chair with no MSRP (the demo has none) is still priced only for someone logged in: a visitor is shown it with "Log in to enquire".
- A row marked *(changing)* or *(… is being changed)* is one that other work of 1 Dec is changing: it says what this build does, and wants reading again once that work is in.

## The demo's addresses

The deployed site is a demo: accounts live in the browser that made them, nothing is sent, and **any six digits are a right code except 000000**. Each level has an address that reaches it.

| Level | Log in with | What it asks for |
| --- | --- | --- |
| Visitor | Nothing: Log Out, or a private window | |
| Member | Any address the demo has not seen, such as `member@example.com` | A phone number (any, such as 415 555 0141), six digits, then a name |
| Whitelisted | Any address at `ramp.com`, `openai.com`, `anthropic.com`, `anduril.com` or `foundersfund.com`, such as `you@ramp.com` | Six digits ("Check your inbox"), a phone number, six digits, then a name. They are on the list as an Investor, in no fund |
| LP of Shrug 2 and Shrug 4 | Any address that begins `lp`, such as `lp@example.com` | Six digits ("Check your inbox"), a phone number, six digits. The name Jordan Avery is written in |

- A phone number belongs to one account, so give each account in one browser a number of its own. A new address given a number that another account has is logged in to that account instead.
- The second time, an account is asked only for six digits.
- The five domains are samples, in `store/shared/sample.ts`. An address at a part of one (`you@mail.ramp.com`) or at a name that only looks like one (`you@notramp.com`) is a member's.
- `?login=link` arrives as the LP by their personal link. `?open=updates`, `?open=investors` and `?open=mail` open those windows.
- To begin again, clear the site's data in the browser, or use a private window.

## The Dashboard, and Shrug's team

The Dashboard (what people do on the site, counted: `src/os/track.ts`, `src/apps/Dashboard.tsx`) is Shrug's own, and is not one of the four levels: it opens for someone on Shrug's team and for nobody else, whatever their level.

| | Visitor, member, whitelisted, LP | Shrug's team |
| --- | --- | --- |
| **The Dashboard** (desktop) | Not on the desk, in the Dock, in the Bench or in any menu. Its address (`?open=dashboard`) does not open it: a note in the corner says "Dashboard is Shrug's own. It opens for Shrug's team." | Their account's sheet has Open Dashboard, and `?open=dashboard` opens it. It is in the Dock, after the rule, while it is open. Logged out, it is put away |

- **On the real site the team is a member Shrug has given the Role "Team"** (Members → Role in Airtable, added 2 Dec). **In the demo, which has no Airtable, the team is an address that begins `team`**, such as `team@example.com` (a phone number, six digits, then a name, as for any new address). In every other way that account is a member's. The one place the rule is written is `isTeam` in `src/os/account.ts`, and `onTeam` in `store/api/_lib/members.ts` for the server.
- **Whose figures it shows.** In the demo, the activity of the browser it is open in and nobody else's: its first line says "This browser's own activity. The live site will show everyone's." Nothing is sent anywhere. On the real site, everyone's: the page asks the site's own server for the range chosen (`/api/dashboard`), and its first line says "Everyone's activity on the site, the team's own included." The sums are the same code in both (`store/shared/dashboard.ts`).
- **On the real site the window is not the lock: the server is.** The figures are only ever handed to someone signed in whose row in Members has the Role "Team" (`store/api/dashboard.ts`), read from Airtable each time they are asked for. A visitor, a member, someone on the list and an LP are all told the same thing by it, which says nothing. With the Role taken away, the next asking is refused.
- What the server keeps of what people do, and where (a small Postgres, not Airtable; nothing that says who), is in `store/README.md`, "The events store".
- `?sample` fills the Dashboard with thirty days of made-up figures, labelled as sample at its head, to see it full, in the demo and on the real site alike. `tests/checks/dashboard.cjs` holds the window and the demo; `store/tests/dashboard.mjs` holds who the server answers and what it answers.

## Where each rule lives

| Rule | In the code |
| --- | --- |
| Who is shown a document, and how (open, locked, request, closed) | `updateOf` in `store/shared/rules.ts` |
| Who is shown and may have a product | `canSee`, `mayHave`, `groupsOf` in `store/shared/rules.ts` |
| A chair's two prices: what a visitor is sent (its MSRP), and the MSRP a member is shown over their own price | `forVisitor`, `msrpOver` in `store/shared/rules.ts`; the demo's prices are in `store/src/demo.ts` |
| A chair with no MSRP is priced only for someone logged in | `pricedOnlyLoggedIn` in `store/shared/rules.ts` |
| The floor points cannot take a price under | `floorCents`, `mostPoints` in `store/shared/rules.ts` |
| A whole domain on the list | `listedByDomain` in `store/shared/rules.ts` |
| A window that needs an account (Accredited Investors Only) | `NEEDS_ACCOUNT` in `src/os/wm.ts` |
| What Log In says it was opened for | `HEADS` in `src/os/Account.tsx`, `askLogIn` in `src/os/account.ts` |
| Mail's locked exchanges | `locked` in `src/data/mail.ts`, `shut` in `src/apps/Mail.tsx` |
| Who the Dashboard opens for, and who is handed its figures | `isTeam` in `src/os/account.ts`, `TEAM_ONLY` in `src/os/wm.ts`; on the server, `onTeam` in `store/api/_lib/members.ts`, asked by `store/api/dashboard.ts` |
| The demo's accounts, addresses and documents | `src/os/account.ts`, `store/src/demo.ts`, `store/shared/sample.ts` |
