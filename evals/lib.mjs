// What the evals share: the page served from this folder, Playwright's browser, the devices, and a binder like hers
// (evals/fixtures/binder.json, made by `node evals/run.mjs --fixture`), so every eval sees the same collection.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
// EVAL_ROOT serves another copy of the page (an older one, to score it the same way)
export const DIR = path.dirname(new URL(import.meta.url).pathname), ROOT = process.env.EVAL_ROOT || path.join(DIR, '..');
export const OUT = process.env.EVAL_SHOTS || path.join(DIR, 'shots');
export const DEVICES = {
  desktop: { viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  'phone-dark': { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'dark' },
  laptop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
};
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
export const serve = () => new Promise(res => { const s = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  s.listen(0, '127.0.0.1', () => res(s)); });
export const readJSON = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
// errors the page itself makes (the card library's retried requests show as failed loads and are not counted)
export const watch = p => { const e = []; p.on('pageerror', x => e.push(x.message));
  p.on('console', m => m.type() === 'error' && !/Failed to load resource|blocked by CORS policy/.test(m.text()) && e.push(m.text())); return e; };
// a page for a device, holding a collection (null: an empty binder) and the settings she would have
export async function open(browser, base, dev, db) {
  const ctx = await browser.newContext({ ...DEVICES[dev], acceptDownloads: true });
  if (db !== undefined) await ctx.addInitScript(o => { if (!sessionStorage.getItem('evalSeeded')) { sessionStorage.setItem('evalSeeded', '1'); if (o) localStorage.setItem('cardbinder.v1', o); else localStorage.removeItem('cardbinder.v1'); } }, db ? JSON.stringify(db) : null);
  const p = await ctx.newPage(); p.errors = watch(p); p.base = base; return p;
}
export const fixture = () => readJSON('fixtures/binder.json');

// The fixture: about thirty cards a collector her age might have, old and new, English and Japanese, two sets the
// card library didn't have when she added them, and a wishlist; each card as the page itself records it, from the
// card library, with the day it was made. Only `--fixture` makes it again; the evals read it as it is.
export const FIXTURE_CARDS = ['sv03.5-001', 'sv03.5-004', 'sv03.5-007', 'sv03.5-025', 'sv03.5-133', 'sv03.5-151', 'sv03.5-199', 'sv06-038', 'swsh11-004',
  'swsh11tg-TG05', 'swsh7-215', 'sv08-238', 'me02-125', 'me02-126', 'sv08.5-161', 'base1-4', 'base1-58', 'base2-60', 'sv01-001', 'sv02-279', 'cel25-25', '2024sv-9'];
export const FIXTURE_WISH = ['sv04.5-232', 'neo1-9', 'xy12-11'];
export async function makeFixture(browser, base) {
  const p = await open(browser, base, 'desktop', null);
  await p.goto(base + '#binder'); await p.waitForSelector('main h2');
  const made = await p.evaluate(async ([ids, wish]) => {
    const cb = window.cardBinder, cards = {}, w = {}; let at = 1;
    for (const id of ids) { const c = await cb.card(id); const v = Object.keys(c.p || {})[0] || ''; cards[id] = { q: id === 'sv06-038' || id === 'sv03.5-025' ? 2 : 1, v, at: at++, c }; }
    for (const id of wish) w[id] = await cb.card(id);
    const ja = await cb.matchGuess({ name: 'ジュゴン', language: 'japanese', number: '084/080', set_code: 'M2' });
    if (ja.card) cards[ja.card.id] = { q: 1, v: Object.keys(ja.card.p || {})[0] || '', at: at++, c: ja.card };
    return { cards, wish: w };
  }, [FIXTURE_CARDS, FIXTURE_WISH]);
  // her five McDonald's 2026 cards, added as printed before the library had their set
  const M26 = { id: 'x-m26-15', name: 'Set M26', series: 'Not in the card library yet', pt: 15, t: 15, date: '', sym: '', code: 'M26' };
  [[8, 'Tyranitar'], [13, 'Eevee'], [3, 'Palafin'], [4, 'Pikachu'], [15, 'Wooloo']].forEach(([no, name], i) => {
    const id = `x-m26-15-${no}-${name.toLowerCase()}`;
    made.cards[id] = { q: 1, v: '', at: 100 + i, c: { id, name, no: String(no), rarity: 'Not in the card library yet', types: [], sup: '', sub: [], artist: '', img: '', big: '', p: {}, x: true, set: M26,
      g: { name, number: String(no).padStart(3, '0') + '/015', set_code: 'M26', finish: 'holo', language: 'english' } } }; });
  const db = { v: 1, hist: [], cur: { code: 'CAD', rate: 1.37 }, info: {}, seen: [], cards: made.cards, wish: made.wish, made: new Date().toISOString().slice(0, 10) };
  fs.mkdirSync(path.join(DIR, 'fixtures'), { recursive: true });
  fs.writeFileSync(path.join(DIR, 'fixtures', 'binder.json'), JSON.stringify(db, null, 0).replace(/\},"(?=[^"]+":\{"q")/g, '},\n"') + '\n');
  await p.context().close();
  return db;
}
