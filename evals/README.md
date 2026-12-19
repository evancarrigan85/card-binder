# Evals: scoring the binder so a change can be shown to make it better

`test/check.cjs` says whether the page works (pass or fail, each behaviour). The evals say **how well** it does what she
comes for, as numbers that can be compared from one change to the next, the way the Before Us atlas scores its map. The
research behind them (what other card apps do, what this one lacks, how apps like it are judged) is in
[RESEARCH.md](RESEARCH.md).

```
npm run eval                      # score the page against evals/baseline.json; changes nothing
npm run eval -- --update          # …and save the scores as the new baseline: refused if anything got worse
npm run eval -- --only correct    # one eval (look, correct, tasks, share); --part search / --task undo / --scene phone-set narrow it
npm run eval-cases                # check every case's answer against the card library and TCGplayer's list
```

Behind a proxy, Node needs `NODE_USE_ENV_PROXY=1`. A whole run takes about thirteen minutes and needs the internet (the card
library). It prints each score, the total, and what got **better** or **WORSE** than the baseline; screenshots of every
scene and task go to `evals/shots/` (not kept in git), the full result to `evals/last.json`.

## The four evals

**Correctness** (`correct.mjs`, 40% of the total): does the page find the right card, and pair it with the right prices?

| Part | Weight | What it asks |
|---|---|---|
| identify | 35 | 35 readings of real cards, as the photo reader returns them (some noisy: a letter wrong, a misread code, no total, Japanese) → the card. Right card 1; offered among choices 0.6; an honest "choose" or "missing" where no one card can be told 1. **A wrong card picked scores 0 and is counted apart**: it is worse than no answer. |
| search | 25 | 22 things she would type ("pikachu 25/165", "charizard base set", "charzard", "umbreon v max") → where the card she means comes (first 1, top 3 0.75, top 10 0.5, first page 0.25). |
| sets | 15 | 30 library sets → the TCGplayer group each one's prices and packs come from. A wrong group is counted apart. |
| sealed | 15 | The packs inside each product of the sets from 2023 on whose contents never change (a booster pack 1, a bundle 6, a box 36, an Elite Trainer Box 9, a Pokémon Center one 11, a Build & Battle Box 4, a 3-pack blister 3): the price per pack rests on it. |
| coverage | 10 | The fixture binder's cards after a load: the share with a picture, a price and a rarity. |
| holdout | 0 | 15 searches written after the search was changed and never tried while changing it: reported, **not counted**, so a gain on `search.json` can be seen to carry over to queries it wasn't fitted to. |

Every answer in `cases/` was checked straight against the card library (TCGdex) and TCGplayer's list by
`verify-cases.mjs`, never through the page: an answer that came from the page would teach it its own mistakes.

