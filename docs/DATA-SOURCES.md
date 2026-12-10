# Where Pokémon card data and prices come from

Checked 10 December 2026. **Tested** means this project called it and read the answer. **Reported** means it comes from
the service's own pages or third-party comparisons found by web search, and has not been tried here.

## What Card Binder uses

| Source | What it gives | Cost | Status |
|---|---|---|---|
| [Pokémon TCG API](https://pokemontcg.io/) (`api.pokemontcg.io/v2`) | Every English card: name, set, number, rarity, types, artist, pictures; TCGplayer prices per version (normal, holo, reverse holo, 1st Edition); a Cardmarket trend price | Free, works without a key | **Tested.** About half of all requests fail with a 500/502 and succeed on retry, so the app retries. TCGplayer prices were dated 15 Oct 2026, nearly two months old. **Reported:** deprecated; new sign-ups closed; existing keys work until **1 March 2027**; [Scrydex](https://scrydex.com/faq) is the named successor. Whether key-less access survives that date is not stated. |
| [TCGdex](https://tcgdex.dev/) (`api.tcgdex.net/v2/en`) | The same cards (14 languages reported), pictures, and per card: TCGplayer USD prices per version (low, mid, market, direct low) and Cardmarket EUR prices (average, low, trend, 1-, 7- and 30-day averages, with reverse holo kept separately) | Free, no key, open source ([cards-database](https://github.com/tcgdex/cards-database)) | **Tested.** Fast, sends CORS headers so a web page can call it, prices dated 9 Dec 2026 (updated daily). Its server takes TCGplayer prices from [tcgcsv.com](https://tcgcsv.com/), a public daily copy of TCGplayer's prices. Card ids differ from pokemontcg.io (`sv06-038` vs `sv6-38`); the app matches set by name and card by number, and uses a price only when the names agree. Its FAQ warns that a few cards share a price because of id-matching errors. |

**Gap found with a real photo (10 Dec 2026):** five of seven cards were from a 15-card set printed `M26` (© 2026,
with the look of McDonald's Happy Meal promos), and **neither source has it**: pokemontcg.io's newest McDonald's set
is 2022 (`mcd22`), TCGdex's is 2024 (`2024sv`, printed `MCD24`). Promo and special-product sets lag behind the main
sets, which both had up to Delta Reign (6 Nov 2026). The app adds such a card as printed — name, number, set code,
no picture, price or rarity — and **Refresh prices** looks for it again each time, swapping in the real card once a
library has it. TCGdex does list the 2023 and 2024 McDonald's sets that pokemontcg.io lacks, but only by name and
number: its 2024 Eevee (`2024sv-13`) has no picture, no price and rarity "None". So a TCGdex fallback would add little
for these cards today, and was not built.

**Plan:** before March 2027, move search, pictures and set lists to TCGdex as well, so the app has no source that
might close. Scrydex is the paid alternative if TCGdex ever falls short.

## Paid price APIs (reported, not tried)

These add **graded** prices (PSA, BGS, CGC), eBay sold prices and long price history. That matters for an adult
reselling slabs; it does not matter for a young collector's binder. Every figure below is reported and should be
re-checked on the provider's own pricing page before paying.

| Service | Reported coverage | Reported cost |
|---|---|---|
| [Scrydex](https://scrydex.com/faq) | Official successor to pokemontcg.io; keeps the old card ids; raw and graded prices, history, population | No free plan; from about US$29/month |
| [Pokémon Price Tracker](https://www.pokemonpricetracker.com/pokemon-card-pricing-api) | TCGplayer, eBay, Cardmarket (beta), graded prices and history, PSA population | Free tier for personal use |
| [PokeTrace](https://poketrace.com/developers) | TCGplayer, eBay, Cardmarket, PSA/BGS/CGC tiers | Paid tiers |
| [TCG API](https://tcgapi.dev/) | TCGplayer, Cardmarket, eBay sold (raw and graded) | Detail and history on higher tiers |
| [PokéWallet](https://pokewallet.io/) | TCGplayer and Cardmarket, daily | Plans |
| [pokemon-api.com](https://www.pokemon-api.com/) | TCGplayer, Cardmarket, graded valuations | Free tier about 100 calls/day |

No official PriceCharting API turned up; PriceCharting's graded prices reach developers through scrapers or
bundling services. PSA's public API looks up a certificate number but, as reported, does not include population
counts.

## Places collectors check by hand

Respected in the hobby; listed from general knowledge, not checked in this session.

- **What it actually sold for:** [TCGplayer](https://www.tcgplayer.com/) (North America), [Cardmarket](https://www.cardmarket.com/) (Europe), eBay *sold* listings (the price paid, not the asking price), [PriceCharting](https://www.pricecharting.com/) (sale history, graded prices).
- **What a card is:** [Bulbapedia](https://bulbapedia.bulbagarden.net/) (set lists, print runs, variants, errors), [Serebii](https://www.serebii.net/card/) (card lists by set), [PkmnCards](https://pkmncards.com/), [Limitless TCG](https://limitlesstcg.com/) (cards and how often they're played in tournaments), [PokéBeach](https://www.pokebeach.com/) (news and upcoming sets).
- **Collection trackers:** Pokellector, TCG Collector, Collectr.
- **Grading:** [PSA population report](https://www.psacard.com/pop) (how many copies were graded at each grade).

The common advice across price guides is to cross-check more than one source and to trust completed sales over
asking prices. The app follows it on a small scale: TCGplayer's market price (recent sales) is the headline,
Cardmarket's averages give the trend, and the cheapest listing is shown separately. TCGplayer's "high" is left out
because it is often a joke listing (US$999 for a 30-cent card).
