// THE CORRECTNESS EVAL: does the page find the right card, and pair it with the right prices? Every answer it is scored
// against was checked straight against the card library and TCGplayer's list by evals/verify-cases.mjs, never through
// the page. Five parts, each 0–1, weighted into a score out of 100:
//   identify (35)  a photo's reading (what the reader says is printed on the card, noisy as readings are) → the card.
//                  The right card found: 1; offered among choices: 0.6; an honest "choose"/"missing" where the case
//                  asks for one: 1. A wrong card picked is worse than none: it is counted on its own (wrong) and scores 0.
//   search (25)    what she types into Add › Search → where the card she means comes in the results (first 1, top 3
//                  0.75, top 10 0.5, the first page 0.25).
//   sets (15)      each library set → the TCGplayer group its prices and packs come from (a wrong group: 0 and counted).
//   sealed (15)    the packs inside the shops' products of the sets from 2023 on, which the price per pack rests on:
//                  how many of the products whose contents are fixed (a booster pack 1, a bundle 6, a box 36, an Elite
//                  Trainer Box 9, a Pokémon Center one 11, a Build & Battle Box 4, a 3-pack blister 3) have the right
//                  count (a wrong count: 0 and counted; no count: half).
//   coverage (10)  the binder's own cards after a load: the share with a picture, a price and a rarity.
//   holdout (0)    searches held out of search.json, never tried while changing the search: reported, not counted,
//                  so a gain on search.json can be seen to carry over (or not) to queries it wasn't tuned on.
import fs from 'node:fs'; import path from 'node:path';
import { open, readJSON, ROOT, fixture } from './lib.mjs';

export const WEIGHTS = { identify: 35, search: 25, sets: 15, sealed: 15, coverage: 10, holdout: 0 };
const rank = (ids, ok) => { const i = ids.findIndex(ok); return i < 0 ? [0, null] : [i === 0 ? 1 : i < 3 ? 0.75 : i < 10 ? 0.5 : i < 30 ? 0.25 : 0, i + 1]; };
const nm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

export async function identify(p) {
  const { cases } = readJSON('cases/identify.json'), rows = [];
  for (const k of cases) {
    const r = await p.evaluate(async g => { try { const m = await window.cardBinder.matchGuess(g);
      return { status: m.status, card: m.card && m.card.id, options: (m.options || []).map(o => o.id) }; } catch (e) { return { status: 'error', err: String(e.message || e) }; } }, { language: 'english', finish: '', ...k.read });
    let s = 0, wrong = false;
    if (k.want) { if (r.status === 'found') { if (r.card === k.want) s = 1; else wrong = true; } else if (r.status === 'choose' && r.options.includes(k.want)) s = 0.6; }
    else { const ok = k.status.split('|');
      if (r.status === 'found') { if (k.allow && r.card === k.allow) s = 1; else wrong = true; } else if (ok.includes(r.status)) s = 1; }
    rows.push({ id: k.id, s, wrong, got: r.status === 'found' ? r.card : r.status + (r.options && r.options.length ? ` (${r.options.length})` : '') });
  }
  return part(rows);
}
export async function search(p, file = 'cases/search.json') {
  const { cases } = readJSON(file), rows = [];
  for (const k of cases) {
    const got = await p.evaluate(async q => { try { return await window.cardBinder.findCards(q); } catch (e) { return { err: String(e.message || e) }; } }, k.q);
    const list = Array.isArray(got) ? got : [], w = k.want;
    const ok = typeof w === 'string' ? c => c.id === w : c => (!w.set || c.set === w.set) && (!w.name || nm(c.name) === nm(w.name));
    const [s, at] = rank(list, ok);
    rows.push({ id: k.q, s, at, n: list.length, err: got.err });
  }
  return part(rows);
}
export async function sets(p) {
  const { cases } = readJSON('cases/sets.json'), rows = [];
  for (const k of cases) {
    const g = await p.evaluate(id => window.cardBinder.tgFor(id), k.set);
    const s = g && g.id === k.tg ? 1 : 0; rows.push({ id: k.set, s, wrong: !!g && !s, got: g ? g.name : null });
  }
  return part(rows);
}
// the products whose contents never change from set to set, by the end of their name
export const KINDS = [[/ Sleeved Booster Pack$/, 1], [/ Booster Pack$/, 1], [/ Booster Bundle$/, 6], [/ Booster Box$/, 36],
  [/ Pokemon Center Elite Trainer Box$/, 11], [/ Elite Trainer Box$/, 9], [/ Build & Battle Box$/, 4], [/ 3 Pack Blister$/, 3]];
