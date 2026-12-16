// THE SHARE EVAL: is the binder ready to show to someone who has never seen it? Evan, 16 Dec 2026: “ready to share with
// people … needs to have a purpose and needs polish and elegance and insight and good taste throughout.”
// A newcomer opens it cold, on a phone (390×844) and a laptop (1280×800): first an empty binder, every screen; then a
// first card, added the way the first screen suggests; then a binder like hers (the fixture), each screen used for what
// it is for. Every screen is photographed as it first looks (evals/shots/share/, with an index.html to look through) and
// measured the same way every time. Five scores, each 0–100; the share score is their mean:
//   purpose   the first screen says what this is for, shows it, says it is free and keeps the cards on the device, and
//             gives one first step; every screen opens with a heading and a sentence on what it is for; an empty
//             screen says how to start
//   polish    nothing broken or rough on any screen: errors, a page wider than the screen, things to tap on top of one
//             another, text or a box's hint cut off, broken pictures, machine words (undefined, NaN), a spinner still
//             turning, text or targets under WCAG AA; and names typed the plain way (“mr mime”) find their card
//   elegance  what a screen is for is on its first screen, with few words before it; an empty screen is short; the
//             first card takes few steps, each in view; the fine print isn't repeated at length under every screen
//   insight   each screen of a full binder gives its answer (what it's worth, what's missing, a fair trade, a good
//             price) where the eye already is: on the first screen, or in view the moment a choice is made
//   taste     restraint: a small type scale and palette, lines of a comfortable length, plain words, little fine print
// "What stands in the way" lists every check that fell short, the costliest first.
import fs from 'node:fs'; import path from 'node:path';
import { open, OUT, fixture } from './lib.mjs';
import { measure, scoreScene } from './look.mjs';

const SHARE_DEVS = ['phone', 'laptop'];
const clamp = x => Math.max(0, Math.min(1, x)), lin = (v, good, bad) => clamp((v - bad) / (good - bad));
// names a newcomer types the plain way, without the dots, dashes and apostrophes printed on the card
export const NAMES = [['mr mime', 'Mr. Mime'], ['ho oh', 'Ho-Oh'], ['porygon z', 'Porygon-Z'], ['farfetchd', 'Farfetch’d'], ['type null', 'Type: Null']];
// and ten more, written after the search was changed for the five above and never tried while changing it (each answer is
// the card library's own name): reported, not counted, to show whether the change carries over to names it wasn't fitted to
export const HOLD_NAMES = [['mime jr', 'Mime Jr.'], ['jangmo o', 'Jangmo-o'], ['kommo o', 'Kommo-o'], ['chi yu', 'Chi-Yu'], ['ting lu', 'Ting-Lu'],
  ['wo chien', 'Wo-Chien'], ['chien pao', 'Chien-Pao'], ['flabebe', 'Flabébé'], ['mr rime', 'Galarian Mr. Rime'], ['sirfetchd', 'Galarian Sirfetch’d']];

