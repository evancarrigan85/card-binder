# Card binder: one last milestone, then park

**Repo** `evancarrigan85/card-binder` (public; put no personal details in it) · **your branch** `claude/studio-5-6` (starts at 07cc56c) · you own the repo on that branch.

## The goal

Opening it feels like opening a real binder and turning the pages. The person using it is a child of 11 to 13, on a phone.

Evan's words: "needs to have a purpose and needs polish and elegance and insight and good taste throughout" · "User usability as well is absolutely key."

## Where it stands

It's live, correct and current: today's price job passed and published. Its scores sit between about 97 and 100 and have stopped moving, because they measure tap size, contrast, reading level and right answers. None of them turns a page. On the live sample at phone width: 21 cards from 13 sets take five pages, because every set starts a new row, so the pages are 47% full and page 2 holds three cards. The whole page doesn't fit on the screen, Next is below the fold, and it swaps cards instantly and leaves you at the bottom.

## The milestone: open it and turn the pages

Write the check first and show that today's page fails it. Then, at 390 x 844 and again at about 390 x 660, for when the browser's own bars show:
- the whole nine-pocket page and the way to turn it are visible without scrolling;
- a swipe moves the page with the finger, each new page starts at its top, buttons still work, and people who ask for less motion get a fade;
- the sample fills at least 75% of its pockets, with set names still clear;
- the existing checks pass, except the one in `test/check.cjs` that says a set starts on a new row, which you rewrite to the new rule and report; checks that count pockets may need to know about neighbour pages; `sample.json` and the default sort stay as they are; no score drops.

A swipe must not fight tapping a card open or the phone's own swipe-back from the edge, and the two-page view on a laptop keeps working.

Make it beautiful, not only correct: pockets with depth, a page with weight, cards that catch a little light. How sets share a page is Evan's taste call, so make two versions of that and show him both.

*Done when* two strangers open the sample, find a card you name in advance and turn to the last page unaided, the new version wins the side-by-side, and Evan has the pictures.

## Then park it

Leave it safe: `evals/HANDOFF.md` corrected (round 3 is already live), pull request #1 read and noted, and a short list for the main chat of what needs his yes: merging this branch, which also carries the check fix 07cc56c, and setting GitHub Pages to publish only through Actions so failed checks stop a release. No new screens, prices or photo work.

## Bar and judging

`evals/PROTOCOL.md`. Named reference: a real nine-pocket binder.
**Helper jobs (Sonnet 5.6):** the checks, the phone harness (a 390 x 844 browser that takes `shot`, `tap x y`, `type`, `swipe`), pictures, reading the pull request, the walks. **Yours:** the page, its motion and how sets sit on it.

## How you work

**Models: 5.6 only** (Evan, 21 Dec: "Maximize efficiency and effectiveness but only 5.6 variants", "And opus for taste"). You run on `claude-opus-5-6` at medium effort. Raise to high only if you catch yourself skipping steps. Helpers run on `claude-sonnet-5-6`. Anything with taste in it (design, pictures, words people read, visual judging) stays on `claude-opus-5-6`.

**First thing:** check your own model. Then give the `runner` helper (`.claude/agents/runner.md`) one small job from the helper list above, and confirm in its record (`/tasks`, or the `model` field in its transcript) that `claude-sonnet-5-6` really ran. If a bigger 5.6 model ran, say so in your first report and carry on without the split. If any older model ran, stop using helpers. If Sonnet 5.6 isn't offered where you are, use `claude-opus-5-6` for the helper jobs, and only when a helper saves real time.

**Checking helpers:** read the real output, not the summary. Re-run one of its checks yourself each time. Look at every picture it took before you rely on it. A helper never changes a test, a fixture or a baseline.

**Judging:** follow the protocol file named below. You never judge your own work. Two rounds on the same piece, then it goes to Evan as a picture choice.

**Notes and old plans are claims to check, not rules.** That includes earlier judges' verdicts and warnings from other sessions. Evan's own dated words are the rules. Decide reversible things yourself and keep going; report small side effects instead of stopping.

**Limits.** Your own branch only. Nothing merges to `main`, deploys, publishes or goes to anyone. Don't ask Evan about going live; he'll say. Ask him only about taste picks between real options, testers and shipping. Don't touch another builder's files or the old builders' branches.

**Sessions.** Commit and push after every working step: the disk doesn't last. Finish one move per session where you can. When a move is done, or your context passes about 300,000 tokens, update the status or plan page and hand over to a fresh session instead of running on.

**Report** at the end of each move, in under 120 words: what a person can now do, two phone pictures (before and after), gate results, what the walkers got stuck on, what nobody checked, and one taste pick if there is one.
