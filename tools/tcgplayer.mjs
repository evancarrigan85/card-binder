// A copy of TCGplayer's list of Pokémon cards — every set, English and Japanese, with each card's number, name, picture
// and market prices — for the cards the card library (TCGdex) has no picture or price for: sets it hasn't added yet
// (McDonald's 2026), and Japanese cards, which TCGdex prices only in euros and often has no picture of.
//
// It reads tcgcsv.com, which republishes TCGplayer's own catalogue and prices once a day, free and with no key. The page
// can't read tcgcsv.com itself (it sends no CORS header, so a browser refuses its answers to another site), so this
// copies what the page needs into tcgp/, which GitHub Pages serves beside it. Run it, then commit tcgp/, whenever the
// prices should be brought up to date (the copy in tcgp/sets.json says the day it was made):
//
//   node tools/tcgplayer.mjs            (Node 18 or later; in a container behind a proxy, NODE_USE_ENV_PROXY=1)
//
// It writes tcgp/sets.json, one line per set, and tcgp/<set>.json, its cards: [number, name, product, rarity, prices,
// type] (prices by version: [market, low, mid]). Pictures are not copied: they are
// TCGplayer's own (tcgplayer-cdn.tcgplayer.com/product/<id>_400w.jpg), which do send a CORS header.
//
// The new copy is made in tcgp.new/ and checked (tools/tcgp-check.mjs) against the copy it would replace before it takes
// its place: if anything is wrong — a set TCGplayer's answer left out, a card the page needs gone, a price that isn't
// one — the old copy stays and it says why. A set TCGplayer really took down passes with --allow-drops.
import { mkdir, writeFile, rm, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { checkCopy } from './tcgp-check.mjs';

const OUT = process.argv.slice(2).find(a => !a.startsWith('--')) || 'tcgp', NEW = OUT + '.new', OLD = OUT + '.old';
const BASE = 'https://tcgcsv.com/tcgplayer';
const LANGS = { 3: 'en', 85: 'ja' }; // TCGplayer's "Pokemon" and "Pokemon Japan"
const HEADERS = { 'User-Agent': 'card-binder (a fan-made card binder page)', Accept: 'application/json' };

async function get(path, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(`${BASE}/${path}`, { headers: HEADERS });
      if (!r.ok) throw new Error(`${r.status} for ${path}`);
      const d = await r.json();
      if (d.success === false) throw new Error(`no success for ${path}: ${JSON.stringify(d.errors || '')}`);
      return d.results || [];
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise(f => setTimeout(f, 1500 * i));
    }
  }
}
async function pool(list, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < list.length) { const x = list[i++]; await fn(x); } }));
}
const ext = (p, k) => ((p.extendedData || []).find(e => e.name === k) || {}).value || '';
// "Reverse Holofoil" → "reverseHolofoil", the page's own names for a card's versions
const ver = s => String(s || '').trim().replace(/ (\w)/g, (m, x) => x.toUpperCase()).replace(/^./, x => x.toLowerCase());
const cents = n => (typeof n === 'number' && isFinite(n) ? Math.round(n * 100) / 100 : null);
// a card's type, in the page's words (TYPES in tcgp-check.mjs). TCGplayer writes it many ways ("Card Type" in the English
// list, "CardType" in the Japanese; "Dark", "Trainer - Item", "Basic Fire Energy", "Supporter"), so it goes by the words:
// any Energy is Energy, any kind of Trainer card is Trainer, and a Pokémon is the one type it names. A card of two types,
// or with no word known here, is left blank (the page then goes by what is printed); the words left out are counted at
// the end so a new one can be added.
const TYPE_OF = { grass: 'Grass', fire: 'Fire', water: 'Water', lightning: 'Lightning', lighnting: 'Lightning', electric: 'Lightning',
  psychic: 'Psychic', fighting: 'Fighting', darkness: 'Darkness', dark: 'Darkness', metal: 'Metal', fairy: 'Fairy', dragon: 'Dragon',
  colorless: 'Colorless', normal: 'Colorless' };
