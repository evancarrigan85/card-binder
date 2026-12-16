// The evals' answers checked against the sources themselves, never through the page: every card an identify or search
// case wants is in the card library (TCGdex) with that name, number and set; every {set, name} has such a card; every
// set pairing names a library set and a TCGplayer group that still exist under those names. Run it after changing a
// case: an answer that doesn't hold here would teach the page a wrong thing.
// Usage: node evals/verify-cases.mjs   (needs the internet; behind a proxy NODE_USE_ENV_PROXY=1)
import fs from 'node:fs'; import path from 'node:path';
const DIR = path.dirname(new URL(import.meta.url).pathname), ROOT = path.join(DIR, '..');
const read = f => JSON.parse(fs.readFileSync(path.join(DIR, 'cases', f), 'utf8'));
const get = async u => { for (let i = 0; i < 3; i++) { const r = await fetch(u).catch(() => null); if (r && r.ok) return r.json(); if (r && r.status === 404) return null; } return null; };
const card = id => /^ja-/.test(id) ? get('https://api.tcgdex.net/v2/ja/cards/' + encodeURIComponent(id.slice(3))) : get('https://api.tcgdex.net/v2/en/cards/' + encodeURIComponent(id));
const set = id => get('https://api.tcgdex.net/v2/en/sets/' + encodeURIComponent(id));
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9぀-ヿ一-鿿]/g, '');
const bad = []; let n = 0;
const numOf = s => String(s || '').split('/')[0].replace(/^0+(?=\d)/, '').toUpperCase();

for (const c of read('identify.json').cases) {
  if (!c.want) continue; n++;
  const d = await card(c.want);
  if (!d) { bad.push(`identify ${c.id}: ${c.want} is not in the card library`); continue; }
  if (numOf(d.localId) !== numOf(c.read.number)) bad.push(`identify ${c.id}: ${c.want} is number ${d.localId}, the reading says ${c.read.number}`);
  if (!/^ja-/.test(c.want) && !c.nameNoise && norm(d.name) !== norm(c.read.name)) bad.push(`identify ${c.id}: ${c.want} is ${d.name}, the reading says ${c.read.name}`);
}
const setNames = new Map();
for (const c of [...read('search.json').cases, ...read('search-holdout.json').cases]) {
  n++;
  if (typeof c.want === 'string') { const d = await card(c.want); if (!d) bad.push(`search "${c.q}": ${c.want} is not in the card library`);
    else if (/[a-z]/i.test(c.q) && !norm(c.q).includes(norm(d.name).slice(0, 5))) bad.push(`search "${c.q}": ${c.want} is ${d.name}`); continue; }
  if (c.want.set) {
    const s = setNames.get(c.want.set) || await set(c.want.set); setNames.set(c.want.set, s);
    if (!s || !(s.cards || []).some(x => x.name === c.want.name)) bad.push(`search "${c.q}": no card named ${c.want.name} in ${c.want.set}`);
  } else {
    const l = await get('https://api.tcgdex.net/v2/en/cards?name=' + encodeURIComponent('eq:' + c.want.name));
    if (!l || !l.length) bad.push(`search "${c.q}": no card is named ${c.want.name}`);
  }
}
const tg = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'tcgp', 'sets.json'), 'utf8')).sets.map(x => [x[0], x]));
for (const c of read('sets.json').cases) {
  n++;
  const s = await set(c.set), g = tg.get(c.tg);
  if (!s) bad.push(`sets ${c.set}: not in the card library`); else if (s.name !== c.name) bad.push(`sets ${c.set}: the library calls it ${s.name}, the case ${c.name}`);
  if (!g) bad.push(`sets ${c.set}: TCGplayer group ${c.tg} is not in tcgp/sets.json`); else if (g[3] !== c.tgName) bad.push(`sets ${c.set}: group ${c.tg} is ${g[3]}, the case says ${c.tgName}`);
  if (s && g && s.releaseDate && g[4] && Math.abs(new Date(s.releaseDate) - new Date(g[4])) > 120 * 864e5) bad.push(`sets ${c.set}: released ${s.releaseDate}, TCGplayer's ${g[4]}: more than four months apart`);
}
console.log(bad.length ? `${bad.length} of ${n} answers don't hold:\n  ${bad.join('\n  ')}` : `all ${n} answers hold against the card library and TCGplayer's list`);
process.exit(bad.length ? 1 : 0);
