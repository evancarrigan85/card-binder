# Card Binder

**Open it: https://evancarrigan85.github.io/card-binder/** (on a phone, add it to the home screen).

A Pokémon card collection binder for a young collector. Search for a card by name or by the number printed on it
(`58/102`), tap the one that matches, and it goes into the binder, shown nine to a page like a real binder.

- **My binder:** the cards, filed like a real binder: by set, oldest set first, each set its own section (its symbol,
  its name and how many of it she has) starting on a new row, and in each set by the number printed on the card. Or
  rarest first, in a section per rarity; or by value, name or the order she added them. Her choice is remembered.
- **A card up close:** tap any card for its picture, rarity, set, price and trend. The ✕ stays in the corner however far
  down she scrolls; on a phone the card comes up from the bottom with a **Close** bar, and tapping the dark strip above
  it, Esc, or the phone's Back (or swipe back) closes it too, without leaving the binder.
- **Add cards:** take one photo of up to nine cards, check what it found, and add them all with one tap; or search every
  card ever printed, with pictures, and tap **＋ Add to collection**. Every add can be undone from the message that follows.
- **Sets:** how much of each set you have, what's missing, what finishing it would cost, and a wishlist.
- **Value:** total value, top ten, value by rarity, type and set, value over time, US or Canadian dollars.
- **Rarity guide:** what every rarity symbol means, and how many of each rarity a set really has.

## Finding the right printing

