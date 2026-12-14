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
// type] (prices by version: [market, low, mid]), and its sealed products, the things a shop sells unopened (packs,
// blisters, bundles, Elite Trainer Boxes, booster boxes, tins, collections): [name, product, packs, prices], packs being
// how many booster packs are inside as TCGplayer's own description says (blank where it doesn't say, or says two things).
// tcgp/sealed.json lists every sealed product for the page's shop search, and tcgp/h/<set>.json keeps each sealed
// product's market price over time: each copy adds the day's price (or replaces a price from under a week before), and
// tools/tcgp-history.py filled in the past from tcgcsv.com's daily archives (the 1st and 15th of each month from
// February 2024). Pictures are not copied: they are TCGplayer's own (tcgplayer-cdn.tcgplayer.com/product/<id>_400w.jpg),
// which do send a CORS header.
//
// The new copy is made in tcgp.new/ and checked (tools/tcgp-check.mjs) against the copy it would replace before it takes
// its place: if anything is wrong — a set TCGplayer's answer left out, a card the page needs gone, a price that isn't
// one — the old copy stays and it says why. A set TCGplayer really took down passes with --allow-drops.
import { mkdir, writeFile, readFile, rm, rename } from 'node:fs/promises';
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
// Sealed products. A product with no card number and no rarity is something sold unopened; code cards (a code for the
// online game, one in every pack), and the cases, cartons and displays shops buy them in, are left out, and so is anything with
// no price. How many booster packs it holds is read from its name ("Booster Pack", "Art Bundle [Set of 4]") or from
// TCGplayer's description ("9 … booster packs", "six … booster packs"; never more than a booster box's 36, so the "151"
// in "Scarlet & Violet 151 booster packs" is the set's name, not a count); a set of several things, or several of one
// ("Mini Tin 4-Pack"), whose description may be of only one of them, or a description that gives two numbers, is left
// blank rather than guessed. Japanese products come with no description, so only their single packs have a count.
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, sixteen: 16, eighteen: 18, twenty: 20, thirty: 30, 'twenty-four': 24, 'thirty-six': 36 };
const PACKS = new RegExp(`\\b(\\d{1,3}|${Object.keys(NUMW).sort((a, b) => b.length - a.length).join('|')})\\s+(?:[^\\s.,;:!?]+:?\\s+){0,8}?(?:booster|expansion) packs?\\b`, 'ig');
const sealedKind = p => !ext(p, 'Number') && !ext(p, 'Rarity') && !/\bcode card\b/i.test(p.name || '') && !/\b(case|display|carton)\b/i.test(p.name || '');
function packsOf(p) {
  const name = String(p.name || ''), n = name.replace(/\s*\[[^\]]*\]\s*/g, ' ').trim(), set = name.match(/\[Set of (\d+)\]/i);
  if (set && /\bbooster pack\b/i.test(name)) return +set[1];
  if (/\b(sleeved )?booster pack$/i.test(n)) return 1;
  if (set || (/\b\d+-Pack\b/i.test(n) && !/\bPack Blister\b/i.test(n))) return null;
  const text = String(ext(p, 'CardText') || '').replace(/<[^>]+>/g, '\n').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&');
  const got = new Set([...text.matchAll(PACKS)].map(x => NUMW[x[1].toLowerCase()] || +x[1]).filter(k => k >= 1 && k <= 36));
  return got.size === 1 ? [...got][0] : null;
}
// a set's file, a row a line, so a week's new prices are a change to the lines that changed and not to the whole file
const setFile = d => JSON.stringify(d).replace(/\],\[/g, '],\n[').replace(/\],"s":\[\[/, '],\n"s":[[');
// a set's sealed prices over time: the days, then a product a line, each its market price on those days (null: none)
const histFile = h => '{"id":' + h.id + ',"d":' + JSON.stringify(h.d) + ',"p":{\n' + Object.entries(h.p).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '}}\n';
const DAYMS = 864e5, made = new Date().toISOString().slice(0, 10);
async function oldHist(id) { try { return JSON.parse(await readFile(join(OUT, 'h', `${id}.json`), 'utf8')); } catch (e) { return null; } }
// today's market prices added to what the copy before held; a price from under a week before is replaced, so running
// this twice in a week doesn't crowd the chart. A product TCGplayer no longer lists is dropped with its prices.
function addDay(old, id, sealed) {
  const d = old && Array.isArray(old.d) ? old.d.slice() : [], p = {};
  const last = d[d.length - 1], same = last && (new Date(made) - new Date(last)) / DAYMS < 6;
  if (same) d[d.length - 1] = made; else d.push(made);
  for (const r of sealed) {
    const was = old && old.p && Array.isArray(old.p[r[1]]) ? old.p[r[1]].slice(0, d.length - 1) : []; // the days before today's
    while (was.length < d.length - 1) was.unshift(null);
    was.push(goRate(r[3]));
    p[r[1]] = was;
  }
  // days before any of them had a price are left off
  let k = 0; while (k < d.length - 1 && Object.values(p).every(v => v[k] == null)) k++;
  if (k) { d.splice(0, k); for (const v of Object.values(p)) v.splice(0, k); }
  return { id, d, p };
}
// a sealed product's going rate: its market price (what it has sold for lately); its only version is usually "normal"
const goRate = pr => { for (const v of Object.values(pr || {})) if (v && v[0] != null) return v[0]; return null; };
const sealedAll = [];
function typeOf(p) {
  const raw = (ext(p, 'Card Type') || ext(p, 'CardType')).trim(), w = raw.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const ts = [...new Set(w.map(x => TYPE_OF[x]).filter(Boolean))];
  const t = w.includes('energy') ? 'Energy' : w.some(x => TRAINER.test(x)) ? 'Trainer' : ts.length === 1 ? ts[0] : '';
  if (!t && raw) untyped.set(raw, (untyped.get(raw) || 0) + 1);
  return t;
}

await rm(NEW, { recursive: true, force: true }); await mkdir(join(NEW, 'h'), { recursive: true });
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
    const sealed = products.filter(sealedKind).map(p => [String(p.name || '').replace(/\s+/g, ' ').trim(), p.productId, packsOf(p), by.get(p.productId) || {}])
      .filter(r => r[0] && Object.keys(r[3]).length).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }) || a[1] - b[1]);
    // a release date is stamped at midnight; a set stamped with the time of the last copy has none
    const date = /T00:00:00/.test(g.publishedOn || '') ? String(g.publishedOn).slice(0, 10) : '';
    sets.push([g.groupId, lang, String(g.abbreviation || '').trim(), String(g.name || '').trim(), date, list.length]);
    const file = { id: g.groupId, lang, name: g.name, c: list }; if (sealed.length) file.s = sealed;
    await writeFile(join(NEW, `${g.groupId}.json`), setFile(file)); // a row a line: no "],[" is inside a row
    if (sealed.length) {
      for (const r of sealed) sealedAll.push([g.groupId, r[1], r[0], r[2], goRate(r[3]), date]);
      await writeFile(join(NEW, 'h', `${g.groupId}.json`), histFile(addDay(await oldHist(g.groupId), g.groupId, sealed)));
    }
  });
}
sets.sort((a, b) => a[1].localeCompare(b[1]) || b[4].localeCompare(a[4]) || a[0] - b[0]);
await writeFile(join(NEW, 'sets.json'), JSON.stringify({
  made, from: 'TCGplayer, via tcgcsv.com', cols: ['id', 'lang', 'code', 'name', 'date', 'cards'], sets
}).replace(/\],\[/g, '],\n['));
// every sealed product, newest set first, for the page's shop search: [set, product, name, packs, going rate]
sealedAll.sort((a, b) => b[5].localeCompare(a[5]) || a[0] - b[0] || a[2].localeCompare(b[2], 'en', { numeric: true }));
await writeFile(join(NEW, 'sealed.json'), JSON.stringify({ made, cols: ['set', 'product', 'name', 'packs', 'rate'], rows: sealedAll.map(r => r.slice(0, 5)) }).replace(/\],\[/g, '],\n['));
console.log(`${sets.length} sets, ${cards} cards, ${priced} with a price, ${sealedAll.length} sealed products (${sealedAll.filter(r => r[3]).length} with a count of packs)`);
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
