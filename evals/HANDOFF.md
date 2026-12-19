# Handoff: where the ready-to-share work stands

Kept up to date while the work runs, so a stop for any reason (a usage limit, a closed session) loses nothing. Newest
first. The branch is `claude/pokemon-card-collection-app-czwfo6`; nothing here is live until Evan says yes.

## 19 Dec 2026: round 3 done and saved (branch only)

**Scores** (whole run, saved as the baseline): total 98.17 → **98.29** (look 99.51 → 99.57, correctness 98.15, 0 wrong,
tasks 96.33 → 96.74, 9 of 9); ready to share 98.18 → **99.58** (purpose 100, polish 100, elegance 93.8 → 98.9, insight
100, taste 97.1 → 99); held-out names 10 of 10. Checks **531 passed, 0 failed**. Nothing got worse.

**On the branch, not on main:** all five areas of the eye-roll review, the card view's price before its version choice,
near mint, rarity symbols in their ink, the price job's fix and the prices of 19 Dec. **main's weekly price job (Mondays)
still has the old rule and will fail until this reaches main.** Going live needs Evan's yes.

**Next, if the climb goes on:** the first card's screen (5–6 colours for words), the laptop binder's fine print (24%),
the shop verdict's 135-letter line on a laptop; make the share eval count a sticky bottom bar as covering the screen.

## 19 Dec 2026, evening: all five areas merged, final runs going

**Merged:** trade, rarity words, shops, card view, set page (her cards first on both screens: 159 → 55 words before
them, fine print 49% → 0%; the set agent's own share run: 99.18), plus near mint on Value and the set page, rarity
symbols drawn in their named ink (a black circle was white on a dark page), and the weekly price job's fix with the
prices of 19 Dec.

**Checks:** a full run gave 528 passed, 3 failed: two were the new Ho-Oh check asking for 20 cards called exactly
"Ho-Oh" (the library has 11 plus 4 "Ho-oh"; fixed to count both, at least 12), one was the delisted-pack check resting on
a pack the new prices no longer hold (it now builds its own older copy). Both fixed and committed.

**Running now:** the full checks again, then `node evals/run.mjs --checks <log>`. **Next:** if all pass, save with
`--update` (or `--bless --note` for a deliberate change), add the round 3 row to README, report the before (98.17
total, 98.18 share) and after, and ask Evan before anything goes to main.

## 19 Dec 2026, later: four of five areas merged

**Merged on the branch:** trade (above), rarity words (table labels on a phone, holo not "shiny", Double rare, true
secret-rare examples, Common, a Rare never "only"), shops (pack counts from `tools/packs.mjs`, a page guard on doubtful
counts, "far below" instead of cheering, true dates, tidy names), card view (Base Set's three printings at their own
prices, the 30th Classic Collection as itself, secret-rare and count sentences true for the card, Japanese rarity
letters, numbers as printed; photo review and trade name versions the same way), "near mint" on Value.

**The weekly price job:** it had refused every copy since 15 Dec, because Hidden Legends' booster pack left TCGplayer's
list and its days of prices went with it. `tools/tcgp-check.mjs` now counts a day as lost only when a product still
listed had a price on it, and notes which products went (a check proves the old rule failed this and the new one
passes). The copy of 19 Dec is on the branch. **main still has the old rule, so Monday's job there will fail again
until this reaches main** (Evan's yes).

**Still running:** the set page (agent in wt-set3: cards first, "1 sell for", series count, MEW once, cheapest packs).
After it: "good condition" on the set page's price note (index.html, "what one card in good condition"), then the
whole evals and the app's checks, `--update`, README round 3.

## 19 Dec 2026: round 3 resumed

**Live (main, 0de757f):** round 2 plus the key-saving fix. Scores of that page: total 98.17, ready to share 98.18
(purpose 100, polish 100, elegance 93.8, insight 100, taste 97.1), checks 481 passed, 0 failed.

**On the branch since main:** "ho oh" / "hooh" find Ho-Oh, the nearest name first ("mr rime": the plain card before
the V); the photo reader says what this page keeps, not what Anthropic keeps.

**Merged on the branch (19 Dec):** the trade screen (cards to pick first: 145 → 44 words before them, 96 → 40 on a new
trade; set and number on both sides; "about" figures rounded by `moneyAbout`, also in the binder header and wishlist).
A whole run with it: total 98.19, ready to share 98.56 (elegance 93.8 → 95.8); held-out names 10 of 10 (but "mr rime"
was fixed after it was seen, so it no longer counts as unseen). Weakest now: the set page (cards not on the first
screen, 159 words before them, 49% fine print), then the laptop binder (the backup line 93 letters wide, 24% fine print).

**In progress (round 3):** an eye-roll review (a stranger's read, 25 findings, 17 Dec) and the share eval's last gaps.
Five parallel agents stopped at a usage limit on 17 Dec, two with work half done (set page, trade screen), three before
starting (card view, rarity words, shops). Their worktrees are local to the session's container; if it is gone, start
those areas again from the list below.

**The eye-roll findings, by area** (fix in this order; the first three a collector notices at once):
- Card view: Base Set Charizard's picture is 1st Edition, its price Unlimited; the 30th Classic Collection Pikachu is
  described as a 2021 Celebrations reprint; the version hint talks of reverse holos when the choice is 1st Edition;
  secret-rare sentences that contradict the card's number ("25 / 25", "one of 1"); Japanese cards described with
  English symbols; card numbers written several ways.
- Shops: pack counts wrong in the data (151 Ultra-Premium Collection "2 packs", CA$551 a pack; it has 16), from
  tools/tcgplayer.mjs packsOf(); any price under the going rate cheered as "a good price" (CA$5 for an ETB); "after the
  set came out" for a date months later; untidy product names.
- Rarity words: the rarity table broken on a phone (no data-l labels); "shiny" used for holo foil and for Shiny
  Pokémon; the "Special rare" level holds Double Rares, not Special Illustration Rares; secret rares "in older sets",
  "like 115/102" (Base Set had none); Common "most of the cards in a pack"; "Your Charizard is only a Rare".
- Set page: "1 sell for"; "one of 19 sets in the Scarlet & Violet series" counts promo lists; "this symbol MEW and the
  letters MEW"; "the cheapest packs" leaves tins out.
- Trade: "about CA$986.37" (round "about" figures, binder header and wishlist too); the give side doesn't say which
  Pikachu is which.
- Everywhere: prices said to be for cards in "good condition" (TCGplayer's market price is near mint).

**The share eval's last gaps:** a set's page has about 160 words before her cards and half its letters under 14 px;
the trade screen has about 145 words before the cards to tap (96 on a new trade).

**Next step:** finish and merge each area, one commit each; run the whole evals (`node evals/run.mjs --checks <log>`)
and the app's checks (`node test/check.cjs`, about 25 minutes); save the scores with `--update`; update this note.
