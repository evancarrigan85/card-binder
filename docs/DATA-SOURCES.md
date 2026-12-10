# Where Pokémon card data and prices come from

Checked 10 December 2026. **Tested** means this project called it and read the answer. **Reported** means it comes from
the service's own pages or third-party comparisons found by web search, and has not been tried here.

## What Card Binder uses

| Source | What it gives | Cost | Status |
|---|---|---|---|
| [TCGdex](https://tcgdex.dev/) (`api.tcgdex.net/v2/en`, and its GraphQL endpoint `api.tcgdex.net/v2/graphql`) | **Everything the app shows**: every English card (name, set, number, rarity, types, artist, which versions were printed), pictures, set lists and set symbols, and per card TCGplayer USD prices per version (low, mid, market, direct low) and Cardmarket EUR prices (average, low, trend, 1-, 7- and 30-day averages, with reverse holo kept separately) | Free, no key, open source ([cards-database](https://github.com/tcgdex/cards-database)) | **Tested.** Fast, sends CORS headers so a web page can call it, prices dated 9 Dec 2026 (updated daily). Its server takes TCGplayer prices from [tcgcsv.com](https://tcgcsv.com/), a public daily copy of TCGplayer's prices. Its FAQ warns that a few cards share a price because of id-matching errors. It also lists the *Pokémon TCG Pocket* phone game's cards (sets `A1`, `A2`, `P-A`, `B1`…); the app leaves those out. |
| TCGplayer's own list, through [tcgcsv.com](https://tcgcsv.com/) (`tcgcsv.com/tcgplayer/{3,85}/groups`, `/{group}/products`, `/{group}/prices`), copied into `tcgp/` by `tools/tcgplayer.mjs` | Every Pokémon set TCGplayer sells, English (category 3) and Japanese (category 85, "Pokemon Japan"): each card's number, name, rarity, product id (its picture is `tcgplayer-cdn.tcgplayer.com/product/{id}_400w.jpg`, or `_in_1000x1000.jpg` for a big one) and market, low and mid price per version | Free, no key | **Tested** (10 Dec 2026). The app uses it only for cards TCGdex has no picture or price of. tcgcsv.com sends **no CORS header** (it was checked with this site's own origin), so a page can't read it: hence the copy, 620 sets and 56,515 cards (52,403 priced), about 6 MB, 1.1 MB compressed, made in about 6 seconds. TCGplayer's picture server does send `access-control-allow-origin: *`. Set codes are not unique there (19 English sets are `PR`; `BST`, `BKP`, `RR`, `CL`, `GEN`, `LTR`, `BLW`, `30C` are two sets each; Japanese twin sets share one; 101 Japanese sets have none), and 215 number, size and name triples are in two sets with one code, so a card is matched by code, number, set size and name together, and only when one set can be it. Some low and mid prices are sellers' placeholders ($99,999.99 for a card that sells for $1,400): one more than ten times the market price is left out of the copy. A set's date is left out where TCGplayer stamps it with the time of the last update instead of a release date. |
| [Pokémon TCG API picture library](https://pokemontcg.io/) (`images.pokemontcg.io`) | Pictures only, for the cards TCGdex has none of yet | Free, no key | **Tested.** Of the 21,439 non-Pocket cards TCGdex lists, 1,629 have no picture; this library has 791 of them (Trainer Galleries, the Shining Fates Shiny Vault, the Galarian Gallery, Celebrations, some promos and McDonald's sets). The card view says where such a picture is from. The rest show the card's name and number on a plain card. **Reported:** the Pokémon TCG API is deprecated; new sign-ups are closed and existing keys work until **1 March 2027**; [Scrydex](https://scrydex.com/faq) is the named successor. Whether the picture library stays up after that date is not stated: if it goes, those cards show their name and number instead, and nothing else changes. |

**Until December 2026** the app took cards, pictures and set lists from the Pokémon TCG API (`api.pokemontcg.io/v2`)
and only prices from TCGdex. That API failed about half of all requests with a 500/502 (each succeeded on retry), its
TCGplayer prices were nearly two months old, and its keys end on 1 March 2027, so everything moved to TCGdex. A
collection saved before the move uses the old library's card ids (`sv6-38`); the page moves each card to TCGdex's id
(`sv06-038`) the next time it opens — set by name, card by number, and only if the names agree — keeping how many and
which version. A card it can't match yet stays as it was and **Refresh prices** tries again.

**Rarities.** TCGdex names fewer rarities than the old library did: an EX, GX or V card is just "Rare" or "Ultra Rare"
with its kind in a separate field, and a Base Set holo is "Rare" with its holo-only printing in another. The app works
the old, more telling names back out from the card itself (its `ex`/`GX`/`V` suffix, a ◇ or "BREAK" in its name, a
Trainer Gallery set, a card printed only as a holo), so the rarity guide and the set pages read as before.

**Gap found with a real photo (10 Dec 2026):** five of seven cards were from a 15-card set printed `M26` (© 2026,
with the look of McDonald's Happy Meal promos), and **TCGdex doesn't have it yet**: its newest McDonald's set is 2024
(`2024sv`, printed `MCD24`), and its main sets run to Delta Reign (6 Nov 2026). Promo and special-product sets lag
behind. The app adds such a card as printed — name, number, set code, no picture, price or rarity — and **Refresh
prices** looks for it again each time, swapping in the real card once the library has it. **Update, same day:** TCGplayer
lists it (`McDonald's Promos 2026`, code `M26`, all 15 cards with pictures and prices), so the app now takes those from
TCGplayer's list (above) and shows the whole set. A set is offered for a card
read from a photo only if its own printed code is at most one letter from the code read, so the 2024 Eevee 13/15
(`MCD24`) is never put in place of a 2026 one (`M26`).

**Japanese cards (10 Dec 2026):** a real photo held a Japanese card, ジュゴン `M2 084/080 AR`. Read as an English
card, it was added as printed in a made-up set "M2", which the web lookup then took for the English set Phantasmal
Flames (94 numbered cards, a different card list). TCGdex has a **Japanese library** (`api.tcgdex.net/v2/ja`, REST
only: the GraphQL endpoint answers English only) whose set ids are the codes printed on the cards: `M2` is
インフェルノX (released 26 Sep 2025, 80 numbered cards, 116 in all, every card's rarity), and `M2-084` is that ジュゴン,
an Illustration rare by satoma. It gives Cardmarket prices only (TCGplayer is `null`), and **no pictures for the Mega
Evolution sets yet** (none of M2's 116; older Scarlet & Violet sets such as SV6 have them). Its cards carry their
Pokédex number (`dexId`), and the English library filtered by it (`/v2/en/cards?dexId=eq:87`) gives the English name.
Its `/rarities` adds three the English library doesn't use: Character Rare, Character Super Rare and Triple Rare. The
app now reads each card's language and looks Japanese cards up there; the checks run against it. **Update, same day:**
TCGplayer's Japanese category has M2 Inferno X whole (116 cards; ジュゴン 084/080 is an Art Rare at a $2.10 market
price), so Japanese cards now take their picture and US-dollar price from TCGplayer's list. **Also found:** TCGdex has no
pictures or prices of the McDonald's 2023 and 2024 sets (15 cards each) and no pictures of the 119 Mega Evolution promos
(`mep`, which it does price, with TCGplayer's product id); both now come from TCGplayer.

**Looking a set up on the web.** For a set TCGdex doesn't have, the app asks Claude (the photo reader's key) to
search the web for it, with Anthropic's web search and web fetch tools: its name, how it came out and its card list.
It is the only source here that is an AI reading other pages, so the page says so, names the pages, shows only
addresses that actually came back from those searches, and calls the answer something to check against the cards.
Web search is US$10 per 1,000 searches plus reading, about 10–30 cents a set, and each answer is kept. It is on for
Claude API accounts unless an admin turns it off in the Claude Console (Settings → Capabilities). Not tried here with a
real key: the checks answer for Claude.

**TCGdex's "None" rarity means nothing is printed after the number.** 591 cards (checked 10 Dec 2026): the McDonald's
sets, trainer kits, My First Battle, the Kalos starter set, Best of Game and the 30th Classic Collection. The app files
them as promos with "No rarity symbol" (the 30th Classic Collection as Classic Collection, like Celebrations'). Its
`/rarities` list also holds the Pocket phone game's rarities (One Diamond, Crown and the rest); those sets are left out.

**TCGdex's tournament flags are out of date.** Its `legal.standard` is false even for Delta Reign, the newest set (6 Nov
2026), so the app doesn't say whether a set is legal.

**If TCGdex ever falls short,** Scrydex is the paid alternative (below).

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
