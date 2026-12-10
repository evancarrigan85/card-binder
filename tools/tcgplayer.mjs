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
// It writes tcgp/sets.json, one line per set, and tcgp/<set>.json, its cards. Pictures are not copied: they are
// TCGplayer's own (tcgplayer-cdn.tcgplayer.com/product/<id>_400w.jpg), which do send a CORS header.
import { mkdir, writeFile, readdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = process.argv[2] || 'tcgp';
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

await mkdir(OUT, { recursive: true });
const sets = [];
let cards = 0, priced = 0;
for (const [cat, lang] of Object.entries(LANGS)) {
  const groups = await get(`${cat}/groups`);
  await pool(groups, 4, async g => {
    const [products, prices] = await Promise.all([get(`${cat}/${g.groupId}/products`), get(`${cat}/${g.groupId}/prices`)]);
    const by = new Map();
    for (const x of prices) {
      const v = ver(x.subTypeName), m = cents(x.marketPrice), lo = cents(x.lowPrice), mid = cents(x.midPrice);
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
      return [no, name, p.productId, ext(p, 'Rarity'), pr];
    });
    if (!list.length) return;
    list.sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }) || a[2] - b[2]);
    cards += list.length;
    // a release date is stamped at midnight; a set stamped with the time of the last copy has none
    const date = /T00:00:00/.test(g.publishedOn || '') ? String(g.publishedOn).slice(0, 10) : '';
    sets.push([g.groupId, lang, String(g.abbreviation || '').trim(), String(g.name || '').trim(), date, list.length]);
    await writeFile(join(OUT, `${g.groupId}.json`), JSON.stringify({ id: g.groupId, lang, name: g.name, c: list }).replace(/\}\],\[/g, '}],\n['));
  });
}
sets.sort((a, b) => a[1].localeCompare(b[1]) || b[4].localeCompare(a[4]) || a[0] - b[0]);
// a set TCGplayer has taken down leaves no file behind
const keep = new Set(sets.map(s => `${s[0]}.json`));
for (const f of await readdir(OUT)) if (/^\d+\.json$/.test(f) && !keep.has(f)) await unlink(join(OUT, f));
await writeFile(join(OUT, 'sets.json'), JSON.stringify({
  made: new Date().toISOString().slice(0, 10), from: 'TCGplayer, via tcgcsv.com', cols: ['id', 'lang', 'code', 'name', 'date', 'cards'], sets
}).replace(/\],\[/g, '],\n['));
console.log(`${sets.length} sets, ${cards} cards, ${priced} with a price → ${OUT}/`);
