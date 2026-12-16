// The sample binder a newcomer can look around before adding a card of their own (“Look around a sample binder” on the
// first screen): the eval fixture's cards that the card library has, with their pictures and the prices of the day the
// fixture was made, and its wishlist. `node tools/sample.mjs` writes sample.json beside the page from
// evals/fixtures/binder.json (made by `node evals/run.mjs --fixture`); the page fetches it only when asked.
import fs from 'node:fs'; import path from 'node:path';
const DIR = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const f = JSON.parse(fs.readFileSync(path.join(DIR, 'evals/fixtures/binder.json'), 'utf8'));
const cards = Object.fromEntries(Object.entries(f.cards).filter(([id, o]) => !/^(x-|ja-)/.test(id) && o.c.img));
const out = { about: 'A sample binder to look around, from evals/fixtures/binder.json by tools/sample.mjs', made: f.made, cards, wish: f.wish };
fs.writeFileSync(path.join(DIR, 'sample.json'), JSON.stringify(out).replace(/\},"(?=[^"]+":\{"q")/g, '},\n"') + '\n');
console.log(`sample.json: ${Object.keys(cards).length} cards, ${Object.keys(f.wish).length} on the wishlist, prices of ${f.made}`);