// the empty binder, every screen: what each screen is for (`main`, the control it exists for)
const COLD = [
  { id: 'home', hash: '', wait: 'main h2', main: 'main .btn.go', first: true, empty: true },
  { id: 'add', hash: 'add', wait: '#sQ', main: '#sQ', empty: true },
  { id: 'sets', hash: 'sets', wait: 'main h2', main: 'main select', empty: true },
  { id: 'value', hash: 'value', wait: 'main h2', main: 'main .btn.go', empty: true },
  { id: 'shop', hash: 'shop', wait: '.newsets .srow', main: '#shQ' },
  { id: 'trade', hash: 'trade', wait: '.tsay', main: '#tSQ', empty: true },
  { id: 'rarity', hash: 'rarity', wait: '.ladder .rung', main: '.ladder' },
];
// her binder: each screen used for what it is for, and the answers it owes her (a Playwright selector, what the answer
// must say, in words), to be on the screen as she sees it
const HERS = [
  { id: 'binder', hash: 'binder', wait: '.pocket[data-card]', main: '.pocket[data-card]', answers: [['main .lead', /\$\s?[\d,.]+/, 'what the binder is worth']] },
  { id: 'card', hash: 'binder', wait: '.pocket[data-card]', modal: true, main: '#modal .step, #modal [data-addm]',
    then: async p => { await p.click('.pocket[data-card]'); await p.waitForSelector('#modal .sheet'); },
    answers: [['#modal .price', /\$\s?[\d,.]+|No price/, 'what the card is worth'], ['#modal p:has(.tier)', /\w{4,}/, 'how rare it is, in words']] },
  { id: 'sets', hash: 'sets', wait: '.setcard', main: '.setcard', answers: [['.setcard', /\d+ of \d+/, 'how much of each set she has']] },
  { id: 'set', hash: 'set-sv03.5', wait: '.grid .tile', settle: '.worth .bandl', main: '.grid .tile',
    answers: [['.kpi:has-text("Still missing")', /\d/, 'how many are missing'], ['.kpi:has-text("To finish")', /\$\s?[\d,.]+/, 'what finishing it would cost']] },
  { id: 'value', hash: 'value', wait: '.kpi', main: '.kpi.hero',
    answers: [['.kpi.hero', /\$\s?[\d,.]+/, 'what it is all worth'], ['.kpi:has-text("Most valuable")', /\$\s?[\d,.]+/, 'her most valuable card']] },
  { id: 'trade', hash: 'trade', wait: 'button[data-tgive="sv06-038"]', main: 'button[data-tgive]',
    then: async p => { await p.click('button[data-tgive="sv06-038"]'); await p.waitForTimeout(500); await p.click('button[data-tget="sv04.5-232"]'); await p.waitForTimeout(500);
      await p.waitForFunction(() => !document.querySelector('.tsay.wait'), null, { timeout: 60000 }).catch(() => {}); },
    answers: [['.tsay h3, #tBar > b', /\w{4,}/, 'the trade’s verdict, the moment she picks', { at: 'tap' }]] },
  { id: 'shop', hash: 'shop', wait: '.newsets .srow', main: '#shQ', answers: [['.newsets .srow', /\$\s?[\d,.]+/, 'what the newest packs cost']] },
  { id: 'product', hash: 'shop-654136', wait: '#shPrice', main: '#shPrice',
    then: async p => { await p.fill('#shPrice', '79.99'); await p.waitForSelector('.shv h3', { timeout: 30000 }).catch(() => {}); },
    answers: [['.shv h3', /\w{4,}/, 'whether the shop’s price is good, as she types it', { at: 'tap' }]] },
  { id: 'rarity', hash: 'rarity', wait: '.ladder .rung', main: '.ladder', answers: [['.ladder .rung', /\w{4,}/, 'what each rarity symbol means']] },
];