export function sealed() {
  const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'tcgp', 'sets.json'), 'utf8')), from = new Map(S.sets.map(r => [r[0], r]));
  const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'tcgp', 'sealed.json'), 'utf8')), rows = [];
  for (const [set, product, name, packs] of all.rows) {
    const s = from.get(set); if (!s || s[1] !== 'en' || s[4] < '2023-03-31') continue;
    const bare = name.replace(/\s*\[[^\]]*\]/g, '').trim();
    // several things sold as one ([Set of 2], a 2-Pack, "… and …") hold more than one product's packs
    if (/\b(case|display|half|mini|enhanced|art bundle)\b|\b\d+-Pack\b| and /i.test(bare) || /\[Set of/i.test(name)) continue;
    const k = KINDS.find(([re]) => re.test(bare)); if (!k) continue;
    const s1 = packs === k[1] ? 1 : packs == null ? 0.5 : 0;
    rows.push({ id: `${product} ${name}`, s: s1, wrong: packs != null && packs !== k[1], got: packs, want: k[1] });
  }
  return part(rows);
}
export async function coverage(browser, base) {
  const db = fixture(), p = await open(browser, base, 'desktop', db);
  await p.goto(base + '#binder'); await p.waitForSelector('.pocket[data-card]', { timeout: 90000 });
  // what the page holds of each card once it has filled them in (prices and rarities come after the first picture)
  let r; for (let i = 0; i < 40; i++) { await p.waitForTimeout(1500);
    r = await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); return Object.entries(d.cards).map(([id, o]) => {
      const c = o.c || {}, pr = (c.p && Object.values(c.p).some(v => v && (v.m ?? v.mid ?? v.lo) != null)) || c.cm != null;
      return { id, pic: !!(c.img || c.big), price: !!pr, rarity: !!c.rarity && !/^(none|unknown)$/i.test(c.rarity) }; }); });
    if (i > 3 && r.every(x => x.price)) break; }
  const shown = await p.evaluate(() => [...document.querySelectorAll('.pocket[data-card] img')].filter(i => i.complete && i.naturalWidth > 0).length);
  await p.context().close();
  const rows = r.map(x => ({ id: x.id, s: (x.pic + x.price + x.rarity) / 3, miss: ['pic', 'price', 'rarity'].filter(k => !x[k]).join(' ') || undefined }));
  return { ...part(rows), shownPictures: shown };
}
function part(rows) { return { score: +(rows.reduce((a, r) => a + r.s, 0) / (rows.length || 1)).toFixed(4), n: rows.length, wrong: rows.filter(r => r.wrong).length,
  misses: rows.filter(r => r.s < 1).map(r => ({ ...r })) }; }

export async function correctEval(browser, base, only) {
  const p = await open(browser, base, 'desktop', null);
  await p.goto(base + '#add'); await p.waitForSelector('#sQ');
  const parts = {}, want = k => !only || only.includes(k);
  if (want('identify')) parts.identify = await identify(p);
  if (want('search')) parts.search = await search(p);
  if (want('holdout')) parts.holdout = await search(p, 'cases/search-holdout.json');
  if (want('sets')) parts.sets = await sets(p);
  const errors = p.errors.slice(); await p.context().close();
  if (want('sealed')) parts.sealed = sealed();
  if (want('coverage')) parts.coverage = await coverage(browser, base);
  let sum = 0, w = 0; for (const [k, v] of Object.entries(parts)) { sum += WEIGHTS[k] * v.score; w += WEIGHTS[k]; process.stdout.write(`  correct ${k} ${(100 * v.score).toFixed(1)} (${v.n}${v.wrong ? `, ${v.wrong} wrong` : ''})${WEIGHTS[k] ? '' : ' not counted'}\n`); }
  return { score: w ? +(100 * sum / w).toFixed(2) : null, wrong: Object.values(parts).reduce((a, v) => a + (v.wrong || 0), 0), parts, errors };
}
