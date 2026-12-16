// THE LOOK EVAL: how each screen reads, the same way every time, so a change can be shown to make it better or worse.
// For each scene (a screen, on a desktop, a phone, a phone in dark mode, holding the fixture binder) it measures, over
// everything on the page that is shown:
//   aa       share of things to tap at least 24×24 px, or spaced so a 24 px circle round each touches no other (WCAG 2.2 AA, 2.5.8)
//   comfy    share at least 44×44 px (WCAG's AAA 2.5.5, Apple's guidelines; children's fingers): on phones only
//   contrast share of the text's letters at 4.5:1 against what is behind them, 3:1 for large text (WCAG 1.4.3);
//            text over a picture is left out (its background can't be read from the page)
//   font     share of the letters 12 px or more, and the smallest size used
//   fit      nothing wider than the screen, no two things to tap on top of each other, no text cut off by "…"
//   read     how hard its sentences are: the Flesch–Kincaid school grade of its paragraphs and lists (grade 7 or under
//            for an 11–13-year-old scores full, 12 or over none), and how many run past 25 words
//   same     opened twice from fresh, the page says exactly the same thing (nothing on screen by chance)
// Each scene scores 0–100; the look score is their mean. Screenshots go to evals/shots/look/ to be looked at.
import fs from 'node:fs'; import path from 'node:path';
import { open, OUT } from './lib.mjs';

export const SCENES = [
  { id: 'binder', hash: 'binder', wait: '.pocket[data-card]' },
  { id: 'card', hash: 'binder', wait: '.pocket[data-card]', then: async p => { await p.click('.pocket[data-card]'); await p.waitForSelector('#modal .sheet'); await p.waitForTimeout(1200); } },
  { id: 'add', hash: 'add', wait: '#sQ' },
  { id: 'search', hash: 'add', wait: '#sQ', then: async p => { await p.fill('#sQ', 'pikachu'); await p.press('#sQ', 'Enter'); await p.waitForSelector('.tile', { timeout: 60000 }); await p.waitForTimeout(1500); } },
  { id: 'sets', hash: 'sets', wait: 'main h2' },
  { id: 'set', hash: 'set-sv03.5', wait: '.grid .tile', settle: '.worth .bandl' },
  { id: 'value', hash: 'value', wait: 'main h2' },
  { id: 'shop', hash: 'shop', wait: '.newsets .srow' },
  { id: 'product', hash: 'shop-654136', wait: '#shPrice' },
  { id: 'trade', hash: 'trade', wait: '.tsay' },
  { id: 'rarity', hash: 'rarity', wait: 'tbody tr' },
];
export const RUNS = [...SCENES.map(s => ({ ...s, dev: 'desktop' })), ...SCENES.map(s => ({ ...s, dev: 'phone' })),
  ...SCENES.filter(s => ['binder', 'card', 'set', 'value', 'shop'].includes(s.id)).map(s => ({ ...s, dev: 'phone-dark' }))];
const SAME = new Set(['binder', 'value', 'rarity', 'shop']);