const TRAINER = /^(trainer|item|supporter|support|stadium|tool|tm|technical|machine)$/;
const untyped = new Map();
function typeOf(p) {
  const raw = (ext(p, 'Card Type') || ext(p, 'CardType')).trim(), w = raw.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const ts = [...new Set(w.map(x => TYPE_OF[x]).filter(Boolean))];
  const t = w.includes('energy') ? 'Energy' : w.some(x => TRAINER.test(x)) ? 'Trainer' : ts.length === 1 ? ts[0] : '';
  if (!t && raw) untyped.set(raw, (untyped.get(raw) || 0) + 1);
  return t;
}

await rm(NEW, { recursive: true, force: true }); await mkdir(NEW, { recursive: true });
const sets = [];
let cards = 0, priced = 0;
for (const [cat, lang] of Object.entries(LANGS)) {
  const groups = await get(`${cat}/groups`);
  await pool(groups, 4, async g => {
    const [products, prices] = await Promise.all([get(`${cat}/${g.groupId}/products`), get(`${cat}/${g.groupId}/prices`)]);
    const by = new Map();
    for (const x of prices) {
      // an asking price more than ten times what the card sells for is a seller's placeholder (a $1,400 Vaporeon Star
      // listed at $99,999.99), not a price: it is left out
      const v = ver(x.subTypeName), m = cents(x.marketPrice), sane = p => (m != null && p != null && p > m * 10 ? null : p), lo = sane(cents(x.lowPrice)), mid = sane(cents(x.midPrice));
      if (!v || (m == null && lo == null && mid == null)) continue;
      if (!by.has(x.productId)) by.set(x.productId, {});
      by.get(x.productId)[v] = [m, lo, mid];
    }
    // a card has a number; boxes, packs, tins and code cards don't
    const list = products.filter(p => ext(p, 'Number')).map(p => {
      const no = ext(p, 'Number').trim();
      const name = String(p.name || '').replace(/\s+-\s+[^-]*\d[^-]*$/, '').trim(); // "Dewgong - 084/080" → "Dewgong"
      const pr = by.get(p.productId) || {};
      if (Object.keys(pr).length) priced++;
      return [no, name, p.productId, ext(p, 'Rarity'), pr, typeOf(p)];
    });
    if (!list.length) return;
    list.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }) || a[2] - b[2]);
    cards += list.length;
    // a release date is stamped at midnight; a set stamped with the time of the last copy has none
    const date = /T00:00:00/.test(g.publishedOn || '') ? String(g.publishedOn).slice(0, 10) : '';
    sets.push([g.groupId, lang, String(g.abbreviation || '').trim(), String(g.name || '').trim(), date, list.length]);
    await writeFile(join(NEW, `${g.groupId}.json`), JSON.stringify({ id: g.groupId, lang, name: g.name, c: list }).replace(/\],\[/g, '],\n[')); // a card a line: no "],[" is inside a row
  });
}
sets.sort((a, b) => a[1].localeCompare(b[1]) || b[4].localeCompare(a[4]) || a[0] - b[0]);
await writeFile(join(NEW, 'sets.json'), JSON.stringify({
  made: new Date().toISOString().slice(0, 10), from: 'TCGplayer, via tcgcsv.com', cols: ['id', 'lang', 'code', 'name', 'date', 'cards'], sets
}).replace(/\],\[/g, '],\n['));
console.log(`${sets.length} sets, ${cards} cards, ${priced} with a price`);
if (untyped.size) console.log('types left blank: ' + [...untyped].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ×${n}`).join(', '));
const r = await checkCopy(NEW, { against: existsSync(join(OUT, 'sets.json')) ? OUT : null, allowDrops: process.argv.includes('--allow-drops') });
for (const n of r.notes) console.log('note: ' + n);
if (r.problems.length) {
  for (const p of r.problems) console.log('PROBLEM: ' + p);
  console.log(`The new copy is left in ${NEW}/ to look at; ${OUT}/ is unchanged.`);
  process.exit(1);
}
// the checked copy takes the old one's place in one step (a set TCGplayer took down leaves no file behind)
await rm(OLD, { recursive: true, force: true });
if (existsSync(OUT)) await rename(OUT, OLD);
await rename(NEW, OUT); await rm(OLD, { recursive: true, force: true });
console.log(`checked, and now in ${OUT}/`);
