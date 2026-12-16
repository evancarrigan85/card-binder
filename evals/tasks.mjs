// THE TASK EVAL: the things she comes to the page to do, done on a phone the way she would, from her binder. Each task
// counts its steps (a tap, a typed field, a press of the keyboard's Go: one each), and for every one notes how big the
// thing tapped was and whether it was on the screen without scrolling; an answer she came to read counts as a step
// that had to be scrolled to when it is below the screen. A task scores
//   0.6 if it got done   + 0.2 × (par steps ÷ steps taken, at most 1)   + 0.1 × share of taps on targets 44 px or more
//   + 0.1 × share of steps on screen without scrolling;   a task not done scores 0.
// Par is the fewest steps the task could reasonably take; finding a card of hers in the binder is two (type its name, tap it). The tasks' score is their mean, out of 100. Time to the
// binder is measured too, for information only (a headless browser's times aren't a phone's).
import fs from 'node:fs'; import path from 'node:path';
import { open, OUT, fixture } from './lib.mjs';

const VH = 844;
function steps(p) {
  const log = [];
  const at = async (sel, what) => { const l = p.locator(sel).filter({ visible: true }).first();
    await l.waitFor({ state: 'visible', timeout: 30000 }).catch(() => { throw new Error(`no ${what} on the screen`); });
    const b = await l.boundingBox(), inView = !!b && b.y >= 0 && b.y + b.height <= VH;
    log.push({ what, w: Math.round(b.width), h: Math.round(b.height), inView }); return l; };
  return { log,
    tap: async (sel, what = sel) => { const l = await at(sel, what); await l.click(); await p.waitForTimeout(400); },
    type: async (sel, text, what = sel) => { const l = await at(sel, what); await l.fill(text); },
    go: async (sel) => { await p.locator(sel).first().press('Enter'); log.push({ what: 'keyboard Go', w: 44, h: 44, inView: true }); await p.waitForTimeout(400); },
    // an answer she has to see: on the screen as it stands, or a scroll away
    see: async (sel, what = sel) => { const l = p.locator(sel).filter({ visible: true }).first(); await l.waitFor({ state: 'visible', timeout: 90000 });
      const b = await l.boundingBox(), inView = !!b && b.y >= 0 && b.y + b.height <= VH; if (!inView) log.push({ what: 'scroll to ' + what, w: 44, h: 44, inView: false, look: true }); return l; } };
}
const db = () => JSON.parse(JSON.stringify(fixture()));
// a card of hers: on the binder's page as it opens, or found by name with the binder's Find (as she would, past page one)
async function mine(p, s, id, name) {
  const pk = `.pocket[data-card="${id}"]`;
  if (!await p.locator(pk).filter({ visible: true }).count()) {
    if (!await p.locator('#bQ').isVisible()) await s.tap('details.filters > summary', 'Sort and filter');
    await s.type('#bQ', name, 'Find'); await p.waitForTimeout(400); }
  await s.tap(pk, name); await p.waitForSelector('#modal .sheet'); await p.waitForTimeout(600);
}
const held = (p, id) => p.evaluate(id => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); return d.cards[id] ? d.cards[id].q : 0; }, id);