- Search a name, a number, or both. For a direct TCGplayer catalogue lookup, use the uppercase code beside the number: `MEW 025/165` (English), `M2 084/080` (Japanese), or `BS 004/102` (multiple printings). Leave the set filter on Every set. This route works when TCGdex is down, provided the site's catalogue files are reachable.
- With multiple results, use **Compare artwork** and choose a tightly cropped, upright picture of one card. No key is needed. The browser compares colour and relative brightness against up to the first 30 results. It downloads candidate artwork, notifies you how many it could read, and never sends the comparison photo or automatically adds a result. This is a shortlist, not authentication. Glare, rotation, reprints and identical artwork can fool it. The separate multi-card photo reader below uses Claude.
- Check the printed number, language, stamps and finish. The price panel distinguishes market data from asking prices, flags older quotes and compares finishes. No listing price fills a missing market price. A matching Cardmarket estimate is marked ≈, with a fixed conversion to USD; CAD uses the rate set on the Value page. These are not graded appraisals. Extra copies in one binder entry share a finish.
- The [TCGplayer snapshot](tcgp/sets.json) is dated, not live. Opening a code result can obtain a newer [TCGdex](https://tcgdex.dev/) price for the same product and finish. For catalogue-only cards, a maintainer must refresh the snapshot as described below.

It is one file, `index.html`, with no build step. Card facts, pictures, set lists and prices come from the free, open
[TCGdex](https://tcgdex.dev/) API (TCGplayer market prices, and Cardmarket's 7- and 30-day averages for the price
trend), refreshed daily. For the cards TCGdex has no picture of yet — Trainer Galleries, the Shining Fates Shiny Vault,
the Galarian Gallery, some promos — the page uses the picture from the [Pokémon TCG API](https://pokemontcg.io/)'s
picture library where it has one, and says so on the card. For the cards TCGdex has no picture or price of at all
— sets it hasn't added yet, such as McDonald's 2026, and Japanese cards — they come from **TCGplayer's own list** (below).
Until December 2026 search and pictures came from the
Pokémon TCG API, which is deprecated (its keys end 1 March 2027); a collection saved then is moved to TCGdex's card ids
the next time the page opens. See [`docs/DATA-SOURCES.md`](docs/DATA-SOURCES.md) for every source, free and paid, and
what was tested. The collection is saved in the browser on that device only (`localStorage`);
**Value → Save a backup** downloads it, with any pictures she added, as a file, and **Load a backup** brings it back.
A browser may clear what a site saved when it is short of room, and Safari clears it once a site hasn't been opened for
a week or more of browsing, so: once she has saved a card (never just on opening the page, as some browsers ask her
first) the page asks the browser to keep it (`navigator.storage.persist()`), the Value page says when the last backup
was and how many cards have been added since, and the binder asks for a backup once she has five cards and none is
saved, or five more than the last one and it is a week old.

## Adding cards by photo

The photo is made smaller in the browser (which also removes its location and other camera data), then sent to
**Claude**, Anthropic's AI, which reads the name, number and set code printed on each card. Each card is then looked up in
the card library by its number, set size and set code, and the name has to match. A card counts as found only when
the name, number, set size and set code all agree; one that agrees on less is only offered as a choice, never ticked,
and a set whose own printed code is more than one letter away from the one read is not offered at all (a 2026
McDonald's Eevee, `M26`, is not the 2024 one, `MCD24`, though both are 13/15).
Cards it is unsure of come up unticked; a card it could read only by name offers the likely ones to tap; nothing goes
into the binder until she taps **Add**.

**A picture from the photo.** Claude also marks where each card lies in the photo and which way up it is. A card the
library has no picture of (one added as printed, or a McDonald's card the library lists without one) gets that part of
the photo, turned upright and cut to a card's shape, as its picture. It shows in the list to check, with **Fix picture**
(the picture cutter, already framed on the card) and **No picture**, and is saved when she taps **Add**; a card already
in the binder that still has no picture gets it straight away. To read the places right, the photo goes to Claude at the
size it reads without shrinking it again, and the request says that size. Only the cut is kept, on the device; the photo
itself is held in memory while the list is open and is gone once the cards are added or the list is cleared.

**Japanese cards.** The reader also says which language a card is printed in. A Japanese card is looked up in TCGdex's
Japanese library (`/v2/ja`), whose set ids are the codes printed on the cards (`M2`, `SV2a`): the set by its code
(a regulation letter read with it is let go), then the card by its number, and as in English it counts as found only
when its name and set size agree too. Without a code (the oldest Japanese cards) it is found by its name and number.
It goes into its real Japanese set — a ジュゴン `M2 084/080 AR` is in インフェルノX, 80 numbered cards plus 36 secret,
not an English set — with the library's rarity and its Pokémon's English name (the name most English cards with the
same Pokédex number carry: Dewgong). Its picture and US-dollar price come from TCGplayer's list (below); the library
itself prices Japanese cards in euros only, so a card TCGplayer has no price for shows one estimated from Cardmarket. Its
set page is the whole Japanese set, every card with its English name and picture, counted by rarity. Japanese sets are shown as
"(Japanese)"; with the photo reader's key, a Japanese set she has cards from is looked up on the web once, for its name
in English letters and its story. The Japanese library has no pictures of the newest sets yet, so those cards take
TCGplayer's; one TCGplayer doesn't list either takes her own picture, cut from the photo. A Japanese card added as printed before the page knew Japanese cards is looked for
there once when the page opens, and moved into its set. Ids from the Japanese library start `ja-` (`ja-M2-084`), so
they never meet an English card's.

Some cards are from sets the card library doesn't have yet (often promos: this year's McDonald's cards, printed
`M26`, are in neither database). Those are added **as printed** — name, number and set code, with no picture or price
— and every **Refresh prices** looks for them again, swapping in the real card once the library has it. Their rarity
and type come from what is printed on them: the reader reads the symbol after the number (● ◆ ★ and the rest, or none,
as on McDonald's cards) and the type symbol, and on the card she can pick them herself; until then they are filed as
"not known yet", never guessed.

**Rarity, checked.** Each card's rarity is the library's, in plain spelling, and the checks fail if the library uses a
rarity the guide doesn't explain. About 590 of its cards — McDonald's sets, trainer kits, starter decks — are listed
with no rarity, because nothing is printed after their number; they are filed as promos with **No rarity symbol**
(until December 2026 they counted as Rares by mistake). A rarity name the library starts using later is filed by its
words, and one with no clue in it is "not known yet".

**About each set.** Every set page says what the set is, from the card library's own facts: its series and the years
the series ran, when it came out and how long ago, how to spot its cards (its symbol, and from Scarlet & Violet on the
letters printed on the card), how many secret cards it has, and its three most valuable cards right now. With the photo
reader's key, **Tell me more about this set** asks Claude to read up on it on the web (web search and web fetch, at most
five searches): what it is themed around and what collectors look for in it. A set the library doesn't have — this
year's McDonald's cards — is looked up by itself the first time cards from it are added from a photo, or its page is
opened: its real name, when and how it came out, and every card in it, each with **＋ I have it** to add it as printed.
Claude answers through a tool with a fixed shape; the page shows only sources whose address came back from its own
searches and fetches, says the answer was found on the web by an AI and can be wrong, and keeps it with the collection
(and its backups), so a set is looked up once. TCGdex's flag for whether a set is still legal in tournaments is out of
date (it lists brand-new sets as not legal), so the page doesn't use it.

**Her own pictures.** A card in the binder or wishlist that has no picture — added as printed, or one the library has
no picture of — can show her own, cut from the photo she added it with (above) or by hand: **Add a picture** on the card opens the camera or her photos, and she moves and zooms
the photo under a card-shaped frame (drag, pinch, the zoom slider, or **Turn** for a sideways photo). What is inside
the frame is kept as a 360 × 503 JPEG, which drops the photo's location data. Pictures are saved in that browser only,
under their own key (`cardbinder.pics`) so the collection itself stays small, and go into backups with it. The
library's picture always wins: once it has one, hers is no longer shown, and it is cleared the next time the page opens
after the card leaves the binder and wishlist.

It needs a **Claude API key**, which a grown-up sets up once on each device: make one in the Claude Console
(platform.claude.com → API keys), give the workspace a **small monthly spending limit**, and paste it into **Add cards →
Photo reader settings**. The key is kept only in that browser, apart from the collection and its backups, and is sent only
to Anthropic. Anyone using that device could find it, which is why the spending limit matters. Reading one photo should
cost a few US cents (about 5,000 tokens of picture in, a short answer out, at Claude Opus 5.5's $4 / $20 per million) —
an estimate from the prices, not yet measured. Photos sent to the API are handled under Anthropic's commercial terms;
check its data retention before using it for anything private.

The browser loads the official Anthropic SDK from `vendor/` (see [`vendor/README.md`](vendor/README.md)).

**TCGplayer's own list.** The card shop TCGplayer lists every Pokémon set it sells, English and Japanese, with each
card's number, picture and market price. [tcgcsv.com](https://tcgcsv.com/) republishes that list every day, free and
with no key, but a page on another site can't read it (it sends no CORS header), so `tools/tcgplayer.mjs` copies the
part the page needs into `tcgp/` beside it: `tcgp/sets.json` (every set: its code, name, date and number of cards, and
the day the copy was made) and one small file per set (about 6 MB in all, 619 sets, 56,515 cards). Automatic fallback
checks for missing artwork or finish quotes and requires that the set code, number, set size where available and, where both
are in English letters, its name all agree (a Japanese card's English name is its Pokémon's), **and only one set can
be it**. TCGplayer gives one code to several sets — 19 sets of promos, jumbo cards and deck cards are all `PR`, `BST` is
both Battle Styles and EX Battle Stadium, Japanese twin sets share theirs — and the same number, size and name can be in
two of them (a Slowking 021/122 is), so a card that fits two gets no picture or price rather than a guess, unless it was
found in one of them before. Within a set, automatic matching prefers a known product ID or a unique exact name
rather than assigning the first special printing. Direct code searches show alternatives for manual choice. The library's code for
McDonald's sets (`MCD24`) is TCGplayer's `M24`. With it:

- a card added as printed (its set isn't in the library yet) gets TCGplayer's picture and price, and keeps its
  reading, so **Refresh prices** still swaps in the library's card once the library has the set;
- the page of such a set shows every card TCGplayer lists in it, hers among them, with **Have** and **Missing** and
  what finishing it would cost, and **＋ Add to collection** adds a missing one the same way;
- Japanese cards get pictures and US-dollar prices, and so does a library card with neither (the McDonald's 2023 and
  2024 sets);
- a library card with a TCGplayer price but no picture (the Mega Evolution promos) shows TCGplayer's picture, by the
  product number the library gives.

Pictures are TCGplayer's own (`tcgplayer-cdn.tcgplayer.com`, which any page may show); the card view says when a
picture or price is TCGplayer's, and from which day. A "cheapest for sale" or middle asking price more than ten times
what the card sells for is a seller's placeholder (a $1,400 Vaporeon Star listed at $99,999.99) and is left out.

The copy is refreshed by hand: `npm run refresh` (or `node tools/tcgplayer.mjs`; Node 18 or later, and behind a proxy
`NODE_USE_ENV_PROXY=1`), then commit `tcgp/`. Her cards take the new prices the next time the page opens. The new copy
is made in `tcgp.new/` and checked by `tools/tcgp-check.mjs` before it takes the old one's place: every file reads,
every row has its shape, no product is listed twice, every price is a sum of money, the cards this page is known to need
are there as they should be (her Dewgong, the McDonald's 2026 and 2024 cards, a Mega promo, Base Set Charizard), and no
set has vanished or lost cards since the last copy. If anything is wrong the old copy stays and the tool says what; a
set TCGplayer really took down passes with `npm run refresh -- --allow-drops` once it has been looked at.

## Run it

Serve the folder (`python3 -m http.server`) and open http://localhost:8000. (Opened straight from the disk,
`index.html` works too, but without TCGplayer's list: a browser won't let a page read files beside it that way.)
It is hosted by GitHub Pages from the `main` branch, so a push to `main` is live a minute or two later. The site holds
no one's collection, key or photos: those stay in the browser of the device that uses it.

## Check it

After installing the dependencies and Chromium, `node test/printing.cjs` runs isolated phone and desktop tests without a network connection.

Once on a computer: `npm install && npx playwright install chromium` (the checks' one dependency, Playwright, is pinned
in `package.json` and `package-lock.json`; the page itself has none to install). Then:

```
npm test                    # node test/check.cjs: needs the internet; prints "N passed, 0 failed"
npm run check-copy          # only the copy of TCGplayer's list, in a second, no browser or internet
SITE=https://evancarrigan85.github.io/card-binder/ node test/check.cjs   # the same checks against the live site
node test/live-reader.cjs   # one request to the real Claude API with a made-up key: free, proves the connection
```

Before any browser starts, it checks what the page is built on: the copy of TCGplayer's list (as above, and that a copy
with a set gone, a needed card changed, a product listed twice or a price written as words is refused), that the
Playwright running the checks is the one `package.json` names, and that the photo reader's library in `vendor/` is the
file whose SHA-256 `vendor/README.md` gives. Then it searches, adds cards, opens a card, a set, the value page and the rarity guide, on a desktop and a phone, and
fails on any script error or anything wider than the screen. It also loads a collection saved with the old library's
ids and checks that it moves over whole, and a Japanese card saved as printed, which must move into its real Japanese
set with its rarity, English name, and TCGplayer's picture and price, its set page with a picture for every card; her
McDonald's 2026 cards and 2024 Umbreon must get TCGplayer's pictures and prices, the 2026 set's page all 15 cards, and
a Mega Evolution promo TCGplayer's picture; the Japanese matching (by code, with a regulation letter, by name, a name
that doesn't match, a code the library doesn't know) is checked against the live Japanese library. The photo checks run without TCGplayer's list (as for a set too new to be on it), and do **not** call Claude: they answer
`api.anthropic.com` with a made-up reading of six cards, with where each lies in a drawn test photo, so they prove what
the page sends (the size of the photo, no location data, the request's settings) and what it does with an answer —
matching, choices, adding, undo, the picture cut for a card without one (the whole card, stood upright), fixing it, a
wrong key, a refusal — but not how well the real model reads cards or marks where they are. `test/live-reader.cjs` covers the connection: it sends one photo from the
page to the real API with a made-up key, which Anthropic refuses before any model runs, and checks that the browser was
allowed to call it and that the page says the key isn't working. On a network that re-signs HTTPS, point `BROWSER_HOME`
at a folder whose `.pki/nssdb` trusts that network's certificate authority. A request to the card library that fails or gets a server error is
tried again a few times before the page says so.

The checks talk to the real card library, on purpose: they catch the library changing under the page (a new rarity, a
set added), which a recorded copy wouldn't. So a check can also fail because the library is down or slow; run it again
before looking for a fault in the page. The photo reader's wrong-key and refusal steps count a timeout as a failed
check, with a picture of the page in `test/shots/FAIL-*.png`, and the checks carry on; any other step that waits in vain
still stops the run. (The refusal step timing out now and then, on 10 December 2026, was a real fault, not chance: a
redraw while a photo was being chosen threw the chooser away, and the photo with it. The choosers now live outside what
is redrawn, and the check redraws the page on purpose between opening the chooser and choosing.)

Fan-made; not made by or connected to The Pokémon Company or Nintendo.
