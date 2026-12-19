// How many booster packs a sealed product holds, read from its name and TCGplayer's description of it. tools/tcgplayer.mjs
// writes it beside each product in tcgp/; the page works out a price a pack from it, so a wrong count is worse than none:
// whenever the words don't settle it, this says nothing (null).
//
// From the name: "Booster Pack" is 1, "Booster Pack Art Bundle [Set of 4]" is 4, a "2-Pack Blister" or "3 Pack Blisters" 2 or 3.
// A name that is several things sold as one ("[Set of 3]", "Mini Tin 4-Pack", "4 Mini Tins + 4 Promo Cards", "Elite Trainer
// Box and Pokeball") is left blank: its description may be of only one of them. Japanese products come with no description,
// so only their single packs have a count.
//
// From the description, line by line (a line ends at a break or a bullet, never in the middle of a list):
//   • a line of the list of contents that starts with its count ("• 16 booster packs from Scarlet & Violet—151",
//     "Two other Sun & Moon Series booster packs") is one part; different parts are added up (6 Black Bolt and 6 White
//     Flare booster packs are 12), the same line said twice is said once;
//   • a sentence ("…with 30 total booster packs…", "three Platinum Series booster packs, and one Diamond & Pearl
//     Series booster pack") must agree with the list, or with the other sentences when there is no list;
//   • a number counts only when booster packs follow it within eight words of the same line and no other number comes
//     between ("2 plastic condition markers • 16 booster packs" is 16, not 2), the words between aren't "cards" ("10
//     Additional Game Cards booster packs" is the name of a kind of pack), and it is at most a booster box's 36 (the "151"
//     in "Scarlet & Violet—151 booster packs" is the set's name).
// Anything that disagrees — "six booster packs" in the words and "10 booster packs" in the list — is left blank, and so is
// a count that is only of "additional" packs ("4 additional booster packs, so you get 12 in all").
//
// Checked against every sealed product in TCGplayer's list: test/check.cjs holds the hard cases.
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, sixteen: 16, eighteen: 18, twenty: 20, thirty: 30, 'twenty-four': 24, 'thirty-six': 36 };
const WORDS = Object.keys(NUMW).sort((a, b) => b.length - a.length).join('|');
const PACKS = new RegExp(`(?<![\\w-])(\\d{1,3}|${WORDS})[ \\t]+(?:(?!(?:\\d{1,2}|${WORDS})(?![\\w-])|cards\\b)[^\\s.,;:!?•]+:?[ \\t]+){0,8}?(?:booster|expansion) packs?\\b`, 'ig');
const SMALL = 'two|three|four|five|six|seven|eight|nine|ten';
const MANY = new RegExp(`\\bset of \\d|\\b\\d+-pack\\b(?! blister)|\\+|\\b(?:[2-9]|${SMALL})\\s+(?:[\\w'’-]+\\s+){0,2}(?:tins|boxes|blisters|collections|decks|bundles|chests|balls)\\b`, 'i');
const BLISTER = new RegExp(`\\b(\\d|${SMALL})[- ]Pack Blisters?\\b`, 'i');
// two things sold together ("Elite Trainer Box and Pokeball", "Binder & Poster Collection"), each of which may hold packs
const THING = /\b(?:box|tins?|ball|pokeball|bundle|calendar|binder|chest|collection|blister|deck|portfolio)\b/i;
const two = n => { const s = n.split(/ (?:and|&|\+) /i); return s.length > 1 && THING.test(s[0]) && THING.test(s.slice(1).join(' ')); };
// "4 additional booster packs" said alone is only some of them ("…so you get 12 in all")
const MORE = /\b(?:additional|other|more|extra|bonus)\b/i;
const num = s => NUMW[s.toLowerCase()] || +s;
const sum = ks => ks.reduce((a, b) => a + b, 0);
// several counts said together: their total, unless one of them is already the others added up ("16 booster packs: 8 of one, 8 of another")
const together = ks => { const m = Math.max(...ks); return ks.length > 2 && m * 2 === sum(ks) ? m : sum(ks); };

export function packsOf(name, desc) {
  name = String(name || '');
  const n = name.replace(/\s*\[[^\]]*\]\s*/g, ' ').trim(), set = name.match(/\[Set of (\d+)\]/i);
  if (set && /\bbooster pack\b/i.test(name)) return +set[1];
  if (/\b(sleeved )?booster pack$/i.test(n)) return 1;
  if (set) return null;
  const bl = n.match(BLISTER); if (bl) return num(bl[1]);
  if (MANY.test(name) || two(n)) return null;
  const text = String(desc || '').replace(/<\/?(?:br|p|li|ul|ol|div|h\d)\b[^>]*>/gi, '\n').replace(/<\/?(?:strong|em|b|i|a|span|font|small|u|sup|sub)\b[^>]*>/gi, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&');
  const parts = new Map(), said = []; let whole = false, onlyMore = true;
  for (const raw of text.split(/\n|•/)) {
    const line = raw.replace(/\s+/g, ' ').trim(), hits = [...line.matchAll(PACKS)]; if (!hits.length) continue;
    const ks = hits.map(h => num(h[1])).filter(k => k >= 1 && k <= 36); if (!ks.length) continue;
    const k = together(ks); if (k > 36) continue;
    const more = hits.every(h => MORE.test(h[0])); if (!more) whole = true;
    if (/^[(*–-]?\s*$/.test(line.slice(0, hits[0].index))) { parts.set(line.toLowerCase(), k); if (!more) onlyMore = false; } else said.push(k);
  }
  // a list whose only packs are "additional" ones leaves out the rest ("Each Build & Battle Box holds four booster packs …
  // • 4 additional booster packs, so you get 12 in all")
  if (parts.size && onlyMore) return null;
  const listed = parts.size ? together([...parts.values()]) : null;
  const all = listed != null ? [listed, ...said] : said;
  return whole && all.every(k => k === all[0]) ? all[0] : null;
}
