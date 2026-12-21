# How work is judged (every project, from 21 Dec 2026)

Replaces the long pass/fail lists. A finished piece of work goes through three things, in this order.

## 1. Gates: every commit, by machine
Pass or fail, never a score to climb. Page errors, sideways overflow, tap targets under 44 x 44 px, text under 14 px, contrast under 4.5 to 1, unlabelled images and controls, plus the project's own truth tests. A reference file (baseline, kept list, expected answers) never changes in the same commit as the screen it guards. An eval at full marks is a gate, not a goal.

## 2. The stranger's walk: once per finished piece
A fresh helper that has never seen the code gets one line of goal and a phone screen, 390 x 844. It sees only screenshots and acts only by tapping coordinates, typing and swiping. No code, selectors, page text or hints.
- **Pass:** the job is done unaided in 5 minutes and about 25 actions, with at most two wrong turns and no dead end, and its two-sentence retelling matches the answer key.
- The answer key is written before the walk and before the build. Two walkers, both must pass.
- It doesn't replace a real person. It finds what would embarrass us in front of one.

## 3. Side by side: once per finished piece, for anything seen
Three separate judges on `claude-opus-5-6` each see the new version, the previous one and one named reference, unlabelled and in shuffled order. They get Evan's dated words from the design book, and nothing about which is new, who built it, why, or earlier scores. Each answers:
1. Which would Evan keep, and why, in one sentence quoting his words?
2. Which is the most charming and original?
3. What is the one thing holding the best one back?

**New wins** when at least two of three pick it over the previous one. Weigh design and originality above tidiness.

## Stop rule
Two rounds on the same piece; a third only if the second clearly improved. If the same complaint comes back or the verdict flips, stop and show Evan the two versions as a picture choice.

## Who
The builder never judges its own work or writes the judges' summary. It starts them with only the material above and saves their raw answers in `evals/judge/raw/` (or `tools/look/raw/`). Anything about taste runs on `claude-opus-5-6`. Walks and gates can run on `claude-sonnet-5-6`, because they pass or fail against a written key.

## Calibration
Pairs with a known answer from Evan, in his words. Hide two in each session's first judging; if a judge gets either wrong, treat its verdicts as notes, not results.
- Ability map over the pixel room (19 Dec: "awful shit pixel art that looks like a 5-year-old did it").
- Angled garage over the top-down one (21 Dec).
- The stroke-textured aerial over flat vector ground (20 Dec: "Something about this art style speaks to me").
- "The ceiling's too low for overhead presses" over "2.3 m to the ceiling" (19 Dec: "so weird to say").
- The place told as one thought over a list of facts (21 Dec: "A complete thought", "this cohesion is what we want").
Add his new reactions the day he gives them. Never infer one.