// (in the page) every shown thing to tap and every shown piece of text, with what is behind it
export function measure() {
  const W = document.documentElement.clientWidth, rgba = c => { const v = (c.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  // inside a closed fold only that fold's own summary shows (a summary of a fold inside it is hidden too)
  const folded = e => { for (let d = e.closest('details:not([open])'); d; d = d.parentElement && d.parentElement.closest('details:not([open])')) { const s = d.querySelector(':scope > summary'); if (!s || !s.contains(e)) return true; } return false; };
  const shown = e => { if (folded(e)) return false;
    for (let x = e; x && x !== document; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return e.getClientRects().length > 0; };
  // the part of a box its scrolling or clipping boxes let show (a strip that scrolls sideways hides the rest)
  const clip = (e, r) => { let { left: l, top: t, right: rt, bottom: b } = r;
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x);
      if (/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) { const q = x.getBoundingClientRect(); l = Math.max(l, q.left); t = Math.max(t, q.top); rt = Math.min(rt, q.right); b = Math.min(b, q.bottom); } }
    return { left: l, top: t, width: rt - l, height: b - t }; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const over = (top, under) => { const a = top[3]; return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1]; };
  // what is behind an element: its own and its ancestors' backgrounds, laid over one another; a picture behind it: unknown
  const behind = e => { const layers = []; let pic = false;
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x);
      if (/url\(/.test(s.backgroundImage) || (x !== e && x.querySelector(':scope > img') && getComputedStyle(e).position === 'absolute')) pic = true;
      const g = s.backgroundImage.match(/rgba?\([^)]+\)/g); if (g) { layers.push(g.map(rgba)); if (g.every(c => rgba(c)[3] >= 0.99)) break; }
      const c = rgba(s.backgroundColor); if (c[3] > 0) { layers.push([c]); if (c[3] >= 0.99) break; } }
    if (pic) return null;
    const base = matchMedia('(prefers-color-scheme: dark)').matches ? [18, 22, 25, 1] : [255, 255, 255, 1];
    // a gradient: each of its colours in turn, so the worst one counts
    let outs = [base]; for (const l of layers.reverse()) outs = l.flatMap(c => outs.map(o => over(c, o)));
    return outs; };
  const out = { W, overflow: document.documentElement.scrollWidth - W, text: [], targets: [], clipped: 0, prose: [] };
  // with a card open, what is behind its sheet can't be read or tapped: only the sheet counts
  const root = document.querySelector('#modal .scrim') || document.body;
  for (const e of root.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'svg', 'path', 'NOSCRIPT', 'TEMPLATE'].includes(e.tagName)) continue;
    const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').replace(/\s+/g, ' ').trim();
    if (own && shown(e)) { const s = getComputedStyle(e), size = parseFloat(s.fontSize), bold = +s.fontWeight >= 700, col = rgba(s.color);
      let op = 1; for (let x = e; x; x = x.parentElement) op *= +getComputedStyle(x).opacity;
      const dis = e.closest('button:disabled, [aria-disabled=true]'), bg = behind(e);
      const worst = bg ? Math.min(...bg.map(b => ratio(over([col[0], col[1], col[2], col[3] * op], b), b))) : null;
      out.text.push({ n: own.length, size, large: size >= 24 || (size >= 18.66 && bold), ratio: dis ? null : worst, at: (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : e.tagName.toLowerCase()) + ' “' + own.slice(0, 30) + '”' });
      if (s.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.clipped++; }
    const tap = e.matches('a[href], button, select, input:not([type=hidden]), textarea, summary, label[for], [role=button], [tabindex="0"]');
    if (tap && shown(e) && !e.disabled) { const r0 = e.getBoundingClientRect(), r = clip(e, r0), s = getComputedStyle(e);
      if (r.width < 1 || r.height < 1 || s.pointerEvents === 'none') continue;
      // a link inside a sentence is exempt (WCAG 2.5.8's inline exception)
      const inline = e.tagName === 'A' && s.display === 'inline' && e.parentElement && [...e.parentElement.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (inline) continue;
      let fl = false; for (let x = e; x && x !== document.body; x = x.parentElement) if (/^(sticky|fixed)$/.test(getComputedStyle(x).position)) { fl = true; break; }
      out.targets.push({ fl, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, fw: r0.width, fh: r0.height, at: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + ' “' + (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 24) + '”', inside: [] }); } }
  // targets inside others (a button within a link) are one thing to tap
  out.targets = out.targets.filter((t, i) => !out.targets.some((u, j) => j !== i && u.x <= t.x + 0.5 && u.y <= t.y + 0.5 && u.x + u.w >= t.x + t.w - 0.5 && u.y + u.h >= t.y + t.h - 0.5 && (u.w * u.h > t.w * t.h || j < i)));
  for (const e of root.querySelectorAll(root === document.body ? 'main p, main li, main .lead' : 'p, li')) {
    if (!shown(e) || e.querySelector('p, li')) continue; const t = e.innerText.replace(/\s+/g, ' ').trim(); if (t.split(' ').length >= 6) out.prose.push(t); }
  out.digest = (document.querySelector('main') || document.body).innerText.replace(/\s+/g, ' ') + '|' + ((document.querySelector('#modal') || {}).innerText || '');
  return out;
}