export const TASKS = [
  { id: 'add-by-number', par: 4, what: 'add Gengar from 151 by typing what is printed on it (gengar 94/165)', run: async (p, s) => {
    await s.tap('a[data-tab=add]', 'Add tab'); await s.type('#sQ', 'gengar 94/165', 'search box'); await s.tap('#sForm button[type=submit]', 'Search');
    await s.tap('[data-quick="sv03.5-094"]', 'Add to collection'); return await held(p, 'sv03.5-094') === 1; } },
  { id: 'add-by-words', par: 4, what: 'add the Base Set Blastoise typing it as she would say it (blastoise base set)', run: async (p, s) => {
    await s.tap('a[data-tab=add]', 'Add tab'); await s.type('#sQ', 'blastoise base set', 'search box'); await s.tap('#sForm button[type=submit]', 'Search');
    // the search's answer: cards, or its "No card matches" (not any note: the page has others before it answers)
    await p.waitForFunction(() => !document.querySelector('main .spin') && (document.querySelector('main .grid .tile') || /No card matches/.test(document.querySelector('main').innerText)), null, { timeout: 90000 });
    if (!await p.locator('[data-quick="base1-2"]').count()) return false;
    await s.tap('[data-quick="base1-2"]', 'Add to collection'); return await held(p, 'base1-2') === 1; } },
  { id: 'total-value', par: 0, what: 'see what the whole binder is worth', run: async (p, s) => {
    const l = await s.see('main .lead b', 'the total'); return /\$\s?\d/.test(await l.innerText()); } },
  { id: 'set-to-finish', par: 2, what: 'see how many 151 cards are missing and what finishing it would cost', run: async (p, s) => {
    await s.tap('a[data-tab=sets]', 'Sets tab'); await s.tap('a.setcard[href="#set-sv03.5"]', '151');
    await p.waitForFunction(() => [...document.querySelectorAll('.kpi')].some(k => /To finish/.test(k.innerText) && /\$\s?[\d,]+/.test(k.innerText) && !k.querySelector('.spin')), null, { timeout: 120000 });
    await s.see('.kpi:has-text("Still missing")', 'missing count'); await s.see('.kpi:has-text("To finish")', 'cost to finish'); return true; } },
  { id: 'undo', par: 4, what: 'take her only Paras out of the binder by mistake, then get it back', run: async (p, s) => {
    await mine(p, s, 'swsh11-004', 'paras'); await s.tap('#modal [data-qty="-1"]', 'One fewer');
    if (await held(p, 'swsh11-004') !== 0) return false; await s.tap('.toast .undo', 'Undo'); return await held(p, 'swsh11-004') === 1; } },
  { id: 'trade', par: 4, what: 'offer her Chandelure for a card on her wishlist and get a verdict', run: async (p, s) => {
    await mine(p, s, 'sv06-038', 'chandelure'); await s.tap('#modal [data-ttrade^="give:"]', 'Trade it');
    await s.tap('button[data-tget="sv04.5-232"]', 'wishlist Mew ex'); const v = await s.see('.tsay h3', 'the verdict');
    return !await p.locator('.tsay.wait').count() && (await v.innerText()).length > 3; } },
  { id: 'shop-check', par: 5, what: 'check whether a shop’s Phantasmal Flames Elite Trainer Box at $79.99 is a good price', run: async (p, s) => {
    await s.tap('a[data-tab=value]', 'Value tab'); await s.tap('.vnav a[href="#shop"]', 'In the shops');
    await s.type('#shQ', 'phantasmal flames etb', 'shop search'); await s.go('#shQ');
    await s.tap('a.srow[href^="#shop-"]:has-text("Elite Trainer Box")', 'the box'); await s.type('#shPrice', '79.99', 'its price');
    await s.see('.shv h3', 'the verdict'); return true; } },
  { id: 'rarity', par: 2, what: 'find out what her Charizard ex’s rarity means', run: async (p, s) => {
    await mine(p, s, 'sv03.5-199', 'charizard ex'); const l = await s.see('#modal .sheet p.small:has(.tier)', 'what the rarity means');
    return (await l.innerText()).length > 30; } },
  { id: 'backup', par: 1, what: 'save a backup of the binder', run: async (p, s) => {
    const dl = p.waitForEvent('download', { timeout: 20000 });
    if (await p.locator('.bkdue #export').count()) await s.tap('.bkdue #export', 'Save a backup'); else { await s.tap('a[data-tab=value]', 'Value tab'); await s.tap('#export', 'Save a backup'); }
    const d = await dl; return /backup/.test(d.suggestedFilename()); } },
];

export async function tasksEval(browser, base, only) {
  const dir = path.join(OUT, 'tasks'); fs.mkdirSync(dir, { recursive: true });
  const tasks = {}, errors = []; let ms = [];
  for (const t of TASKS) { if (only && !only.some(o => t.id.includes(o))) continue;
    const p = await open(browser, base, 'phone', db()), t0 = Date.now();
    await p.goto(base + '#binder'); await p.waitForSelector('.pocket[data-card]', { timeout: 90000 }); ms.push(Date.now() - t0);
    await p.waitForTimeout(1500);
    const s = steps(p); let ok = false, err;
    try { ok = await t.run(p, s); } catch (e) { err = e.message.split('\n')[0]; }
    await p.screenshot({ path: path.join(dir, t.id + '.png') }).catch(() => {});
    const taps = s.log.filter(x => !x.look), n = s.log.length;
    const big = taps.length ? taps.filter(x => x.w >= 44 - 0.5 && x.h >= 44 - 0.5).length / taps.length : 1, shown = n ? s.log.filter(x => x.inView).length / n : 1;
    const score = ok ? 100 * (0.6 + 0.2 * (n ? Math.min(1, t.par / n) : 1) + 0.1 * big + 0.1 * shown) : 0;
    tasks[t.id] = { score: +score.toFixed(1), ok, steps: n, par: t.par, big: +big.toFixed(2), shown: +shown.toFixed(2), err,
      small: taps.filter(x => x.w < 43.5 || x.h < 43.5).map(x => `${x.what} ${x.w}×${x.h}`), scrolled: s.log.filter(x => !x.inView).map(x => x.what) };
    errors.push(...p.errors.map(e => t.id + ': ' + e)); await p.context().close();
    process.stdout.write(`  task ${t.id} ${tasks[t.id].score}${ok ? '' : ' (not done' + (err ? ': ' + err : '') + ')'}\n`);
  }
  const v = Object.values(tasks); ms.sort((a, b) => a - b);
  return { score: +(v.reduce((a, t) => a + t.score, 0) / (v.length || 1)).toFixed(2), done: v.filter(t => t.ok).length, of: v.length, tasks, binderMs: ms[ms.length >> 1], errors };
}
