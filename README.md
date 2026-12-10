# Card Binder

A Pokémon card collection binder for a young collector. Search for a card by name or by the number printed on it
(`58/102`), tap the one that matches, and it goes into the binder, shown nine to a page like a real binder.

- **My binder:** the cards, sorted and filtered by type, set, rarity or value.
- **Add cards:** take one photo of up to nine cards, check what it found, and add them all with one tap; or search every
  card ever printed, with pictures, and tap **＋ Add to collection**. Every add can be undone from the message that follows.
- **Sets:** how much of each set you have, what's missing, what finishing it would cost, and a wishlist.
- **Value:** total value, top ten, value by rarity, type and set, value over time, US or Canadian dollars.
- **Rarity guide:** what every rarity symbol means, and how many of each rarity a set really has.

It is one file, `index.html`, with no build step. Card facts and pictures come from the free
[Pokémon TCG API](https://pokemontcg.io/); prices are refreshed daily from the free [TCGdex](https://tcgdex.dev/) API
(TCGplayer market prices, and Cardmarket's 7- and 30-day averages for the price trend). The Pokémon TCG API is
deprecated (existing keys end 1 March 2027), so search should move to TCGdex before then — see
[`docs/DATA-SOURCES.md`](docs/DATA-SOURCES.md) for every source, free and paid, and what was tested. The collection is saved in the browser on that device only (`localStorage`);
**Value → Save a backup** downloads it as a file, and **Load a backup** brings it back.

## Adding cards by photo

The photo is made smaller in the browser (which also removes its location and other camera data), then sent to
**Claude**, Anthropic's AI, which reads the name, number and set code printed on each card. Each card is then looked up in
the card library by its number, set size and set code, and the name has to match. A card counts as found only when
the name, number, set size and set code all agree; one that agrees on less is only offered as a choice, never ticked.
Cards it is unsure of come up unticked; a card it could read only by name offers the likely ones to tap; nothing goes
into the binder until she taps **Add**. The photo is not kept.

Some cards are from sets the card library doesn't have yet (often promos: this year's McDonald's cards, printed
`M26`, are in neither database). Those are added **as printed** — name, number and set code, with no picture, price
or rarity — and every **Refresh prices** looks for them again, swapping in the real card once the library has it.

It needs a **Claude API key**, which a grown-up sets up once on each device: make one in the Claude Console
(platform.claude.com → API keys), give the workspace a **small monthly spending limit**, and paste it into **Add cards →
Photo reader settings**. The key is kept only in that browser, apart from the collection and its backups, and is sent only
to Anthropic. Anyone using that device could find it, which is why the spending limit matters. Reading one photo should
cost a few US cents (about 5,000 tokens of picture in, a short answer out, at Claude Opus 5.5's $4 / $20 per million) —
an estimate from the prices, not yet measured. Photos sent to the API are handled under Anthropic's commercial terms;
check its data retention before using it for anything private.

The browser loads the official Anthropic SDK from `vendor/` (see [`vendor/README.md`](vendor/README.md)).

## Run it

Open `index.html` in a browser, or serve the folder (`python3 -m http.server`) and open http://localhost:8000.
To host it, turn on GitHub Pages for this repository (Settings → Pages → deploy from the `main` branch).

## Check it

```
node test/check.cjs         # needs Playwright and the internet; prints "N passed, 0 failed"
node test/live-reader.cjs   # one request to the real Claude API with a made-up key: free, proves the connection
```

It searches, adds cards, opens a card, a set, the value page and the rarity guide, on a desktop and a phone, and
fails on any script error or anything wider than the screen. The photo checks do **not** call Claude: they answer
`api.anthropic.com` with a made-up reading of four cards, so they prove what the page sends (the size of the photo, no
location data, the request's settings) and what it does with an answer — matching, choices, adding, undo, a wrong key, a
refusal — but not how well the real model reads cards. `test/live-reader.cjs` covers the connection: it sends one photo from the
page to the real API with a made-up key, which Anthropic refuses before any model runs, and checks that the browser was
allowed to call it and that the page says the key isn't working. On a network that re-signs HTTPS, point `BROWSER_HOME`
at a folder whose `.pki/nssdb` trusts that network's certificate authority. The card API often answers with a server error and then
answers correctly a moment later, so the page retries each request.

Fan-made; not made by or connected to The Pokémon Company or Nintendo.
