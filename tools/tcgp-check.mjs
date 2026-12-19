// Checks a copy of TCGplayer's list (tcgp/) before the page is given it: tools/tcgplayer.mjs runs it on a new copy and
// keeps the old one if anything is wrong, and test/check.cjs runs it on the copy in the folder.
//
//   node tools/tcgp-check.mjs [dir] [--against <older copy>] [--allow-drops]
//
// It fails on: a file that doesn't read or isn't one row a line, a column or a row of the wrong shape, a type the page doesn't know, a set whose file is missing or holds a
// different number of cards than the index says, a product number used twice, a price that isn't a sum of money, a card
// or sealed product this page is known to need that isn't there as it should be, a sealed product the index of them
// (sealed.json) doesn't list as its set does, prices over time (h/) that don't fit the set's sealed products or don't
// reach the copy's day, and, against an older copy, a set or a share of a set's cards gone (TCGplayer does take sets
// down, so --allow-drops lets that through once it has been looked at), or days of prices over time lost.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

// cards the page's checks and her binder rest on: [set, number, product, name, type]
export const KNOWN = [
  [24459, '084/080', 655863, 'Dewgong', 'Water'],      // M2 Inferno X (Japanese): her Dewgong
  [24938, '013/015', 730430, 'Eevee', 'Colorless'],    // McDonald's Promos 2026, a set the card library doesn't have
  [24938, '008/015', 730423, 'Tyranitar', 'Darkness'], // TCGplayer writes this one's type "Dark"
  [24163, '009/015', 614378, 'Umbreon', 'Darkness'],   // McDonald's Promos 2024: the library's MCD24 is TCGplayer's M24
  [24451, '001', 654594, 'Meganium', 'Grass'],         // the Mega Evolution promos, which the library has no pictures of
  [604, '004/102', 42382, 'Charizard', 'Fire'],        // Base Set
];
// sealed products the page's checks rest on: [set, product, name, booster packs inside]
export const KNOWN_SEALED = [
  [24448, 654144, 'Phantasmal Flames Booster Pack', 1],
  [24448, 654160, 'Phantasmal Flames Booster Bundle', 6],
  [24448, 654136, 'Phantasmal Flames Elite Trainer Box', 9],
  [24448, 654137, 'Phantasmal Flames Booster Box', 36],
];
// a card's type, as the page names them (PTYPES in index.html); '' when TCGplayer gives none the page can use
export const TYPES = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon', 'Colorless', 'Trainer', 'Energy'];
const COLS = ['id', 'lang', 'code', 'name', 'date', 'cards'], SCOLS = ['set', 'product', 'name', 'packs', 'rate'];
const money = p => typeof p === 'number' && isFinite(p) && p >= 0 && p < 1e6;
const priceBad = pr => !pr || typeof pr !== 'object' || Array.isArray(pr) || Object.entries(pr).some(([v, x]) => !/^[a-z0-9][A-Za-z0-9]*$/.test(v) || !Array.isArray(x) || x.length !== 3 || x.some(p => p !== null && !money(p)) || x.every(p => p === null));
const goRate = pr => { for (const v of Object.values(pr || {})) if (v && v[0] != null) return v[0]; return null; };
const DAY = /^\d{4}-\d\d-\d\d$/;

