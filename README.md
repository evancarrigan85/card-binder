# Card Binder

A Pokémon card collection binder for a young collector. Search for a card by name or by the number printed on it
(`58/102`), tap the one that matches, and it goes into the binder, shown nine to a page like a real binder.

- **My binder:** the cards, sorted and filtered by type, set, rarity or value.
- **Add cards:** search every card ever printed, with pictures.
- **Sets:** how much of each set you have, what's missing, what finishing it would cost, and a wishlist.
- **Value:** total value, top ten, value by rarity, type and set, value over time, US or Canadian dollars.
- **Rarity guide:** what every rarity symbol means, and how many of each rarity a set really has.

It is one file, `index.html`, with no build step. Card facts, pictures and TCGplayer market prices come from the free
[Pokémon TCG API](https://pokemontcg.io/). The collection is saved in the browser on that device only (`localStorage`);
**Value → Save a backup** downloads it as a file, and **Load a backup** brings it back.

## Run it

Open `index.html` in a browser, or serve the folder (`python3 -m http.server`) and open http://localhost:8000.
To host it, turn on GitHub Pages for this repository (Settings → Pages → deploy from the `main` branch).

## Check it

```
node test/check.cjs     # needs Playwright and the internet; prints "N passed, 0 failed"
```

It searches, adds cards, opens a card, a set, the value page and the rarity guide, on a desktop and a phone, and
fails on any script error or anything wider than the screen. The card API often answers with a server error and then
answers correctly a moment later, so the page retries each request.

Fan-made; not made by or connected to The Pokémon Company or Nintendo.