// (in the page) what a newcomer sees: the words on the first screen, the words before the screen's main control, how
// long the page is, and the type, colours, line lengths, hints and pictures of everything shown
function survey() {
  const VH = innerHeight, VW = innerWidth, root = document.querySelector('#modal .scrim') || document.body;
  // inside a closed fold only that fold's own summary shows (a summary of a fold inside it is hidden too)
  const folded = e => { for (let d = e.closest('details:not([open])'); d; d = d.parentElement && d.parentElement.closest('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (!s || !s.contains(e)) return true; } return false; };
  const shown = e => { if (folded(e)) return false;
    for (let x = e; x && x !== document; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return e.getClientRects().length > 0; };
  const inView = r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < VH && r.right > 0 && r.left < VW;
  const main = document.querySelector('[data-share-main]');
  const fold = [], before = [], letters = { size: {}, color: {} }; let fine = 0, all = 0;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = tw.nextNode());) {
    const t = n.textContent.replace(/\s+/g, ' ').trim(), e = n.parentElement; if (!t || !e || /^(SCRIPT|STYLE|OPTION|NOSCRIPT)$/.test(e.tagName) || !shown(e)) continue;
    const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect();
    if (inView(b)) fold.push(t);
    if (main && e.closest('main, #modal') && !main.contains(n) && (main.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING)) before.push(t);
    const s = getComputedStyle(e), k = t.length, size = Math.round(parseFloat(s.fontSize)); all += k; if (size < 14) fine += k;
    letters.size[size] = (letters.size[size] || 0) + k; letters.color[s.color] = (letters.color[s.color] || 0) + k; }
  // lines: each paragraph's letters per line, from its height and line height
  const lines = [];
  for (const e of root.querySelectorAll('p, li, .lead, footer, dd')) { if (!shown(e) || e.querySelector('p, li')) continue;
    const t = e.innerText.replace(/\s+/g, ' ').trim(); if (t.length < 40) continue;
    const s = getComputedStyle(e), lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.5, n = Math.max(1, Math.round(e.getBoundingClientRect().height / lh));
    lines.push({ n: t.length, per: Math.round(t.length / n), at: e.tagName.toLowerCase() + ' “' + t.slice(0, 28) + '”' }); }
  // a box's hint cut off by its own width
  const cv = document.createElement('canvas').getContext('2d'), cut = [];
  for (const i of root.querySelectorAll('input[placeholder]')) { if (!shown(i) || i.value) continue; const s = getComputedStyle(i);
    cv.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    if (cv.measureText(i.placeholder).width > i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + 1) cut.push(i.placeholder.slice(0, 30)); }
  const text = (root.innerText || '').replace(/\s+/g, ' ');
  const imgs = [...root.querySelectorAll('img')].filter(i => shown(i) && i.complete && i.naturalWidth === 0 && !i.dataset.ph).map(i => i.alt || i.src.slice(-30));
  const firstH = [...root.querySelectorAll('main h2, #modal h2')].find(shown), lead = [...root.querySelectorAll('main p, main .lead')].find(p => shown(p) && p.innerText.split(/\s+/).length >= 6);
  const foot = document.querySelector('footer'), fw = foot && shown(foot) ? foot.innerText.split(/\s+/).filter(Boolean).length : 0;
  const goes = [...document.querySelectorAll('main .btn.go')].filter(e => shown(e) && inView(e.getBoundingClientRect())).length;
  const pics = [...root.querySelectorAll('main img, main .pocket')].filter(e => shown(e) && inView(e.getBoundingClientRect()) && e.getBoundingClientRect().width >= 40).length;
  const fwd = [...root.querySelectorAll('main a[href="#add"], main .btn.go, main input[type=search], main input[type=text], main select')].filter(e => shown(e) && inView(e.getBoundingClientRect())).length;
  return { fold: fold.join(' '), before: before.join(' ').split(/\s+/).filter(Boolean).length, screens: +(document.documentElement.scrollHeight / VH).toFixed(2),
    sizes: letters.size, colors: letters.color, fine: all ? fine / all : 0, lines, cut, imgs, footWords: fw,
    machine: (text.match(/\b(undefined|NaN|Infinity)\b|\[object |\$\s?NaN|\bnull\b(?! and)/g) || []).slice(0, 3),
    spins: [...root.querySelectorAll('.spin')].filter(shown).length,
    head: firstH ? Math.round(firstH.getBoundingClientRect().top) : null, lead: lead ? Math.round(lead.getBoundingClientRect().bottom) : null,
    goes, pics, fwd, VH };
}

async function settle(p) {
  await p.evaluate(() => document.fonts && document.fonts.ready);
  for (let i = 0, last = '', still = 0; i < 60 && still < 4; i++) { await p.waitForTimeout(500);
    const d = await p.evaluate(() => (document.querySelector('main') || document.body).innerText + '|' + ((document.querySelector('#modal') || {}).innerText || ''));
    if (d === last) still++; else { still = 0; last = d; } }
  // and the pictures on the screen have come in (or failed), so a photograph shows the screen as she sees it a moment later
  await p.waitForFunction(() => [...document.images].every(i => { const r = i.getBoundingClientRect(); return i.complete || !r.width || r.top > innerHeight || r.bottom < 0; }), null, { timeout: 10000 }).catch(() => {});
}
// where a thing is on the screen as it stands: in view (its first line at least), below or above, or not there
async function where(p, sel) {
  const all = p.locator(sel).filter({ visible: true }), n = Math.min(await all.count(), 8), VH = p.viewportSize().height; if (!n) return { there: false };
  let first = null;
  for (let i = 0; i < n; i++) { const l = all.nth(i), b = await l.boundingBox(), text = (await l.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    const w = { there: true, inView: !!b && b.y >= -2 && b.y + Math.min(b.height, 40) <= VH + 1, y: b && Math.round(b.y), text: text.slice(0, 80) };
    if (w.inView) return w; first = first || w; }
  return first;
}
// a screen as it stands: its photograph, the look eval's measures (contrast, targets, overflow) and the survey
async function look(p, dev, name, scr, mainSel, opened) {
  if (mainSel) await p.locator(mainSel).filter({ visible: true }).first().evaluate(e => e.setAttribute('data-share-main', '')).catch(() => {});
  const m = await p.evaluate(measure).catch(() => null), s = await p.evaluate(survey);
  const file = path.join(OUT, 'share', `${dev}-${name}.png`); await p.screenshot({ path: file });
  const main = opened || (mainSel ? await where(p, mainSel) : null);
  return { dev, name, ...scr, file: path.relative(OUT, file), look: m ? scoreScene(m, dev === 'laptop' ? 'desktop' : dev) : null, s, main };
}

async function cold(browser, base, dev, rows, errors) {
  for (const scr of COLD) {
    const p = await open(browser, base, dev, null);
    try { await p.goto(base + (scr.hash ? '#' + scr.hash : '')); await p.waitForSelector(scr.wait, { timeout: 90000 }); await settle(p);
      rows.push(await look(p, dev, 'new-' + scr.id, { journey: 'new', id: scr.id, empty: scr.empty, first: scr.first }, scr.main));
    } catch (e) { rows.push({ dev, name: 'new-' + scr.id, journey: 'new', id: scr.id, error: e.message.split('\n')[0] }); }
    errors.push(...p.errors.map(x => `${dev} new-${scr.id}: ${x}`)); await p.context().close(); }
}
// the first card, the way the first screen suggests: its button, a name, Go, the card's Add; every step's place noted
async function firstCard(browser, base, dev, rows, errors) {
  const p = await open(browser, base, dev, null), log = [], VH = p.viewportSize().height;
  const step = async (sel, what, act) => { const l = p.locator(sel).filter({ visible: true }).first(); await l.waitFor({ state: 'visible', timeout: 90000 });
    const b = await l.boundingBox(); log.push({ what, inView: !!b && b.y >= 0 && b.y + b.height <= VH }); await act(l); await p.waitForTimeout(400); };
  let ok = false;
  try {
    await p.goto(base); await p.waitForSelector('main h2'); await settle(p);
    await step('main .btn.go', 'the first screen’s button', l => l.click());
    await step('#sQ', 'the search box', l => l.fill('pikachu'));
    log.push({ what: 'keyboard Go', inView: true }); await p.locator('#sQ').press('Enter');
    await step('[data-quick]', 'a card’s Add', l => l.click());
    ok = await p.evaluate(() => Object.keys((JSON.parse(localStorage.getItem('cardbinder.v1') || '{}').cards) || {}).length === 1);
    await p.goto(base + '#binder'); await p.waitForSelector('.pocket[data-card]', { timeout: 30000 }); await settle(p);
    rows.push(await look(p, dev, 'first-card', { journey: 'first', id: 'first-card' }, '.pocket[data-card]'));
  } catch (e) { rows.push({ dev, name: 'first-card', journey: 'first', id: 'first-card', error: e.message.split('\n')[0] }); }
  errors.push(...p.errors.map(x => `${dev} first-card: ${x}`)); await p.context().close();
  return { ok, steps: log.length, par: 4, log };
}
async function hers(browser, base, dev, rows, errors) {
  for (const scr of HERS) {
    const p = await open(browser, base, dev, fixture());
    try { await p.goto(base + '#' + scr.hash); await p.waitForSelector(scr.wait, { timeout: 90000 });
      if (scr.settle) await p.waitForSelector(scr.settle, { state: 'attached', timeout: 90000 }).catch(() => {});
      await settle(p); const opened = scr.modal ? null : await where(p, scr.main); if (scr.then) { await scr.then(p); await settle(p); }
      const r = await look(p, dev, 'hers-' + scr.id, { journey: 'hers', id: scr.id, modal: scr.modal }, scr.main, opened);
      r.answers = []; for (const [sel, re, what] of scr.answers) { const w = await where(p, sel); r.answers.push({ what, ok: w.there && re.test(w.text), inView: !!w.inView, y: w.y }); }
      rows.push(r);
    } catch (e) { rows.push({ dev, name: 'hers-' + scr.id, journey: 'hers', id: scr.id, error: e.message.split('\n')[0] }); }
    errors.push(...p.errors.map(x => `${dev} hers-${scr.id}: ${x}`)); await p.context().close(); }
}

// the checks, each a share 0–1 with a weight and the words for it when it falls short
const TOPICS = { 'keeping your cards': /\b(binder|collection|cards you (have|own)|keep track)\b/i, 'how rare': /\brar(e|ity|est)\b/i, 'what they’re worth': /\b(worth|value|prices?)\b/i,
  'sets to finish': /\b(sets?|finish|complete)\b/i, 'fair trades': /\btrad(e|es|ing)\b/i };
function score(rows, first, names) {
  const C = [], add = (q, dev, what, v, w = 1) => C.push({ q, dev, what, v: clamp(v), w });
  for (const dev of SHARE_DEVS) {
    const R = rows.filter(r => r.dev === dev && !r.error), home = R.find(r => r.journey === 'new' && r.first);
    for (const r of rows.filter(r => r.dev === dev && r.error)) for (const q of ['purpose', 'polish', 'elegance', 'insight', 'taste']) add(q, dev, `${r.name} didn’t open: ${r.error}`, 0, 2);
    // purpose
    if (home) { const f = home.s.fold, said = Object.entries(TOPICS).filter(([, re]) => re.test(f)).map(([k]) => k);
      add('purpose', dev, `the first screen says what it’s for (${said.length} of 3 things it does: ${said.join(', ') || 'none'})`, said.length / 3, 3);
      add('purpose', dev, `the first screen gives one first step (${home.s.goes} main buttons in view)`, home.s.goes === 1 ? 1 : home.s.goes > 1 ? 0.5 : 0, 2);
      add('purpose', dev, 'the first screen shows what a binder looks like, or offers a look at one, before any typing', home.s.pics > 0 || /\b(sample|example|look around|try it)\b/i.test(f) ? 1 : 0, 2);
      add('purpose', dev, 'the first screen says it’s free and fan-made, and that the cards stay on this device', (/\b(free|fan-made)\b/i.test(f) ? 0.5 : 0) + (/\b(this (device|browser|phone|computer))\b/i.test(f) ? 0.5 : 0), 1); }
    const screens = R.filter(r => !r.modal && r.journey !== 'first');
    for (const r of screens) add('purpose', dev, `${r.name} opens with a heading and a sentence on what it’s for`, r.s.head != null && r.s.head < r.s.VH * 0.5 && r.s.lead != null && r.s.lead <= r.s.VH ? 1 : r.s.head != null ? 0.5 : 0, 2 / screens.length);
    const empties = R.filter(r => r.empty);
    for (const r of empties) add('purpose', dev, `${r.name}, empty, shows how to start on its first screen`, r.s.fwd > 0 ? 1 : 0, 1 / empties.length);
    // polish
    for (const r of R) { const lk = r.look || {}, s = r.s, w = 1 / R.length;
      add('polish', dev, `${r.name}: nothing wider than the screen${lk.overflow > 0 ? ` (${lk.overflow} px over)` : ''}`, lk.overflow > 0 ? 0 : 1, w);
      add('polish', dev, `${r.name}: nothing to tap on top of something else${lk.overlaps ? ` (${lk.why.overlapping[0]})` : ''}`, 1 - (lk.overlaps || 0) / 3, w);
      add('polish', dev, `${r.name}: no text cut off`, 1 - (lk.clipped || 0) / 5, w);
      add('polish', dev, `${r.name}: no box’s hint cut off${s.cut.length ? ` (“${s.cut[0]}…”)` : ''}`, s.cut.length ? 0 : 1, w);
      add('polish', dev, `${r.name}: no broken pictures${s.imgs.length ? ` (${s.imgs.length})` : ''}`, s.imgs.length ? 0 : 1, w);
      add('polish', dev, `${r.name}: no machine words${s.machine.length ? ` (${s.machine.join(', ')})` : ''}`, s.machine.length ? 0 : 1, w);
      add('polish', dev, `${r.name}: no spinner left turning`, s.spins ? 0 : 1, w);
      if (lk.aa != null) add('polish', dev, `${r.name}: everything to tap big enough or spaced (WCAG AA)${lk.why.smallTargets.length ? ` (${lk.why.smallTargets[0]})` : ''}`, lk.aa, w);
      if (lk.contrast != null) add('polish', dev, `${r.name}: text contrast (WCAG AA)${lk.why.lowContrast.length ? ` (${lk.why.lowContrast[0]})` : ''}`, lk.contrast, w); }
    // elegance
    const withMain = R.filter(r => r.main);
    for (const r of withMain) { const w = 1 / withMain.length;
      add('elegance', dev, `${r.name}: what it’s for is on the first screen`, r.main.there && r.main.inView ? 1 : 0, 3 * w);
      add('elegance', dev, `${r.name}: few words before what it’s for (${r.s.before})`, lin(r.s.before, 45, 150), 2 * w); }
    for (const r of empties) add('elegance', dev, `${r.name}, empty, is short (${r.s.screens} screens tall)`, lin(r.s.screens, 1.5, 4), 1 / empties.length);
    const fc = first[dev];
    add('elegance', dev, `the first card: ${fc.ok ? 'added' : 'not added'} in ${fc.steps} steps (fewest ${fc.par}), ${fc.log.filter(x => x.inView).length} of them in view${fc.log.some(x => !x.inView) ? ` (scrolled to: ${fc.log.filter(x => !x.inView).map(x => x.what).join(', ')})` : ''}`,
      fc.ok ? 0.5 * Math.min(1, fc.par / fc.steps) + 0.5 * fc.log.filter(x => x.inView).length / (fc.log.length || 1) : 0, 2);
    const fw = Math.max(0, ...R.map(r => r.s.footWords));
    add('elegance', dev, `the fine print under every screen is short (${fw} words)`, lin(fw, 35, 120), 1);
    // insight
    const ans = R.flatMap(r => (r.answers || []).map(a => ({ ...a, name: r.name })));
    for (const a of ans) add('insight', dev, `${a.name}: ${a.what} ${!a.ok ? 'isn’t there' : a.inView ? 'is in view' : `is off the screen (at ${a.y} px)`}`, a.ok ? a.inView ? 1 : 0.4 : 0, 1 / (ans.length || 1));
    // taste
    for (const r of R) { const s = r.s, w = 1 / R.length, tot = Object.values(s.sizes).reduce((a, b) => a + b, 0) || 1;
      const sizes = Object.entries(s.sizes).filter(([, n]) => n / tot >= 0.03).length, colors = Object.entries(s.colors).filter(([, n]) => n / tot >= 0.03).length;
      add('taste', dev, `${r.name}: a small type scale (${sizes} sizes)`, lin(sizes, 5, 9), w);
      add('taste', dev, `${r.name}: a small palette for words (${colors} colours)`, lin(colors, 4, 8), w);
      const pl = s.lines.reduce((a, l) => a + l.n, 0), long = s.lines.filter(l => l.per > 90);
      add('taste', dev, `${r.name}: lines a comfortable length${long.length ? ` (${long[0].at}: ${long[0].per} letters a line)` : ''}`, pl ? 1 - long.reduce((a, l) => a + l.n, 0) / pl : 1, w);
      add('taste', dev, `${r.name}: little fine print (${Math.round(100 * s.fine)}% of its letters under 14 px)`, lin(s.fine, 0.15, 0.45), w);
      if (r.look && r.look.grade != null) add('taste', dev, `${r.name}: plain words (school grade ${r.look.grade})`, lin(r.look.grade, 7, 12), w); }
  }
  add('polish', 'both', `names typed the plain way find their card (${names.filter(n => n.s === 1).length} of ${names.length}${names.some(n => n.s < 1) ? `; not: ${names.filter(n => n.s < 1).map(n => n.q).join(', ')}` : ''})`, names.reduce((a, n) => a + n.s, 0) / names.length, 0.5);
  const Q = {}; for (const q of ['purpose', 'polish', 'elegance', 'insight', 'taste']) { const c = C.filter(x => x.q === q), w = c.reduce((a, x) => a + x.w, 0) || 1;
    Q[q] = +(100 * c.reduce((a, x) => a + x.w * x.v, 0) / w).toFixed(1); }
  const gaps = C.filter(x => x.v < 0.999).map(x => ({ ...x, cost: +(x.w * (1 - x.v) / (C.filter(y => y.q === x.q).reduce((a, y) => a + y.w, 0) || 1) * 100).toFixed(2) })).sort((a, b) => b.cost - a.cost);
  return { Q, gaps, checks: C.length };
}

function sheet(rows, R) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fig = r => `<figure><img src="${esc(path.basename(r.file || ''))}" loading="lazy"><figcaption><b>${esc(r.dev)} · ${esc(r.name)}</b>${r.error ? ` — <span class=bad>${esc(r.error)}</span>` : ''}</figcaption></figure>`;
  return `<!doctype html><meta charset=utf-8><title>Ready to share: ${R.score}</title><style>body{font:15px/1.5 system-ui;margin:24px;background:#f4f1ea}h1{margin:0}ul{columns:2;max-width:1400px}
  .q{display:flex;gap:18px;font-size:18px;margin:8px 0 16px}.row{display:flex;gap:14px;overflow-x:auto;align-items:flex-start;padding-bottom:10px}figure{margin:0;flex:none}
  figure img{display:block;border:1px solid #ccc;background:#fff}.phone img{width:260px}.laptop img{width:560px}.bad{color:#a00}</style>
  <h1>Ready to share: ${R.score}</h1><div class=q>${Object.entries(R.q).map(([k, v]) => `<span>${k} <b>${v}</b></span>`).join('')}</div>
  <h3>What stands in the way</h3><ul>${R.gaps.slice(0, 30).map(g => `<li>${esc(g.q)} · ${esc(g.dev)}: ${esc(g.what)} <small>(−${g.cost})</small></li>`).join('')}</ul>
  ${SHARE_DEVS.map(d => `<h2>${d}</h2>${['new', 'first', 'hers'].map(j => `<div class="row ${d}">${rows.filter(r => r.dev === d && r.journey === j).map(fig).join('')}</div>`).join('')}`).join('')}`;
}

export async function shareEval(browser, base) {
  fs.mkdirSync(path.join(OUT, 'share'), { recursive: true });
  const rows = [], errors = [], first = {};
  for (const dev of SHARE_DEVS) {
    await cold(browser, base, dev, rows, errors); process.stdout.write(`  share ${dev}: the empty binder\n`);
    first[dev] = await firstCard(browser, base, dev, rows, errors); process.stdout.write(`  share ${dev}: the first card ${first[dev].ok ? 'added' : 'NOT added'} in ${first[dev].steps} steps\n`);
    await hers(browser, base, dev, rows, errors); process.stdout.write(`  share ${dev}: her binder\n`); }
  // names typed the plain way, through the page's own search
  const p = await open(browser, base, 'laptop', null); await p.goto(base + '#binder'); await p.waitForSelector('main h2');
  const nm = s => String(s).toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const ask = async list => { const out = []; for (const [q, want] of list) { const got = await p.evaluate(q => window.cardBinder.findCards(q).catch(() => []), q);
    const i = got.findIndex(c => nm(c.name) === nm(want)); out.push({ q, s: i < 0 ? 0 : i === 0 ? 1 : i < 3 ? 0.75 : 0.5, at: i < 0 ? null : i + 1, n: got.length }); } return out; };
  const names = await ask(NAMES), held = await ask(HOLD_NAMES);
  await p.context().close();
  const { Q, gaps, checks } = score(rows, first, names);
  const R = { score: +(Object.values(Q).reduce((a, b) => a + b, 0) / 5).toFixed(2), q: Q, gaps: gaps.map(g => ({ q: g.q, dev: g.dev, what: g.what, cost: g.cost })), checks, names, held,
    first: Object.fromEntries(Object.entries(first).map(([d, f]) => [d, { ok: f.ok, steps: f.steps, scrolled: f.log.filter(x => !x.inView).map(x => x.what) }])),
    screens: Object.fromEntries(rows.map(r => [`${r.dev}-${r.name}`, r.error ? { error: r.error } : { look: r.look && r.look.score, screens: r.s.screens, before: r.s.before, main: r.main && r.main.inView,
      answers: r.answers && r.answers.map(a => `${a.what}: ${a.ok ? a.inView ? 'in view' : 'off screen' : 'missing'}`) }])), errors };
  fs.writeFileSync(path.join(OUT, 'share', 'index.html'), sheet(rows, R));
  return R;
}