export async function checkCopy(dir, { against = null, allowDrops = false, now = new Date() } = {}) {
  const problems = [], notes = [], bad = m => { if (problems.length < 40) problems.push(m); else if (problems.length === 40) problems.push('… and more'); };
  let idx;
  try { idx = JSON.parse(await readFile(join(dir, 'sets.json'), 'utf8')); } catch (e) { return { problems: [`${dir}/sets.json doesn't read: ${e.message}`], notes, stats: {} }; }
  if (JSON.stringify(idx.cols) !== JSON.stringify(COLS)) bad(`sets.json columns are ${JSON.stringify(idx.cols)}, not ${JSON.stringify(COLS)}`);
  if (!DAY.test(idx.made || '')) bad(`sets.json's day it was made isn't a date: ${idx.made}`);
  else if (new Date(idx.made + 'T00:00:00Z') > new Date(now.getTime() + 864e5)) bad(`sets.json says it was made on ${idx.made}, after today`);
  if (!Array.isArray(idx.sets) || !idx.sets.length) return { problems: problems.concat('sets.json lists no sets'), notes, stats: {} };
  const ids = new Set(), pids = new Map(), rowsOf = new Map(), sealedOf = new Map(); let cards = 0, priced = 0, typed = 0, sealed = 0, packed = 0, days = 0;
  for (const s of idx.sets) {
    const [id, lang, code, name, date, n] = Array.isArray(s) ? s : [];
    if (!Number.isInteger(id) || id <= 0 || ids.has(id)) { bad(`a set's id is missing or used twice: ${JSON.stringify(s)}`); continue; }
    ids.add(id);
    if (!['en', 'ja'].includes(lang) || typeof code !== 'string' || typeof name !== 'string' || !name.trim() || (date !== '' && !DAY.test(date)) || !Number.isInteger(n) || n < 1)
      bad(`set ${id} isn't listed in the right shape: ${JSON.stringify(s)}`);
    let d, text;
    try { text = await readFile(join(dir, `${id}.json`), 'utf8'); d = JSON.parse(text); } catch (e) { bad(`set ${id} (${name}): its file doesn't read: ${e.message}`); continue; }
    if (d.id !== id || d.lang !== lang || !Array.isArray(d.c)) { bad(`set ${id}: its file says it is ${d.id} (${d.lang})`); continue; }
    if (d.s !== undefined && (!Array.isArray(d.s) || !d.s.length)) { bad(`set ${id} (${name}): its sealed products aren't a list`); continue; }
    const sl = d.s || [];
    if (d.c.length !== n) bad(`set ${id} (${name}): sets.json says ${n} cards, its file has ${d.c.length}`);
    // a row a line, so a week's new prices are a change to the lines that changed and not to the whole file
    else if (text.trimEnd().split('\n').length !== n + sl.length) bad(`set ${id} (${name}): its file isn't one card a line`);
    rowsOf.set(id, d.c);
    if (sl.length) sealedOf.set(id, sl);
    for (const r of sl) {
      const row = Array.isArray(r) ? r : [], [nm, pid, packs, pr] = row;
      sealed++;
      if (row.length !== 4 || typeof nm !== 'string' || !nm.trim() || !Number.isInteger(pid) || pid <= 0 || !(packs === null || (Number.isInteger(packs) && packs >= 1 && packs <= 36)) || priceBad(pr) || !Object.keys(pr).length) { bad(`set ${id}: a sealed product isn't in the right shape: ${JSON.stringify(r)}`); continue; }
      if (/\bcode card\b|\b(case|display|carton)\b/i.test(nm)) bad(`set ${id}: ${nm} is a code card, case, carton or display, which the shop lists leave out`);
      if (packs) packed++;
      if (pids.has(pid)) bad(`product ${pid} is in set ${pids.get(pid)} and set ${id}`); else pids.set(pid, id);
    }
    for (const r of d.c) {
      cards++;
      const row = Array.isArray(r) ? r : [], [no, nm, pid, rar, pr, ty] = row;
      if (row.length !== 6 || typeof no !== 'string' || !no.trim() || typeof nm !== 'string' || !nm.trim() || typeof rar !== 'string' || !pr || typeof pr !== 'object' || Array.isArray(pr)) { bad(`set ${id}: a card isn't in the right shape: ${JSON.stringify(r)}`); continue; }
      if (ty !== '' && !TYPES.includes(ty)) bad(`set ${id}: ${no} ${nm} has a type the page doesn't know: ${JSON.stringify(ty)}`);
      if (ty) typed++;
      if (!Number.isInteger(pid) || pid <= 0) bad(`set ${id}: ${no} ${nm} has no product number`);
      else if (pids.has(pid)) bad(`product ${pid} is in set ${pids.get(pid)} and set ${id}`);
      else pids.set(pid, id);
      const vs = Object.entries(pr);
      if (vs.length) priced++;
      for (const [v, x] of vs) if (priceBad({ [v]: x })) bad(`set ${id}: ${no} ${nm} has a price that isn't a sum of money: ${v} ${JSON.stringify(x)}`);
    }
  }
  for (const f of await readdir(dir)) if (/^\d+\.json$/.test(f) && !ids.has(+f.slice(0, -5))) bad(`${f} is in the folder but not in sets.json`);
  // the index of sealed products: each as its set lists it, at its going rate
  try {
    const si = JSON.parse(await readFile(join(dir, 'sealed.json'), 'utf8')), want = new Map();
    for (const [sid, l] of sealedOf) for (const r of l) want.set(r[1], [sid, r]);
    if (JSON.stringify(si.cols) !== JSON.stringify(SCOLS)) bad(`sealed.json columns are ${JSON.stringify(si.cols)}, not ${JSON.stringify(SCOLS)}`);
    if (si.made !== idx.made) bad(`sealed.json was made on ${si.made}, sets.json on ${idx.made}`);
    const seen = new Set();
    for (const x of Array.isArray(si.rows) ? si.rows : []) {
      const w = Array.isArray(x) && want.get(x[1]);
      if (!w || x[0] !== w[0] || x[2] !== w[1][0] || x[3] !== w[1][2] || x[4] !== goRate(w[1][3]) || seen.has(x[1])) { bad(`sealed.json lists a product not as its set does: ${JSON.stringify(x)}`); continue; }
      seen.add(x[1]);
    }
    if (seen.size !== want.size) bad(`sealed.json lists ${seen.size} sealed products, the sets ${want.size}`);
  } catch (e) { bad(`sealed.json doesn't read: ${e.message}`); }
  // prices over time: a file for each set with sealed products, the days in order up to the copy's own, a product a line,
  // a price for each day, and the latest the going rate the set's file gives
  for (const [sid, l] of sealedOf) {
    let h, text;
    try { text = await readFile(join(dir, 'h', `${sid}.json`), 'utf8'); h = JSON.parse(text); } catch (e) { bad(`set ${sid}: its prices over time (h/${sid}.json) don't read: ${e.message}`); continue; }
    const d = Array.isArray(h.d) ? h.d : [], keys = Object.keys(h.p || {});
    if (h.id !== sid || !d.length || d.some((x, i) => !DAY.test(x) || (i && x <= d[i - 1]))) { bad(`set ${sid}: its prices over time have days out of order or of the wrong shape`); continue; }
    if (d[d.length - 1] !== idx.made) bad(`set ${sid}: its prices over time end on ${d[d.length - 1]}, not on the copy's day (${idx.made})`);
    if (text.trimEnd().split('\n').length !== keys.length + 1) bad(`set ${sid}: its prices over time aren't a product a line`);
    const want = new Map(l.map(r => [String(r[1]), r]));
    if (keys.length !== want.size || keys.some(k => !want.has(k))) bad(`set ${sid}: its prices over time aren't for its sealed products`);
    for (const k of keys) {
      const v = h.p[k];
      if (!Array.isArray(v) || v.length !== d.length || v.some(x => x !== null && !money(x))) { bad(`set ${sid}: product ${k}'s prices over time aren't a price for each day`); continue; }
      if (want.has(k) && v[v.length - 1] !== goRate(want.get(k)[3])) bad(`set ${sid}: product ${k}'s latest price over time isn't its going rate`);
    }
    days = Math.max(days, d.length);
  }
  try { for (const f of await readdir(join(dir, 'h'))) if (!sealedOf.has(+f.replace(/\.json$/, ''))) bad(`h/${f} is in the folder but its set has no sealed products`); } catch (e) { if (sealedOf.size) bad(`there is no h/ folder of prices over time`); }
  for (const [sid, pid, nm, packs] of KNOWN_SEALED) {
    const r = (sealedOf.get(sid) || []).find(x => x[1] === pid);
    if (!r) bad(`a sealed product the page needs is missing: ${nm}, product ${pid}, in set ${sid}`);
    else if (r[0] !== nm || r[2] !== packs || goRate(r[3]) == null) bad(`${nm} (product ${pid}) has changed: ${JSON.stringify(r)}`);
  }
  for (const [sid, no, pid, nm, ty] of KNOWN) {
    const r = (rowsOf.get(sid) || []).find(x => x[2] === pid);
    if (!r) bad(`a card the page needs is missing: ${nm} ${no}, product ${pid}, in set ${sid}`);
    else if (r[0] !== no || r[1] !== nm || !Object.keys(r[4] || {}).length || r[5] !== ty) bad(`${nm} ${no} (product ${pid}) has changed: ${JSON.stringify(r)}`);
  }
  if (against) {
    let old = null;
    try { old = JSON.parse(await readFile(join(against, 'sets.json'), 'utf8')); } catch (e) { notes.push(`no older copy to compare with in ${against}`); }
    if (old && Array.isArray(old.sets)) {
      const now = new Map(idx.sets.map(s => [s[0], s])), gone = [], shrunk = [];
      for (const s of old.sets) { const t = now.get(s[0]); if (!t) gone.push(`${s[3]} (${s[0]}, ${s[5]} cards)`); else if (s[5] - t[5] > 2 && t[5] < s[5] * 0.9) shrunk.push(`${s[3]} (${s[0]}): ${s[5]} → ${t[5]} cards`); }
      const lost = [...gone.map(x => 'gone: ' + x), ...shrunk.map(x => 'fewer cards: ' + x)];
      if (lost.length) (allowDrops ? notes : problems).push(`against the older copy, ${lost.length} set${lost.length === 1 ? '' : 's'} lost cards${allowDrops ? ' (allowed)' : ' (look, then run again with --allow-drops if TCGplayer really took them down)'}:\n    ` + lost.slice(0, 20).join('\n    '));
      // prices over time only grow: every day an older copy had a price for a product still listed is still there (but one
      // under a week before the newest, which the newest replaces). A product TCGplayer stops listing goes with its prices
      // (tools/tcgplayer.mjs), so a day only it had a price on goes too; that is said, not refused.
      const lostDays = [], dropped = [];
      for (const [sid] of sealedOf) {
        let a, b; try { a = JSON.parse(await readFile(join(against, 'h', `${sid}.json`), 'utf8')); b = JSON.parse(await readFile(join(dir, 'h', `${sid}.json`), 'utf8')); } catch (e) { continue; }
        const nd = new Set(b.d || []), last = (b.d || [])[b.d.length - 1], ap = a.p || {}, still = Object.keys(ap).filter(k => b.p && k in b.p);
        for (const k of Object.keys(ap)) if (!(b.p && k in b.p) && (ap[k] || []).some(x => x != null)) dropped.push(`product ${k} in set ${sid}`);
        const gone = (a.d || []).filter((x, i, l) => !nd.has(x) && !(i === l.length - 1 && last && (new Date(last) - new Date(x)) / 864e5 < 6)
          && still.some(k => (ap[k] || [])[i] != null));
        if (gone.length) lostDays.push(`set ${sid}: ${gone.length} day${gone.length === 1 ? '' : 's'} (${gone.slice(0, 3).join(', ')})`);
      }
      if (lostDays.length) problems.push(`against the older copy, prices over time lost days: ${lostDays.slice(0, 5).join('; ')}`);
      if (dropped.length) notes.push(`${dropped.length} sealed product${dropped.length === 1 ? '' : 's'} TCGplayer no longer lists went with ${dropped.length === 1 ? 'its' : 'their'} prices over time: ${dropped.slice(0, 5).join('; ')}`);
      const added = idx.sets.filter(s => !old.sets.some(o => o[0] === s[0]));
      if (added.length) notes.push(`${added.length} new set${added.length === 1 ? '' : 's'}: ` + added.slice(0, 10).map(s => s[3]).join('; '));
    }
  }
  const age = DAY.test(idx.made || '') ? Math.floor((now - new Date(idx.made + 'T00:00:00Z')) / 864e5) : null;
  return { problems, notes, stats: { sets: idx.sets.length, cards, priced, typed, sealed, packed, days, made: idx.made, age } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), at = a.indexOf('--against');
  const dir = a.find((x, i) => !x.startsWith('--') && i !== at + 1) || 'tcgp';
  const r = await checkCopy(dir, { against: at >= 0 ? a[at + 1] : null, allowDrops: a.includes('--allow-drops') });
  for (const n of r.notes) console.log('note: ' + n);
  for (const p of r.problems) console.log('PROBLEM: ' + p);
  console.log(`${dir}: ${r.stats.sets} sets, ${r.stats.cards} cards, ${r.stats.priced} with a price, ${r.stats.typed} with a type, ${r.stats.sealed} sealed products (${r.stats.packed} with a count of packs, prices over up to ${r.stats.days} days), made ${r.stats.made} (${r.stats.age} days ago) — ${r.problems.length ? r.problems.length + ' problem(s)' : 'fine'}`);
  process.exit(r.problems.length ? 1 : 0);
}
