// Runs the evals and keeps score. `node evals/run.mjs` scores the page against evals/baseline.json and says what got
// better or worse; it changes nothing.
//   --only look,correct,tasks   some of them (and --scene binder,phone-set / --part search / --task undo to narrow)
//   --update     save these scores as the baseline: refused if anything is worse than the baseline by more than its
//                tolerance, or the correctness eval picks more wrong cards (the scores only go up)
//   --bless      save them even so: for a change made on purpose, said in the history line's note (--note "why")
//   --checks f   read the page's own checks' result ("N passed, M failed") from a log of `node test/check.cjs`
//   --fixture    make evals/fixtures/binder.json again from the card library (then --bless: the binder changed)
// Every run adds a line to evals/history.jsonl. Screenshots go to evals/shots/ (not kept in git).
import fs from 'node:fs'; import path from 'node:path';
import { chromium, serve, DIR, fixture, makeFixture } from './lib.mjs';
import { lookEval } from './look.mjs'; import { correctEval } from './correct.mjs'; import { tasksEval } from './tasks.mjs';

const A = process.argv.slice(2), flag = k => A.includes('--' + k), arg = k => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : null; };
const list = k => arg(k) ? arg(k).split(',') : null;
// how much a score may fall before it counts as worse: the card library and prices move a little from day to day
export const TOL = { total: 0.5, look: 0.5, correct: 0.5, tasks: 1, scene: 1.5, part: 1.5, task: 2 };
export const TOTAL_W = { look: 0.35, correct: 0.4, tasks: 0.25 };
const BASE = path.join(DIR, 'baseline.json'), HIST = path.join(DIR, 'history.jsonl');

const server = await serve(), base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
try {
  if (flag('fixture')) { const d = await makeFixture(browser, base); console.log(`fixture: ${Object.keys(d.cards).length} cards, ${Object.keys(d.wish).length} on the wishlist`); }
  fixture(); // fails here, not halfway, if there is none
  const only = list('only') || ['look', 'correct', 'tasks'], R = { at: new Date().toISOString() };
  if (only.includes('correct')) { console.log('correctness'); R.correct = await correctEval(browser, base, list('part')); }
  if (only.includes('tasks')) { console.log('tasks (phone)'); R.tasks = await tasksEval(browser, base, list('task')); }
  if (only.includes('look')) { console.log('look'); R.look = await lookEval(browser, base, fixture(), list('scene')); }
  if (arg('checks')) { const m = fs.readFileSync(arg('checks'), 'utf8').match(/(\d+) passed, (\d+) failed/g); if (m) { const [, a, b] = m.pop().match(/(\d+) passed, (\d+) failed/); R.checks = { passed: +a, failed: +b }; } }
  const whole = !list('scene') && !list('part') && !list('task') && only.length === 3;
  if (whole) R.total = +Object.entries(TOTAL_W).reduce((a, [k, w]) => a + w * R[k].score, 0).toFixed(2);

  // against the baseline, measure by measure
  const B = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : null, worse = [], better = [];
  const cmp = (name, now, was, tol) => { if (was == null || now == null) return; if (now < was - tol) worse.push(`${name} ${was} → ${now}`); else if (now > was + tol) better.push(`${name} ${was} → ${now}`); };
  if (B) {
    if (whole) cmp('total', R.total, B.total, TOL.total);
    for (const k of ['look', 'correct', 'tasks']) if (R[k] && B[k] && (whole || k !== 'look' || !list('scene'))) cmp(k, R[k].score, B[k].score, TOL[k]);
    if (R.look && B.look) for (const [id, s] of Object.entries(R.look.scenes)) cmp('look ' + id, s.score, (B.look.scenes[id] || {}).score, TOL.scene);
    if (R.correct && B.correct) { for (const [id, s] of Object.entries(R.correct.parts)) cmp('correct ' + id, +(100 * s.score).toFixed(1), B.correct.parts[id] && +(100 * B.correct.parts[id].score).toFixed(1), TOL.part);
      if (R.correct.wrong > B.correct.wrong) worse.push(`wrong answers ${B.correct.wrong} → ${R.correct.wrong}`); }
    if (R.tasks && B.tasks) for (const [id, t] of Object.entries(R.tasks.tasks)) { cmp('task ' + id, t.score, (B.tasks.tasks[id] || {}).score, TOL.task);
      if (B.tasks.tasks[id] && B.tasks.tasks[id].ok && !t.ok) worse.push(`task ${id} no longer gets done`); }
  }
  const errs = [...(R.look || {}).errors || [], ...(R.correct || {}).errors || [], ...(R.tasks || {}).errors || []];
  console.log('\n' + [R.total != null && `TOTAL ${R.total}${B && B.total != null ? ` (baseline ${B.total})` : ''}`,
    R.look && `look ${R.look.score}`, R.correct && `correct ${R.correct.score} (${R.correct.wrong} wrong)`, R.tasks && `tasks ${R.tasks.score} (${R.tasks.done} of ${R.tasks.of} done)`,
    R.checks && `checks ${R.checks.passed} passed, ${R.checks.failed} failed`].filter(Boolean).join(' · '));
  if (better.length) console.log('better: ' + better.join('; '));
  if (worse.length) console.log('WORSE: ' + worse.join('; '));
  if (errs.length) console.log(`page errors (${errs.length}): ` + [...new Set(errs)].slice(0, 6).join(' | '));
  fs.writeFileSync(path.join(DIR, 'last.json'), JSON.stringify(R, null, 1) + '\n');

  let saved = false;
  if (flag('update') || flag('bless')) {
    if (!whole) console.log('not saved: only a whole run (all three evals, every scene, part and task) can be the baseline');
    else if (worse.length && !flag('bless')) console.log('not saved: something got worse (--bless if that was meant, with --note "why")');
    else { const keep = JSON.parse(JSON.stringify(R)); for (const k of ['look', 'correct', 'tasks']) delete keep[k].errors;
      fs.writeFileSync(BASE, JSON.stringify(keep, null, 1) + '\n'); saved = true; console.log('saved as the baseline'); }
  }
  if (whole) fs.appendFileSync(HIST, JSON.stringify({ at: R.at, total: R.total, look: R.look && R.look.score, correct: R.correct && R.correct.score, wrong: R.correct && R.correct.wrong,
    tasks: R.tasks && R.tasks.score, done: R.tasks && R.tasks.done, checks: R.checks, saved, note: arg('note') || undefined, worse: worse.length || undefined }) + '\n');
  process.exitCode = worse.length && !flag('bless') ? 1 : 0;
} finally { await browser.close(); server.close(); }
