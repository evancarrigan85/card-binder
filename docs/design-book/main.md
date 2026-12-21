# Evan's design book: the main book (agent copy)

This is the main book: Evan's own taste and the studio's principles. Every project inherits it and has its own
book on top (design-book/groundwork.md, before-us.md, card-binder.md in the project files). Read both before you
draw a screen, paint a scene, write a line or judge any of them. The full book, with
sources and the pass and fail example pictures, is the Claude Doc "Evan's design book"
(https://claude.ai/artifact/NBFnDfHD1CUGDdipQbjvop). Where this file and Evan's newest words disagree, his words
win. `docs/product/philosophy.md` and `decisions.md` win over this file on product calls.

**[Evan, date]** marks his own words: rules. **[Inferred]** marks a reading of his taste: flag it, never block on it.

## The bar

Groundwork's brand: "acknowledging and admiring and loving the past, understanding what our capabilities are,
understanding aesthetic, and like it doesn't just mean more detail, it just means like polish and intention."
**[Evan, 19 Dec 2026]** Honour the games and crafts it borrows from, know what each piece of the system does,
and place every element on purpose instead of adding more.

1. "If it looks like shit, I don't want it. But the system has to be good." **[Evan, 19 Dec]** Both are required.
2. Any scene "would have to be completely charming and polished and like have some rationale". **[Evan, 19 Dec]**
3. "Needs to have a purpose and needs polish and elegance and insight and good taste throughout." **[Evan, 16 Dec]**
4. Joy from a curated look and from "the reality that that's your system ... joy and competence and control". **[Evan, 16 Dec]**
5. "Accessible but unbelievable depth for people who take it there"; never dumbed down. **[Evan, 16 Dec]**
6. Concrete words: "too fucking abstract" **[Evan, 16 Dec]**; "the ceiling's too low for overhead presses", never "2.3 m to the ceiling" **[Evan, 19 Dec]**.
7. Anchored in reality: every claim traces to the item x move grid. **[Evan, 19 Dec]**
8. One considered brand, not "a little weird GeoCities personal site". **[Evan, 16 Dec]**
9. A matte, warm, crafted finish; no glossy neon game chrome. **[Inferred]** from his wardrobe and fragrance taste.

## Usability: the user-interface standard

"User usability as well is absolutely key. If it's not well built from a user interface standard, it's shit."
**[Evan, 21 Dec 2026]** Every screen in every project is checked against these, and any fail blocks it:
- **U1 Built for the hand:** tap targets at least 44 x 44 px on a 390 px wide phone; the main action within thumb reach; nothing needs a hover.
- **U2 Readable:** nothing under 14 px, contrast at least 4.5 to 1 for body text, no text cut off, overlapping or running out of its box.
- **U3 Findable:** you can tell where you are, Back goes where you came from, and there is one obvious next step.
- **U4 Answers every touch:** every tap shows a change within 150 ms (pressed state, sheet opening, result), loading and empty states say what is happening and what to do.
- **U5 Works for everyone:** reduced-motion swaps movement for a fade, images and icons have labels for screen readers, and nothing relies on colour alone.

## The language of display

"We need to find this brand image, find this language of display, language of transferring information to
people." **[Evan, 19 Dec]** Every product shows a person's world in four layers: a scene of their own world,
zones in it that open, a map of what those things let them do, and the plain grid underneath as depth.

## Styles, and the wording to copy into a brief

**A. The ability map (the core).** "Almost like a skill tree or like an ability progression", "very dynamic and
very reactive"; the bar is "really advanced like Final Fantasy skill trees". The columns are "such a strong
connection with the system". **[Evan, 19 Dec]**
> An ABILITY BOARD in the spirit of Final Fantasy XII's License Board and Final Fantasy X's Sphere Grid, built
> visibly on the item-by-movement grid. Kinds of training as columns, read bottom to top; each move a node.
> Lit = you can do it tonight; dashed with + = one thing away; dim = needs other gear. Show the whole board at
> once so a far goal is visible. No lines at rest; on touch, draw the paths from the gear to its moves. When
> gear is added, light its new moves one after another along their paths. Matte, warm, crafted, not neon.
> Every node names a real move.
Pass example: map `g-empty-03` (a bench you don't own, dashed lines to the 6 moves it adds). Still wrong: it
reads as a chart; it needs life on touch.

**B. Painted scene with zones (big gear).** "Paintings of the scene with like polygonal zones that then open up
into a different interface." **[Evan, 19 Dec]**
> A HAND-PAINTED SCENE of this person's own space, gouache-like with visible brushwork, one fixed three-quarter
> angle, one warm light source from the upper left, a muted palette of the space's real materials (rubber
> floor, steel, timber, chalk). Paint only the gear they own, in its real place and at its real size. Leave
> clear negative space around each zone so it can be traced as a polygon. No text in the painting. Charming,
> calm, intentional: every object placed on purpose, nothing added for detail's sake.

**C. Secret of Mana-level room (backdrop only).** "A really beautifully polished like Secret of Mana level
visualization of the room", or "your embodiment of yourself enjoying themselves in the space". **[Evan, 19 Dec]**
SVG rectangles cannot reach this bar **[Inferred]**: it needs a real sprite pipeline (fixed low resolution, locked
palette, whole-number scaling, light as its own layer).
> A 16-BIT TOP-DOWN ROOM at the craft level of Secret of Mana's environments: a three-quarter overhead view, a
> locked palette of about 32 colours chosen per material, soft dithered shading, hand-painted light falling
> from one window, gentle ambient motion. The person's small figure is doing a move this room supports. Only
> their own gear, at its real size. It must look loved and finished, a place you'd want to be, not a diagram.
Fail example: room `f-garage-00`, flat rectangle sprites and "KB 35 #2 +2" tags: "awful shit pixel art that
looks like a 5-year-old did it like 10 years ago". **[Evan, 19 Dec]**

**D. The drawer (small items).** Bands, the recovery closet: "that would be where the drawer would excel". **[Evan, 19 Dec]**
> A PULL-OUT DRAWER seen from straight above, small gear knolled on dark foam at 90 degrees, each pocket cut to
> its outline, soft top light and real shadows, a masking-tape label on each item with its key number. Empty
> cut-outs with dashed edges mark at most 3 things worth adding.

**E. The diorama view (Evan's pick, 20 Dec 2026).** "It's like a diorama view." A bird's-eye, stroke-textured
scene with small living figures, accurate enough to read: "Something about this art style speaks to me" and "A path
to a pixel feel but enough accuracy to make it useful for certain view options." **[Evan, 20 Dec]**
- Groundwork: a living backdrop behind the skill tree and system views, "a scene of those gyms that you built ...
  with like little people like enjoying the stuff behind you as you're looking at the gear". Never the interface.
- Before Us: zoom in on the globe to "a bird's eye view of the ages" with the animals in it, starting at famous
  fossil sites "so then they have an idea of the type of environment". Research-backed, guesses labelled.
His reference: an aerial of three long-necked dinosaurs in grass cut by deep blue water. What makes it work
**[Inferred]**: two greens and one deep blue; texture from thousands of short directional strokes, not drawn
detail; small subjects in open space; bright colour only on the subjects; no outlines on the ground. Strokes are
fixed-size marks like pixels, but they fill true footprints, so a plan view stays usable. Crude pixel art still fails.
> A TOP-DOWN STROKE-TEXTURE VIEW of the space at true scale. Fill every surface with short, directional strokes
> of one fixed size (grass, rubber floor, timber), using at most three base colours and one bright accent saved
> for the person and the gear that matters right now. Things sit at their real footprint and position, so the
> view can be used as a plan. Small subjects, generous open space, soft shadows, no outlines on the ground, no
> text in the picture. Calm, confident, handmade.

## Words

| Instead of | Write |
| --- | --- |
| 2.3 m to the ceiling | The ceiling's too low for overhead presses |
| Your equipment unlocks new movement patterns | Your bench gives you dips, reverse hypers and feet-up push-ups |
| Lights 7 | Adds 7 movements |
| KB 35 #2 | Second 35 lb kettlebell |
| Protocol | A plan from your coach |

## References

Final Fantasy X's Sphere Grid and XII's License Board (Evan's pick); Secret of Mana's environments (Evan's
pick); Dragon Age: The Veilguard's web trees (core at centre, specialities at the edge); Hiroo Isono's forests
and light; Eastward (hand-painted light, never hide the player, elevation); Sea of Stars (16-bit with light
that turns warm to cool); the dinosaur diorama aerial (Evan's pick, 20 Dec). Gather named references before drawing; build rough versions before polishing one.

## Checks

The judge's checks are in `evals/judge/checks.md` (screen walk) and `unlocks/judge/checks.md` (gear prototypes).
