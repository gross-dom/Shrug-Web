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
| **Points** | None | None | None | None. Points were taken out of the product on 1 Dec (see the notes). What an account has in Airtable from before is nowhere shown and nowhere spent |
| **My VIP** (card, orders, address) | Asked to log in | Standard card, says Member. It prints the year they joined at its foot | Their card (silver in the demo), says their Role. It prints their number at its foot, or the year they joined where they have none | Their card (gold in the demo), says LP and their funds, with their number at its foot |
| **Updates: the folder** | Opens | Opens | Opens | Opens. Its lock in Apps is gone, and the account menu has Open Updates |
| **Updates: Shrug Capital Update** (the general one) | Reads it, and may save it | The same | The same | The same |
| **Updates: Update 1, 2, 3, 4** (each written for one fund's LPs) | Named, locked | Named, locked | Named, locked | Reads and saves their own funds'. Another fund's is named, and they may Request it |
| **Accredited Investors Only** (desktop) | Opens: it needs no account. Its last question asks for an email address, which must be a real one, and a name | Opens. The last question has their own address and name written in, to change if they like | The same | The same. The questions are the same for every level |
| **Investor Portal** (an empty folder for now) | Opens | Opens | Opens | Opens |
| **Mail: 13 of the 20 exchanges** | Reads them | Reads them | Reads them | Reads them |
| **Mail: the 7 about an investment** | Listed with a lock, nothing of what they say. Opened, asked to log in | Reads them | Reads them | Reads them |
| **WS (Workspace): the chair** | Shown | Shown | Shown | Shown |
| **WS: a chair's price** | Its MSRP, on the chair's own page, which "Learn More" opens: $1,200 for Matte Leather and $1,300 for any other color in the demo. The page says that members pay less, with the way to log in for that price | The VIP price, on the chair's own page, under the MSRP struck through: $1,000 for Matte Leather and $1,100 for any other color in the demo | The same | The same |
| **WS: buying a chair** | Pays its MSRP by card, and the payment makes their account | Pays the VIP price by card | The same | The same |
| **Own (art) and Read (books): shelves and prices** | Shown | Shown | Shown | Shown |
| **Buying art or a book** | Pays by card, and the payment makes their account | Pays by card | The same | The same |
| **A code or a referral email at checkout** ("Enter code or referral email") | Takes its share off what they pay: the MSRP of a chair, the price of anything else. The address they give for their receipt is refused as their own | Takes its share off their price: what is left is what they pay. The address they are logged in with is refused as their own | The same | The same |
| **Asking for, reserving or claiming something free** | Asked to log in | Yes | Yes | Yes |
| **Read: the Library's free previews** | Reads them | Reads them | Reads them | Reads them |
| **Read: a Library book that is for members** (two of the three in the demo; its cover says Members) | Asked to log in to read it. It opens once they are in | Opens | Opens | Opens |
| **Photo Booth: the window, the camera, the wall of photos** | Yes | Yes | Yes | Yes |
| **Photo Booth: taking a photo, flagging, opening the Zoom wall** | Asked to log in | Yes | Yes | Yes |
| **Photo Booth: what they post** (a photo, or a Zoom screenshot of their own) | Nothing: asked to log in | Waits for Shrug. They see it among the others, marked "Awaiting approval"; nobody else sees it until Shrug approves it | On the wall for everyone at once | The same |
| **The game in 2002 (Change Era)** | Plays | Plays | Plays | Plays. Getting through it was worth 300 points to an account until 1 Dec; it awards nothing now |
| **Something in the store that Shrug keeps to a group** (Products → Visible to) | Not shown | Not shown | Shown, if their Role's group is ticked | Shown, if LPs or their fund is ticked |

Everything else is open to everyone: Portfolio, Group Chat, Notes (the FAQs), Case Studies (its private ones are private to everyone alike), the one-pager, Wallpapers, Song, YouTube, ModRetro, Hall of Fame, Notepad, Weather, QuickTime Player.

Notes on the table:

- **Member and whitelisted differ very little today.** Someone on the list has their Role on their card and in their account menu, the card Shrug gives them in place of the standard one, and is shown anything Shrug keeps to their group. Nothing in the demo's store is kept to a group, so in the demo the two see the same things.
- **Only an LP is ever handed a fund's update.** A Role that is not LP opens no fund's update, whatever is ticked in Airtable.
- **Accredited Investors Only needs no account** (1 Dec, evening; for a day before that a visitor was asked to log in first). Anyone opens it: from the desk, from the Updates folder's "Enquire about becoming an LP", by its address (`?open=investors`), from the Go menu. Both ways through its questions (invested with Shrug before: yes, or no) end in one last question, "Where can we reach you?": an email address, which it will not go on without, and a name, which may be left empty. Someone logged in finds their own in both and may change them. The address must be a **real** one, as far as reading it can tell: a whole address, at a domain that could receive mail (names joined by dots, the last of them two letters or more), and not at a name kept for examples and tests (`example.com`, `example.net`, `example.org`, or anything ending `.test`, `.example`, `.invalid` or `.localhost`). What is wrong is said under the field ("That isn’t a whole email address.", "The part after the @ isn’t a whole domain. It should end in something like .com.", "That’s an example address. Enter one we can reach you at.", or "Enter your email address." for none), and Submit waits. Nothing is sent to the address and no code confirms it: that would be a log-in. What goes to Shrug has that address as who to answer, and a line that says whether they were logged in and as what ("Account: Logged in as … (LP · Shrug 2, Shrug 4)") or that they were not ("Account: Not logged in"). Its last page opens the Updates folder, where a visitor is shown what a visitor is shown (the row above).
- **Points are switched off** (1 Dec, Dom: "Remove points within the product entirely"). Nobody has a balance, nothing is taken off a price for them, nothing awards them, and no page, receipt or email says the word. It is one switch, `POINTS` in `store/shared/rules.ts`, off: the machinery behind it is kept for the day points are wanted again, and the columns in Airtable are left as they are. A Library book that cost points to open is for whoever is logged in instead (`forMembers`), and an update that had a price in points is its LPs' to read. A member's card prints their number where its points were ("Member No." over 003), or the year they joined where they have none.
- **A phone** has the same Updates folder and the same rules for prices and My VIP. It has no Accredited Investors Only, Investor Portal, Mail or Photo Booth. **2002** (Change Era) goes by the same rules.
- **A chair has two prices** (1 Dec): what it costs someone who is not logged in, its MSRP, and a lower one for a member, the VIP price. A visitor is never sent a member's price. On a phone a chair has no page of its own: its price is said at checkout, the MSRP to a visitor, and the VIP price under the MSRP struck through to a member. In 2002 a visitor is shown the MSRP as its price, and a member the VIP price, with the MSRP as its list price on the order form. A chair with no MSRP (the demo has none) is still priced only for someone logged in: a visitor is shown it with "Log in to enquire".
- **A whole domain on the list** (1 Dec; the real site reads them since 2 Dec). On the real site the listed domains are the rows of the Airtable table **Domains** (Domain, Role, Active), read each time an address has to be placed, so a domain added or switched off there is so at once. Each gives the Role its row says, **Investor or Founder** (Investor where it says none): a domain makes nobody an LP, who reads a fund's updates, nor one of Shrug's team. In the demo they are five samples, each giving Investor. Either way an account at one:
  - is asked to prove its inbox first (six digits to that address), as every address is since 1 Dec: a domain typed is not a domain owned;
  - is then asked for a phone number, and it is when that number's six digits are right that its account is made and it is logged in: on the list with that one Role and no fund, with the card someone on the list has (silver, with no number on it until Shrug gives one); the real site welcomes it by email, once, as it does someone on the list;
  - logs in with that number from then on, and is asked for a name.
- **An account older than its domain's listing**, or one made by buying as a visitor (which proves no address), stays a member until it next proves its inbox: logging in by a code to its email, which is how an account with no number begins (a number then finishes it), and what "Email me a code" does for one with a number. From then it is on the list with its domain's Role, and keeps its number and its name; its card is no longer the standard one. Logging in by a text leaves it as it is. The demo and the real site do the same (`verify` in `src/os/account.ts`; `listIfDomain` in `store/api/_lib/domains.ts`).
- **A code or a referral email at checkout** (1 Dec; an email takes something off since 2 Dec). One field, at the store's checkout, the phone's tray and 2002's order form, for anything bought that has a price. What it takes is a code of Shrug's, or the email address of whoever sent them where Shrug keeps that address as a code: on the real site both are rows of the Airtable table **Codes** (Code, Percent off, Active); in the demo they are two samples, `VIP10` and `friend@example.com`, each for 10% off. Either takes its percent off the price, and the sums say so ("Code VIP10 · 10% off", "Referred by friend@example.com · 10% off"), as does the receipt. Anything else is refused: "That isn’t a code we know." for a code, "That isn’t a referral email we know." for an address (until 2 Dec any address was taken, and kept with nothing off). Nobody's own address is their code. It is the same at every level; only what it comes off differs (a visitor's price or a member's).
- A row marked *(changing)* or *(… is being changed)* is one that other work of 1 Dec is changing: it says what this build does, and wants reading again once that work is in.

## The demo's addresses

The deployed site is a demo: accounts live in the browser that made them, nothing is sent, and **any six digits are a right code except 000000**, for the code to an inbox and for the code by text alike. Each level has an address that reaches it.

| Level | Log in with | What it asks for |
| --- | --- | --- |
| Visitor | Nothing: Log Out, or a private window | |
| Member | Any address the demo has not seen, such as `member@example.com` | Six digits ("Check your inbox"), a phone number (any, such as 415 555 0141; "Email confirmed"), six digits ("Enter the code"), then a name |
| Whitelisted | Any address at `ramp.com`, `openai.com`, `anthropic.com`, `anduril.com` or `foundersfund.com`, such as `you@ramp.com` | The same four: six digits, a phone number, six digits, then a name. They are on the list as an Investor, in no fund |
| LP of Shrug 2 and Shrug 4 | Any address that begins `lp`, such as `lp@example.com` | The same: six digits, a phone number, six digits. The name Jordan Avery is written in |

- **Every address is asked the same things, in the same order** (1 Dec). First six digits to its inbox, which prove the address is theirs; until 1 Dec an address the demo had not seen went straight to a phone number, and was never proved. Then a phone number, which is texted six digits. **Nobody is logged in until that second code is right**: between the two the menu bar still says Log In and nothing is unlocked, and the sheet put away part-way leaves them logged out (the address is asked for its inbox's six digits again the next time). Until 1 Dec an address on the list was logged in by its inbox's code alone, and asked for a number after.
- **A phone number belongs to one account**, so give each account in one browser a number of its own. A number that another account has is refused once its six digits are in: "That number is on another account. Use a different number, or log in with that account’s email." Nobody is logged in by it, and the sheet stays at the number, to take a different one. (Until 1 Dec a new address given such a number was logged in to that number's account, and an address on the list was left logged in without one.)
- The second time, an account is asked only for six digits, by text. "Email me a code" under them sends six digits to its inbox in place of the text, for a number that is lost: those log it in, and it is then offered "A new number" (which is refused in the same words if another account has it; they stay logged in).
- An account made by buying as a visitor is logged in by its payment and has no number: its account sheet has "Add a Phone Number…". The next time it logs in it is asked as any address is, its inbox and then a number.
- The five domains are samples, in `store/shared/sample.ts`, each giving the Role Investor (the real site's are in Airtable, Domains, where a row can say Founder). An address at a part of one (`you@mail.ramp.com`) or at a name that only looks like one (`you@notramp.com`) is a member's.
- **The demo's sample addresses are example addresses, and Accredited Investors Only refuses them** at its last question, as it refuses any (`member@example.com`, `lp@example.com`): someone logged in with one finds it written in with "That’s an example address. Enter one we can reach you at." under it, and types a real one in its place. To see that question go through as a member would on the real site, log in to the demo with an address at a real domain, such as one at `shrug.vip`. (Nothing is sent to any address in the demo.)
- At a checkout, the demo's store takes the code `VIP10` and the referral email `friend@example.com`, each for 10% off, and refuses any other (they are samples too, in `store/shared/sample.ts`; the real site's are in Airtable, Codes).
- `?login=link` arrives as the LP by their personal link: the link has proved their address, as six digits from their inbox would, so the sheet is down and asks only for a phone number ("Welcome"). They are logged in when that number's six digits are right, and not before (until 1 Dec the link logged them in at once). `?open=updates`, `?open=investors` and `?open=mail` open those windows.
- To begin again, clear the site's data in the browser, or use a private window.

## The Dashboard, and Shrug's team

The Dashboard (what people do on the site, counted: `src/os/track.ts`, `src/apps/Dashboard.tsx`) is Shrug's own, and is not one of the four levels: it opens for someone on Shrug's team and for nobody else, whatever their level.

| | Visitor, member, whitelisted, LP | Shrug's team |
| --- | --- | --- |
| **The Dashboard** (desktop) | Not on the desk, in the Dock, in Apps or in any menu. Its address (`?open=dashboard`) does not open it: a note in the corner says "Dashboard is Shrug's own. It opens for Shrug's team." | Their account's sheet has Open Dashboard, and `?open=dashboard` opens it. It is in the Dock, after the rule, while it is open. Logged out, it is put away |

- **On the real site the team is a member Shrug has given the Role "Team"** (Members → Role in Airtable, added 2 Dec). **In the demo, which has no Airtable, the team is an address that begins `team`**, such as `team@example.com` (six digits, a phone number, six digits, then a name, as for any new address). In every other way that account is a member's. The one place the rule is written is `isTeam` in `src/os/account.ts`, and `onTeam` in `store/api/_lib/members.ts` for the server.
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
| Points: switched off, and what that turns off | `POINTS` in `store/shared/rules.ts`, which `mostPoints`, `awardFor`, `STARTING_POINTS`, `free` and `forMembers` go by. (With it on: the floor points cannot take a price under is `floorCents`.) The card's own page is told it as the site is built (`store/build.mjs`) |
| A Library book that is for members | `forMembers`, `updateOf` in `store/shared/rules.ts`; the desk and the phone read it in `src/os/library.ts` |
| A whole domain on the list, and the Role it gives | `listedByDomain`, `roleOfDomain` in `store/shared/rules.ts`. The real site reads its domains in `store/api/_lib/domains.ts` (Airtable, Domains), and signs such an address in in `store/api/start.ts` and `store/api/verify.ts` |
| A code or a referral email at checkout: what is taken, and what it takes off | `promoOf`, `discounted`, `takesPromo` in `store/shared/rules.ts`. The real site reads its codes in `store/api/_lib/promos.ts` (Airtable, Codes); the field is `store/src/promo.tsx` |
| How someone logs in: an inbox proved before a number is asked, a first log-in finished by the number, one number to one account | The demo: `start`, `textTo`, `verify`, `provePhone` in `src/os/account.ts`. The real site: `store/api/start.ts`, `text.ts`, `verify.ts`, `phone.ts`, and what stands between the two codes, `provedCookie` in `store/api/_lib/session.ts`. The steps and their words: `src/os/Account.tsx`, and `src/phone/LogIn.tsx` for the phone |
| A window that needs an account (none today: Accredited Investors Only did for a day, until the evening of 1 Dec) | `NEEDS_ACCOUNT` in `src/os/wm.ts`, which is empty |
| What a real email address is, at the end of Accredited Investors Only, and what is said of one that is not | `wrongWith` in `src/data/investors.ts`; the last question is `INVESTORS.last` there, and the window is `src/apps/Investors.tsx` |
| What Log In says it was opened for | `HEADS` in `src/os/Account.tsx`, `askLogIn` in `src/os/account.ts` |
| Mail's locked exchanges | `locked` in `src/data/mail.ts`, `shut` in `src/apps/Mail.tsx` |
| Who the Dashboard opens for, and who is handed its figures | `isTeam` in `src/os/account.ts`, `TEAM_ONLY` in `src/os/wm.ts`; on the server, `onTeam` in `store/api/_lib/members.ts`, asked by `store/api/dashboard.ts` |
| The demo's accounts, addresses and documents | `src/os/account.ts`, `store/src/demo.ts`, `store/shared/sample.ts` |
