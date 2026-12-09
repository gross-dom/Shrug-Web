# Shrug VIP: the card and the store

Where Shrug people see their card and what they have ordered, and buy what Shrug sells. (It was where they
saw their points and spent them. **Points are switched off**: see the next section, which comes before
everything else here.) Two pages and a small server:

- **The card** (`/`, `card/index.html`): a member signs in with their email and a six-digit code. Once the
  code is right their card is simply there. (It was a pack hanging on a peg, torn open the first time: Dom took
  the pack out of the product on 26 Nov. What is left of it is its strip, **Sign in**: the button, then the
  email field, then the six cells of the code. The foil, the tear and the opening are not drawn or reached any
  more, and their code goes when this page's sign-in is redrawn.) Under the card is one button, **Go to the
  store**.
- **The store** (`/store/`, `src/`): two sections under one bar. **Store** is a display of everything in
  it, pictures first, and a screen for each product, with checkout and the receipt in its panel. **.VIP**
  is the member's card, their account at a glance, what they have bought, the funds they are in, their
  points and their address. (Updates, what Shrug writes to its LPs, are no longer shown here: they are
  being given a place of their own elsewhere. The server still has them: see below.)
- **The server** (`api/`): signs members in, says who may see what, places orders and takes payments.
  Everything is kept in the Shrug base in Airtable, but for two things, which are in a small Postgres of
  their own: what people do on the site, counted (see The events store), and what the team saves in
  Settings (see Settings on the server).

```
npm install
npm run build:demo    # the click-through demo: no server, nothing sent, no money moves
npm run build         # the real site, which talks to the server in api/
npm test              # the server's endpoints, run against stand-ins for Airtable, Stripe and Resend
```

## Points are switched off

Dom, 1 Dec: "Remove points within the product entirely." They are off by **one switch**, and everything that
did anything with points goes by it:

```ts
// shared/rules.ts
export const POINTS: boolean = false
```

With it off, nothing spends points, nothing awards them and nothing shows them, on the pages and on the
server. The machinery is all still here behind the switch, for the day points are wanted again, which is why
most of this README still describes it: **wherever a section below speaks of points, read it as what the
store does with the switch on.** With it off:

- **Prices.** A price is what is paid. `mostPoints` is 0, so an order takes no points whatever the request
  says (a request that names some is refused, `points`), and `awardFor` is 0, so nothing is given for an
  order. A product's page and checkout have no row of points and no slider: "Total", what is paid, and the one
  quiet line under it. A receipt and an order in .VIP say what was paid in dollars and nothing else.
- **An account.** `STARTING_POINTS` is 0: a new member is written with no points and no `Reason`. What a
  member has in Airtable from before is left exactly as it is, **the columns are not touched**, and it is
  nowhere read out: no balance in a bar, no Balance or Points section in .VIP, no Points row in the
  account sheet, no figure in the Dashboard.
- **The card.** Its foot printed "Total points" over the balance. It prints **Member No.** over their number
  where they have one (003) and **Member since** over the year they joined where they have none (`cardFoot`
  in `shared/rules.ts`, which .VIP, the phone and the card's own page all go by). What the foot says is not
  said twice: the head drops "· No. 003" and the band drops "Member since 2026" when the foot has it. The
  card's own page (`card/index.html`, which is not bundled) is told the switch as the site is built:
  `build.mjs` reads the line above out of `shared/rules.ts` and writes `window.SHRUG_POINTS = false;` into the
  page, and fails the build if either line is not where it expects it.
- **The Library** (Read, and `updates` on the server). A Library document that cost points to open is **for
  members**: open to whoever is logged in, locked to a visitor, with `members: true` on it so that a page can
  say "Members" and ask a visitor to log in (`forMembers`, `updateOf`). One with no price in points is free
  to anyone, as before. `/api/file` hands a members' document to someone logged in and to nobody else. A
  priced document outside the Library (an LP update) is simply its LPs' to read. No document can be ordered
  or paid for: a request to is answered `already`.
- **Emails.** None mentions points. The welcome says "Your card and what you order are kept in .VIP, for you to see any time.", a
  receipt says dollars, and "points given" is not sent: `sendPoints` answers `nothing` (`pointsOwed` is null).
  The page that stops the emails says "News from Shrug.VIP".
- **The Dashboard's counts.** `book_unlocked` is no longer one of the events that are read
  (`shared/events.ts`), a sale counts no points, and nothing is counted as unlocked.
- **The demo.** Its tab does not add points, and the people it offers are not described by what they have.

**The tests hold both.** `tests/run.mjs` builds the server twice. The long-standing suite, which is the
machinery (points spent, awarded, floored, unlocked with, emailed about), runs against a build in which a
small esbuild plugin reads the switch as on, so none of it is lost. A section at its foot, "Points, switched
off", runs against the server as it is built and holds everything in the list above. `tests/event.mjs` and
`tests/dashboard.mjs` hold the counts.

To switch points back on: set the line to `true`, build, and run `npm test` and the site's checks
(`tests/checks/` in the repository's root), which are written to what is true with the switch off.

## Who is asking

There are three kinds of person, and one set of rules (`shared/rules.ts`) answers for each.

| Who | How | What they are shown |
| --- | --- | --- |
| A visitor | Nobody is signed in | The store: everything that is `Visible to` Everyone, at its price. No points, no orders, no updates. The button on a product is the way to the card |
| A standard user | They signed in with a phone number, and are not on Shrug's list | The same store, as a member: a row in Members with no `Role`, the tier Standard and 200 points (it was 100 until 27 Nov; someone who already has a row keeps what they have) to begin with (`STARTING_POINTS`, which is $10) |
| Someone on the list | A row in Members with a `Role` | What is for Everyone and for their groups; and, for an LP, the updates |

- **What a thing costs whoever is looking is one rule** (`priceFor` in `shared/rules.ts`; Dom, 1 Dec: "Special
  pricing that's attached to the domain"). It answers for a visitor (the MSRP, where a thing has one, and
  that someone logged in pays less), for a member (the member's price, the VIP price), for someone on the
  list whose address is at a listed domain (the price for that domain, by name: "Price for ramp.com"), and
  for an address that was given to .VIP and not proved. That last is no kind of account: at a listed
  domain it is shown the domain's price and told it is not theirs to pay until they log in (`logIn`), and
  at any other domain it is a visitor. A listed domain's price is the member's price less a share of the
  domain's own, where it has one (`ListedDomain.percent`, `forDomain`). **None has one today**, so the price
  for a listed domain is the member's price, which is what checkout charges once they are logged in.
  - The demo's stand-in says the rule's answer for each thing with the store's answer (`prices`, and
    `listing`: `src/backend.ts`, `Priced`; `src/demo.ts`, `pricedFor`), asked with the address the desk was
    given, if it was given one (`store(given)`). Nothing in `products` changes for it, and checkout reads
    only `products`: a typed address is never trusted with a price.
  - **The real server does not say it yet.** `api/store.ts` answers a visitor and a member as it always
    did, and the desk then works a visitor's and a member's price out from what it was sent, by the same
    rule: so on the real site an address given to .VIP is shown a visitor's prices, and .VIP's head
    does not say its domain is listed. To finish it the server has to be asked with the domain of the
    address given (the domain alone: it is all a price goes by), read Domains, and answer with `prices`
    and `listing`. And if a domain is ever given a share of its own (a column in Domains, below), an order
    has to be priced by the rule too: `api/_lib/catalogue.ts` (what a member is sent), `api/_lib/orders.ts`
    and `api/pay.ts` (what they are charged), which price a member's order at the member's price.
- **Signing in makes the account.** The first time an address that is not in Members proves its inbox and
  then a phone number, a row is added for it (`welcome` in `api/_lib/members.ts`), and not before the number. Signing in again finds that row: there is no second
  account and no more points. (The Applications table, which once took such an address, was removed on 5 Dec.)
- **Updates are for LPs alone.** A document is never shown or handed to anyone whose `Role` does not include
  LP, whatever is ticked on it: on a document, Everyone means every LP (`mayHave`). Anyone can sign in now, so
  a box ticked in Airtable cannot by itself put an LP update in front of the public.
- **Taken out of Members, someone is a visitor again** at their next request, and their session is ended.
- **A blocked address has no account** (5 Dec; `isBlocked` in `shared/rules.ts`, `api/_lib/blocked.ts`). A row
  in Airtable's table Blocked is an address, which blocks that address alone, or a domain (example.com, with
  or without an @ before it), which blocks every address at it. Whoever is blocked cannot make an account or
  sign in, by a code, a text or a personal link, and cannot buy as a visitor, which would make them one;
  where they are signed in already, their session is a visitor's from then on. Every way in asks first
  (`api/start.ts`, `api/verify.ts`, `api/text.ts`, `api/link.ts`, `api/pay.ts`, and `_lib/who.ts` for
  everything that goes by a session). They are told only that it did not work: `{"error":"refused"}`, 403.
  Being on the team does not get round it. It holds within half a minute of the row being added, and is
  lifted within half a minute of its being taken out (Airtable, below).
- **One of the team is an Owner or is not** (5 Dec: two roles). The team are the members whose `Role`
  includes Team; an Owner has **Owner** beside it (`isOwner` in `api/_lib/members.ts`). An Owner may change
  who sees each app (Settings on the server), and is to be the one who changes prices, the list, who is
  blocked and who is on the team; the rest of the team, Editors, are to change items and copy. `GET /api/me`
  and `GET /api/store` say `owner: true` to an Owner, which is what puts an Owner's controls in front of
  them; it opens nothing by being said, since every change is checked against their row as it is made.
  Owner without Team is nothing at all: not the team, not on the list, and never printed on a card.
- **A standard user's card is the black one.** Their tier is `standard`, and their card is the placeholder's
  black stock and steel outline type, printed with what they have: their points, and their name once they
  have given one ("Your name here" until then). It comes out of the pack as a metal card does. The card page
  (`standardCard`) and .VIP (`.mc.m-standard`) draw it; `stockOf` in `shared/rules.ts` says which card a
  tier is. The placeholder itself ("you're not on the list. yet.") is no longer anybody's.
- **What a card is called.** At its top right, and beside "Card" in .VIP, the standard card says **VIP**,
  and a metal one its metal and VIP: **SILVER VIP**, **GOLD VIP**, **BLACK VIP** (Dom, 1 Dec; `stockName` in
  `shared/rules.ts`, and `cardSays` on the card's own page, which stands alone). Only what is read changed:
  the tier in Airtable is still `Standard`, `Gold`, `Black` or nothing, and `stockOf` is as it was.

## Signing in

An email comes first, and the server says what comes next (`api/start.ts`). Since 1 Dec every address is
proved by its inbox before a number is asked of it, and a first log-in is finished by the number: nobody is
signed in between the inbox's code and the number's.

| The email | Next | Then |
| --- | --- | --- |
| Has a number on file | Six digits are texted to that number. The page is told only its last two digits | The right code signs them in |
| Anything else: nobody's yet (at a listed domain or not), on the list and not yet in, or any account with no number | Six digits are emailed. The answer is the same for all of them, and nothing is made of the address | The right code proves the address and **signs nobody in** (`api/verify.ts`). The browser is given a cookie that says it has proved that address, good for fifteen minutes and only for the two steps below (`provedCookie` in `api/_lib/session.ts`). Nothing is written to Members |
| An address proved so | A phone number (`api/text.ts`), which is texted six digits | The right code, sent back with the number (`api/verify.ts`), makes the account (a standard member; or, at a domain Shrug has listed, on the list with the domain's Role) or gives the account that was waiting its number, notes `Email confirmed`, and signs them in |

- **A number belongs to one account.** A number that is on another account is refused (`taken`) once its six
  digits are right, and not before: so the sheet cannot be used to ask whose number is whose. Nobody is
  signed in, no row is made or changed, and the address stays proved, to be given a different number. (Until
  1 Dec a new address that proved such a number was signed in to that number's account, and someone on the
  list was left signed in without one.) The same refusal meets someone signed in who adds or changes a
  number (`api/phone.ts`); they stay signed in.
- **Nothing in a refusal says whether an address or a number has an account before it is proved.** The first
  step answers every address with no number on file alike; a number is texted whoever's it is; asking to
  text or prove a number without the cookie says only `proof`. (The first step does say that an address has
  a number on file, and where the number ends: it has to, to ask the right thing next.)
- **Someone on the list confirms their inbox once before a number counts.** A number on their row from
  before (an account can be made by paying as a visitor with any address, and Shrug may list that address
  later) lets nobody in until the email is proved. `wayIn` in `api/_lib/members.ts` is the whole rule. An
  account made by signing in has its email noted as confirmed from the start.
- **A lost or changed number** is got round by the inbox: `start` and `verify` with `by: 'inbox'` ("Email me
  a code", under the six boxes of a texted code). An account that has a number is signed in by its inbox's
  code, and may then put a different number on (`api/phone.ts`: only someone who has just proved their email
  may).
- **A personal link** (`api/link.ts`, made by `tools/link.mjs`) is what an update email carries for each LP.
  Opening it proves the email, as six digits from the inbox would, and does what they do: nobody is signed
  in, the browser is given the same cookie (it says `by: 'link'`), and the sheet asks only for a number,
  whose six digits sign them in. `GET /api/store` tells the page which address is waiting (`proved`), which
  is how the sheet knows to ask. It works until the account has a number, and until the day it says; after
  that it only brings up Log In. (Until 1 Dec it signed its LP in at once.)
- **An account made by paying as a visitor** is signed in by its payment (`via: 'pay'`) and has no number
  until it adds one (`api/phone.ts`). The next time it signs in it goes as any first log-in does: its inbox,
  then a number.
- **Codes.** A texted code is Twilio Verify's: made, sent, kept ten minutes and allowed five guesses there,
  with nothing of it kept here (`api/_lib/texts.ts`). An emailed code is the store's own, as before
  (`api/_lib/codes.ts`): out of guesses, no new one is sent until the old one would have run out.
- **A name** (`api/profile.ts`) is asked for the first time someone signs in, and nothing else: the account
  is given one of Shrug's faces (`shared/faces.ts`) for its picture by chance (`anyFace`; Dom, 1 Dec: "Remove
  emojis from sign up flow"). The picture is theirs to change afterwards: a face, kept as a file named for it
  (`face-shrug.png`), or a photo of theirs.
- **Where it is asked.** The desktop's Log In sheet (`src/os/Account.tsx`, in the desktop's own folder) is
  the whole of it, and the phone's tray (`src/phone/LogIn.tsx`) has the same steps. The card page's strip is
  the same way in: an email, six digits, and for a first log-in a number and its six digits.
- A session says how it began (`via`: text, inbox, link or pay), and every answer about a member says what
  their account still lacks (`needs`: a phone, a profile).

In the demo a small **Demo** tab beside the name in the bar chooses who is looking, adds points, and brings
on the states that cannot otherwise be got to (sold out, a payment that fails, an empty store, no answer).

Both builds go to `dist/`: the card at its root and the store under `store/`. `SHRUG_BASE=/vip/` builds them
to be served under that path of another site (the card at `/vip/`, the store at `/vip/store/`); the server
stays at `/api`. The demo is plain files and can be put anywhere. The real site can be deployed to
Vercel from this folder (`vercel deploy`), which builds it and runs `api/`. Since 5 Dec the desktop's own
site runs this server too (the repository's root, which is the Vercel project): one file there,
`api/[name].ts`, is asked for every `/api/<name>` and hands the request to the file of that name here, so one
project serves the desk, the store and `/api`, and the keys are set in one place. It is one file because
Vercel's Hobby plan, which the project is on, allows a deployment twelve functions, and the files here are
twenty: deployed from this folder each would be a function of its own, which needs the Pro plan.
(`api/tsconfig.json` there gives that file Node's types from this folder; `npx tsc -p api/tsconfig.json
--noEmit` checks it. A new file here has to be added to the list in `api/[name].ts`.)

## How buying works

Everything has a price in points, and that is how it is shown everywhere: the points mark (a gold coin)
and the figure. Ten points are a dollar, so 10,000 points is a price of $1,000. A member uses as many of
their points as they choose (**Use points**, with a slider), and what the points do not cover is paid in
dollars by Apple Pay or card. Some things have a **floor**, the least that is paid in dollars however many
points are used: the page says so as "You can use a maximum of 9,500 points against this purchase."
**Postage** is added on top and points do not pay for it.

| Product | Points | Floor | Postage | With no points | At its least |
| --- | --- | --- | --- | --- | --- |
| Workspace, Matte Leather | 10,000 | $450 | $70 | $1,070 | $520, using 5,500 points |
| Art on Acrylic | 2,800 | $75 | $5 | $285 | $80, using 2,050 points |
| Chromatic | 400 | none | none | $40 | nothing, using 400 points |
| Shrug 2027 (pre-order) | 550 | none | none | $55 | nothing, using 550 points |

So nobody is told they have too few points: they pay the difference. All of this is in `shared/rules.ts`,
which both the server and the pages go by.

**There is no checkout page on the desk** (Dom's second page of 2 Dec: "after I click 'own' that space animates
simply into the two buttons above, using a simple sliding motion and then I can just click on one of them within
the same page — removing the 'checkout' step in the process"; and of the chair, "It's just the second page
(checkout) that's being removed"). A piece's row under its slider, a book's row under its words and a chair's row
under its sums say what it comes to and how it stands ("$340 · Ships in 2–3 weeks", "$60 · Ships in 2–3 weeks",
"$1,370 · Available now") with the button beside it; pressed, **that row turns into the two ways to pay**, in the
same place, with one short slide (a quarter of a second, easing out; at once where less motion is asked for), and
nothing else on the page moves. The keyboard goes to the first of the two. Escape, or another way of the piece
(the switch, the slider), turns it back. (`src/Product.tsx`, `Turn` and `turnRow`; the desk hears a turned row as a
checkout begun: `src/apps/storefront.tsx`, in the desktop's folder.) On a phone-sized page of the store's own
site the button still brings a checkout sheet up, as it did.

- **A book of Shrug's** is set out as a piece is: its tag ("Pre-order"), its name, its words and the row, whose
  price is what will be paid, the book and its postage, for one copy. No quantity and no table of sums (the
  store's rules still take a number of copies). A chair's page keeps its sums and the line about members' prices.
- **No code or referral email is entered anywhere** ("Fine to kill the add a code thingy entirely"). The rules
  (`shared/rules.ts`), the server and `tests/run.mjs` keep codes and referral emails, and `src/promo.tsx` keeps the
  controls (2002's order form still draws `PromoField`), for the day they are wanted again.
- **The two ways**, on one line, as wide and as tall as each other with the same corners, filling the row: **Apple
  Pay** at the left, Apple's own button (`<apple-pay-button>` from Apple's `apple-pay-sdk.js`, fetched once a page
  can be paid for; type `plain`, Apple's mark alone, `en-US`, black on a pale page and white on a dark one), and
  **Pay with card**. The button a press and the keyboard reach is a wrapper of ours (`role="button"`, named "Pay
  with Apple Pay"), with Apple's element inert inside it and taking no pointer, and the press heard in the capture
  phase: in Chrome Apple's script hides its element from the keyboard and from a reader and stops a click's
  propagation at it, so a press listened for as it bubbled did nothing. Where Apple's script cannot be had, the
  wrapper says "Apple Pay" in words, in Apple's colours, with no mark drawn.

**Pay with card** opens a window in the press itself (about 500 by 760, in the middle of the screen, named so
that a second press finds the same one) where **Stripe Checkout**, Stripe's own hosted page, takes the card,
and asks the email and, for a thing that is posted, the name and address it goes to. The column waits meanwhile
on **"Complete on Stripe"**: one line, a quiet spinner, **Open the window again** and **Cancel** (the arrow beside
the heading, and Escape, are Cancel too). Paid, the window closes itself and the column is the receipt, "It's
yours."; Cancel, or the window closed without paying, is the product's page again with the two ways in its row
(and, where the window was closed, a quiet line under them that the payment was not completed); where the browser
would not open a window, the column says so, with a button that opens it. (`src/Pay.tsx`, `useCardWindow`; the
window's pages are `src/stripe.tsx`, and what it tells the page that opened it, by a BroadcastChannel and
`postMessage`, is `src/told.ts`.)

On the live site: `api/pay.ts` makes a Checkout Session (`mode: 'payment'`) for what the store works out is
owed (the same rules as a payment; Shipping as Stripe's own line), beginning with a member's email, asking where a
posted thing goes, with what the order is read from written on the session. Its `success_url` is the store's own
page (`?returned=paid&session_id={CHECKOUT_SESSION_ID}`), which asks the store whether the session is paid (`GET
/api/pay?session=…`: paid, it is made into its order there and then), tells the page that opened it, and closes;
`cancel_url` (`?returned=cancelled`) does the same for "not paid". The order is made once, by whichever of that
check and Stripe's webhook (`checkout.session.completed`) comes first, from what Stripe says was paid and where it
ships (`_lib/orders.ts`, `settle`, which reads a session as it reads a payment: `_lib/stripe.ts`, `paymentOf`); the
page that opened the window is then handed it by `POST /api/order` with the session. Apple Pay on the live site
is a Stripe payment request on Apple Pay alone, shown by Apple's button: the payment is begun by the store
(`api/pay.ts`) once the sheet has a card.

**The demo** has no server: its window is the store's own **stand-in for Stripe's page**, which says so in its
first line (no card is asked for, nothing is charged), then shows what is bought as checkout drew it (its small
picture, its name, which one it is, and what it comes to), asks the email and, where it ships, the name and
address, and has one button, "Pay $…". Pressed, the demo's order is placed with what was given, the page that
opened it is told, and the window closes. Its **Apple Pay** is the demo's stand-in for a wallet: pressed, the two
ways give way in the row to "Paying with Apple Pay…" and a spinner for about a second, and then "It's yours.",
with the demo's sample name, email and address as what the "wallet" gives (nothing of Apple's sheet is drawn).

The buttons that pay are 36 tall in the row, as the button they came out of. The receipt has no buttons under it
(Dom, 2 Dec: "Please remove both buttons"): the window's own back button is the way back.
(`tests/checks/stripe-checkout.cjs` holds all of this; `workspace.cjs` the chair's.)

**Where it goes**, where checkout asks it itself (with nothing left to pay; and the demo's stand-in for Stripe's page asks it the same way). With an address on file it is said in a line, with **Change**
beside it, and nothing is asked. With none, or once Change is pressed, there is **a field for each part of
it** (Dom, 1 Dec: to improve delivery accuracy; it was one box): full name, street address, apartment or
suite (optional), city, state, ZIP code and country (`src/address.tsx`). Each field tells the browser
which part of a shipping address it is (`autocomplete="shipping address-line1"` and so on), so that an
address the browser has saved fills them all at once, and the ZIP code asks for a keypad of digits. Change
reads the address on file back into the fields; Cancel puts them away. What is certain is checked, and
said beside "Ship to" where nothing moves when it is said: whoever it is for, a street and a city are
wanted of every address; an American one needs a state that is a state and a ZIP code of five digits or
nine. An address in another country is asked for nothing more than those first three, and has its country
as its last line. **What is kept and sent is what it always was**: a few lines of text (`Members → Ship
to`, and `shipTo` to `api/order`, `api/pay` and `api/address`); `shared/address.ts` writes the parts out
as those lines ("Riley Chen / 1 Example St / San Francisco, CA 94110") and reads an address on file back
into its parts. Nothing looks an address up from its postcode: that wants a service of somebody else's and
a key to it (Stripe's own Address Element, Google Places, Loqate, Smarty). One would hand what it finds to
`AddressFields`' `onChange`, whole, as a browser's saved address is filled in.

The country can be any: the box that was there took an address anywhere, and Apple Pay gives one
anywhere, so nothing is posted to more places or fewer than before. If Shrug sends only to some, the list
to cut down is `CODES` in `shared/address.ts`, and Stripe's Apple Pay button should be told the same
(`allowedShippingCountries` in `src/Pay.tsx`).

The phone's tray (`src/phone/apps/Buying.tsx`, in the desktop's folder) and the order form of 2002
(`src/apps/EraOrder.tsx`) keep their own layouts and their one box for an address: they use the same
payment (`src/Pay.tsx`) a step at a time, as it was.

The **Use points** slider is on a product and again at checkout wherever points can be used, also where
they would cover the whole price: every point is used to begin with, and a member who would sooner keep
some eases it down and pays the rest by card.

Besides buying:

- Status **On request**: not sold. Its price is shown, the member presses Request, a row is written to
  Orders and Shrug writes back. (Give it a Floor equal to its whole price: points are not used on it.)
- Status **Pre-order** with no Points yet: the member reserves one, and nothing is taken. With Points, it
  is pre-ordered as anything else is bought, and the button says "Pre-order for …".
- A **Document** (a PDF) is an update, and is not in the store. One with no price is there for anyone
  who may see it; one with a price is **unlocked** with points first (see Updates below).

## The pages, and the design they are built from

The design is in `design/`: `DESIGN.md`, and every screen as a still page in `design/screens/`. The pages
were built from it, and have since moved on from it (`DESIGN.md` says where, at its head): the still pages
show the store as it was first drawn. `src/styles.css` **is** `design/screens/store.css`, kept the same: to
change how the store looks, change that file and copy it across. The markup is in `src/App.tsx` (the bar,
the display, the gates), `src/Product.tsx` (a product, checkout, the receipt) and `src/Yours.tsx` (.VIP). `src/app.css` holds what a still page cannot say: the size of a real window and
phone, where a long page scrolls, how checkout and the fields of an address are set out, what is under the
pointer, and how things move.

- **The name** in the bar is Shrug's wordmark as the brand kit draws it, set as SHRUG VIP STORE
  (`src/brand.tsx`, outlines, no typeface to load). The card page carries the same wordmark: at its head
  (SHRUG VIP), printed on the pack, and on the member's card.
- **Points** are shown with their mark (`PointsMark` in `src/brand.tsx`) wherever a number is a number of
  points. Dollars appear only as what is left to pay by card, and as postage.
- **Buttons are glass**: a pane that what is behind shows through, lit along its top edge. The thing to do
  next is the brightest one on the screen (`.ui-btn`), anything else that can be pressed a dimmer one
  (`.sec`). Each has a hairline round its rim. The card page has none: its labels are the dark ruled
  boxes in small capitals that the pack has always had, its "Go to the store" is plain white words with an
  arrow, and the links in its footer are the footer's own small capitals.
- **Photographs.** The ones Shrug has supplied are in `public/pictures/`, each whole, as WebP at three
  sizes (760, 1,800 and, where the original has the pixels, 2,400 on the long side), and are found by the
  product's name (`src/pictures.ts`). The browser is told how wide each file is and how large it will be
  drawn, and fetches the smallest that is sharp on that screen: a desktop's tile gets the 1,800 one, a
  phone's the 760 one, a large dense screen the 2,400 one. A product with none there shows what its row in
  Airtable has (`Picture`, which can hold several), and one with nothing shows a drawing of the sort of
  thing it is. Most of the photographs are upright and some are wide, so: in the display a product's tile
  is 4 by 5 and its first picture fills it (cropped to the tile, about its middle unless `pictures.ts`
  says where); on a product's own screen each picture is shown whole, with the same picture out of focus
  filling the tile behind it, so that a tall one and a wide one sit alike.
- **The chair's photographs** are apart from those: each color has a folder of its own
  (`public/pictures/workspace/<color>/`), with `gallery/` (what Workspace shows in its window: slides, each
  a landscape, a pair of uprights or one upright) and `checkout/` (one to three upright studio shots for
  the page the chair is bought on, the first its hero). `python3 -I tools/chair-photos.py "<Shrug's
  folder>"` copies them in as they came, makes two smaller copies of each, and writes `src/chair-photos.json`,
  which is what `src/pictures.ts` reads. On a chair's page each studio shot has a page to itself and is
  shown whole, in a tile painted beside it as the shot's own two edges are, so that its studio runs on to
  the tile's edges; one shot alone has no arrows and no dots. On a shelf the hero is whole in its tile the
  same way. All twenty-four colors have their folder.
- **More than one of a book.** A book that is bought can be bought several at once, up to ten (Niv, 27 Nov): its page has a Quantity row (one fewer, the number, one more), the price is said as "3 × $40", points go towards the lot, and it is posted once, so the postage is charged once. Nothing else is sold in numbers (an art piece is one of an edition, a chair is a chair). The rule is in `shared/rules.ts` (`sellsMany`, `countOf`, `times`, `manyOf`), which the page, the demo and the server all price by; the server reads the number from the request, puts it on the payment, and checks the payment against the lot's price. The order says how many in its option ("Quantity: 3"), which is where whoever packs it reads it: there is no column for it in Airtable.
- **The card's page, for someone already signed in.** Opened for the first time in a browser (from .VIP on the desk, by pressing the card), it shows the card and nothing before it: the way to sign in is held back until the server has said that nobody is signed in (or, after 900ms, has been too long about it). It used to be drawn at once and replaced a moment later.
- **A product's pictures** are paged through with the arrows on the picture, the arrow keys, the dots, or
  a finger drawn across it. Another product is reached from the foot (on a phone, the two arrows by
  "2 of 6").
- **A product's one line** is its `Description` in Airtable, shown under its name.
- **The balance** in the bar goes to the .VIP page. The card at the head of that page goes to the card page.
- **The page behind .VIP's cog lists what was bought apart from what was only asked for:** "Purchase history" is orders that
  something was taken for; "Requests and reservations" is requests, and places kept with nothing taken.
- A phone's layout is used under 740px across. There a product's button stays at the foot and what is
  above it scrolls.
- A product is in the address (`/store/?p=<id>`), so a link from an email lands on it; `?s=yours` is
  the .VIP page. An old link to `?s=updates` lands on the store.
- Where a product has `Options`, they are drawn as swatches. Black, Stone and White are known; any other
  is given its color after its name ("Sand #c8b89a"). The chairs are now a product for each color
  ("Workspace, Matte Leather"), so none has options at present.
- `/?signin` opens the card page ready to sign in; the store's door sends people to `/?signin=store`,
  and they are back in the store as soon as they are in.

**One place the design does not fit its own rule.** A product is meant never to scroll on a desktop, down
to a window of 1280 by 760. The design's checkout is 98px taller than the room that window leaves it. The
sizes are as designed; where the panel is taller than its room, it scrolls in its place and the page stays
still.

## Updates, and the address on file

**Updates** are the documents (a Product whose Kind is Document). **The store's pages no longer show them**
(the Updates section has been taken out: Shrug is putting them somewhere else), but the server
still does everything below, for whatever comes to read them: `/api/store` answers with `updates`, an order
asks for one or unlocks one, and `/api/file` hands one over. The page that showed them is in the
repository's history (`src/Updates.tsx`). Each update is, for a member, in one of five states:

| State | When |
| --- | --- |
| Open | It is `Visible to` them, has a `File`, and either has no `Points` or they have unlocked it. It opens in the page, and can be downloaded |
| Unlock | It is `Visible to` them and has `Points` (10, say). "Unlock for 10 points" takes the points, writes an order, and it is open to them from then on. With too few points the button says how many are needed |
| Request | `Listed to everyone` is ticked, and it is not `Visible to` them. Asking writes a row to Orders with the status Requested; to approve, add them to a group it is `Visible to` |
| Requested | They have asked |
| Coming soon | It is shown to them, and has no `File` yet |

Every open and every download is noted in the table **Opens**. The desktop site's LP Updates folder reads
the same list.

**The address** a member's orders go to is kept on their row (`Members → Ship to`), as a few lines of text.
It is saved the first time one is given (typed at checkout or with a claim, or given by Apple Pay when there
is none), shown from then on, and changed in .VIP or at checkout (Change, beside it: the changed one is
kept once something is bought with it).

## The walls

Photo Booth, on the desktop site, has two walls: the photos people post from it, and its Zoom wall of
screenshots. On the real site both are kept in Airtable, in **Photos**, one row for each picture, and
`api/wall.ts` is what the page talks to (its rules are in `api/_lib/wall.ts`; what the page and the server
have to agree on is in `shared/wall.ts`). The demo keeps them in the visitor's browser instead (the
desktop's `src/os/wall.ts`).

- **Who may do what.** Photo Booth's wall is anyone's to look at; the Zoom wall is for someone signed in.
  Posting, removing and flagging are for a member signed in. A member removes their own picture; nobody
  removes anybody else's.
- **Status** is where a picture stands, and is how Shrug approves one or takes one off:
  - `Waiting`: posted by someone who is not on Shrug's list (a member with no `Role`). Only they are shown
    it, marked "Awaiting approval". **To approve it, change its Status to `Approved`**, in Airtable, where
    the picture can be looked at. It is then on the wall for everyone.
  - `Approved`: on the wall. What someone on the list posts is Approved from the start.
  - `Removed`: off the wall, for everyone, its poster included. A member taking their own off sets this;
    **to take any picture off, change its Status to `Removed`**. The row and its picture are kept.
- **A flag** is a member saying a picture is not right for the wall (not their own: nobody flags their
  own). It takes nothing off. Their address is added to `Flagged by`, one to a line; they are not shown that
  picture again, and everyone else still is. It is for Shrug to look at, and to remove the picture or leave
  it. Nothing tells Shrug of a flag: a view of Photos where `Flagged by` is not empty shows them.
- **Nobody's address is told to anyone.** A picture goes to a page with the display name it was posted
  under (`Name`), its poster's picture, and whether it is the asker's own, and nothing else of whose it is.
- **The limits.** A picture is a JPEG, a PNG or a WebP, of no more than 2,000,000 characters of base64
  (1.5 MB of picture): the whole request is then about 2 MB, under the 4.5 MB Vercel allows, and the picture
  under the 5 MB Airtable takes in one upload. The page sends less: a JPEG no longer than 1280 on its long
  side. A member who is not on the list may have 6 pictures waiting on each wall at a time; one more is
  refused until one of them is approved or removed.
- **A picture's address** is Airtable's own, which stops working after a couple of hours. So a wall is read
  from Airtable each time it is asked for, and no answer is kept.
- A row with no picture is shown to nobody. A row Shrug adds by hand, with a `Picture`, a `Wall`, a `Name`
  and Status `Approved`, is on that wall like any other.

Not done, for the walls:

- **No picture has been sent to Airtable for real.** A picture is put on its row by Airtable's
  upload-attachment call (`attach` in `api/_lib/airtable.ts`, which a member's own picture uses too). It is
  written to Airtable's description of that call and checked against a stand-in (`tests/wall.mjs`), never
  against Airtable itself.
- **Nobody is emailed when their photo is approved.** The email is written (`sendPhotoApproved`), and
  nothing sends it: Status is changed by hand in Airtable, and the store is not told.
- Nothing limits how often someone posts but the six that may wait, and someone on the list has no limit.
  Two posts or two flags at the same instant can each miss the other: Airtable cannot rule that out.
- Photo Booth's wall can be asked for by anyone, and each asking reads Airtable twice (Photos, and Members
  for the posters' pictures). A limit on how often is the firewall's to set, as for `api/text.ts`.
- All of Photos is read each time a wall is asked for. That is as the rest of the store reads Airtable, and
  will want narrowing (a view, or a filter) once there are many hundreds of pictures.

## Airtable

The base is **Shrug**. The store reads it afresh on every visit, so a change there is live at once. Two
tables are the exception, Blocked and Domains: Airtable answers five requests a second for the whole base, so
the server that has read one of them keeps it for half a minute (`lately` in `api/_lib/airtable.ts`), and a
change to either holds within half a minute. `AIRTABLE_KEEP_SECONDS` on the project says another length (0
keeps nothing). What has to be true now is never kept: the members and their points, a sign-in code, an
order, what is in stock.

- **Members**: one row each. `Points` is the balance. `Role` (Founder, LP, Investor) and `Funds`
  (Shrug 1 to Shrug 5) decide what they are shown. `Role` has one more choice, **Team**, for Shrug's own
  people: it opens the Dashboard's figures to them and to nobody else (see The events store). In every
  other way it is a Role like the others, and whoever has it is on the list. And one that is not a Role like the others, **Owner** (5 Dec): beside Team it
  makes one of the team an Owner (Who is asking, above); by itself it is nothing, and puts nobody on the list.
  Both of the first two of Shrug's team are Owners. **`Roles`** (8 Dec; several can be ticked: Admin, Key
  People, Shrug I, Shrug II, Shrug III, Shrug IV, LP Updates, SPVs, Shrug Family, Non Shrug) says
  which of Updates' documents they are shown, and nothing else: what of the site someone may open is still
  `Role`'s (Updates' documents, on the server, below). `Ship to` is where their orders are sent. Four columns
  are the app's own: `Phone` (the number they sign in with, written once they have proved it; clear it to
  make them prove one again), `Email confirmed` (when they last proved the email; clear it to make someone
  on the list confirm again), `Display name` and `Picture`. The store adds a row itself for someone who
  signs in or buys without one, and for someone at a listed domain (Domains, below): that one has the
  domain's `Role`, no `Funds`, the 200 points anyone begins with, and no `Tier`, which is the silver card.
- **Products**: one row for each thing in the store.
  - `Visible to` is who sees it. **Everyone** is every member. Otherwise a member sees it if they are
    in any group ticked: Founders, LPs and Investors go by `Role`; "Shrug 1 LPs" is anyone with
    Shrug 1 in `Funds`. With nothing ticked, nobody sees it. What a member may not see is never sent
    to their browser.
  - `Points` (the price: 10 to the dollar), `Floor` (the least paid in dollars) and `Postage` are the
    cost. `Status` is Available, Pre-order, On request or Hidden.
  - `MSRP` is what it costs someone who is not logged in, in dollars, where that is more than a member
    pays: a chair at 10,000 `Points` with an `MSRP` of 1200 is $1,200 to a visitor and $1,000 to a
    member, who is shown the $1,200 struck through over their price. A visitor is never sent the
    member's price, and pays the MSRP; a member pays theirs, and the `Floor` is theirs too (it is what
    points cannot take the price under). Left empty, a thing has one price for everyone; a chair with
    none is still priced only for someone logged in, and a visitor is asked to log in for it.
  - `Link` is for something Shrug shows and does not sell (a book it likes): the web address where it
    is bought, beginning `https://`. Its page then has "Go to Amazon" where its button would be (the
    plain white button, at Own's size: Dom, 2 Dec),
    and it has no price here and cannot be ordered here, whatever its `Points` say. `By` is who it is
    by, said under its name. Its `Description` is what its page says of it under that, set as a
    paragraph to read (Dom, 1 Dec: "use the short description of the book found on Amazon"): the store
    reads it as it reads every product's, so a line pasted into the row is on the page. (The demo's
    forty lines and each book's own page on Amazon, `amazon.com/dp/…`, are in `shared/loved.ts` and
    `src/demo.ts`: the row's `Link` and `Description` are where the real ones go.) Its photograph fills
    the tile on its page, about the book, with the cover whole: a photograph added for another such book
    needs the box round its cover in `LOVED_AT`, `src/pictures.ts`.
  - `Ships on` is for a Pre-order: the day it is sent, which the store says on its page, its receipt
    and beside the order. Left empty, the store says "Ships in 2–3 weeks".
  - `Edition of` and `Left` make a numbered edition ("Edition of 10 · 7 left", and each one sold is
    numbered 4/10). `Left` alone is how many are in stock (Settings calls it Quantity: Dom, 8 Dec, "Add
    Quantity"), and empty is no limit. A paid order counts it down by as many as its line had, once for its
    payment (`_lib/orders.ts`, `takeFromShelf`, which every way of paying comes to: the page once Apple Pay or the card has paid, `api/order.ts`; Stripe's webhook, `api/stripe.ts`; and points alone). Since 8 Dec
    a plain limit that comes to none does not make the product Sold out: it is made On Demand from then on
    (Dom, 8 Dec: "When the quantity hits 0, move the product to On Demand"), `Ships in` "2–3 weeks", `Left`
    emptied, and a Pre-order made Available; so more than are left can be bought, and those past the last
    are made. A numbered edition still stops at 0, Sold out: its numbers run out. `Limited supply` is only
    the label. (Of an art piece the store says none of this but Sold out: nothing of how many there
    are or are left.)
  - How a product stands, as Settings offers it (Dom, 8 Dec: "Available means now, On Demand means 2-3
    weeks"): **Available** is `Status` Available with `Ships in` empty; **On Demand** is `Status` Available
    with `Ships in` "2–3 weeks", which the store says where "Available now" would be ("Ships in 2–3 weeks";
    a chair's page, "Made to Order · 2–3 weeks"); and for art and books **Pre-order**. No new `Status` is
    used: the older site that reads the base reads Available as it always did. Hidden is Settings' Hide and
    Show. A chair of the sixteen more colours whose row has neither `Section` nor `Ships in` is read as On
    Demand, as the site always said they were made to order; once its row has a `Section`, its row says.
  - `Section`, for a chair (Dom, 8 Dec: "Break out products into Priority 8 and Secondary 16"): **Priority**
    (the colours WS opens on) or **Secondary** (the more, behind its grid). Empty, a colour is in the group
    the site was built with. WS shows each group in `Place` order, Priority first; Settings moves a chair
    between them and writes `Section` with the order. A chair of a colour the site was not built with, with a
    `Colour`, is a colour of its own in its group, drawn in that `Colour` and `Finish`.
  - An art piece sold two ways is two rows, one for each way, named for the piece with the way after
    it: "America Must Win, Acrylic" and "America Must Win, Museum" (a piece with no way after its
    name is the one on acrylic; Museum is the framed one, and a row still named "…, Framed Wood" or
    "…, Framed" is read as Museum). The store shows the piece once. Its page has a slider with a
    stop for each row, standing where the row's price falls on a scale of $0 to $500, and the last
    at the end whatever it costs (`shared/slide.ts`); each row has its own price, and an order is of
    the row that was bought. The photographs each stop shows are named on the piece's line in
    `src/pictures.ts` (`PIECES`): a stop shows its own and no other stop's, and one with none of its
    own shows the artwork alone, so that no picture of a piece is seen twice (Dom, 8 Dec). Catalog's
    slideshow (`src/Slideshow.tsx`) goes through every picture a piece has once each, and its button,
    "View", opens the piece's page on Acrylic. The line beside the button says the price and how it stands:
    "Available now", or for Museum "Ships in 2–3 weeks" (the demo's `shipsIn`; the live catalogue would
    need a text field, `Ships in`, on the Museum rows: it has none yet, so the live store says
    "Available now" of Museum until it does).
  - The .VIP Private Collection (`shared/collection.ts`): one piece, named there, is not sold. Its page
    has no slider and says ".VIP Private Collection" with **Request**, which asks only for an email and
    sends it to Shrug by the site's message function (`api/message.js`, closed until it is configured;
    in the demo nothing is sent). The live catalogue would need a `Collection` field on the piece's rows.
  - The twenty-nine pieces that came after the six are named in `shared/new-art.ts` (file → name: rename
    one there). Each is its artwork alone; in the demo each is sold as the six are, with no size said.
  - `Options` is a list to choose one from, separated by commas.
  - `Description` is the one line under its name.
  - `Picture` is shown in the store, and can hold several: the first is the one in the display. (The
    photographs kept with the pages are used, where a product has them: see above; unless `Use Airtable
    pictures` is ticked, below, when `Picture` is shown in their place.)
    `File` is a Document's PDF.
  - Three columns Settings uses, which are to be made in Airtable (7 Dec), each then named to the server by
    its id in `api/_lib/airtable.ts` (`F.product.usePictures`, `colour`, `finish`, which are empty until then):
    **`Use Airtable pictures`** (a checkbox, which Settings calls "Use Airtable images": ticked, the row's own
    `Picture` is what is shown, in its order, in place of the photographs kept with the pages, since 8 Dec;
    until then it led, ahead of them. Settings shows a product's images as the site shows them, and the first
    change made there to one that shows the site's own copies those into `Picture`, each by its address on the
    site, `SITE_URL` + `/vip/store/pictures/…`, named as its file is, ticks this, and then makes the change.
    The site draws a picture whose name is one of its own photographs' as that photograph, from the site, at
    its sizes. A chair keeps the landscape it is bought by and its 3D view whatever `Picture` has: its
    pictures are the ones WS shows beside it), **`Colour`** (one line of text, `#rrggbb`: a
    chair's paint) and **`Finish`** (a single select: matte, gloss, pearl, metallic, shift, holo, uv). Until
    each is made and named, the server reads it as empty and Settings neither shows nor writes it; a chair of
    one of the 24 colours the site was built with is drawn in that colour whatever they say.
  - For a Document, `Points` is what it costs to unlock.
  - For a Document: `Group` is the heading it is under in Updates (Funds, SPVs), and `Listed to everyone`
    shows it to every member, with Request for those it is not written for.
- **Orders**: written by the store. Set `Status` as you deal with one: Sent, Ready (for a reservation
  that can now be had), or Refunded. The .VIP page shows the member where each stands. `Code` is what was
  entered at checkout under "Enter code or referral email", as it stands in Codes: the code, or the
  email address that worked as one. `Referred by` is that address, where it was one: filter by it to see
  everything one person sent. Both are empty for an order placed with neither. What the code took off is
  not on the row (there is no column for it): `Paid` and `Points` are what the order came to with it. An
  order marked Needs review keeps what its payment said was entered, whether or not it is still in Codes.
- **Codes**: what can be entered at checkout under "Enter code or referral email". One row each: `Code`,
  `Percent off` (a number: 10 is 10%), `Active` and a `Note` of Shrug's own, which nobody else is shown.
  - **A code**: a row whose `Code` is the code (VIP10: letters, numbers, `-` and `_`, 2 to 32 of them),
    with its `Percent off`, ticked `Active`.
  - **An email that works as a code**: a row whose `Code` is the email address of whoever sends people,
    with its `Percent off`, ticked `Active`. Whoever enters that address at checkout has that share
    taken off. An email address that has no row is refused, as a code that has none is.
  - Either takes its share off the price before points: the points an order will take, its floor and
    what is left to pay are worked out against the reduced price, and postage is not reduced. Capitals
    do not matter. Nobody can enter their own email address. A code comes off what is bought and has a
    price: not a request, a reservation or a document unlocked with points.
  - To stop one, untick `Active` (or delete the row): it is refused from then on. A row with no
    `Percent off`, or 0, is as if it were not there. A payment begun with a code that has changed or
    gone by the time the money arrives is marked Needs review, as any payment that does not add up is.
  - When an order stands that was placed with someone's email, that person is emailed that it was used
    (see Emails), if their address has an account and they have not turned such emails off. Nothing is
    ever sent to an address that is only in Codes.
- **Domains**: email domains whose every address is on Shrug's list. One row each: `Domain` (ramp.com,
  with or without an @ before it), `Role` (Investor or Founder; left empty it is Investor), `Active`
  and a `Note` of Shrug's own. Since 8 Dec an Owner adds and changes them in Settings, in .VIP's pane (The
  whitelist's domains, on the server, below); a row changed here in Airtable is what Settings shows next.
  Since 9 Dec a row also keeps its **view of .VIP** (what its people are shown first; .VIP tailored to a
  whitelisted domain, below), in four columns that can be filled here as well as in Settings: `Company`
  (the name as it is written, "Founders Fund"; empty, it is read from the domain), `Brand colours` (hex
  codes on one line, `#000000, #ffffff`; six at most), `Keywords` (words and names with commas between
  them, `Peter Thiel, defence`) and `Shown first` (links to rows of Products, picked by hand; Airtable
  shows the other end of those links in Products as a column called Domains, which nothing reads).
  - **To list a domain**, add its row and tick `Active`. Someone who then logs in with an address at
    it, and has no row in Members, is sent six digits at that address, as anyone is, and is then asked
    for a phone number; that number's six digits make their row, with the domain's `Role` and no
    `Funds`, and they are welcomed by email. They log in with the number from then on.
  - Only the domain itself counts: with ramp.com listed, someone@ramp.com is on the list, and
    someone@mail.ramp.com and someone@notramp.com are not.
  - **A share off the member's price for a domain is in the table since 5 Dec, and is not read yet.** The
    rule has room for one (`ListedDomain.percent`: Who is asking, above), and the column is **`Percent off`**:
    a number with no decimals, read as a number of percent (10 is 10%), empty or 0 for none, exactly as
    `Percent off` is in Codes. Its field id is in `F.domain` in `api/_lib/airtable.ts` as `percent`; what is
    left is for `domainsNow` in `api/_lib/domains.ts` to read it as `promos.ts` reads a code's.
  - A domain cannot make anyone an LP or one of the team: give those on the person's own row in
    Members. To stop listing a domain, untick `Active`: whoever it has already listed keeps their row
    and their Role (take the Role off their row to take them off the list).
  - **An account made before its domain was listed** (or made by buying as a visitor, which does not
    prove an address) is put on the list the next time it proves its inbox: logging in by a code to its
    email, which is how an account with no number begins (a number then finishes it), and what "Email
    me a code" does for one that has a number. It keeps its points, number and name, and its card is no longer the standard
    one. Logging in by a text leaves it as it is. To list such a person at once, give their row a
    `Role` by hand.
- **Opens**: written by the store. Who opened or downloaded which update, and when.
- **Photos**: written by the store. One row for each picture posted to Photo Booth's wall or its Zoom wall
  (`Wall`), with who posted it (`Email`, `Member`), the name shown with it (`Name`), the `Picture`, when
  (`Posted`) and who has flagged it (`Flagged by`). Set `Status` to approve one or take one off: see The
  walls, above.
- **Sign-ins**: the store's own. The sign-in codes, kept only as marks that cannot be read back. (Since
  1 Dec a code is emailed to every address typed at Log In that has no number on file, so a row is written
  for each; a right code takes its row away, and one never used stays until that address asks again.)
- **Applications** is gone (removed on 5 Dec with Dom's yes; it was empty). Someone who signs in without
  being on the list is given a row in Members (see Who is asking). `Tier` needs the choice **Standard** for
  them (the store writes it, and Airtable adds a choice it has not seen).
- **Blocked** (5 Dec): the addresses and domains that may have no account. One row each: `Email or domain`,
  and for Shrug's own reading `Reason`, `Blocked by` and `When`. Only the first is read. Who is asking,
  above, says what being blocked means.
- **Added to Products on 5 Dec, for Settings.** Five of the columns are read (`productOf` in
  `api/_lib/catalogue.ts`): `VIP price`, the member's price in dollars, which is the price where a row has
  one (its `Points`, which said the same thing ten to the dollar, are then not read; a row with none goes by
  its `Points`); `Material`, `Size` and `Ships in`, said on a piece's page where its row has them; and
  `Collection`, the collection a piece is kept in. Three are kept for Settings and read by nothing yet:
  `Whitelisted price`, `Action` (Buy, Pre-order, Enquire, Request, Link), and `Pictures` (links, one to a
  line). `Section` is read since 8 Dec, for a chair: its group in WS, Priority or Secondary (above). So are `Percent off` on Members, and
  `Phone fingerprint` on Members, for when numbers are kept encrypted. Each column's description in Airtable
  says the same.
- **Products holds the demo's catalogue since 5 Dec**, so that the real store opens with what the demo
  shows: 144 rows, one for each thing the demo sells (the Library's two papers, which are files of the
  desk's, have none). `tools/catalogue.mjs` writes them from `src/demo.ts`: it talks to nothing, and prints
  each thing as a row would hold it, by the columns' ids, for whoever holds the base to put in. Given what is
  in the base already it says which rows to change in place, which to make, and which the base has that the
  demo has not: those are hidden (`Status`: Hidden), never removed. `tests/catalogue.mjs` reads every row
  back as the server would and holds it to the thing the demo has. Three sample rows from before were
  hidden so, and two rows that are updates and not things for sale were renamed Update 1 and Update 4. A
  row's pictures are found by its name, as the demo's are; a document's file is put on its row by hand, and
  none has been yet.

## The events store

What people do on the site is counted: a short, fixed list of events (`shared/events.ts`: a visit begun, an
app opened, a product looked at, checkout begun, an order placed, and so on). The desktop site records them
with one function (`src/os/track.ts`, in the desktop's folder) and, on the real site, posts them to
`api/event.ts` a few at a time. The server keeps them, and the Dashboard is where they are looked at.

They are **not in Airtable**. Dom chose on 2 Dec to keep them in a small Postgres through Vercel (Neon's), so
that this traffic, which may be a great deal, is never on the base the store depends on. With what the team
saves in Settings (the next section), it is all the store keeps anywhere else.

- **One table, `events`, a row to an event** (`api/_lib/events.ts`):

  | Column | What it is |
  | --- | --- |
  | `id` | A number of its own, counting up |
  | `at` | When it happened |
  | `event` | Which event: `visit`, `app_opened`, `order_placed` and the rest of the list |
  | `level` | The level of access it was done at: `visitor`, `member`, `whitelisted` or `lp` |
  | `layout` | `desktop` or `phone` |
  | `props` | The few things that event may say, as JSON: `{"app": "finder"}`, `{"kind": "book", "dollars": 40, "points": 0, "promo": "none"}` |

  It has one index, on `at`: every question the Dashboard asks is "what happened between then and now".
- **Nothing personal is kept.** A row is those columns and nothing else: no address, no name, no IP, no user
  agent, no cookie, nothing typed. There is no column for any of them, and nothing of a request is written
  but its events. A browser that asks not to be tracked (Do Not Track, the Global Privacy Control) is sent
  nothing to post, and anything that arrives from one is dropped.
- **The level** is the page's own word, held to what the session can vouch for: nobody without a session is
  kept as anything but a visitor.
- **A batch is kept in one statement**, and the table makes itself: the first batch that finds no table
  makes it, and is then kept. `api/_lib/events.sql` is the same statement, to read or to run by hand, and
  the tests hold the two alike.
- **With no `DATABASE_URL`** the server does what it did before there was a database: events are taken,
  checked and counted, and kept nowhere. Nothing fails.
- **A database that is down or slow never reaches the visitor.** It is waited for five seconds at most, what
  went wrong goes to the log, and the answer to the page is the same. The page does not look at the answer,
  and never sends an event twice.
- **Everything is kept**: nothing deletes an old event. A row is about 140 bytes with its indexes (245,000
  rows were 33 MB when it was tried), so a million events are about 140 MB. How long to keep them is Dom's
  to say, and has not been said. Deleting old ones would be one statement, such as
  `DELETE FROM events WHERE at < now() - interval '13 months'`, run by hand in Neon's SQL editor, or on a
  schedule (a Vercel cron and an endpoint for it to call, which is not built).

**The Dashboard's figures** (`api/dashboard.ts`) are what the desktop site's Dashboard shows on the real
site (`src/apps/Dashboard.tsx`; in the demo it shows the visitor's own browser's, and asks the server nothing).

- **For Shrug's team alone**: a member who is signed in and has the Role **Team** in Members (`onTeam` in
  `api/_lib/members.ts`). It is read from Airtable each time, so taking the Role away shuts it at once.
  Anyone else, signed in or not, is told the same thing, and it says nothing.
- **What it answers**: the figures for a range (today, 7 days or 30 days), in the days of whoever is looking
  (the page says which time zone it keeps; the server keeps UTC). Events come from Postgres. Money and
  orders come from Orders and never from an event: an order is a record, and an event only a note that one
  was seen. The members there are at each level come from Members (someone Shrug has listed who has never
  proved their address is not counted until they have; someone whose only Role is Team is counted among
  those on the list), and the photos waiting for approval from Photos.
- **One set of sums.** `shared/dashboard.ts` (`summarise`) is the whole of them, and both run it: the demo
  in the browser, over what that browser has kept, and the server, over everyone's. So the server reads the
  rows of the range and sums them in code, and counts nothing in SQL: a figure has one definition, and the
  checks that hold the demo's sums hold the real site's.
- **What that costs as events grow.** Each time the Dashboard is opened, or a range chosen, every event in
  the range is read, twenty thousand at a time (about two megabytes; Postgres took about 14ms over each
  when it was tried, with 245,000 rows). At a thousand events a day, thirty days are two readings. At ten
  thousand a day they are fifteen or so, and likely a second or two. Well before a hundred thousand a day
  the thirty-day view wants counting in SQL instead, or a row of totals kept for each day, and a test to
  hold those figures to `summarise`'s.
- **With no database, or one that is down**, it gives no figures and says so, and the Dashboard says they
  cannot be had: noughts would be taken for figures.
- **The team's own activity is counted** like anyone's, apart from opening the Dashboard itself. Whether to
  leave it out is Dom's to say. An event does not say who did it, so theirs could not be taken out
  afterwards: the page would have to stop recording while someone of the team is logged in.

`tests/event.mjs` and `tests/dashboard.mjs` hold all of this, with a stand-in where Postgres is
(`tests/database.mjs`) and one where Airtable is.

## Settings on the server

Settings is the team's own app on the desk (the desktop site's `src/apps/Settings.tsx`; the README at the
repository's root says what it is). Its first part is who sees each app, and on the real site what is saved
there is kept by this server, for everybody: `api/settings.ts`, by the rule in `shared/settings.ts`, which the
desk and the server both read, so that they cannot come to say different things. Nothing this door takes is
code, and the rules inside an app are not Settings' to change.

- **Who may.** Reading Settings is the team's: a member whose `Role` includes Team. Changing who sees an app
  is an Owner's (Who is asking, above). Each request is checked against the asker's row in Members as it is
  made; what the page was told earlier opens nothing.
- **`GET /api/settings`**, for the team, answers `{ sees, place, history, owner, kept }`. `sees` is what is set: an
  app's id, and who it is there for (`everyone`, `members`, `whitelisted`, `lps`, `team`, `nobody`; each
  takes in the ones after it, and the team is shown everything but what is for no one). An app that is as it
  comes, there for everyone, is not in it. `place` is where an app's icon is, for the apps that have been
  moved from where they come (below): `desk`, which is out, or `apps`, which is in the Apps folder. `history`
  is the changes of the newest 200 saves: the app, from what, to what, who by name, and when (a move is a line
  of its own, from one place to the other). `owner` is whether whoever asks may change who sees an app, and
  `kept` whether there is a database to keep a change in.
- **`POST /api/settings`** takes `{ changes: [{ app, from, to }] }`: each names one of the twenty-three apps
  Settings lists (`SETTABLE_APPS`) and either two choices that differ (who sees it: an Owner's to send) or two
  places that differ (where it is: any of the team's), and no app comes twice for the one kind. `from` is what
  the window showed when the change was made. It answers 200 with `ok: true` and what now stands, as `GET`
  does; or

  | Status | `error` | When |
  | --- | --- | --- |
  | 403 | `forbidden` | Whoever asks is not one of the team, or could not be shown to be. The same answer for a visitor, a member and someone blocked |
  | 403 | `owner` | One of the team who is not an Owner, sending anything but moves |
  | 400 | `changes` | What was sent is not a list of changes as above |
  | 409 | `changed` | A change was made from what no longer stands: somebody else saved first. Nothing is kept, and what stands is sent back with it |
  | 503 | `unkept` | There is no database |
  | 503 | `server` | The database could not be reached |

- **Where an app's icon is** (Dom, 7 Dec: "Separate apps in the left side section by Public Apps + Hidden
  Apps... Niv and team users should be able to drag/drop apps in and out of this folder at will"). Every app
  Settings lists is in one of two places: **out** (`desk`: in the Dock or on the desktop, which Settings
  calls Public Apps) or **in Apps** (`apps`: the folder in the desktop's corner, Hidden Apps). Seven come in
  Apps (`COME_IN_APPS`: QuickTime, Updates, Weather, Investor Portal, Case Studies, Notepad and Song) and the
  rest come out. Only the ones that have been moved are kept, in the same piece as who sees each app, under
  `place`, and with nothing moved the piece is as it was before there were places. It is any of the team's to
  change, an Editor's too, and saved by the same door with the same checks: a move made from where an app no
  longer is, is answered 409. `GET /api/store` carries `place` to every desk, whoever asks, when anything
  has been moved (and no such key when nothing has), read as `hidden` is, once in half a minute. It is the
  desktop's alone: the phone's Home Screen has its own apps.
- **Where it is kept**: in the Postgres the events are in, and not in Airtable (`api/_lib/content.ts`;
  `api/_lib/content.sql` is the same statements, to read or to run by hand, and the tests hold the two
  alike). Two tables, which make themselves the first time something is saved:

  | Table | What it is |
  | --- | --- |
  | `content` | What stands: a row to a `key` (today there is one, `apps`), its `value` as JSON, a `version` that goes up by one with each save, when it was saved (`at`) and who by (`saved_by`) |
  | `changes` | History: a row to each save, with the `key`, the `version` it made, what it `was` and what it `became`, when (`at`), who by name (`saved_by`) and their row in Members (`member`) |

  They are written for any key and its JSON, so that what Settings comes to hold next (copy, items) is kept
  the same way and has the same History. **No address is written to either**: a name, and the id of a row.
  The one exception is inside what a line of History about one of Airtable's rows `became` (below, History,
  on the server): where the change was to an address itself, what it wrote over is that address, kept so that
  it can be put back, and never sent to a browser or said in a line.
- **Two people saving at once cannot lose one another's change.** A save says which version it was made from,
  and is kept only if that is still the version: one statement compares, saves and writes History together
  (`SAVE` in `api/_lib/content.ts`). Whoever comes second is answered 409 with what stands; their window
  shows it, and keeps their own change in hand to be looked at and saved again.
- **What everybody else is told** is only what is not there for them. `GET /api/store` carries `hidden`: the
  ids of the apps that are not there for whoever asks, by their level (a visitor, a member, someone on the
  list, an LP; one of the team has only what is for no one). The desk leaves those out of its Dock, its
  desk, Apps and its menus, and turns their addresses away. Nobody but the team is told who an app is for.
- **It is how the site looks, and not a lock.** Every app's code is in the page, whoever loads it, so hiding
  an app keeps it out of sight and out of the desk's own ways in; it does not keep a secret. What someone
  must not have is still kept from them by the server that hands it out (an LP's updates, a member's price,
  the Dashboard's figures), under rules Settings cannot change.
- **How soon.** What is set is read from the database once in half a minute by each server that is running,
  so a save is what a new visitor is shown within half a minute; the Owner who saved is answered with it at
  once. Someone already on the page has it at their next load. A browser keeps the last list it was given
  (`shrug:hidden.v1`) and draws the desk from it at once when it comes back; on its very first visit the
  desk is drawn as it comes for the moment before the server answers.
- **With no database, or one that is down**, nothing is hidden beyond what was last read (with none ever
  read, every app is as it comes), the team's window says there is nowhere to keep a change, and a save is
  answered 503. Nothing else on the site is affected.

`tests/settings.mjs` holds all of this against stand-ins (`npm test` runs it with the rest).
`tests/postgres.mjs` runs the statements themselves against a real PostgreSQL, two saves at the same moment
among them: `node tests/postgres.mjs`, on a machine with a PostgreSQL of its own, 16 or later (it makes a
database, `shrug_content_test`, and drops it again, so it is not for the site's; and it is not part of
`npm test`, which talks to nothing). It has been run against PostgreSQL 16, and not against Neon; what has
been done against Neon is said under Not done yet. On the
desk's side, `tests/checks/settings-live.cjs` at the repository's root runs a live build of the desk against
a stand-in for these endpoints.

## What an app shows, on the server

The second part of Settings is the things an app shows: its questions, its videos, its companies (Dom, 6 Dec:
"Niv needs to be able to add/change/delete/re-arrange/and view by tomorrow, and have his changes impact the
actual website"). Each is a **list**, and a list has two halves. This half says what a thing in it is made
of: `shared/content.ts` (what a list and a field are, and the one rule that weighs a list, `checkItems`) and
`shared/lists/`, a file to an app. The desk has the other half (`src/content/`: what the list held as the
site was built, and how a saved one is drawn in its app; the README at the repository's root). The server
keeps the lists and hands them out: `api/content.ts`, `api/_lib/items.ts`. Nothing this door takes is code.

- **A list** (`Collection`) has an id (`notes.questions`), the app it belongs to, its fields, how many things
  it may hold (`most`) and how few may be shown (`least`). One that is `closed` cannot be added to: its
  things are made in code, and Settings sets what is said of them, their order and whether they are shown.
- **A field** is one of eight kinds: `text` (one line), `long` (paragraphs), `link`, `picture` and `file` (an
  address: `https://…`, or a path on the site; a picture or a file, which is a PDF, can also be uploaded from
  the window, and is then the address it is kept at: Uploads, on the server, below), `number`, `switch` and
  `choice`. It may have a most (`max`),
  a least (`min`), be `required`, have to be a link of one kind (`of`: a video on YouTube, an episode on
  Spotify), begin a new thing with something (`start`), or be `fixed`: said in the form and not set there.
- **A thing** (`Item`) has an `id` (small letters, digits and hyphens: the desk makes it from the thing's
  name, and it never changes), `shown`, and a value to each field. A thing that is not shown is kept and is
  the team's alone to see: it is how something is prepared, or put away without being lost.
- **Who may.** Reading the lists as the site shows them is anybody's. Everything else is the team's (a member
  whose `Role` includes Team), an Editor or an Owner alike: what an app shows is an Editor's to change, and
  only who sees an app is kept for an Owner (Settings on the server, above).
- **`GET /api/content`**, for anybody, answers `{ content }`: every list the team has saved, by its id, as
  the site shows it (the things that are shown, in their order). A list nobody has saved is not in it, and
  the site shows what it was built with. It is what every desk reads as it opens.
- **`GET /api/content?team=1`**, for the team, answers `{ content, versions, history, owner, kept }`: the
  same lists whole (with what is not shown), the version each is, and History: the newest 60 saves of any
  list, each with who made it by name, when, and what it changed in words ("Added …", "Changed …",
  "Removed …", "Re-arranged", "Hid …", "Showed …").
- **`GET /api/content?change=<a save's number>`**, for the team, answers `{ collection, items }`: what that
  list held before that save. Put Back in History asks for it, stages it as a change, and it is saved like
  any other.
- **`POST /api/content`**, for the team, takes `{ collection, from, items }`: one list, whole, as it is to
  stand, and the version it was made from (0 for a list nobody has saved). The first save of a list also
  carries `base`, what the site was built with, which only the desk knows: History says what the first save
  changed by it, and can put it back. It answers 200 with `ok: true` and what now stands, as `?team=1`
  does; or

  | Status | `error` | When |
  | --- | --- | --- |
  | 403 | `forbidden` | Whoever asks is not one of the team, or could not be shown to be. The same answer for a visitor, a member and someone blocked |
  | 400 | `collection` | There is no such list |
  | 400 | `items` | The list would not be kept: with it come `problem` (in words, as the window says it), and where it is one thing's, `item` and `field` |
  | 409 | `changed` | It was made from a version that no longer stands: somebody else saved first. Nothing is kept, and what stands is sent back with it |
  | 404 | `gone` | `?change=`: there is no such save |
  | 503 | `unkept` | There is no database |
  | 503 | `server` | The database could not be reached |

- **What is weighed** (`checkItems`, which the window runs too, so that it can say the same thing before
  anything is sent): the list is one this server knows; it holds no more than its `most`, and shows no fewer
  than its `least`; no id comes twice; every field is of its kind and within its limits, a link is an
  address (never `javascript:` or the like) and of its kind where it has one; and the whole is under 400,000
  characters. What a thing carries that is not one of its list's fields is left out. A closed list is not
  held closed here: the window offers no way to add to one, and a thing the desk does not know is not drawn.
- **Where it is kept**: in the two tables Settings already has (`content` and `changes`, above), a row to a
  list under the key `items:` and its id. Two people saving one list at once cannot lose one another's
  change, by the same statement; whoever comes second is answered 409, and their window keeps what they had
  in hand. **No address is written**: a name, and the id of a row.
- **How soon.** The lists are read from the database once in half a minute by each server that is running,
  so a save is what a new visitor is shown within about a minute; whoever saved is answered with it at once.
  Someone already on the page has it at their next load. A browser keeps the last lists it was given
  (`shrug:published.v1`) and draws them at once when it comes back; on its very first visit the site is
  drawn as built for the moment before the server answers.
- **Once a list is saved it is the whole list.** Something added to that app in code afterwards is not on
  the site until it is added in Settings too (or the list is put back to before its first save).
- **Everything in a saved list is public.** `GET /api/content` hands the shown things to anybody who asks,
  whatever app they are for and whoever that app is shown to. Mail's password is the page's own check and
  keeps nothing from someone who asks the server: an exchange that must stay private is not to be typed
  into Settings until the server checks the password itself.
- **With no database, or one that is down**, the site is as built or as last read, the team's window says
  there is nowhere to keep a change, and a save is answered 503.

The lists, as they stand:

| App | List | Things can be added | Fields |
| --- | --- | --- | --- |
| Notes | `notes.questions` | yes | Question, Answer |
| YouTube | `youtube.videos` | yes | YouTube link, Title, Channel |
| Messages | `messages.testimonials` | yes | Name, Role, Backed by Shrug, Backs Shrug, Co-investor, Quote |
| Portfolio | `finder.companies` | yes | Name, Vertical, Link, Line, What became of it |
| Portfolio | `finder.verticals` | no | Name |
| Case Studies | `terminal.studies` | yes | Name, Public, Link |
| Hall of Fame | `halloffame.posts` | by its link only (“+ Add Tweet…”, below) | Filed under (and, said only: Posted by, It begins; and the post itself, as `data`) |
| Song | `spotify.episodes` | yes | List, Spotify link, Title, Show, Date, Length, Cover |
| Song | `spotify.playlists` | yes | Spotify link, Name, Line, Cover |
| Weather | `weather.places` | yes | Name, Latitude, Longitude, Time zone, Forecast from |
| QuickTime | `quicktime.films` | yes | Name, Video, Poster, Length in seconds |
| Netflix | `netflix.titles` | yes (a name and a PDF) | Name, Made by, Line, PDF, Tile picture, Featured picture |
| Wallpapers | `wallpapers.pictures` | yes | Title, Section, Words on it, Picture, Small picture, Width, Height |
| Photo Booth | `photobooth.wall`, `photobooth.zoom` | yes | What it shows, Photo (or Screenshot), and on the wall the Name under it |
| ModRetro | `modretro.products` | yes | Name, Kind, Picture, Link, Description |
| Investors | `investors.new`, `investors.returning` | yes | Question, Line under it, Answered by, Choices, what it is called in what is sent to Shrug |
| Investors | `investors.intro`, `investors.first`, `investors.last`, `investors.done` | yes | The first page, first question, last question and last page, several of each, each for Everyone, Logged out, Logged in, Whitelisted or LPs (whoever opens it is shown the one most nearly theirs): the pages' Title, Words, Button; the questions' Question, Line under it, and for the first its two answers (which lead to the two lists above) and what it is called in what is sent to Shrug |
| Write | `write.essays` | yes | Title, Subtitle, By, Date, Body |
| Mail | `mail.exchanges` | yes | Subject, From, First line, and the rest of an exchange; its emails as one field |

Not lists, because they are kept somewhere else already: the stores' products, prices and stock (Airtable,
Products, which Settings edits there: The store's products, on the server, below), the updates and who each
is for (Airtable, Products), what visitors post to Photo Booth's walls (Airtable, Photos) and Notepad's pages
(Notion). A picture or a PDF is an address in every list: what is uploaded goes to the file store, and the list
keeps only where it is. An address the demo keeps in the browser (`data:`, `blob:`) is never taken here.

`tests/content.mjs` holds the door against stand-ins (`npm test` runs it with the rest): that every list is
soundly made, who is answered, twenty-three ways of not being a save (an upload kept in a browser among them), the first save and its `base`, two saves
at the same moment, Put Back, and that no address is ever written. `tests/postgres.mjs` runs the three
statements the lists added against a real PostgreSQL. On the desk's side, `tests/checks/settings-items.cjs`
works the window in the demo and `tests/checks/settings-items-live.cjs` a live build against a stand-in for
this door.

### Settings' importers, on the server

Two doors read something whole for the team to add to a list, so that it is not typed out (Dom, 7 Dec). Neither
keeps anything: what they answer is the team's draft in the window until it is saved through `/api/content`,
which weighs it again. Both are the team's alone (`api/_lib/team.ts`, as `api/content.ts` asks it: anyone else
is answered 403 `forbidden`, all alike) and are asked by GET with the link as `?url=`. A Notes PDF is the third
importer and has no door: it is read in the browser and nothing is uploaded.

- **`GET /api/tweet?url=<a post's link on x.com or twitter.com, or its number>`** ("a +add tweet button that
  lets the user link to the tweet"): `api/tweet.ts` reads that one post from X's public feed for embedded posts
  (`cdn.syndication.twimg.com`, the one `tools/modretro-tweets.mjs` reads: no account, no key; never a copy of X
  elsewhere), once, as `Mozilla/5.0 (compatible; site-build)`, and no two within a second, and answers
  `{ post }`, set out as the Hall of Fame sets out its posts (`shared/tweet.ts`, which the tool now reads too),
  its pictures and its video left on X at their https addresses. Or 400 `link` (not a post's link), 404 `gone`
  (private, taken down, or never there) or 502 `x` (X did not answer), each with `says`, in words for the sheet.
- **A post in a saved list** is a field of a kind of its own, `data` (`shared/content.ts`): JSON words the form does not show, weighed by
  the field's own `check` (`postIn`: only what a post has, its words and pictures within their sizes, every
  picture and video on `pbs.twimg.com` or `video.twimg.com` over https, links in its words to the web alone)
  and no more than 16,000 characters. Empty for the posts the site was built with. So the Hall of Fame's list is
  still one list, saved, in History and put back like the others; it may hold 200 posts, and all of it 400,000
  characters, which is a hundred or so posts added by their links (one is 600 to 1,500 characters) beside the
  ones it was built with.
- **`GET /api/notion?url=<a published Notion page's link>`** ("if it's not on iMessage it should be through a
  Notion page"): `api/notion.ts` reads the page as Notepad reads its pages (`api/_lib/notion-pages.js`,
  `pageRecords`) and answers `{ title, messages: [{ by, text, runs, post?, me? }], passed }`: the messages in
  the page's order, who said each and what (`runs`: the same, with its links), and how many blocks were not a
  message. Or 400 `link`, 404 `gone` (not published to the web), 502 `notion`. How a page is read is
  `shared/notion.ts`: a line "Name: message"; or a name alone on its line, in bold or as a heading, over the
  lines that person said; a post's link alone on a line is kept as a post; a divider ends whoever was speaking;
  "Shrug" or "Me" is Shrug's own. Up to 500 messages of 2,000 characters each.

`tests/importers.mjs` holds both doors against stand-ins, with five real posts as X's feed answered them on 7
Dec (`tests/fixtures/tweets`) and a Notion page made by hand (`tests/fixtures/notion`): who is answered, links
that are not one, the post set out exactly as the Hall of Fame's own were, a post gone and X down, fourteen ways
a post is not kept, and the page read as above. `tests/checks/settings-importers.cjs` works the window in the demo.

## Uploads, on the server

Settings can upload a picture or a PDF from the team member's computer into a field (Dom, 7 Dec: "or even a
direct upload from computer"; the desk's `src/os/upload.ts`). The file goes from the browser straight to the
site's file store, **Vercel Blob** (the public store `shrug-vip-uploads`, linked to the project), so that it
never passes through a function, which takes 4.5 MB at most. This server only says yes to it: `api/upload.ts`,
with what can be uploaded in `shared/uploads.ts`, which the desk reads too.

- **`POST /api/upload`**, for the team (an Editor or an Owner), takes what the store's own client sends,
  `{ type: 'blob.generate-client-token', payload: { pathname, clientPayload, multipart } }`, and answers
  `{ type, clientToken }`: leave to put that one file in the store, signed here with the store's token (the
  store is not asked anything). The leave says what the store is to take: at `pictures/<name>.jpg|png|webp|gif`
  only JPEG, PNG, WebP or GIF, up to 25 MB; at `files/<name>.pdf` only a PDF, up to 80 MB; a few random letters
  added to the name, nothing written over, cached for a year, and good for ten minutes. The desk says the
  file's type and size in `clientPayload` (`{"type":"image/jpeg","size":123}`), so that one that would be
  refused is refused in words before any of it is sent. The store is not told to call back.

  | Status | `error` | When |
  | --- | --- | --- |
  | 403 | `forbidden` | Whoever asks is not one of the team. The same answer as the team's other doors give |
  | 503 | `unset` | There is no file store (`BLOB_READ_WRITE_TOKEN` is not set). The window says "Uploads are not set up yet." |
  | 400 | `kind` | Not a picture at `pictures/…` or a PDF at `files/…`, or said to be some other type |
  | 400 | `large` | Said to be larger than its kind may be |
  | 400 | `asked` | Not a request for leave |
  | 503 | `server` | The leave could not be made |

- **What the field keeps** is the file's public address in the store, and Save keeps it as any address. A
  file taken out of a list is **not deleted** from the store, so that History's Put Back can put it back;
  everything uploaded is public to whoever has its address.
- `tests/upload.mjs` holds the door against a stand-in Airtable and a made-up token (`npm test`): who is
  answered, the two kinds and their sizes, twelve ways of being refused, and that nothing is asked of the
  store. What it cannot hold is the store itself taking a file: that is tried on the test site.

## The store's products, on the server

The third part of Settings is the four stores' products (Dom, 7 Dec: "WS — Obviously we need chair colours,
variations, descriptions, pricing, images, variations, etc. This should update the Airtable and visa-versa —
the two should be linked. Same with Own and Read and VIP."). They are rows of Airtable's Products, and stay
there: the door, `api/products.ts`, reads the rows and writes to them, and keeps nothing of its own. A change
made in Airtable is what Settings reads next; a change saved in Settings is in Airtable at once, and on the
site within the half minute the store's read is kept. What can be edited, and how each field is weighed, is
`shared/products.ts`; the desk's half is `src/apps/settings-products.tsx` and `src/os/products.ts`.

- **Which products.** WS: `Kind` Chair. Own: Art. Read: Book. .VIP: Art and Book (it shows Read's books and
  Own's art). A Document, or anything else, is not edited here.
- **Who may.** The team, as for the lists. What a thing costs (`VIP price`, `MSRP`, `Floor`, `Points`,
  `Postage`) is an Owner's to change; an Editor changes its words, options, pictures and status. `Visible to`
  is said in the form and set in Airtable. Anyone else is refused, each the same way.
- **`GET /api/products?app=workspace|store|books|myvip`** (or `?kind=Chair,Art`) answers `{ products, columns,
  owner }`: every row of those kinds, Hidden ones too, read now; each as `{ id, kind, visibleTo, pictures,
  fields }`, `pictures` being `{ id, url, small, name }` and `fields` the editable ones by name (`name`,
  `status`, `description`, `vipPrice`, `msrp`, `floor`, `points`, `postage`, `options` as a list, `material`,
  `size`, `shipsIn`, `shipsOn`, `editionOf`, `left`, `limited`, `link`, `by`, `collection`, `group`,
  `section`, `usePictures`, `colour`, `finish`). The form offers fewer (Dom, 8 Dec): name, how it stands
  (`status` with `shipsIn`), Quantity (`left`), description, the four prices, a chair's colour and finish, a
  book's by and link, and its images. `columns` says which of the last three Products has.
- **`POST /api/products`** takes one of: `{ op: 'update', id, fields, was }`; `{ op: 'create', kind, fields }`
  (Chair, Art or Book; it begins Hidden, unless given a status, and for Everyone); `{ op: 'hide' | 'show', id,
  was: { status } }`; `{ op: 'picture', id, file: { name, type, base64 } }` (JPEG, PNG or WebP, about 3.3 MB
  at most: the desk sends a JPEG of 2000 pixels at most); `{ op: 'pictures', id, keep, was }` (the ids of the
  pictures `Picture` keeps, in their order: the rest are let go of); `{ op: 'adopt', id, paths }` (the site's
  own photographs of it, by where each is on the site, `/vip/store/pictures/…`, copied into `Picture` in that
  order, by `SITE_URL` or the address asked at, and `Use Airtable pictures` ticked: once, as a 409 says where
  it is ticked already). It answers `{ ok, product }`, or 400 with
  `{ error, problem, field }`, 403 `{ error: 'owner', field }`, 404 `{ error: 'gone' }` or 503.
- **Their order.** `{ op: 'order', app, ids }` puts an app's products in an order: `ids` is every product the
  app's pane lists, each once. The stores list their products by `Place`, least first (`_lib/catalogue.ts`),
  so the places those rows hold already are given out again down the list, lowest first: every kind keeps its
  run of numbers among the others (Airtable sorted by `Place` still has the books together, then the art,
  then the chairs), and only the rows that moved are written, ten rows to a request (`_lib/airtable.ts`,
  `changeMany`). Where two rows hold one number, or a row holds none, each is given one more than the row
  before it. It answers `{ ok, products }` in the new order. A list that is not the app's whole list (a
  product was made or removed in Airtable meanwhile) is not written: 409 `{ error: 'changed', products }`, the
  list as it stands. An Editor may. With `fields: { [id]: { section, shipsIn } }` it writes those of the rows
  named with their places, and nothing else: a chair moved into the other group, its `Section`, and its `Ships
  in` where its row did not say how it stands. .VIP's pane holds art and books together, and an order made there gives
  out both kinds' places in one run, which keeps each kind in the order asked for.
- **Two at once.** `was` is what each changed field was when the change was made. The row is read again as it
  is saved, and where any of them is no longer so (somebody saved first, in Settings or in Airtable), nothing
  is written: 409 `{ error: 'changed', product }`, the row as it stands, which the form then shows.
- **Never deleted.** "Hide" sets `Status` to Hidden, which the store reads as not there; the row, and its
  orders, stay. Nothing in the door deletes a row.
- **Airtable's five a second.** A save is one read and one write (a picture: the read, the sending, and the
  row read back). Airtable's 429 is asked once more after a moment (`_lib/airtable.ts`, for every request).

`tests/products.mjs` holds the door against a stand-in (`npm test` runs it): who is answered, what an Editor
may not change, every field weighed, two at once, hidden and never deleted, new rows, pictures, their order,
the 429, and the three columns before and after they are made. `tests/checks/settings-products.cjs` works the pane in the
demo, where what is saved is kept in the browser over the demo's own products (`src/product-edits.ts`).

## Updates' documents, on the server

Updates' documents are added in Settings, in Updates' pane, with who sees each (Dom, 8 Dec: "there is an
uploader inside updates with the files + their visibility"; the desk's `src/apps/settings-documents.tsx` and
`src/os/documents.ts`). A document is what it always was, a row of Products whose `Kind` is Document: Settings
writes that row, and keeps nothing of its own. The door is `api/documents.ts`, with what a document is, and the
roles, in `shared/documents.ts`.

- **Roles.** Who sees a document is a set of roles ticked on it, kept in `Visible to`: Admin, Key People,
  Shrug I, Shrug II, Shrug III, Shrug IV, LP Updates, SPVs, Shrug Family, Non Shrug. (Dom's list had the fourth
  fund twice, as "Shrug IIII" and as "Shrug IV": "Shrug IIII and IV is one fund. It's called Shrug IV." The old
  name is still a choice in Airtable until it is deleted there; the server reads it as Shrug IV wherever it
  meets it, and never offers it: `roleNow` in `shared/documents.ts`.) A person holds
  roles in **Members → `Roles`** (several can be ticked), and is shown a document ticked for any role they
  hold, whatever their `Role` is. `Public` in `Visible to` is everyone, logged in or not. The groups from
  before roles still work, for the documents that have them: "Shrug 1 LPs" is an LP whose `Funds` has Shrug 1,
  and the form shows such a group as a switch of its own, "From before roles." The names offered are read from
  Airtable (the choices of Members → `Roles`), so a role added there is offered here within five minutes;
  where the token cannot read the base's schema (it needs `schema.bases:read`) the ten above are offered,
  and the answer says which (`rolesFrom`: `airtable` or `built`). A person's roles are the server's to know:
  they are not sent to that person's browser.
- **`GET /api/documents`**, for the team: `{ documents, roles, rolesFrom }`, every document, shown or hidden,
  in `Place` order, each with its name, group, the roles it is ticked for, its file's name and whether it is
  hidden.
- **`POST /api/documents`**, for the team (an Editor or an Owner):
  `{ op: 'create', url, filename, name? }` makes a document from a PDF already in the file store (below):
  named after its file unless given a name, filed under Funds, first in the list, and **shown to nobody until
  roles are ticked**.
  `{ op: 'update', id, name?, group?, visibleTo? }` changes one: `visibleTo` is the roles whole (a name that
  is not a role, `Public`, or a group the row already has is refused, `roles`).
  `{ op: 'file', id, url, filename }` replaces its PDF.
  `{ op: 'hide', id }` and `{ op: 'show', id }` set `Status` to Hidden and back to Available. Nothing here
  deletes a row: a document that is not wanted is hidden.
- **The PDF** goes from the browser to the file store as any upload does (`api/upload.ts`, at
  `documents/<name>.pdf`, up to 80 MB), and this door hands its address to Airtable, which fetches it into the
  row's `File`. Only an address in this store, under `documents/`, ending `.pdf`, is taken. Once Airtable has
  its own copy the store's is deleted, so the only copy is the one Airtable gives out to who may have it
  (`/api/file`); a copy Airtable has not fetched yet is left, and swept later (unreferenced for 15 minutes, or
  a day old).
- **The older site** that reads the same base shows a document whose `Visible to` holds only roles to
  nobody, as it knows none of them: nothing there breaks.
- `tests/documents.mjs` holds the door and the rule against a stand-in Airtable and a stand-in file store
  (`npm test`).

## The whitelist's domains, on the server

The whitelist's domains are added and changed in Settings, in .VIP's pane (Dom, 8 Dec: "This is where changes
to whitelisted domains/specific views should be made … This should link to Airtable"; the desk's
`src/apps/settings-domains.tsx` and `src/os/domains.ts`). They are the rows of Airtable's **Domains**, as
above, and stay so: the door, `api/domains.ts`, reads the rows and writes to them (`shared/domains.ts` says
what a domain is).

- **`GET /api/domains`**, for the team: `{ domains, owner }`, every row that has a domain, on or off, by name.
- **`POST /api/domains`**, for an **Owner** (an Editor reads the list and is told `owner`, 403):
  `{ op: 'add', domain, role?, note? }` makes a row, on, its people Investors unless said;
  `{ op: 'update', id, domain?, role?, active?, note? }` changes one. A domain is written as it follows the @
  (`@Ramp.com` is kept as `ramp.com`); one that is listed already, on or off, is refused (`taken`, with its
  row's id: it is switched on, not listed twice), and so is a mailbox anyone can have an address at
  (gmail.com and the like: `public`). Nothing here deletes a row: a domain that is not wanted is switched off.
- **An entry may be one whole address** (Dom, 9 Dec: "Change to Domain or Email … add functionality for
  specific email addresses"; `addressIn`, `listedIn` and `isAddressListed` in `shared/domains.ts`). It is kept
  in the same column, lower-cased (`Pat@Gmail.com` is kept as `pat@gmail.com`), and lists that address and
  nobody else at its domain; one address at a public mailbox is taken, since it lists one person. Where an
  address and its domain are both listed and on, the address's own row is the one it is placed by (`listingOf`
  in `shared/rules.ts`); with its own row switched off it goes by its domain's. The locked v2, which reads the
  same table with older code, compares an entry with an address's domain alone, so an address entry lists
  nobody there.
- A change is what an address is placed by within the half minute the list is kept (`_lib/domains.ts`,
  `domainsNow`). Switching a domain off lists nobody new by it; a row someone already has in Members is
  theirs, and is not changed. `Percent off` is not in the form: no price reads it yet.
- `tests/domains.mjs` holds the door against a stand-in Airtable (`npm test`).

### .VIP tailored to a whitelisted domain

Dom, 9 Dec: "Can you build the capability for specific views in the VIP app to work for the whitelisted
domains? Loosely there should be some logic to include chairs that match the brand colours, artwork that's
relevant to the team/members/company, and the same for books both ours and external." (And 8 Dec: "@anduril
addresses would see Anduril products first".)

- **The rule is one function**, `tailor(products, listed, view)` in `shared/views.ts`, asked by the server, by
  the demo and by Settings' preview alike. A view is `{ name, colours, words, picks }`. It answers
  `{ name, chairs, art, books }`, ids in order, or null where there is nothing to put first:
  - chairs: for each brand colour in its order, the chair nearest it (`colourGap`: distance in Oklab, with
    lightness counted for less than hue, so that a brand's black finds the near-black chair) where that is
    within `MATCH`, and the next nearest too where it is within `CLOSE`; four at most. A chair's colour is its
    colourway's (`shared/colors.ts`, where the eight first colours now live beside the sixteen more), or its
    row's `Colour` for one made in Settings.
  - art and books: those whose name, author (`By`) or description has the company's name or a keyword as
    words of their own ("art" is not in "start"), a name counting for most; eight of each at most. A piece
    sold two ways is one piece. The company's name is the view's, or the domain's own (`impliedName`:
    anduril.com is "Anduril"; one address at a public mailbox is no company).
  - what was picked by hand (`picks`) comes first within its kind, in the order picked.
- **`/api/domains`** carries it: a row is given with `view` where it has one, and `add` and `update` take
  `view: { name?, colours?, words?, picks? }` (an Owner's, as every change there is). Colours may be a list or
  one line; so may keywords. What is not a colour, a keyword over forty letters, a company over sixty, or a
  pick that is no row of Products is refused (`colours`, `words`, `company`, `picks`) and nothing is written.
  A part that is sent empty is taken off the row.
- **`/api/store`** says it: the answer has `view` (`{ name, chairs, art, books }`) where the address has one,
  worked out of the very products that answer carries, so a visitor's view never names what a visitor is not
  sent. A member's is by the address they are logged in with. A visitor's is by the address they gave .VIP,
  which the page sends in the header `X-Viewing-As` (it is not logging in, and proves nothing: it changes the
  order things are shown in, and the company's name, and nothing else; a member's header is not read). The
  view's own words and colours are never sent. The dataroom's locked answer is made before any of this. A
  whitelist that cannot be read leaves the store as it is.
- A view saved is what the store says within the half minute the list is kept.
- `tests/views.mjs` holds the rule, the door and the store's answer (`npm test`).

## The dataroom, on the server

The dataroom is this server with `DATAROOM=1` set, on the deployment that is the dataroom's and on no other
(`_lib/env.ts`, `_lib/dataroom.ts`; what its words mean is `shared/dataroom.ts`). Its list is Airtable's
**Dataroom**: a row a person, with `Email`, `Name`, `Access` (Invited, Requested or Off: a blank lets nobody
in), `Hidden apps`, `Folder`, `README`, `Files`, `Note`, `Invited`, `Invited by`, `Requested` and `Last seen`.

Where `DATAROOM=1`:

- **Nobody is answered anything until they are in.** `api/[name].ts` asks `mayAsk` before it hands a request
  on: `start`, `verify`, `store`, `signout`, `dataroom`, `event`, `emails` and `stripe` are open doors, and
  every other answers `401 { error: 'anon' }` to anyone not logged in and on the list. Whoever is logged in is
  asked again each time: their row is read from Airtable as they ask, so someone switched Off is out with
  their next request.
- **`POST /api/start`** emails six digits to an address whose `Access` is Invited, or to one of Shrug's team:
  never a text, and never the test site's way in without a code (`TEAM_NO_CODE` is not read here). The one
  exception is an address of the team's that `NO_CODE_FOR` names (What the real site needs): it is answered
  `step: 'in'` and logged in there and then, for the days the code's email cannot reach it. Any other
  address is sent nothing and answered `{ ok: true, step: 'requested' }`: it is put on the list as Requested,
  by its address alone (a row that is Off is asked for again; one that is Requested or Invited is left as it
  is; no more than 300 wait at once). Since 8 Dec, on Dom's word, this door says whether an address is invited
  to whoever types it, and a request's address is not proved.
- **`POST /api/verify`** logs in someone whose `Access` is Invited, or one of Shrug's team, and answers as it
  does anywhere, with `dataroom: { folder }` beside it. Someone switched off between their code and its
  return is answered `{ ok: true, step: 'requested' }` and is not let in.
- **`GET /api/store`** tells someone who is not in `{ status: 'visitor', locked: true }` and nothing else; to
  someone who is, their answer has `dataroom: { folder }`, and `hidden` is what is hidden at their level
  together with what is left off their own desk.
- **`GET /api/dataroom?file=<id>`** is a PDF of their own folder (`&view=1` to read it in the page): 401 to
  anyone not logged in, `no-file` (404) for one that is not theirs. The team reads another person's with
  `&as=<email>`.

For the team, on the dataroom and on the public site alike (Settings → Dataroom Access):

- **`GET /api/dataroom`**: `{ people, mail, url }`: everyone on the list, whether an invitation can be emailed
  from here, and where the dataroom is.
- **`POST /api/dataroom`**: `{ op: 'save', id?, email?, name?, access?, hidden?, folder?, readme? }` makes a
  person (by `email`) or changes one (by `id`), and answers `{ person }` (with `there: true` where the address
  was on the list already; `email` 400, `gone` 404, `there` 409, `access` 400);
  `{ op: 'file', id, url, filename }` adds a PDF that Settings has uploaded to their folder (`file` 400,
  `unset` 503, `full` 400 past twelve); `{ op: 'unfile', id, file }` takes one out;
  `{ op: 'invite', id }` emails them the invitation and answers `{ person, sent: true }` (`unset` 503 where no
  email can be sent, `mail` 502 where it could not be). Anyone else is told `forbidden` (403).
- Nothing deletes a row: someone who is not to come in is switched Off. Someone switched Off who asks again is
  Requested again, for the team to see.
- Logging in to the dataroom makes a row in Members as it does on the public site, so that their account is one.
- `tests/dataroom.mjs` holds the doors against a stand-in Airtable (`npm test`).

**To put it up**: a deployment of the same project, built with `VITE_ACCOUNT=live` and `VITE_DATAROOM=1`, with
`DATAROOM=1` and `SITE_URL` (its own address) set for it, and without `TEAM_NO_CODE`. Its address has to be one
of the project's own (Vercel: `vercel domains add <address> <project>`, then `vercel alias set <deployment>
<address>`): any other address of a deployment is behind Vercel's own log-in. The public site's
deployment is given `DATAROOM_URL`, so that an invitation sent from its Settings carries the dataroom's address.
The site's files themselves are public at any address, as any site's are: what is private is what the server
answers (what is published in Settings, every person's folder and its PDFs), and that is what is held back.

## History, on the server

Dom, 11 Dec: "I assume Niv is going to break/delete/edit things by accident without having backup - so can we
please make sure that we can revert accidental changes and that we're tracking change history accurately?"
What is set in Settings itself (who sees an app, the lists) was History's already, with every save. What
Settings changes in Airtable now is too: every change the four doors that write to Airtable make
(`api/products.ts`, `api/documents.ts`, `api/domains.ts`, `api/dataroom.ts`) is one line in History, with what
it wrote over, and can be put back from there (`api/history.ts`; the lines, `_lib/noted.ts` and
`shared/noted.ts`; files, `_lib/files.ts`).

- **A line** says what was done, in few words, with what it was and is where both are short ("“Shrug Book”:
  VIP price $40 → $45", "“ramp.com” switched off", "“Ivy Invited”: “Deck.pdf” removed"), in whose pane
  (`workspace`, `store`, `books`; `updates`; `myvip`; `dataroom`, listed as Dataroom Access), under the name of
  whoever did it, and when. Each door's answer carries it (`noted`), for the window to show at once. A change
  that wrote nothing (it was so already, or somebody else's came first) is no line; a change Airtable refused is
  no line; and a line the database would not take does not undo the change (it is logged). A product's lines
  are kept under `noted:products`, which the site as it was locked on 8 Dec reads; everything else is under
  `noted:rows`, which it does not.
- **What it wrote over** is kept with the line, on the server: each row it wrote, and the columns it wrote, as
  they were (a product, document or domain added: hidden, or switched off, as it would be had it not been
  added; a person added: Access Off). The window is told only that a line can be put back (`back: true`).
  **No line says an address whole**: a person with no name, and a whitelist entry that is one address, are
  said hidden (`j•••••@example.com`). What a line wrote over holds an address only where the address was
  itself the thing changed (an entry's address, a person's email), so that it can be put back.
- **Files are not lost.** Airtable lets go of an attachment a write does not name. So a picture or PDF taken
  off a row in Settings (a picture let go of, a PDF replaced, one taken out of a dataroom folder, Picture
  replaced by the site's photographs) is moved, in the same write, into the row's Removed files (Products
  and Dataroom each have one, made on 11 Dec), as a copy Airtable makes from its own address. Nothing on the
  site shows it; it is cleared by hand in Airtable. That Airtable copies a file from one of its own addresses
  is assumed, not yet seen on the real base: it is all in `_lib/files.ts`, to change in one place.
- **`POST /api/history { op: 'back', ids }`** puts back one line, or a run History shows as one (the same
  thing done again by the same person within ten minutes), in any order: each row as it was before the oldest
  of them, in the columns they wrote and no others, and each column of files as it was, out of Removed files
  (what it has now that it did not is moved there). It answers `{ ok, table, rows, noted }`. Putting back is a
  line too, "Put back: …", which can be put back in its turn. It is the team's; and what was an Owner's to
  change (a price, the whitelist) is an Owner's to put back (403 `{ error: 'owner' }`). A line with nothing
  to put back (one from before 11 Dec, a product made hidden), or one of whose rows has gone from Airtable,
  is 404 `{ error: 'gone' }`, and nothing is written. Lines of different panes or tables are not put back as
  one (400). It writes only what the doors write: a line that says it wrote any other column (it could only
  have been put in the database by hand) is refused whole (400). Where Airtable stops partway, what was
  written is a line of its own, and the answer is 503.
- **`GET /api/history?noted=<n>`** (and `apps=<n>`, `items=<n>` for Settings' own saves) pages back past the
  newest: the hundred before the one numbered n, and `more`. On the dataroom's deployment it is reached by
  the team as on the public site, and by nobody else.

`tests/history.mjs` holds all of it against stand-ins (`npm test`): every op of the four doors, its line and
its put-back, files to and from Removed files, runs, Owners, gone, a put-back put back, partway, paging, and
that no line says an address. Every stand-in for Airtable keeps an attachment column as Airtable does
(`tests/files.mjs`).

## What the real site needs

Set on the Vercel project (Settings → Environment Variables). None is kept in this repository.

| Name | What it is |
| --- | --- |
| `AIRTABLE_TOKEN` | A personal access token for the Shrug base, with `data.records:read` and `data.records:write` |
| `SESSION_SECRET` | Any long random string. Sessions are signed with it; changing it signs everyone out |
| `RESEND_API_KEY` | Resend, which sends every email: the sign-in code, and the ones under Emails below |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | Twilio, which texts a sign-in code: the account's SID and auth token |
| `TWILIO_VERIFY_SID` | The Verify service the texts go through (Twilio → Verify → Services): its SID begins `VA` |
| `MAIL_FROM` | Who the emails are from, at a domain verified in Resend: `Shrug VIP <vip@…>` |
| `SITE_URL` | Where the site is, for the links an email carries: `https://…`, with nothing after it. Left unset, the address Vercel has for the project is used |
| `STRIPE_SECRET_KEY` | Stripe, for the dollars |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe's key for the page (not a secret) |
| `STRIPE_WEBHOOK_SECRET` | From a Stripe webhook pointed at `/api/stripe` for `payment_intent.succeeded`, `checkout.session.completed` and `checkout.session.async_payment_succeeded` |
| `DATABASE_URL` | The Postgres the site's events and what Settings saves are kept in (see The events store, and Settings on the server). It is not typed in: Vercel sets it when Neon is added to the project. Left unset, events are kept nowhere, the Dashboard has no figures, and Settings has nowhere to keep a change, so every app is as it comes; nothing else is affected |
| `BLOB_READ_WRITE_TOKEN` | The file store Settings' uploads go to (Uploads, on the server). It is not typed in: Vercel sets it when the Blob store is linked to the project (Storage → the store → Projects). Left unset, an upload says "Uploads are not set up yet"; nothing else is affected |
| `AIRTABLE_KEEP_SECONDS` | Optional. How long the server keeps Blocked and Domains once read, in seconds. Left unset it is 30; 0 keeps nothing (see Airtable) |
| `DATAROOM` | **The dataroom's deployment only.** Set to `1`, the server is the dataroom's (The dataroom, on the server): nobody is answered until they have logged in, and only people on Airtable's Dataroom list whose Access is Invited, and Shrug's team, may |
| `DATAROOM_URL` | Where the dataroom is, `https://…` with nothing after it, for the link an invitation carries. On the dataroom's own deployment `SITE_URL` serves. Left unset on the public site, an invitation can be copied but says no address |
| `TEAM_NO_CODE` | **The test site only.** Set to `1`, an address that is one of Shrug's team (Members, Role has Team) is logged in by typing it, with no code (`api/start.ts`; Dom, 6 Dec: "This is a private site so don't worry about the verification step"). Everybody else is asked for their six digits as ever. It is never set on the project: it is given to the one deployment the test address points at. **It must be gone before the site is anyone else's to reach**: whoever can reach the site and knows a team address is that person, an Owner included |
| `NO_CODE_FOR` | **Temporary, and for the team only.** Whole addresses, with commas between them. One of them that is also one of Shrug's team is logged in by typing it, with no code, on whichever deployment has this set, the dataroom included (`api/start.ts`; Dom, 8 Dec, of one address: "Just allow [it] so that he can log in using that email (which he owns). He needs to test the product alongside me"). It is for the days before the sending domain is verified, when the mail service will send a code to nobody but its own account. An address it names that is not of the team is asked for six digits as ever. Like `TEAM_NO_CODE` it is given to a deployment and never set on the project, the addresses are never written in this repository, and **it must be gone as soon as the code's email arrives**: whoever can reach the site and types a named address is that person |

For Apple Pay, the site's domain has to be added in Stripe (Settings → Payment method domains).

**To switch it on**: set the keys above on the project, set `VITE_ACCOUNT=live` there too (it is read when
the site is built: the desk and the store's pages then talk to `/api` where the demo talks to itself), and
deploy. Until `AIRTABLE_TOKEN` is set the server answers nothing of use: `/api/store` and `/api/start` answer
`{"error":"server"}`, `/api/me` says nobody is signed in, and no outside service can be reached.
`SESSION_SECRET` has been set on the project since 5 Dec (made on the spot, kept as a secret, shown to
nobody); the others are the keys to Shrug's own accounts and are pasted in by whoever holds each.

**To make the database**, once, on the Vercel project that runs this server: `vercel integration add neon`
(Neon, from Vercel's Marketplace). That makes a database and sets `DATABASE_URL` on the project, and the
next deployment has it. Nothing else has to be done: the first
event to arrive makes the table (or run `api/_lib/events.sql` by hand first, which comes to the same).
Settings' two tables make themselves the same way, the first time an Owner saves (or run
`api/_lib/content.sql`). Then give whoever is to see the Dashboard and Settings the Role **Team** in Members,
and whoever is to change who sees an app **Owner** beside it (the first two of Shrug's team have both).

## A visitor buys

Someone not signed in can buy what is paid for with money (asking, reserving and anything that costs nothing
need an account, and the button is the way in instead). Their email is given where they pay (Stripe's page asks it; a wallet gives it: nothing is asked at checkout itself since 2 Dec); the
price is the price for someone who is not logged in (its `MSRP`, where its row has one: the payment is begun
at that and made into an order at that, whoever's address they pay with), with no points. A code or a
referral email comes off it as it does for a member. The payment makes their account (`api/pay.ts`,
`api/order.ts`):

- A standard account, from the email and the address they paid with, with the starting points. They are
  signed in to it, and the receipt says so and asks for a phone number, which is how they log in from then on.
- If that email already has an account, the order is that account's and **nobody is signed in**: paying with
  an address does not show it is theirs. The order goes where the payer said; the address on file is left.
- Only the browser that began a payment is answered when it is made into an order (a cookie says which
  payment is its own), and only an account the payment has just made is opened this way (no number, and this
  its only order). Stripe's own word arriving first makes the same account and order, once.
- An account made by a payment and left without a number is opened by a code to its email.

## In a window of the desktop

On Shrug's own site the store is the VIP Store window (`src/apps/Store.tsx`, in the desktop's folder): these
pages in a frame, served by the same site at `/vip/` (the desktop's build puts them there: `tools/store.mjs`).
The window draws the bar; here it is not drawn, the layout is sized to the window, Log In is the desk's
sheet, and moving about adds nothing to the browser's history (`src/desk.ts`). The .VIP window's frame shows the card's page only when the card on it is pressed: their card, at once, with no pack and no
code asked for. A visitor's prices are in dollars, in a window and out of one.

**A page of a store's, opened in a tab or a window of its own, lands on the desk** (Dom, 1 Dec). In a desk's
frame every link to a product, to the store's front and to .VIP carries the desk's own address for that
thing (`linkTo` in `src/room.ts`, `onDesk` in `src/desk.ts`): `/?open=artstore&at=art-2`, `/?open=books`,
`/?open=workspace&at=<chair>`, `/?open=vip&at=settings` for .VIP's page (which is behind the cog of My
VIP's window since that window became a store itself, 1 Dec), and `/?open=vip&at=card` for the card. A plain click is the
frame's own, as it always was (`ownTab` leaves a click with a modifier key, or with another button, to the
browser). So Command-click, "Open Link in New Tab" and "Copy Link Address" all give ShrugOS with that
store's window open on that very thing: the desk on a desktop, the phone's own app on a phone. And a store
page asked for by itself with a room named (`/vip/store/?k=art&p=art-2`, which is what a frame's address is)
sends whoever opened it on to the same place before anything is drawn (`src/main.tsx`). `/vip/` (the card)
and `/vip/store/` with no room (the store standing by itself, with its own bar) are as they were. The desk
is told what the frame is showing (`showing` in `src/App.tsx`, once the shelf has that product), so the
desk's own address names it too.

**How a window asks its pages to be dressed** (`Dress` in `src/desk.ts`): which face of Own's front to show
(Cinematic, Gallery or Catalog: `/?open=artstore&at=gallery`) and whether to be drawn light or dark. The
pages ask as they are drawn (`shrugDesk.dressOf`) and are told when it changes (`shrugStore.dress`). Light is
`html[data-look='light']` in `src/app.css`: the same variables given Apple's light values. Own asks for the
desk's appearance; any other window could, by passing `dress={{ look }}` to its frame.

## Emails

Every email goes through Resend (`api/_lib/mail.ts`). What each says is in `api/_lib/emails/write.ts`: a
function for each, which is told plain things (an order, a number of points, where the site is) and answers
with a subject, the HTML and the same in plain text. How they are all set out is in
`api/_lib/emails/layout.ts`: tables, with every style written on the thing it styles, as mail programs need;
Shrug's name as type, and no picture; black on white, and the store's own dark where the reader's mail is
dark. When each is sent, and to whom, is in `api/_lib/emails/send.ts`.

| Email | Subject | Sent |
| --- | --- | --- |
| The sign-in code | `123 456 is your Shrug VIP code` | By `api/start.ts`, as it always was |
| An order's receipt | `Chromatic is yours`, `Pre-ordered: …`, `Reserved: …`, `Requested: …`, `Unlocked: …`, `We have your payment for …` | When the order is placed (`place` in `api/_lib/orders.ts`), once for a payment. It says what the receipt on the page says. A visitor's says that their payment made them an account. A document that costs nothing, or that was only asked for, sends none |
| Welcome | `Welcome to Shrug.VIP` | When an account is made by signing in (`api/verify.ts`: as the number's six digits finish a first log-in), and the first time someone on the list gets in (the same moment, whether they came by their inbox or by their personal link): it opens differently for them. Someone at a listed domain is welcomed as someone on the list, when their account is made |
| Sent | `On its way: …` | **By nothing yet.** Orders → Status is set to Sent by hand, and the store is not told (`sendDispatched`) |
| Points given | `+250 points` | **By nothing yet.** Members → Points is raised by hand, and the store is not told (`sendPoints`, which emails the rise since `Notified points` and then notes it) |
| A referral used | `Someone you sent ordered at Shrug.VIP` | When an order stands that was placed with someone's email as its code (`place` in `api/_lib/orders.ts`, beside the receipt, once for a payment; `sendReferralUsed`). Only to an address that has an account, never to the buyer, and not for an order marked Needs review. It says nothing of who ordered or what, and nothing of a reward: none is given yet |
| A reservation ready | `Ready: …` | **By nothing yet** (Orders → Status becomes Ready; `sendReady`) |
| An update ready | `… is ready to read` | **By nothing yet** (`sendUpdate`) |
| Answers received | `We have your answers` | **By nothing yet** (Accredited Investors Only, whose answers go to the desktop's `api/message.js`; `sendAnswers`) |
| A photo approved | `Your photo is on the wall` | **By nothing yet.** Photos → Status is set to Approved by hand, and the store is not told (`sendPhotoApproved`) |

- **Nothing is sent until email is switched on**: `RESEND_API_KEY` and `MAIL_FROM` set, with the sender's
  domain verified in Resend. Until then an order is placed and an account is made exactly as before, and
  nothing is said of their emails. (The sign-in code is the one email the store cannot do without: with no
  key, asking for one fails, as it always has.)
- **An email never undoes what it is news of.** If Resend refuses one or does not answer, the order stands
  and the account is made; what went wrong is in the log, and the email is not tried again.
- **No emails** (Members) stops the ones that are not strictly about something the member did: points, the
  welcome, a referral used, a photo approved. Each of those has the way to stop them at its foot: a link made
  for the address it was sent to (`api/_lib/emails/stop.ts`), which brings up a page that asks, whose one
  button ticks the box (`api/emails.ts`), with nobody signed in. A mail program's own Unsubscribe does the
  same. A receipt, word that an order was sent, and the sign-in code are always sent.
- **To look at them:** `node tools/email-previews.mjs <a folder> --shots` writes every email with sample
  data (Riley Chen, example.com) as HTML and as plain text, with a page that lists them, and photographs
  each at a desktop's width and a phone's, light and dark. Nothing is sent. `npm test` holds their words.

## Not done yet

- **No text has been sent for real.** Signing in by text is built and checked against a stand-in for Twilio
  Verify; it needs a Twilio account and its three settings before a real number is texted. Until bots are
  kept off `api/text.ts` (a rate limit, or Vercel's BotID), anyone can have a code texted to any number at
  Shrug's cost: Verify's own Fraud Guard is the only guard. (Since 1 Dec a number is texted only for an
  address the asker has just proved by its inbox, which is some guard; but the same is now true of
  `api/start.ts` and email: it sends six digits to any address typed, where until 1 Dec it emailed only
  addresses it knew. One code to an address in 45 seconds is its only limit. A limit by network is the
  firewall's to set for both.)
- **The card page asks for no name or picture.** Its strip signs someone in as the desktop's Log In does (an
  email, six digits, and for a first log-in a number and its six digits), but does not then ask what they are
  called. They are asked on the desktop.
- **The faces** (`shared/faces.ts`) are emoji on a colored ground, as Contacts on a Mac offers them. Which
  set ships is Dom's to say; the list can be changed without touching anyone's row.

- **Payments have not been run against Stripe.** The code follows Stripe's documented flow and the
  server's side of it is tested against a stand-in, but no real or test payment has been made.
- **No email has been sent for real.** They are held to their words against a stand-in for Resend, whose
  sending domain is still to be verified. And six of them have nothing to send them yet: see Emails, above.
- **Points given** are shown in .VIP as one line: the balance and everything since spent, with the last
  `Reason`. Airtable keeps no record of each award or its date.
- **Investment history** in .VIP is the funds on a member's row (`Funds`): Airtable has no dates or
  amounts for them, so none are shown.
- The design's "Owned by" line on a product, and the address a one-off delivery is emailed to, are left out:
  both are open questions in `design/DESIGN.md`.
- Two people buying the last one at the same instant can both get it: Airtable cannot rule that out.
  A payment, though, is only ever made into one order.
- **The database is made, and has been tried by hand, not by a test.** It is Neon's, on the Vercel project,
  and `DATABASE_URL` is set there. On 7 Dec, on the test site (`shrug-vip-live.vercel.app`), one of the team
  saved a list (QuickTime's films), saw it reach a visitor, found it in History and put it back; did the
  same with who sees an app (Weather, to Team only and back); and opened the Dashboard, which showed the
  week's visits. Those four saves are in its History. Nothing else has been run against Neon: the automated
  checks all use stand-ins, and `tests/postgres.mjs` has only been run against a PostgreSQL 16 on the
  machine it was written on (two saves at the same moment among its cases, which nobody has tried on Neon).
- **Settings holds two things so far: who sees each app, and the lists above.** An app's other copy, the
  stores' products and prices, the list and who is blocked are still changed in Airtable or in the code.
- **What Settings saves of a list is public** (What an app shows, on the server): Mail's password is checked
  by the page alone. Until the server checks it, no exchange that must stay private belongs in Settings.
- **Settings uploads nothing**: a picture, a film or a cover is an address typed in.
- **The test site lets the team in with no code** (`TEAM_NO_CODE`, What the real site needs). It is to be
  taken out before launch.
- **The dataroom lets one named address of the team in with no code** (`NO_CODE_FOR`, What the real site
  needs), since 8 Dec, until the sending domain is verified and the code's email can reach it. It is to be
  taken out then.
- **Someone already on the page is not told of a save**: they have it at their next load. And a browser's
  very first visit draws the desk as it comes for the moment before the server answers (Settings on the
  server, How soon).
- **Anyone can post to `api/event.ts`**, as anyone can load the page, so a stranger can add to a count and
  to the table. A limit on how often it is asked is the firewall's to set before the counts are relied on.
- **An order is still noted by the page** that sees it placed (the event `order_placed`; the desktop site's
  `src/os/shop.ts`), and not by `api/order.ts`, which knows of one at first hand. The Dashboard's money and
  orders do not depend on it: they are read from Orders.
- **How long events are kept, and whether the team's own are counted**, are Dom's to say: see The events
  store for what each would take.