**Tasks** (`tasks.mjs`, 25%): nine things she does, on a phone, from her binder: add a card by its number and by words,
see what the binder is worth, see what finishing a set costs, undo taking a card out, check a trade, check a shop's
price, find out what a rarity means, save a backup. Each counts its steps (a tap, a typed field, the keyboard's Go) and
notes for each how big the thing tapped was and whether it was on the screen without scrolling. A task scores 0.6 if
done, + 0.2 × par ÷ steps, + 0.1 × share of targets 44 px or more, + 0.1 × share on screen; not done, 0.

**Look** (`look.mjs`, 35%): 27 scenes (11 screens on a desktop and a phone, 5 on a phone in dark mode), each measured
over everything shown: things to tap at least 24 px or spaced (WCAG 2.2 AA) and, on a phone, 44 px; text contrast 4.5:1
(3:1 large; text over a picture is left out); letters 12 px or more; nothing wider than the screen, no two targets on
top of each other, no text cut off; the school grade of its sentences (Flesch–Kincaid, grade 7 or under for her age);
and the same page twice from fresh says the same thing. Each scene 0–100.

**Ready to share** (`share.mjs`, reported beside the total, not in it): is the binder ready to show to someone who has
never seen it? Evan, 16 Dec 2026: *"ready to share with people … needs to have a purpose and needs polish and elegance
and insight and good taste throughout."* A newcomer opens it cold on a phone (390×844) and a laptop (1280×800): every
screen of an empty binder; then a first card, added the way the first screen suggests; then a binder like hers (the
fixture), each screen used for what it is for (a card picked for a trade, a price typed on a box). Every screen is
photographed as it first looks, once its words and the pictures on it have come in (`shots/share/index.html` puts them
side by side), and measured the same way each time. Five scores, 0–100, and the share score is their mean:

| Quality | What it checks |
|---|---|
| purpose | The first screen says what the binder does (of three things: rarity, value, sets), shows a binder or offers a look at one, says it is free and fan-made and that the cards stay on this device, and gives one first step. Every screen opens with a heading and a sentence on what it is for; an empty one shows how to start. |
| polish | On every screen: nothing wider than the screen, nothing to tap on top of something else, no text or box hint cut off, no broken pictures, no machine words, no spinner left turning, targets and contrast at WCAG AA. And five names typed the plain way find their card ("mr mime" → Mr. Mime). |
| elegance | What a screen is for (its main control) is on its first screen, with few words before it; an empty screen is short; the first card takes few steps, each in view; the fine print under every screen is short. |
| insight | Each screen of a full binder gives its answer where the eye already is: what the binder is worth, what's missing in a set and what finishing it costs, the trade's verdict the moment she picks, a shop price's verdict the moment she types it. |
| taste | Restraint: a small type scale and palette, lines of a comfortable length (90 letters at most), little fine print (under 14 px), plain words. |

"What stands in the way" lists every check that fell short, costliest first. It measures a newcomer's first look, not
whether she likes it: the photographs are the real test, and every round looks through them by eye.

**Total** = 0.35 look + 0.40 correctness + 0.25 tasks. `--checks <log>` adds the page's own checks' count from a log of
`node test/check.cjs` to the record.

## The rules

1. **The scores only go up.** `--update` refuses to save a baseline if any score fell by more than its tolerance
   (`TOL` in `run.mjs`: the card library and prices move a little from day to day), a task that got done no longer does,
   or the page picks more wrong cards. A change made on purpose that costs a score is saved with `--bless --note "why"`.
2. **Every run is recorded**: a line in `history.jsonl` (scores, whether it was saved, the note).
3. **A case's answer comes from the sources, never the page.** Add a case, then `npm run eval-cases`.
4. **The fixture is her binder, frozen**: `fixtures/binder.json`, 28 cards and a wishlist of 3, old and new, English and
   Japanese, five cards of a set the library didn't have, each as the page records it. `--fixture` makes it again
   from the card library; then `--bless`, because every score was measured on the old one.
5. **Don't fit the cases.** Fix the rule that failed, not the case. The holdout searches show whether a fix is general;
   when the cases are all passed, write new ones from what she actually types and reads.
6. To score an older page the same way: `EVAL_ROOT=<folder with that index.html> npm run eval`.

## History

| Run | Total | Look | Correctness | Tasks | Ready to share |
|---|---|---|---|---|---|
| Baseline: the page as on main, 16 Dec 2026 | 83.08 | 97.14 | 77.82 (1 wrong) | 71.83 (7 of 9) | |
| Round 1, 16 Dec 2026 | 97.14 | 99.03 | 97.86 (0 wrong) | 93.34 (9 of 9) | 83.62 |
| Round 2 (ready to share), 16 Dec 2026 | 98.17 | 99.51 | 98.15 (0 wrong) | 96.33 (9 of 9) | 98.18 |
| Round 3 (a stranger's eye), 19 Dec 2026 | 98.29 | 99.57 | 98.15 (0 wrong) | 96.74 (9 of 9) | 99.58 |

Round 1 fixed what the baseline found: a search that forgives how she types (a set's name before or after the
Pokémon's, a number after it, the name's spaces and dashes, a letter or two wrong, and says what it did: search 30.7 →
98.9, the held-out searches 6.7 → 93.3); sets paired with TCGplayer by their full code ("LOR:TG" is Lost Origin's Trainer
Gallery, not Lost Origin), by names said two ways ("SM - Cosmic Eclipse", "McDonald's Promos 2024") and promo sets by
their week (142 → 169 of the library's 206 sets paired, five that had been paired with their main set now right: sets
86.7 → 100, no wrong pairing); a name read a letter wrong when the number, total and code agree; Undo for taking her last
copy of a card out (it had none); the Sets page 58 px wider than a phone where a set has no symbol; dark mode's backup
reminder (1.06:1) and its "Have" badges; rarity and type colours as words at 4.5:1 in both modes; the pink Wishlist
badge; a pressed price band's count; and things to tap at 44 px on a phone (the narrowest tabs, the My cards / In the
shops switch, the key's box, Undo).

The ready-to-share eval was added after round 1 and scored it at 83.62 (purpose 80, polish 98.1, elegance 68.7,
insight 90, taste 81.3). Round 2 climbed it to 98.18 (purpose 100, polish 100, elegance 93.8, insight 100, taste 97.1):
the empty binder says what it is for, shows three cards and offers a sample binder to look around; Add puts the search
first; a card gives one price to go by, the cheapest for sale and the trend in words, with ＋ / − and "Trade it" before
its facts; a set's value, shops and rarity panels are folded under a one-line headline, so her cards come first; the
trade says "About even", "a bit more" or, in amber, "Not fair to your friend" / "Not fair to you", with how to even it
out and a grown-up for a big trade; Value shows what share of the binder her top card is, a typical card, and that rare
is not the same as valuable from her own cards; the rarity guide shows the mark printed on her cards in its real ink and
counts hers, one tap from the binder; the Sets list leads with the sets she has most cards from; charts and bars share
one data colour that reads in dark mode; the words say "binder" and name buttons as they read. Ten names never tried
while the search was changed are held out and reported, not counted: 8 of 10 came first, "flabebe" found nothing (the é
was dropped, not read as e; now fixed, 9 of 10) and "mr rime" lists the V card before the plain one (left as found).

Round 3 began with an eye-roll review: a stranger who collects reading every screen for what would embarrass the binder
(25 findings), then five areas fixed side by side. **The set page** puts her cards on the first screen (159 → 55 words
before them, fine print 49% → 0%), the rest of the set one tap below; "1 sells for"; a series counts its main sets;
letters named once from Scarlet & Violet on; the cheapest packs said truly. **The card view** offers Base Set's three
printings (Unlimited, Shadowless, 1st Edition), each at TCGplayer's price for it ("no recent sales" rather than another
printing's), says once that the picture is a 1st Edition card, describes the 30th Classic Collection as itself, makes
the secret-rare and count sentences true for the card ("the only Secret Rare in Celebrations"), gives Japanese cards
their printed letters (AR) and writes numbers as printed (084/080, TG05/TG30); the price and her count come before the
version choice. **Trade** picks cards first (145 → 44 words before them), says set and number on both sides, and rounds
"about" figures (`moneyAbout`, also the binder and wishlist). **Rarity words**: the table readable on a phone, holo not
"shiny", Double rare, real secret-rare numbers (199/165 in 151; Base Set had none), a Rare never "only", symbols drawn
in the ink their words name (a black circle was white on a dark page). **Shops**: pack counts read from TCGplayer's own
words (`tools/packs.mjs`; the 151 Ultra-Premium Collection has 16, not 2), a doubtful count not shown, a far-below price
not cheered, true dates. Prices are for near mint cards, not "good condition". The weekly price job had refused every
copy since 15 December because a delisted pack took its days of prices with it; the check now counts only days of
products still listed, and says which went.

What is left, by the evals: the first card's screen uses 5–6 colours for words; the laptop binder 24% fine print; a
shop verdict's line 135 letters wide on a laptop; Sets, Value and the shop 59–65 words before what they are for. Two
readings with a misread code or a promo's number are offered as one choice rather than picked; a Japanese reading with
no set code finds nothing. Known to the eye but not the evals: an answer the evals count as on the first screen can sit
under a phone's sticky Close bar (the eval measures against the screen's height, not what the bar leaves); the card view's
price was moved up by eye, not by the eval. Not done on purpose: the currency and backup settings stay on the Value page,
the sticky Close bar stays (an easy close was asked for), the four button styles were not merged.

Two faults in the evals themselves turned up while scoring round 1, and both were fixed before its scores were saved:
the look eval read a scene while prices were still filling in, so "the same page twice" could differ by timing (it now
waits for a scene's words to stop changing; the old page, re-scored with it, came out the same, 83.08); and the
add-by-words task could read the Add page before the search had answered (it now waits for the answer; on the old page
it still fails, as it should). `history.jsonl` keeps every run, the faulty ones too. In round 2 one more turned up: the look and share
evals counted a fold's summary inside a closed fold as on the screen, and so as on top of what lay where it would be; a
fold's contents now count as hidden unless they are its own summary. Round 2's run was saved from a whole run that found
nothing worse; it had been run without `--update`, so its history line was marked saved afterwards, as `--update` would have.

See `history.jsonl` for every run.
