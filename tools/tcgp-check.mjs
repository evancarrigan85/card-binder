// Checks a copy of TCGplayer's list (tcgp/) before the page is given it: tools/tcgplayer.mjs runs it on a new copy and
// keeps the old one if anything is wrong, and test/check.cjs runs it on the copy in the folder.
//
//   node tools/tcgp-check.mjs [dir] [--against <older copy>] [--allow-drops]
//
// It fails on: a file that doesn't read or isn't one card a line, a column or a row of the wrong shape, a type the page doesn't know, a set whose file is missing or holds a
// different number of cards than the index says, a product number used twice, a price that isn't a sum of money, a card
// this page is known to need that isn't there as it should be, and, against an older copy, a set or a share of a set's
// cards gone (TCGplayer does take sets down, so --allow-drops lets that through once it has been looked at).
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
// a card's type, as the page names them (PTYPES in index.html); '' when TCGplayer gives none the page can use
export const TYPES = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon', 'Colorless', 'Trainer', 'Energy'];
const COLS = ['id', 'lang', 'code', 'name', 'date', 'cards'];
const DAY = /^\d{4}-\d\d-\d\d$/;

export async function checkCopy(dir, { against = null, allowDrops = false, now = new Date() } = {}) {
  const problems = [], notes = [], bad = m => { if (problems.length < 40) problems.push(m); else if (problems.length === 40) problems.push('… and more'); };
  let idx;
  try { idx = JSON.parse(await readFile(join(dir, 'sets.json'), 'utf8')); } catch (e) { return { problems: [`${dir}/sets.json doesn't read: ${e.message}`], notes, stats: {} }; }
  if (JSON.stringify(idx.cols) !== JSON.stringify(COLS)) bad(`sets.json columns are ${JSON.stringify(idx.cols)}, not ${JSON.stringify(COLS)}`);
  if (!DAY.test(idx.made || '')) bad(`sets.json's day it was made isn't a date: ${idx.made}`);
  else if (new Date(idx.made + 'T00:00:00Z') > new Date(now.getTime() + 864e5)) bad(`sets.json says it was made on ${idx.made}, after today`);
  if (!Array.isArray(idx.sets) || !idx.sets.length) return { problems: problems.concat('sets.json lists no sets'), notes, stats: {} };
  const ids = new Set(), pids = new Map(), rowsOf = new Map(); let cards = 0, priced = 0, typed = 0;
  for (const s of idx.sets) {
    const [id, lang, code, name, date, n] = Array.isArray(s) ? s : [];
    if (!Number.isInteger(id) || id <= 0 || ids.has(id)) { bad(`a set's id is missing or used twice: ${JSON.stringify(s)}`); continue; }
    ids.add(id);
    if (!['en', 'ja'].includes(lang) || typeof code !== 'string' || typeof name !== 'string' || !name.trim() || (date !== '' && !DAY.test(date)) || !Number.isInteger(n) || n < 1)
      bad(`set ${id} isn't listed in the right shape: ${JSON.stringify(s)}`);
    let d, text;
    try { text = await readFile(join(dir, `${id}.json`), 'utf8'); d = JSON.parse(text); } catch (e) { bad(`set ${id} (${name}): its file doesn't read: ${e.message}`); continue; }
    if (d.id !== id || d.lang !== lang || !Array.isArray(d.c)) { bad(`set ${id}: its file says it is ${d.id} (${d.lang})`); continue; }
    if (d.c.length !== n) bad(`set ${id} (${name}): sets.json says ${n} cards, its file has ${d.c.length}`);
    // a card a line, so a week's new prices are a change to the lines that changed and not to the whole file
    else if (text.trimEnd().split('\n').length !== n) bad(`set ${id} (${name}): its file isn't one card a line`);
    rowsOf.set(id, d.c);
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
      for (const [v, x] of vs)
        if (!/^[a-z0-9][A-Za-z0-9]*$/.test(v) || !Array.isArray(x) || x.length !== 3 || x.some(p => p !== null && !(typeof p === 'number' && isFinite(p) && p >= 0 && p < 1e6)) || x.every(p => p === null))
          bad(`set ${id}: ${no} ${nm} has a price that isn't a sum of money: ${v} ${JSON.stringify(x)}`);
    }
  }
  for (const f of await readdir(dir)) if (/^\d+\.json$/.test(f) && !ids.has(+f.slice(0, -5))) bad(`${f} is in the folder but not in sets.json`);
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
      const added = idx.sets.filter(s => !old.sets.some(o => o[0] === s[0]));
      if (added.length) notes.push(`${added.length} new set${added.length === 1 ? '' : 's'}: ` + added.slice(0, 10).map(s => s[3]).join('; '));
    }
  }
  const age = DAY.test(idx.made || '') ? Math.floor((now - new Date(idx.made + 'T00:00:00Z')) / 864e5) : null;
  return { problems, notes, stats: { sets: idx.sets.length, cards, priced, typed, made: idx.made, age } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2), at = a.indexOf('--against');
  const dir = a.find((x, i) => !x.startsWith('--') && i !== at + 1) || 'tcgp';
  const r = await checkCopy(dir, { against: at >= 0 ? a[at + 1] : null, allowDrops: a.includes('--allow-drops') });
  for (const n of r.notes) console.log('note: ' + n);
  for (const p of r.problems) console.log('PROBLEM: ' + p);
  console.log(`${dir}: ${r.stats.sets} sets, ${r.stats.cards} cards, ${r.stats.priced} with a price, ${r.stats.typed} with a type, made ${r.stats.made} (${r.stats.age} days ago) — ${r.problems.length ? r.problems.length + ' problem(s)' : 'fine'}`);
  process.exit(r.problems.length ? 1 : 0);
}