// syllables, roughly, the usual way: groups of vowels, less a silent final e
const syl = w => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length); };
export function readability(texts) {
  const sents = texts.flatMap(t => t.split(/(?<=[.!?])\s+|(?<=:)\s+(?=[A-Z])/)).map(s => s.split(/\s+/).filter(w => /[a-z]/i.test(w))).filter(w => w.length >= 3);
  if (!sents.length) return { grade: null, long: 0, n: 0 };
  const words = sents.flat(), syls = words.reduce((a, w) => a + syl(w), 0);
  return { grade: +(0.39 * words.length / sents.length + 11.8 * syls / words.length - 15.59).toFixed(1), long: sents.filter(s => s.length > 25).length, n: sents.length };
}
export function scoreScene(m, dev) {
  const T = m.targets, phone = dev !== 'desktop', ctr = t => [t.x + t.w / 2, t.y + t.h / 2];
  const aaOk = T.map((t, i) => (t.fw >= 24 && t.fh >= 24) || T.every((u, j) => { if (j === i) return true; const [cx, cy] = ctr(t);
    const dx = Math.max(u.x - cx, 0, cx - (u.x + u.w)), dy = Math.max(u.y - cy, 0, cy - (u.y + u.h)); return Math.hypot(dx, dy) >= 12; }));
  const aa = T.length ? aaOk.filter(Boolean).length / T.length : 1, comfy = T.length ? T.filter(t => t.fw >= 44 - 0.5 && t.fh >= 44 - 0.5).length / T.length : 1;
  // a bar that stays put while the page scrolls under it (the tabs) passes over things; that is not one on top of another
  let overlaps = 0; const ov = []; for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (!!a.fl !== !!b.fl) continue;
    if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 4 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 4) { overlaps++; if (ov.length < 4) ov.push(a.at + ' / ' + b.at); } }
  const judged = m.text.filter(t => t.ratio != null), chars = judged.reduce((a, t) => a + t.n, 0) || 1;
  const contrast = judged.reduce((a, t) => a + (t.ratio >= (t.large ? 3 : 4.5) ? t.n : 0), 0) / chars;
  const allc = m.text.reduce((a, t) => a + t.n, 0) || 1, font = m.text.reduce((a, t) => a + (t.size >= 12 ? t.n : 0), 0) / allc;
  const minFont = m.text.length ? Math.min(...m.text.map(t => t.size)) : 0;
  const fit = 1 - 0.5 * Math.min(1, Math.max(0, m.overflow) / 8) - 0.3 * Math.min(1, overlaps / 3) - 0.2 * Math.min(1, m.clipped / 10);
  const rd = readability(m.prose), read = rd.grade == null ? 1 : Math.max(0, Math.min(1, (12 - rd.grade) / 5)) * (1 - 0.5 * Math.min(1, rd.long / Math.max(4, rd.n / 4)));
  const same = m.same == null ? 1 : m.same ? 1 : 0;
  const score = 100 * (0.22 * aa + 0.10 * (phone ? comfy : aa) + 0.25 * contrast + 0.10 * font + 0.15 * fit + 0.13 * read + 0.05 * same);
  const lowC = judged.filter(t => t.ratio < (t.large ? 3 : 4.5)).sort((a, b) => a.ratio - b.ratio).slice(0, 4).map(t => `${t.at} ${t.ratio.toFixed(2)}`);
  const small = T.filter((t, i) => !aaOk[i]).slice(0, 4).map(t => `${t.at} ${Math.round(t.fw)}×${Math.round(t.fh)}`);
  return { score: +score.toFixed(1), aa: +aa.toFixed(3), comfy: +comfy.toFixed(3), contrast: +contrast.toFixed(3), font: +font.toFixed(3), minFont, overflow: m.overflow, overlaps, clipped: m.clipped,
    grade: rd.grade, long: rd.long, same: m.same, targets: T.length, why: { lowContrast: lowC, smallTargets: small, overlapping: ov, ...(phone ? { under44: [...new Set(T.filter(t => t.fw < 43.5 || t.fh < 43.5).map(t => `${t.at} ${Math.round(t.fw)}×${Math.round(t.fh)}`))].slice(0, 8) } : {}) } };
}

async function shoot(browser, base, db, run, file) {
  const p = await open(browser, base, run.dev, db);
  await p.goto(base + '#' + run.hash); await p.waitForSelector(run.wait, { timeout: 90000 });
  if (run.settle) await p.waitForSelector(run.settle, { state: 'attached', timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1500); if (run.then) await run.then(p);
  await p.evaluate(() => document.fonts && document.fonts.ready);
  // measured once settled: prices and pictures fill in after a page opens, so its words stop changing for two seconds
  // first (at most 30), or two fresh loads would differ by when they were read, not by chance
  for (let i = 0, last = '', still = 0; i < 60 && still < 4; i++) { await p.waitForTimeout(500);
    const d = await p.evaluate(() => (document.querySelector('main') || document.body).innerText + '|' + ((document.querySelector('#modal') || {}).innerText || ''));
    if (d === last) still++; else { still = 0; last = d; } }
  const m = await p.evaluate(measure);
  if (file) await p.screenshot({ path: file, fullPage: false });
  const errors = p.errors.slice(); await p.context().close(); return { m, errors };
}
export async function lookEval(browser, base, db, only) {
  const dir = path.join(OUT, 'look'); fs.mkdirSync(dir, { recursive: true });
  const scenes = {}, errors = [];
  for (const run of RUNS) { const id = `${run.dev}-${run.id}`; if (only && !only.includes(id)) continue;
    try {
      const a = await shoot(browser, base, db, run, path.join(dir, id + '.png'));
      if (SAME.has(run.id) && run.dev === 'phone') { const b = await shoot(browser, base, db, run, null); a.m.same = a.m.digest === b.m.digest; }
      scenes[id] = scoreScene(a.m, run.dev); errors.push(...a.errors.map(e => id + ': ' + e));
    } catch (e) { scenes[id] = { score: 0, error: e.message.split('\n')[0] }; }
    process.stdout.write(`  look ${id} ${scenes[id].score}${scenes[id].error ? ' ' + scenes[id].error : ''}\n`); }
  const v = Object.values(scenes); return { score: +(v.reduce((a, s) => a + s.score, 0) / (v.length || 1)).toFixed(2), scenes, errors };
}
