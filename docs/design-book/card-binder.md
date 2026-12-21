# Card binder design book (agent copy)

Inherits design-book/main.md.

The card binder is a Pokémon card binder for a young collector: her own cards, filed like a real binder, with real names and real prices. This book sits on top of Evan's main design book; in the repo, `README.md` and `docs/` win on what each screen does.

## What it's held to

- **Her own cards, never mixed with a sample.** The sample binder is labelled on every screen and removed in one tap. (README)
- **Real card names and real prices.** A card is named as printed, with its set and year; a price is one number, with the cheapest for sale now when that is lower. (README)
- **Easy for her to read.** The look eval scores reading grade 7 or under for an 11 to 13 year old, and sentences under 25 words. (evals/look.mjs)
- **Built for small hands.** Taps at least 44 x 44 px on phones and WCAG contrast; the existing look eval already measures both. (evals/look.mjs)
- **Fair and safe trades.** The seesaw says plainly when a trade isn't fair, and a trade worth US$20 or more says to show a grown-up first. (README)

## The four layers, for the card binder [Inferred]

| Layer | What it shows |
| --- | --- |
| Scene | Her binder page, nine pockets, like the real one |
| Zones | Sets and binder pages |
| Map | Sets she's building: what she has, what's missing, what one trade or pack would add |
| Grid | Card by set, rarity and price |

## Open items from earlier rounds

- Search for names typed the plain way ("mr mime") now finds the card first; keep it covered by the evals.
- On a phone, the Add page's search sat below the fold.
- Where the trade verdict sits on a phone.

## Judges

The ready-to-share and look evals in `evals/` read the main book and this one. The main book's usability checks (U1 to U5) overlap the look eval's tap, contrast, font and fit scores; where they overlap, the stricter one counts.
