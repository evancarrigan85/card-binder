// The card library's failed attempts (which the page retries) show in the console as CORS errors and are not counted.
// Card Binder checks: node test/check.cjs  (serves the folder itself; needs Playwright and the internet)
// Against the live site instead: SITE=https://evancarrigan85.github.io/card-binder/ node test/check.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const out = process.env.SHOTS || path.join(root, 'test', 'shots');
fs.mkdirSync(out, { recursive: true });
let pass = 0, fail = 0;
// the binder files cards by set, so a card can be on a later page: turn to the first page, then on until it shows
async function toPocket(p, base, sel) {
  await p.goto(base + '#binder'); await p.waitForSelector('.binder');
  while (await p.locator('#prev:not([disabled])').count()) await p.click('#prev');
  for (let i = 0; i < 30 && !(await p.locator(sel).count()); i++) { if (!(await p.locator('#next:not([disabled])').count())) break; await p.click('#next'); }
  return p.locator(sel).count();
}
// every card in the binder, page by page
async function pocketsAll(p, base) {
  await toPocket(p, base, '.pocket[data-card]'); let n = await p.locator('.pocket[data-card]').count();
  while (await p.locator('#next:not([disabled])').count()) { await p.click('#next'); n += await p.locator('.pocket[data-card]').count(); }
  return n;
}
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'ok   ' : 'FAIL ') + name); };
// wait for something to show; if it doesn't, say what was on screen instead of stopping every check after it
async function shows(p, sel, shot, ms = 60000) {
  if (await p.waitForSelector(sel, { timeout: ms }).then(() => true, () => false)) return true;
  await p.screenshot({ path: `${out}/FAIL-${shot}.png`, fullPage: true }).catch(() => {});
  console.log(`     (waited ${ms / 1000}s for ${sel}; the page said: ${((await p.textContent('main').catch(() => '')) || '').replace(/\s+/g, ' ').slice(0, 600)})`);
  return false;
}
// a card view is closed once it is gone and the step it added to the browser's history has been taken back
const shutDone = p => p.waitForFunction(() => !document.querySelector('#modal .sheet') && !(history.state && history.state.card), null, { timeout: 5000 }).then(() => true, () => false);
async function closeCard(p) { await p.click('#mClose'); return shutDone(p); }
// the width and height of a JPEG, from its frame header
function jpegSize(b) { for (let i = 2; i < b.length - 9; i++) if (b[i] === 0xFF && b[i + 1] >= 0xC0 && b[i + 1] <= 0xC2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; return [0, 0]; }
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); r.end(b); } });
}).listen(0);
(async () => {
  {
    const s = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const RAR = eval('(' + s.match(/const RAR = (\{[\s\S]*?\n\});/)[1] + ')'), RFIX = eval('(' + s.match(/const RFIX = (\{[\s\S]*?\});/)[1] + ')');
    // the rarities of the Pocket phone game, whose sets the page leaves out
    const POCKET = ['Crown', 'One Diamond', 'Two Diamond', 'Three Diamond', 'Four Diamond', 'One Shiny', 'Two Shiny', 'One Star', 'Two Star', 'Three Star'];
    const all = await (await fetch('https://api.tcgdex.net/v2/en/rarities')).json();
    const missing = all.filter(r => !POCKET.includes(r) && !RAR[RFIX[r] ?? r]);
    ok(`every rarity the card library uses has its place in the guide (${all.length - POCKET.length})${missing.length ? ': missing ' + missing.join(', ') : ''}`, all.length > 30 && !missing.length);
    const ja = await (await fetch('https://api.tcgdex.net/v2/ja/rarities')).json(), jmiss = ja.filter(r => !RAR[RFIX[r] ?? r]);
    ok(`and every rarity the Japanese card library uses (${ja.length})${jmiss.length ? ': missing ' + jmiss.join(', ') : ''}`, ja.length > 20 && !jmiss.length);
    // the card view's number as the card prints it, and how it tells versions apart, for cards the browser checks don't open
    const cv = new Function([/const esc = .*\n/, /const numKey = .*\n/, /const isJa = .*\n/, /const ED_SET = .*\n/, /const edOf = .*\n/, /function numberHTML\(c\) \{[\s\S]*?\n\}\n/, /function verHint\(c, vs\) \{[\s\S]*?\n\}\n/]
      .map(re => s.match(re)[0]).join('') + 'return { numberHTML, verHint };')();
    const cvS = (id, pt, t, name) => ({ id, pt, t, name: name || id }), cvN = (no, set, x) => cv.numberHTML(Object.assign({ id: set.id + '-' + no, no, set, rarity: 'Rare' }, x || {})).replace(/<[^>]+>/g, '');
    const nos = [cvN('4', cvS('base1', 102, 102)), cvN('084', cvS('ja-M2', 80, 116)), cvN('TG05', cvS('swsh11tg', 30, 30)), cvN('SV1', cvS('sma', 94, 94)), cvN('RC7', cvS('g1', 83, 117)), cvN('232', cvS('sv04.5', 91, 245)),
      cvN('SWSH001', cvS('swshp', 307, 307), { rarity: 'Promo' }), cvN('1', cvS('basep', 53, 53, 'Wizards Black Star Promos'), { rarity: 'Common' }), cvN('13', cvS('x-m26-15', 15, 15), { x: true, g: { number: '013/015' } })];
    ok(`card numbers are written as cards print them (${nos.join(' ')})`, nos.join(' ') === '4/102 084/080 TG05/TG30 SV1/SV94 RC7 232/091 SWSH001 1 013/015');
    const hint = (sup, set, vs) => cv.verHint({ id: set + '-1', sup, set: { id: set } }, vs);
    const hs = [hint('Pokémon', 'base2', ['unlimitedHolofoil', '1stEditionHolofoil']), hint('Energy', 'base1', ['normal', 'shadowless', '1stEdition']), hint('Pokémon', 'sv01', ['normal', 'reverseHolofoil'])];
    ok(`“Which version is yours?” tells apart the versions offered (${hs.join(' / ')})`, hs[0] === 'A 1st Edition card has a small black “1st Edition” stamp just below the artwork, on the left; the other one doesn’t.'
      && hs[1] === 'A 1st Edition card has a small black “1st Edition” stamp; Shadowless and Unlimited ones don’t.' && hs[2] === 'A reverse holo has the shine everywhere except the picture.');
    // what the checks and the page are built on: the Playwright package.json names, and the photo reader's library as vouched for
    const pw = require('playwright/package.json').version, pin = require(path.join(root, 'package.json')).devDependencies.playwright;
    ok(`the checks run on the Playwright that package.json names (${pw}, named ${pin})`, pw === pin);
    const sdkFile = (s.match(/const SDK_URL = '([^']+)'/) || [])[1], sdkSum = (fs.readFileSync(path.join(root, 'vendor', 'README.md'), 'utf8').match(/SHA-256[^`]*`([0-9a-f]{64})`/) || [])[1];
    ok(`the photo reader's library (${sdkFile}) is the file vendor/README.md vouches for`, !!sdkFile && !!sdkSum && fs.existsSync(path.join(root, sdkFile))
      && require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, sdkFile))).digest('hex') === sdkSum);
  }
  {
    // TCGplayer's list as copied into tcgp/: whole and in shape, with the cards the page is known to need
    const { checkCopy } = await import(path.join(root, 'tools', 'tcgp-check.mjs'));
    const tp = path.join(root, 'tcgp'), r = await checkCopy(tp);
    ok(`TCGplayer’s list in tcgp/ is whole and in shape (${r.stats.sets} sets, ${r.stats.cards} cards, copied ${r.stats.made})${r.problems.length ? ': ' + r.problems.slice(0, 3).join('; ') : ''}`, !r.problems.length && r.stats.cards > 50000);
    if (r.stats.age > 14) console.log(`note: TCGplayer’s list was copied ${r.stats.age} days ago; node tools/tcgplayer.mjs brings its prices up to date`);
    // and a copy with something wrong is refused, each way it can be wrong
    const bad = fs.mkdtempSync(path.join(require('os').tmpdir(), 'tcgp-'));
    fs.cpSync(tp, bad, { recursive: true });
    const idx = JSON.parse(fs.readFileSync(path.join(bad, 'sets.json'), 'utf8'));
    idx.sets = idx.sets.filter(x => x[0] !== 24938); fs.unlinkSync(path.join(bad, '24938.json')); fs.writeFileSync(path.join(bad, 'sets.json'), JSON.stringify(idx)); // McDonald's 2026 gone
    const edit = (id, f) => { const p = path.join(bad, id + '.json'), d = JSON.parse(fs.readFileSync(p, 'utf8')); f(d.c); fs.writeFileSync(p, JSON.stringify(d)); };
    edit(24459, c => { c.find(x => x[2] === 655863)[2] = 1; });                       // her Dewgong's product changed
    edit(604, c => { c[1][2] = c[0][2]; c[2][4] = { normal: ['3.50', null, null] }; }); // a product twice; a price written as words
    edit(24163, c => { c[0][5] = 'Shadow'; c[1].pop(); });                            // a type the page doesn't know; a row without its type
    const pfp = path.join(bad, '24448.json'), pf = JSON.parse(fs.readFileSync(pfp, 'utf8')); pf.s.find(x => x[1] === 654136)[2] = 8; fs.writeFileSync(pfp, JSON.stringify(pf)); // the ETB's packs
    const sip = path.join(bad, 'sealed.json'), si = JSON.parse(fs.readFileSync(sip, 'utf8')); si.rows.pop(); fs.writeFileSync(sip, JSON.stringify(si));                           // a product left out of the index
    const hp0 = path.join(bad, 'h', '24448.json'), h0 = JSON.parse(fs.readFileSync(hp0, 'utf8')); h0.d.shift(); for (const k in h0.p) h0.p[k].shift();                  // its first day of prices lost
    fs.writeFileSync(hp0, '{"id":24448,"d":' + JSON.stringify(h0.d) + ',"p":{\n' + Object.entries(h0.p).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '}}\n');
    const b = await checkCopy(bad, { against: tp }), says = re => b.problems.some(x => re.test(x));
    // a pack TCGplayer stopped listing (as Hidden Legends' did in December 2026) goes with its prices, and a day only it had a
    // price on goes too: an older copy is made here holding one more pack, priced on one more day, in the first set with sealed products
    const older = fs.mkdtempSync(path.join(require('os').tmpdir(), 'tcgp-old-')); fs.mkdirSync(path.join(older, 'h'));
    fs.copyFileSync(path.join(tp, 'sets.json'), path.join(older, 'sets.json'));
    const hf = fs.readdirSync(path.join(tp, 'h')).sort()[0], ho = JSON.parse(fs.readFileSync(path.join(tp, 'h', hf), 'utf8')), sid = ho.id;
    ho.d.unshift('2024-01-01'); for (const k in ho.p) ho.p[k].unshift(null); ho.p['999999999'] = ho.d.map((x, i) => i ? null : 4.5);
    fs.writeFileSync(path.join(older, 'h', hf), JSON.stringify(ho));
    const dl = await checkCopy(tp, { against: older }); fs.rmSync(older, { recursive: true, force: true });
    ok(`and a pack TCGplayer no longer lists is said, not refused: its days of prices go with it (${dl.notes.find(x => /no longer lists/.test(x)) || 'no note'})`,
      !dl.problems.some(x => /lost days/.test(x)) && dl.notes.some(x => new RegExp(`TCGplayer no longer lists went with .*product 999999999 in set ${sid}`).test(x)));
    ok(`and a copy with something wrong is refused: a set gone, a card the page needs changed, a product twice, a price that isn’t one, a type it doesn’t know, a row short, a file on one line`,
      says(/gone: McDonald's Promos 2026/) && says(/Dewgong 084\/080, product 655863/) && says(/is in set 604 and set 604/) && says(/isn't a sum of money/)
      && says(/type the page doesn't know: "Shadow"/) && says(/set 24163: a card isn't in the right shape/) && says(/set 604 \(Base Set\): its file isn't one card a line/));
    ok(`and a sealed product the page needs changed, the index of sealed products short, and days of prices over time lost (${r.stats.sealed} sealed products, ${r.stats.packed} with a count of packs, up to ${r.stats.days} days of prices)`,
      says(/Phantasmal Flames Elite Trainer Box \(product 654136\) has changed/) && says(/sealed\.json lists \d+ sealed products, the sets \d+/) && says(/prices over time lost days: set 24448/)
      && r.stats.sealed > 1500 && r.stats.days > 60);
    fs.rmSync(bad, { recursive: true, force: true });
    // how many booster packs are inside, read from a product's name and TCGplayer's own words for it (shortened here)
    const { packsOf } = await import(path.join(root, 'tools', 'packs.mjs'));
    const UPC = '<br>• 6 damage-counter dice<br>• 2 plastic condition markers<br>• 16 booster packs from Pokémon TCG: Scarlet &amp; Violet—151<br>• A code card';
    const DAY = 'you also get 30 total booster packs featuring the Pokémon TCG: <em>30th Celebration</em> expansion!<br>• 1 deck box<br>• 29 Pokemon TCG: <em>30th Celebration</em> booster packs<br>• 1 Pokémon TCG: <em>30th Celebration</em> Classic Collection booster pack';
    const P = [['151 Ultra-Premium Collection', UPC, 16], ['Sword & Shield Ultra-Premium Collection: Charizard', '<br>• 1 acrylic VSTAR marker<br><br>• 16 Pokémon TCG booster packs from the Sword &amp; Shield Series', 16],
      ["Sam's Club 151 (4 Mini Tins + 4 Promo Cards Bundle)", 'In each Mini Tin, you\'ll find: 2 Pokémon TCG: Scarlet &amp; Violet-151 booster packs', null], ['30th Celebration 2-Pack Blister', '<br>• 1 plastic coin<br>• 2 Pokemon TCG: <em>30th Celebration</em> booster packs', 2],
      ['30th Celebration Ultra-Premium Collection [Day]', DAY, 30], ['Unova Poster Collection', '<br>• 2 Pokémon TCG: Scarlet &amp; Violet—Black Bolt booster packs<br>• 2 Pokémon TCG: Scarlet &amp; Violet—White Flare booster packs', 4],
      ['Blaziken ex & Volcanion ex Premium Collection', 'discover even more Pokémon inside six booster packs just waiting to be opened.<br>• 10 Pokémon TCG booster packs<br>', null],
      ['Lost Origin Build & Battle Stadium', 'Each Build &amp; Battle Box holds four booster packs and a 40-card deck.<br>• 4 additional Pokémon TCG: Sword &amp; Shield—Lost Origin booster packs, so you get 12 in all', null], ['Phantasmal Flames Booster Pack', '', 1], ['Paldea Evolved 3 Pack Blister [Set of 2]', '', null]];
    const pk = P.map(([n, d, want]) => [n, packsOf(n, d), want]), off = pk.filter(x => x[1] !== x[2]);
    ok(`the packs inside a product are read from the line that lists them, never across a bullet; parts are added up; several things sold as one, and words that disagree, give none${off.length ? ': ' + off.map(x => `${x[0]} ${x[1]} (not ${x[2]})`).join('; ') : ''}`, !off.length);
  }
  const base = process.env.SITE ? process.env.SITE.replace(/\/?$/, '/') : `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();
  for (const [label, opts] of [['desktop', { viewport: { width: 1400, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const ctx = await browser.newContext(opts);
    // count the page's requests to keep its saved data (a browser may ask her about it, so when it asks matters)
    await ctx.addInitScript(() => { window.__keep = 0; if (navigator.storage) navigator.storage.persist = () => { window.__keep++; return Promise.resolve(false); }; });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => m.type() === 'error' && !/Failed to load resource|blocked by CORS policy/.test(m.text()) && errs.push(m.text()));
    await page.goto(base);
    ok(`${label}: the first screen says what the binder is for, with one first step and a sample binder to look around`, await page.locator('text=A binder for your Pokémon cards').isVisible()
      && await page.locator('main .btn.go').count() === 1 && await page.locator('#sample').isVisible());
    // the sample binder: everything to look at before typing a card, never mixed with her own
    await page.click('#sample'); await page.waitForSelector('.pocket[data-card]', { timeout: 30000 });
    const held = () => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); return { n: Object.keys(d.cards).length, w: Object.keys(d.wish).length, s: !!d.sample, at: location.hash }; });
    const sm = await held(), smBar = await page.locator('.samplebar').isVisible(), smBk = await page.locator('.bkdue').count();
    await page.click('a[data-tab=value]'); await page.waitForSelector('.kpi.hero');
    ok(`${label}: “Look around a sample binder” fills it with sample cards (${sm.n}, ${sm.w} wished for), says so on every screen, and asks for no backup or to be kept`, sm.n >= 15 && sm.w >= 1 && sm.s && smBar && smBk === 0
      && await page.locator('.samplebar').isVisible() && /\$[\d,]+\.\d\d/.test(await page.textContent('.kpi.hero')) && await page.evaluate(() => window.__keep) === 0);
    await page.click('#unsample'); const gone = await held();
    await page.click('.toast .undo'); const back = await held();
    await page.click('#unsample'); const empty = await held();
    ok(`${label}: “Start my own binder” takes the sample out and goes to Add, and Undo puts it back (${JSON.stringify([gone, back])})`, gone.n === 0 && gone.w === 0 && !gone.s && gone.at === '#add'
      && back.n === sm.n && back.s && empty.n === 0 && !empty.s);
    await page.click('a[data-tab=rarity]'); await page.waitForSelector('.ladder .rung');
    ok(`${label}: with nothing in the binder, the rarity guide’s levels say nothing about her cards`, await page.locator('.ladder .rung').count() === 7 && await page.locator('.ladder .mine').count() === 0);
    await page.click('a[data-tab=add]'); await page.waitForSelector('#sQ');
    await page.click('a[data-tab=add]');
    ok(`${label}: on Add the search comes first, on the first screen, and the photo reader after it`, await page.evaluate(() => { const a = document.querySelector('#sQ').getBoundingClientRect(), b = document.querySelector('#snapT').getBoundingClientRect(); return a.bottom <= innerHeight && a.top < b.top; }));
    await page.fill('#sQ', 'Pikachu');
    await page.click('#sForm button[type=submit]');
    await page.waitForSelector('.grid .tile', { timeout: 60000 });
    ok(`${label}: name search finds cards`, await page.locator('.grid > .tile').count() >= 10);
    ok(`${label}: no cards from the Pocket phone game`, await page.locator('.grid [data-card^="A1"], .grid [data-card^="A2"], .grid [data-card^="A3"], .grid [data-card^="P-A"], .grid [data-card^="B1"], .grid [data-card^="B2"]').count() === 0);
    // the 30th Celebration's Classic Collection reprint, often the first card a newcomer opens
    await page.click('.grid [data-card="30th-c-014"]'); await page.waitForSelector('#mTitle');
    await page.waitForFunction(() => /reprints/.test(document.querySelector('.sheet .facts').textContent) && /going rate/.test(document.querySelector('.sheet').textContent), null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(1500);
    const c30 = (await page.textContent('.sheet')).replace(/\s+/g, ' ');
    ok(`${label}: a 30th Classic Collection reprint is said to be one, not a Celebrations (2021) card, with the number it prints and no count of a one-rarity set (${(c30.match(/Special rare: .{0,140}/) || [''])[0]} ${(c30.match(/Number.{0,60}/) || [''])[0]})`,
      /Reprints of older cards, each with the old card’s number and a small “30” stamp, made for the 30th Celebration set \(2026\)\./.test(c30) && !/Celebrations/.test(c30)
      && /Number ?58\/102 · the number of the card it reprints/.test(c30) && !/This is (one of|the only)/.test(c30));
    await closeCard(page);
    const quick = page.locator('[data-quick]');
    ok(`${label}: every result has a labelled add button`, /Add to my binder/.test(await quick.first().textContent()) && await quick.first().isVisible());
    for (let i = 0; i < 4; i++) await quick.nth(i).click();
    ok(`${label}: quick add counts in the tab`, (await page.textContent('#nCards')) === '4');
    ok(`${label}: the browser is asked to keep her binder once, after her first card`, await page.evaluate(() => window.__keep) === 1);
    ok(`${label}: the button then says Add another`, /Add another/.test(await quick.nth(3).textContent()));
    await page.click('.toast .undo');
    ok(`${label}: Undo takes the last one back out`, (await page.textContent('#nCards')) === '3');
    await quick.nth(3).click();
    ok(`${label}: and it can be added again`, (await page.textContent('#nCards')) === '4');
    await page.fill('#sQ', '4/102'); await page.click('#sForm button[type=submit]');
    await page.waitForSelector('[data-card="base1-4"]', { timeout: 60000 });
    ok(`${label}: number search finds Base Set Charizard`, await page.locator('[data-card="base1-4"]').count() > 0);
    await page.click('[data-card="base1-4"]');
    await page.waitForSelector('.sheet');
    await page.waitForSelector('.sheet >> text=/one of \\d+/', { timeout: 60000 });
    ok(`${label}: card view says how rare it is in its set`, /one of 16 Rare Holo cards in Base Set, out of 102/.test(await page.textContent('.sheet')));
    await page.waitForSelector('.sheet >> text=/going rate on/', { timeout: 60000 }).catch(() => {});
    const csh = (await page.textContent('.sheet')).replace(/\s+/g, ' ');
    ok(`${label}: card view gives one price to go by, the cheapest one for sale as often in worse condition, and the day in words (${(csh.match(/What it sells for.{0,170}/) || [''])[0]})`,
      await page.locator('.sheet .price').count() === 1 && /What it sells for/.test(csh) && /Cheapest for sale now: (US|CA)\$[\d,]+(\.\d\d)? \(often one in worse condition\)/.test(csh)
      && /TCGplayer’s going rate on \d{1,2} [A-Z][a-z]+ 20\d\d/.test(csh) && !/via TCGdex|Market price|Cheapest one for sale/.test(csh) && /＋ Add to my binder/.test(await page.textContent('[data-addm="base1-4"]')));
    ok(`${label}: a 1999 holo says what it looks like, and nothing about Scarlet & Violet’s Rares`, /Rare: Black star ★ and a holo \(foil\) picture\./.test(csh) && !/Scarlet & Violet|every Rare/.test(csh));
    // the library's picture of it is a 1st Edition card, and its price the Unlimited one's: TCGplayer's list prices the other two printings
    await page.waitForSelector('.sheet [data-ver="1stEditionHolofoil"]', { timeout: 60000 }).catch(() => {});
    const bsv = await page.evaluate(() => [...document.querySelectorAll('.sheet [data-ver]')].map(b => b.textContent + '=' + b.dataset.ver));
    const bsh = (await page.textContent('.sheet')).replace(/\s+/g, ' '), bsp = await page.textContent('.sheet .price');
    ok(`${label}: Base Set Charizard’s picture is said to be a 1st Edition card, with how to tell the three printings apart (${bsv})`,
      bsv.join() === 'Unlimited holo=holofoil,Shadowless holo=shadowlessHolofoil,1st Edition holo=1stEditionHolofoil' && /Which version is yours\? This picture is of a 1st Edition card; most Base Set cards aren’t\. A 1st Edition card has a small black “1st Edition” stamp just below the artwork, on the left\./.test(bsh) && (bsh.match(/stamp just below/g) || []).length === 1
      && /A Shadowless one has no stamp, and no shadow along the right side of the artwork’s frame\. An Unlimited one has no stamp, but has the shadow\./.test(bsh) && !/reverse holo/i.test(bsh) && /What it sells for · Unlimited holo/.test(bsh));
    ok(`${label}: and its number is written as the card prints it (${(await page.textContent('.sheet .facts')).replace(/\s+/g, ' ').trim()})`, /Number ?4\/102 ?Artist/.test(bsh));
    await page.click('[data-ver="1stEditionHolofoil"]');
    const b1 = (await page.textContent('.sheet')).replace(/\s+/g, ' '), b1p = await page.textContent('.sheet .price'), b1u = await page.getAttribute('.sheet a[target=_blank]', 'href');
    ok(`${label}: its 1st Edition price is TCGplayer’s for that printing, or none when it has no recent sales, never the Unlimited one’s or Cardmarket’s (${b1p}, ${b1u})`,
      /What it sells for · 1st Edition holo/.test(b1) && b1p !== bsp && !/≈/.test(b1p) && /\/product\/106999$/.test(b1u) && !/in Europe/.test(b1)
      && (b1p === 'No price yet' ? /TCGplayer has no recent sales of this version to go by/.test(b1) : /TCGplayer’s going rate on/.test(b1)));
    await page.click('[data-ver="holofoil"]');
    await page.click('[data-addm="base1-4"]');
    ok(`${label}: added from card view shows a stepper`, await page.locator('.sheet .step').isVisible());
    await page.screenshot({ path: `${out}/${label}-card.png` });
    await closeCard(page);
    await page.fill('#sQ', '038/167'); await page.click('#sForm button[type=submit]');
    await page.waitForSelector('[data-card="sv06-038"]', { timeout: 60000 });
    ok(`${label}: the number as printed, with its zero, finds Chandelure`, (await page.locator('.grid > .tile').count()) === 1);
    await page.click('[data-card="sv06-038"]');
    await page.waitForSelector('.sheet >> text=/in Europe/', { timeout: 60000 });
    ok(`${label}: card view shows the Cardmarket trend`, /(Going up|Going down|About the same) in Europe/.test(await page.textContent('.sheet')));
    const ctr = ((await page.textContent('.sheet .note:has-text("in Europe")')) || '').replace(/\s+/g, ' ').trim();
    ok(`${label}: and says in words by how much, without a third currency (${ctr})`, !/€/.test(ctr)
      && /in Europe: on average, it sold for ((about \d+%|\d+ cents?) (more|less) this week than|the same this week as) over the last month\./.test(ctr));
    ok(`${label}: card view takes TCGdex's newer price, and says whose it is and from which day, in words`, /TCGplayer’s going rate on \d{1,2} [A-Z][a-z]+ 20\d\d/.test(await page.textContent('.sheet')) && !/via TCGdex/.test(await page.textContent('.sheet')));
    await page.click('[data-ver="reverseHolofoil"]');
    ok(`${label}: choosing reverse holo changes the price shown`, /Reverse holo/.test(await page.textContent('.sheet .price + span, .sheet')));
    await page.screenshot({ path: `${out}/${label}-trend.png` });
    await closeCard(page);
    await page.fill('#sQ', 'Charizard ex'); await page.click('#sForm button[type=submit]');
    await page.waitForSelector('[data-card="sv03.5-199"]', { timeout: 60000 });
    await page.click('[data-quick="sv03.5-199"]');
    ok(`${label}: its rarity is the library's, in plain spelling`, /Special Illustration Rare/.test(await page.textContent('.tile:has([data-card="sv03.5-199"])')));
    await page.screenshot({ path: `${out}/${label}-add.png` });
    await page.click('a[data-tab=binder]'); await page.waitForSelector('.binder');
    ok(`${label}: filters ${label === 'phone' ? 'fold away' : 'are open'}`, (await page.locator('#bSort').isVisible()) === (label === 'desktop'));
    ok(`${label}: binder shows the cards`, await pocketsAll(page, base) === 6);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${label}-binder.png` });
    await page.reload(); await page.waitForSelector('.binder');
    const keepOpen = await page.evaluate(() => window.__keep);
    ok(`${label}: collection survives a reload`, await pocketsAll(page, base) === 6);
    ok(`${label}: opening the page doesn’t ask to keep it`, keepOpen === 0);
    ok(`${label}: with five cards and no backup, the binder asks for one`, /No backup yet/.test(await page.textContent('.bkdue')) && await page.locator('.bkdue #export').isVisible());
    await page.click('a[data-tab=value]'); await page.waitForSelector('.kpi.hero');
    const total = await page.textContent('.kpi.hero b');
    ok(`${label}: value page totals the collection (${total})`, /US\$[\d,]+\.\d\d/.test(total) && parseFloat(total.replace(/[^\d.]/g, '')) > 100);
    await page.click('[data-cur=CAD]');
    ok(`${label}: Canadian dollars`, /CA\$/.test(await page.textContent('.kpi.hero b')));
    await page.click('[data-cur=USD]');
    await page.click('#refresh');
    const t = await page.waitForSelector('.toast >> text=/Prices checked|Could not/', { timeout: 120000 });
    const msg = await t.textContent();
    ok(`${label}: refreshed prices come through TCGdex`, await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('cardbinder.v1')).cards).filter(o => o.c.via === 'TCGdex').length >= 2));
    ok(`${label}: price refresh reaches every card (${msg})`, /Prices checked for 6 cards$/.test(msg));
    await page.waitForSelector('#refresh:not([disabled])');
    await page.screenshot({ path: `${out}/${label}-value.png`, fullPage: true });
    await page.goto(base + '#set-base1');
    await page.waitForSelector('.kpi.hero', { timeout: 60000 });
    ok(`${label}: set page counts progress`, /of 102/.test(await page.textContent('.kpi.hero b')));
    ok(`${label}: set page gives the date in words, and no secret cards for a set without any`, /came out 9 January 1999 · 102 cards$/.test((await page.textContent('.sethead p')).trim()));
    // her cards come first, on the screen as the set opens; what the set is comes after them, one tap away and back
    const sl = await page.evaluate(() => { const g = document.querySelector('.grid'), t = g.querySelector('.tile').getBoundingClientRect(), a = document.querySelector('#setMore .about');
      return { top: Math.round(t.top), vh: innerHeight, after: !!a && !!(g.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) }; });
    await page.click('details.rarb summary');
    await page.waitForFunction(() => !/adding up prices/.test(document.querySelector('#main').textContent), null, { timeout: 180000 });
    ok(`${label}: the set's prices come in, and the cost to finish adds up`, /US\$[\d,]+\.\d\d/.test(await page.textContent('.kpi:nth-child(3) b')) && parseFloat((await page.textContent('.kpi:nth-child(3) b')).replace(/[^\d.]/g, '')) > 100);
    // (once its prices are in, and the page is still)
    const landed = id => page.waitForFunction(id => { const r = document.getElementById(id).getBoundingClientRect(), end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      return (r.top >= 0 && r.top < innerHeight / 2 || end && r.top < innerHeight) && document.activeElement.id === id; }, id, { timeout: 15000 }).then(() => true, () => false);
    await page.click('[data-jump="setMore"]'); const down = await landed('setMore');
    await page.click('[data-jump="setCards"]'); const up = await landed('setCards');
    ok(`${label}: a set’s cards are on its first screen, before what the set is, and “More about this set” goes down to it and back (${JSON.stringify(sl)}, ${down}, ${up})`,
      sl.top + 40 <= sl.vh && sl.after && down && up);
    const ab = await page.textContent('.about');
    ok(`${label}: the set page says what the set is`, /It came out about \d+ years ago, (one of \d+ sets in|part of) the Base series/.test(ab) && !/the letters/.test(ab) && !/9 January 1999/.test(ab));
    ok(`${label}: and its most valuable cards right now`, await page.locator('.about .mv button').count() === 3 && /TCGplayer market price/.test(ab));
    ok(`${label}: without the photo reader's key nothing offers to ask Claude`, await page.locator('[data-ask]').count() === 0);
    ok(`${label}: the rarity panel stays open while they come in`, await page.locator('details.rarb[open] .bar').count() >= 3 && /Rare Holo/.test(await page.textContent('details.rarb')));
    await page.click('[data-show=miss]');
    ok(`${label}: missing filter`, await page.locator('.grid > .tile').count() === 101);
    await page.screenshot({ path: `${out}/${label}-set.png` });
    await page.click('a[data-tab=sets]'); await page.waitForSelector('.setcard');
    ok(`${label}: sets tab lists my sets`, await page.locator('.setcard').count() >= 2);
    // a card TCGdex has no picture of shows pokemontcg.io's, and says where it is from
    await page.goto(base + '#set-sv06');
    await page.waitForSelector('.sethead >> text=/secret/', { timeout: 60000 });
    ok(`${label}: a set with secret cards says how many`, /226 cards \(167 numbered \+ 59 secret\)/.test(await page.textContent('.sethead p')));
    await page.waitForSelector('.about >> text=the letters TWM', { timeout: 60000 });
    const ab6 = await page.textContent('.about');
    // from Scarlet & Violet on, the set's mark is its letters, so the letters are named once, with no picture of the same thing
    ok(`${label}: a newer set says how to spot its cards`, /look for the letters TWM near the bottom of the card/.test(ab6) && !/this symbol/.test(ab6) && await page.locator('.about img.sym').count() === 0 && /Its 59 secret cards are numbered past 167, like 168\/167\./.test(ab6));
    await page.goto(base + '#set-swsh11tg');
    await page.waitForSelector('[data-card="swsh11tg-TG05"]', { timeout: 60000 });
    // the set page redraws its tiles as prices come in, so the tile is found afresh each time it is scrolled to: a picture
    // scrolled to once could be replaced mid-scroll ("Element is not attached to the DOM", which stopped the checks on 17 Dec)
    const tg = page.locator('[data-card="swsh11tg-TG05"] img');
    await page.waitForFunction(() => { const i = document.querySelector('[data-card="swsh11tg-TG05"] img'); if (!i) return false;
      i.scrollIntoView({ block: 'center' }); return i.complete && i.naturalWidth > 0; }, null, { timeout: 60000, polling: 250 });
    ok(`${label}: a Trainer Gallery card gets its picture from pokemontcg.io's picture library`, (await tg.getAttribute('src')) === 'https://images.pokemontcg.io/swsh11tg/TG05.png');
    await page.click('[data-card="swsh11tg-TG05"]');
    ok(`${label}: and its card view says where the picture is from`, /Pokémon TCG API’s picture library/.test(await page.textContent('.sheet')) && /Trainer Gallery Rare Holo/.test(await page.textContent('.sheet')));
    ok(`${label}: and gives its number as the card prints it (${(await page.textContent('.sheet .facts')).replace(/\s+/g, ' ').trim()})`, /Number ?TG05\/TG30 ?Artist/.test((await page.textContent('.sheet .facts')).replace(/\s+/g, ' ')));
    await closeCard(page);
    // a Secret Rare numbered inside the set's total, the only one in its set
    await page.goto(base + '#set-cel25'); await page.waitForSelector('[data-card="cel25-25"]', { timeout: 60000 });
    await page.click('[data-card="cel25-25"]'); await page.waitForSelector('.sheet >> text=/in Celebrations, out of/', { timeout: 60000 }).catch(() => {});
    const mew = (await page.textContent('.sheet')).replace(/\s+/g, ' ');
    ok(`${label}: Celebrations Mew 25/25 isn’t said to be numbered past the total, and is the only Secret Rare in its set (${(mew.match(/Chase card: .{0,150}/) || [''])[0]} ${(mew.match(/This is .{0,80}/) || [''])[0]})`,
      /Secret rares are usually numbered past the set’s total, like 199\/165 in 151, but this one’s number isn’t\./.test(mew) && !/115\/102/.test(mew) && !/its number is bigger/.test(mew)
      && /This is the only Secret Rare card in Celebrations, out of 25 cards in the set\./.test(mew) && !/one of 1 /.test(mew) && /Number ?25\/25 ?Artist/.test(mew));
    await closeCard(page);
    await page.click('a[data-tab=rarity]'); await page.waitForSelector('tbody tr');
    const rrows = await page.$$eval('tbody tr td:first-child', l => l.map(x => x.textContent));
    ok(`${label}: rarity guide lists every rarity (${rrows.length})`, rrows.length >= 40 && ['Rare Holo V', 'Trainer Gallery Rare Holo', 'Secret Rare', 'Special Illustration Rare', 'Rare BREAK'].every(r => rrows.includes(r)));
    // a table that stacks on a phone names each cell's column beside it, so no row is pushed right under an empty label
    const stk = await page.$$eval('table.stack', ts => ts.map(t => { const h = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim());
      return { ok: [...t.querySelectorAll('tbody tr')].every(tr => [...tr.children].every((td, i) => td.dataset.l === h[i])), first: getComputedStyle(t.querySelector('tbody td'), '::before').content }; }));
    ok(`${label}: every cell of the table of every rarity names its column${label === 'phone' ? ', shown beside it' : ''} (${stk.map(s => s.first).join(', ')})`,
      stk.length > 0 && stk.every(s => s.ok) && (label === 'desktop' || stk.every(s => s.first === '"Rarity"')));
    await page.screenshot({ path: `${out}/${label}-rarity.png` });
    // against the screen's own width: a phone widens innerWidth to fit what sticks out, so measuring by it can't see it
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`${label}: nothing wider than the screen (${wide}px)`, wide <= 1);
    // each level: its mark and name, what is printed by the number on its cards in their own ink, and how many of hers are at it
    const lad = await page.evaluate(() => {
      const L = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      // her cards at each level, from the table of every rarity (its level, and how many are hers), and each rarity's level
      const by = {}, lv = {}; for (const tr of document.querySelectorAll('tbody tr')) { const l = tr.children[1].textContent.trim().replace(/^\S+\s+/, ''); lv[tr.children[0].textContent.trim()] = l; by[l] = (by[l] || 0) + (+tr.children[3].textContent || 0); }
      const rare = Object.fromEntries([...document.querySelectorAll('tbody tr')].filter(tr => ['Rare', 'Rare Holo'].includes(tr.children[0].textContent.trim())).map(tr => [tr.children[0].textContent.trim(), tr.children[2].textContent]));
      const row = document.querySelector('.ladder').getBoundingClientRect();
      return { lv, rare, row: Math.round(row.width), rungs: [...document.querySelectorAll('.ladder .rung')].map(r => { const b = r.getBoundingClientRect(), name = r.querySelector('b').textContent;
        return { name, top: Math.round(b.top), w: Math.round(b.width), mine: ((r.querySelector('.mine') || {}).textContent || '').trim(), want: by[name] || 0,
          inks: [...r.querySelectorAll('.pr')].map(p => { const s = getComputedStyle(p); return { say: p.getAttribute('aria-label'), sym: p.textContent.trim(), ratio: +ratio(s.color, s.backgroundColor).toFixed(2), px: parseFloat(s.fontSize) }; }) }; }) };
    });
    const INKS_WANT = { Common: ['one black circle'], Uncommon: ['one black diamond'], Rare: ['one black star'], 'Double rare': ['two black stars'], 'Ultra rare': ['two silver stars', 'one gold star'],
      'Chase card': ['two gold stars', 'three gold stars'], Promo: ['a black star with PROMO on it'] };
    ok(`${label}: the rarity guide shows what is printed on each level’s cards, in black, silver or gold, at 3:1 as large symbols (${lad.rungs.map(r => r.name + ': ' + r.inks.map(i => `${i.say} ${i.ratio}`).join(', ')).join('; ')})`,
      lad.rungs.length === 7 && lad.rungs.every(r => JSON.stringify(r.inks.map(i => i.say)) === JSON.stringify(INKS_WANT[r.name]) && r.inks.every(i => i.ratio >= 3 && i.px >= 24 && !/✦/.test(i.sym)))
      && /Older ones \(EX, GX, V, VMAX, VSTAR\) have one black ★/.test(await page.textContent('.rung:has-text("Double rare")')) && /usually numbered past the set’s printed total, like 199\/165 in 151/.test(await page.textContent('.rung:has-text("Chase card")'))
      && /Or nothing after the number/.test(await page.textContent('.rung:has-text("Promo")')));
    ok(`${label}: only a plain Rare says it must be older, because from Scarlet & Violet on every Rare is holo (${JSON.stringify(lad.rare)})`,
      /older card: from Scarlet & Violet \(2023\) on, every Rare has a holo picture/.test(lad.rare.Rare || '') && lad.rare['Rare Holo'] === 'Black star ★ and a holo (foil) picture.');
    // a level named like an official rarity (“Double rare”, “Ultra rare”) holds every rarity of that name: a level called
    // “Special rare” held the Double Rares while the Special Illustration Rares were a level higher, so she looked in vain
    const lvls = [...new Set(Object.values(lad.lv))], clash = lvls.flatMap(L => { const w = (L.match(/^(\S+) rare$/i) || [])[1];
      return !w ? [] : Object.entries(lad.lv).filter(([r, l]) => new RegExp(`\\b${w}\\b`, 'i').test(r) && l !== L).map(([r, l]) => `${r} is ${l}, not ${L}`); });
    ok(`${label}: no level is named like a rarity it doesn’t hold (${lvls.join(', ')})${clash.length ? ': ' + clash.join('; ') : ''}`,
      lvls.includes('Double rare') && lad.lv['Double Rare'] === 'Double rare' && lad.lv['Special Illustration Rare'] === 'Chase card' && !clash.length);
    // a foil picture is “holo”; “Shiny” is kept for Shiny Pokémon (other colours than normal), so a holo isn't taken for one
    const gt = await page.textContent('main'), shinies = [...new Set([...gt.matchAll(/\bshiny\s+\S+/gi)].map(m => m[0]))];
    ok(`${label}: the rarity guide calls foil “holo”, and says “Shiny” only of Shiny Pokémon (${shinies.join(', ')})`,
      /holo \(foil\)/.test(gt) && /A reverse holo has foil everywhere but the picture/.test(gt) && shinies.length > 3 && shinies.every(w => /^Shiny (Pokémon|Rare|Ultra|colours)/.test(w)));
    // a modern pack has about four commons, not most of its ten; a rarity is explained by its cards, in words a stranger knows
    ok(`${label}: the rarity guide says what is true of a pack, and explains each rarity without “the card library”`, /The most common cards: several in every pack/.test(gt)
      && !/Most of the cards in a pack|card library/.test(gt) && /Mega Pokémon ex cards .*such as Mega Gengar ex in Ascended Heroes/.test(gt) && /30th Celebration \(2026\): Mewtwo ex and Mew ex/.test(gt));
    // Base Set had no secret rares, so “115/102” was no card; the examples are real numbers past a set's printed total
    ok(`${label}: secret rares are shown by real card numbers past the set’s printed total`, !/115\/102/.test(gt) && /like 199\/165 in 151/.test(gt) && /like 215\/203 in Evolving Skies/.test(gt));
    // a symbol named with its ink is drawn in it on a bit of card, so “Black circle ●” is black on a dark page too
    const inks = await page.evaluate(() => [...document.querySelectorAll('table.stack .pc')].map(e => e.closest('td').textContent.split(' ').slice(0, 2).join(' ') + '=' + getComputedStyle(e).color));
    ok(`${label}: the rarity table draws each symbol in the ink its words name (${inks.slice(0, 3).join(', ')}, …)`, inks.length >= 8
      && inks.some(x => x === 'Black circle=rgb(29, 35, 39)') && inks.some(x => /^Two gold=rgb\(166, 124, 0\)/.test(x)) && inks.every(x => !/rgb\(2[0-9]{2}, 2[0-9]{2}, 2[0-9]{2}\)/.test(x)));
    ok(`${label}: ${label === 'desktop' ? 'all seven fit one row' : 'two by two, and the last one alone takes the whole row'} (${lad.rungs.map(r => `${r.top}/${r.w}`).join(' ')} of ${lad.row})`, label === 'desktop'
      ? lad.rungs.every(r => r.top === lad.rungs[0].top) : lad.rungs[0].top === lad.rungs[1].top && lad.rungs[2].top > lad.rungs[0].top && Math.abs(lad.rungs[6].w - lad.row) <= 1);
    ok(`${label}: each level says how many of her cards are at it (${lad.rungs.map(r => `${r.name} ${r.mine}`).join(', ')})`,
      lad.rungs.some(r => r.want > 0) && lad.rungs.every(r => r.mine === (r.want ? `In your binder: ${r.want}` : 'In your binder: none')));
    // and a level's count opens the binder showing just those cards, its Rarity filter set to say so
    const pick = lad.rungs.find(r => r.want > 0), pk = page.locator('.ladder .rung').nth(lad.rungs.indexOf(pick)).locator('a.mine');
    const tier = await pk.getAttribute('data-rtier'); await pk.click(); await page.waitForSelector('#bTier');
    const shown = await page.evaluate(() => { const c = JSON.parse(localStorage.getItem('cardbinder.v1')).cards; return { hash: location.hash, tier: document.querySelector('#bTier').value,
      rar: [...document.querySelectorAll('.pocket[data-card]')].map(x => c[x.dataset.card] && c[x.dataset.card].c.rarity) }; });
    ok(`${label}: and a level’s “In your binder” opens the binder with just its cards (${pick.name}: ${JSON.stringify(shown)})`, shown.hash === '#binder' && shown.tier === tier && await page.locator('#bTier').isVisible()
      && shown.rar.length > 0 && shown.rar.length <= pick.want && shown.rar.every(r => lad.lv[r] === pick.name));
    await page.selectOption('#bTier', '');
    // the library has no pictures of the Mega Evolution promos, but knows each one's TCGplayer product: its picture is TCGplayer's
    await page.goto(base + '#set-mep');
    const mep = await page.waitForSelector('[data-card="mep-001"] img[src="https://tcgplayer-cdn.tcgplayer.com/product/654594_400w.jpg"]', { timeout: 90000 }).then(() => true, () => false);
    if (mep) { await page.click('[data-card="mep-001"]'); await page.waitForSelector('#mTitle'); }
    ok(`${label}: a library card with no picture shows TCGplayer’s, found by its product number, and says so (Meganium, Mega Evolution promo 001)`, mep && /Picture ?TCGplayer’s, from its list/.test((await page.textContent('.sheet')).replace(/\s+/g, ' ')));
    // TCGplayer gives one code to several sets (19 are PR), and a Slowking 021/122 is in two of them: it gets nothing rather
    // than a guess, unless it was found in one of them before; a code that is one set's still works, and a wrong name doesn't
    const tm = await page.evaluate(async () => { const m = window.cardBinder.tpMatch, g = (name, number, set_code) => ({ name, number, set_code, finish: 'unsure', language: 'english' });
      return { two: await m(g('Slowking', '021/122', 'PR')), pinned: await m(g('Slowking', '021/122', 'PR'), 1938), one: await m(g('Eevee', '013/015', 'M26')), wrong: await m(g('Pikachu', '013/015', 'M26')) }; });
    ok(`${label}: a card that fits two of TCGplayer’s sets gets no picture or price rather than a guess; one it was found in before, or a code that is one set’s, does (${JSON.stringify(tm)})`,
      !tm.two && tm.pinned && tm.pinned.tps === 1938 && tm.pinned.tp === 148388 && tm.one && tm.one.tp === 730430 && !tm.wrong);
    // what she types, the way she types it: a set's name before or after the Pokémon's, a letter wrong, the name's spaces
    const fz = await page.evaluate(async () => { const f = async q => (await window.cardBinder.findCards(q)).slice(0, 3);
      return { bs: await f('charizard base set'), sb: await f('base set charizard'), p151: await f('pikachu 151'), typo: await f('charzard'), sp: await f('umbreon v max'), none: await f('qqqqzzzz') }; });
    ok(`${label}: a search can name the set and get a letter wrong (${JSON.stringify(fz).slice(0, 300)})`, fz.bs[0] && fz.bs[0].id === 'base1-4' && fz.sb[0] && fz.sb[0].id === 'base1-4'
      && fz.p151[0] && fz.p151[0].set === 'sv03.5' && fz.p151[0].name === 'Pikachu' && fz.typo.length && fz.typo.every(c => c.name === 'Charizard')
      && fz.sp.length && fz.sp.every(c => c.name === 'Umbreon VMAX') && fz.none.length === 0);
    // names typed without their dots, dashes and apostrophes, the card called exactly that first
    const nz = await page.evaluate(async () => { const f = async q => (await window.cardBinder.findCards(q)).slice(0, 3).map(c => c.name);
      return { mime: await f('mr mime'), far: await f('farfetchd'), pz: await f('porygon z'), fl: await f('flabebe') }; });
    ok(`${label}: “mr mime”, “farfetchd”, “porygon z” and “flabebe” find Mr. Mime, Farfetch’d, Porygon-Z and Flabébé first (${JSON.stringify(nz)})`, nz.mime[0] === 'Mr. Mime' && /^Farfetch['’]d$/.test(nz.far[0] || '') && nz.pz[0] === 'Porygon-Z' && nz.fl[0] === 'Flabébé');
    // a dash typed as a space or left out (“ho oh”, “hooh”: Ho-Oh, not only a card written “Ho Oh”), and when no card is called
    // just what she typed, the nearest name first (“mr rime”: Galarian Mr. Rime before Galarian Mr. Rime V)
    const dz = await page.evaluate(async () => { const f = async q => (await window.cardBinder.findCards(q)).map(c => c.name);
      return { sp: await f('ho oh'), joined: await f('hooh'), rime: (await f('mr rime')).slice(0, 3) }; });
    ok(`${label}: “ho oh” and “hooh” find the Ho-Oh cards, and “mr rime” the plain card first (${dz.sp.filter(n => /^Ho-Oh$/i.test(n)).length} and ${dz.joined.filter(n => /^Ho-Oh$/i.test(n)).length} called Ho-Oh, of ${dz.sp.length} and ${dz.joined.length} cards; ${JSON.stringify(dz.rime)})`,
      dz.sp.filter(n => /^Ho-Oh$/i.test(n)).length >= 12 && dz.joined.filter(n => /^Ho-Oh$/i.test(n)).length >= 12 && dz.rime[0] === 'Galarian Mr. Rime');
    // a set and the group TCGplayer sells it as, where the codes or the names differ; a Trainer Gallery is not its main set
    const tgp = await page.evaluate(async () => { const r = {}; for (const id of ['swsh11tg', 'swsh11', 'sm12', 'swshp', '2024sv', 'sv03.5']) { const g = await window.cardBinder.tgFor(id); r[id] = g && g.id; } return r; });
    ok(`${label}: sets pair with TCGplayer’s groups by full code, alternate names and promo dates (${JSON.stringify(tgp)})`,
      tgp.swsh11tg === 3172 && tgp.swsh11 === 3118 && tgp.sm12 === 2534 && tgp.swshp === 2545 && tgp['2024sv'] === 24163 && tgp['sv03.5'] === 23237);
    // a name misread by a letter, with the number, total and code right: that card; a wrong number is still not a guess
    const mr = await page.evaluate(async () => { const m = g => window.cardBinder.matchGuess(Object.assign({ language: 'english', finish: '' }, g));
      const a = await m({ name: 'Charizrd ex', number: '199/165', set_code: 'MEW' }), b = await m({ name: 'Pikachu', number: '058/165', set_code: 'MEW' });
      return [a.status, a.card && a.card.id, b.status, b.card && b.card.id]; });
    ok(`${label}: a name read a letter wrong still finds the card its number and code name, and a wrong number picks nothing (${mr})`,
      mr[0] === 'found' && mr[1] === 'sv03.5-199' && mr[2] !== 'found');
    ok(`${label}: no script errors ${errs.join(' | ')}`, errs.length === 0);
    await ctx.close();

    /* ---- taking her last copy out can be undone; the set list fits; the backup reminder reads in dark mode ---- */
    {
      const uctx = await browser.newContext(Object.assign({ colorScheme: 'dark' }, opts)), up = await uctx.newPage(), uerrs = [];
      up.on('pageerror', e => uerrs.push(e.message));
      await up.goto(base + '#binder'); await up.waitForSelector('main h2');
      // her own cards as the page records them: one Paras, and a card of a set with no symbol (its name must keep its room)
      await up.evaluate(async () => { const c = await window.cardBinder.card('swsh11-004'), d = await window.cardBinder.card('me02-125');
        localStorage.setItem('cardbinder.v1', JSON.stringify({ v: 1, hist: [], cur: { code: 'USD', rate: 1 }, info: {}, seen: [], wish: {},
          cards: { 'swsh11-004': { q: 1, v: 'normal', at: 1, c }, 'me02-125': { q: 1, v: 'holofoil', at: 2, c: d }, ...Object.fromEntries([1, 2, 3, 4, 5].map(i => ['x' + i, { q: 1, v: '', at: 2 + i, c: Object.assign({}, c, { id: 'x' + i }) }])) } })); });
      await up.reload(); await up.waitForSelector('.pocket[data-card]');
      const bk = await up.evaluate(() => { const e = document.querySelector('.bkdue p'); if (!e) return null; const c = x => (x.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const L = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const a = L(c(getComputedStyle(e).color)), b = L(c(getComputedStyle(e.closest('.bkdue')).backgroundColor)); return +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2); });
      ok(`${label}: in dark mode the backup reminder’s words read against it (${bk}:1)`, bk >= 4.5);
      await up.click('.pocket[data-card="swsh11-004"]'); await up.waitForSelector('#modal [data-qty="-1"]'); await up.click('#modal [data-qty="-1"]');
      const gone = await up.evaluate(() => !JSON.parse(localStorage.getItem('cardbinder.v1')).cards['swsh11-004']);
      const undo = await up.waitForSelector('.toast .undo', { timeout: 5000 }).then(() => true, () => false);
      if (undo) await up.click('.toast .undo');
      const back = await up.evaluate(() => { const o = JSON.parse(localStorage.getItem('cardbinder.v1')).cards['swsh11-004']; return o ? o.q : 0; });
      ok(`${label}: taking her last copy out of the binder can be undone`, gone && undo && back === 1);
      await up.goto(base + '#sets'); await up.waitForSelector('.setcard'); await up.waitForTimeout(1500);
      const sw = await up.evaluate(() => [document.documentElement.scrollWidth - document.documentElement.clientWidth, Math.min(...[...document.querySelectorAll('.setcard > b')].map(b => b.getBoundingClientRect().width))]);
      ok(`${label}: the sets she collects fit the screen, each name with room to show (${sw})`, sw[0] <= 1 && sw[1] > 40);
      // a set with no symbol, and one whose symbol doesn't load: no empty space where the symbol would be
      await up.evaluate(() => { const i = document.querySelector('.setcard > img'); if (i) i.src = location.origin + '/no-such-symbol.png'; });
      await up.waitForFunction(() => !document.querySelector('.setcard > img'), null, { timeout: 10000 }).catch(() => {});
      const gaps = await up.$$eval('.setcard', l => l.map(a => Math.round(a.querySelector(':scope > b').getBoundingClientRect().left - a.getBoundingClientRect().left)));
      ok(`${label}: a set without its symbol has no empty space where it would be (${gaps})`, gaps.length === 2 && gaps.every(g => g <= 16) && await up.locator('.setcard > img').count() === 0);
      const pf = (await up.textContent('.setcard:has-text("Phantasmal Flames")')).replace(/\s+/g, ' ');
      ok(`${label}: a set leads with how many of her cards are from it, and her secret card is a gold mark past the bar’s end (${pf})`,
        /1 card · 0 of 94, plus 1 secret/.test(pf) && await up.locator('.setcard:has-text("Phantasmal Flames") .pb .sx i').count() === 1
        && await up.evaluate(() => { const a = document.querySelector('.setcard:has(.sx) .prog').getBoundingClientRect(), b = document.querySelector('.setcard .sx i').getBoundingClientRect(); return b.left >= a.right && Math.abs((b.top + b.bottom) / 2 - (a.top + a.bottom) / 2) <= 2; }));
      const dk = await up.evaluate(() => { const c = x => (x.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const L = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const ratio = (a, b) => { const x = L(c(a)), y = L(c(b)); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
        const d = document.createElement('div'); d.className = 'panel';
        d.innerHTML = '<span class="have">you have it!</span><ul class="ck"><li class="on"><span class="ok">✓ have it</span></li></ul><svg class="spark"></svg><div class="bar"><span class="t"><i></i></span></div>';
        document.querySelector('main').appendChild(d); const bg = getComputedStyle(d).backgroundColor, cs = q => getComputedStyle(d.querySelector(q));
        const r = { have: ratio(cs('.have').color, bg), ok: ratio(cs('.ck .ok').color, getComputedStyle(d.querySelector('.ck li')).backgroundColor), spark: ratio(cs('.spark').color, bg), bar: ratio(cs('.bar .t i').backgroundColor, bg) };
        d.remove(); return r; });
      ok(`${label}: in dark mode “you have it!”, a ticked card, a sparkline and a bar read against the page (${JSON.stringify(dk)})`, dk.have >= 4.5 && dk.ok >= 4.5 && dk.spark >= 3 && dk.bar >= 3);
      // folds whose summary is a flex box keep a turning arrow, as the set page's folds have
      const arrows = await up.evaluate(() => { const s = document.querySelector('footer summary'), b = getComputedStyle(s, '::before').content; s.parentElement.open = true; const a = getComputedStyle(s, '::before').content; s.parentElement.open = false; return [b, a]; });
      ok(`${label}: the footer’s fold has an arrow that turns when it opens (${arrows})`, arrows[0] === '"▸"' && arrows[1] === '"▾"');
      ok(`${label}: no script errors in undo and the set list ${uerrs.join(' | ')}`, uerrs.length === 0);
      await uctx.close();
    }

    /* ---- a collection saved before the move from pokemontcg.io to TCGdex is moved over ---- */
    if (label === 'desktop') {
      const mctx = await browser.newContext(opts);
      const old = (id, name, no, set, extra) => Object.assign({ id, name, no, rarity: 'Rare', types: [], sup: 'Pokémon', sub: [], artist: '', set, img: `https://images.pokemontcg.io/${set.id}/${no}.png`, big: `https://images.pokemontcg.io/${set.id}/${no}_hires.png`, p: { normal: { m: 1 } } }, extra || {});
      const twm = { id: 'sv6', name: 'Twilight Masquerade', series: 'Scarlet & Violet', pt: 167, t: 226, date: '2024/05/24', sym: '', code: 'TWM' };
      const OLD = { v: 1, hist: [], cur: { code: 'USD', rate: 1.37 }, wish: { 'sv6-39': old('sv6-39', 'Chi-Yu', '39', twm) }, cards: {
        'sv6-38': { q: 2, v: 'reverseHolofoil', at: 1, c: old('sv6-38', 'Chandelure', '38', twm, { p: { holofoil: { m: 0.2 }, reverseHolofoil: { m: 0.3 } } }) },
        'base1-4': { q: 1, v: 'holofoil', at: 2, c: old('base1-4', 'Charizard', '4', { id: 'base1', name: 'Base', series: 'Base', pt: 102, t: 102, date: '1999/01/09', sym: '', code: 'BS' }, { p: { holofoil: { m: 300 } } }) },
        'swsh45sv-SV103': { q: 1, v: 'holofoil', at: 3, c: old('swsh45sv-SV103', 'Wooloo', 'SV103', { id: 'swsh45sv', name: 'Shining Fates Shiny Vault', series: 'Sword & Shield', pt: 122, t: 122, date: '2021/02/19', sym: '', code: 'SHF' }) } } };
      await mctx.addInitScript(o => { if (!localStorage.getItem('cardbinder.v1')) localStorage.setItem('cardbinder.v1', o); }, JSON.stringify(OLD));
      const mp = await mctx.newPage();
      const merrs = []; mp.on('pageerror', e => merrs.push(e.message));
      await mp.goto(base + '#binder');
      await mp.waitForFunction(() => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); return d.cards['sv06-038'] && d.cards['swsh4.5sv-SV103'] && d.wish['sv06-039']; }, null, { timeout: 120000 });
      const d = await mp.evaluate(() => JSON.parse(localStorage.getItem('cardbinder.v1')));
      ok(`${label}: saved cards move to TCGdex's ids, keeping how many and which version`, !d.cards['sv6-38'] && d.cards['sv06-038'].q === 2 && d.cards['sv06-038'].v === 'reverseHolofoil' && d.cards['sv06-038'].c.src === 't' && /assets\.tcgdex\.net/.test(d.cards['sv06-038'].c.img));
      ok(`${label}: a card with the same id in both libraries isn't doubled`, d.cards['base1-4'].q === 1 && d.cards['base1-4'].c.src === 't' && d.cards['base1-4'].v === 'holofoil');
      ok(`${label}: a card TCGdex has no picture of keeps the one it had`, !d.cards['swsh45sv-SV103'] && d.cards['swsh4.5sv-SV103'].c.img === 'https://images.pokemontcg.io/swsh45sv/SV103.png');
      ok(`${label}: the wishlist moves too`, !d.wish['sv6-39'] && d.wish['sv06-039'].src === 't');
      ok(`${label}: the binder shows the moved cards`, await mp.locator('.pocket[data-card]').count() === 3);
      ok(`${label}: no script errors while moving ${merrs.join(' | ')}`, merrs.length === 0);
      await mctx.close();
    }

    /* ---- her collection as it is: is every card in the right section? ---- */
    {
      const hctx = await browser.newContext(opts);
      const M26 = { id: 'x-m26-15', name: 'Set M26', series: 'Not in the card library yet', pt: 15, t: 15, date: '', sym: '', code: 'M26' };
      const xc = (no, name, at) => ({ q: 1, v: '', at, c: { id: `x-m26-15-${no}-${name.toLowerCase()}`, name, no: String(no), rarity: 'Not in the card library yet', types: [], sup: '', sub: [], artist: '',
        img: '', big: '', p: {}, x: true, set: M26, g: { name, number: String(no).padStart(3, '0') + '/015', set_code: 'M26', finish: 'holo' } } });
      // as her phone holds them: the five McDonald's cards read before the reader read symbols, and a McDonald's 2024 card
      // saved while the library's "None" was read as no rarity at all
      const HERS = { v: 1, hist: [], cur: { code: 'USD', rate: 1.37 }, wish: {}, info: {}, cards: {
        'x-m26-15-8-tyranitar': xc(8, 'Tyranitar', 1), 'x-m26-15-13-eevee': xc(13, 'Eevee', 3), 'x-m26-15-3-palafin': xc(3, 'Palafin', 4), 'x-m26-15-4-pikachu': xc(4, 'Pikachu', 7), 'x-m26-15-15-wooloo': xc(15, 'Wooloo', 8),
        '2024sv-9': { q: 1, v: 'normal', at: 9, c: { id: '2024sv-9', name: 'Umbreon', no: '9', rarity: '', types: ['Darkness'], sup: 'Pokémon', sub: [], artist: '', img: '', big: '', p: { normal: {} }, src: 't',
          set: { id: '2024sv', name: "McDonald's Collection 2024", series: "McDonald's Collection", pt: 15, t: 15, date: '2024-12-04', sym: '', code: 'MCD24' } } } } };
      await hctx.addInitScript(o => { if (!localStorage.getItem('cardbinder.v1')) localStorage.setItem('cardbinder.v1', o); }, JSON.stringify(HERS));
      const hp = await hctx.newPage();
      const herrs = []; hp.on('pageerror', e => herrs.push(e.message)); hp.on('console', m => m.type() === 'error' && !/Failed to load resource|blocked by CORS policy/.test(m.text()) && herrs.push(m.text()));
      await hp.goto(base + '#add');
      for (const [q, id] of [['038/167', 'sv06-038'], ['Rhydon 90/196', 'swsh11-090'], ['Paras 4/196', 'swsh11-004'], ['Hatenna 5/15', '2024sv-5']]) {
        await hp.fill('#sQ', q); await hp.click('#sForm button[type=submit]');
        await hp.waitForSelector(`[data-quick="${id}"]`, { timeout: 60000 }); await hp.click(`[data-quick="${id}"]`);
        if (id === '2024sv-5') { await hp.waitForFunction(() => /No rarity symbol/.test((document.querySelector('.tile:has([data-card="2024sv-5"])') || {}).textContent || ''), null, { timeout: 60000 }).catch(() => {});
          ok(`${label}: a McDonald’s card the library lists without a rarity is a promo with no rarity symbol, not a Rare`, /No rarity symbol/.test(await hp.textContent('.tile:has([data-card="2024sv-5"])'))); }
      }
      // what the library has no picture or price of comes from TCGplayer's list (tcgp/, served beside the page)
      const listed = await hp.waitForFunction(() => { const c = JSON.parse(localStorage.getItem('cardbinder.v1')).cards;
        return ['x-m26-15-8-tyranitar', 'x-m26-15-13-eevee', 'x-m26-15-3-palafin', 'x-m26-15-4-pikachu', 'x-m26-15-15-wooloo', '2024sv-9'].every(id => c[id] && c[id].c.tp); }, null, { timeout: 60000 }).then(() => true, () => false);
      const hc = await hp.evaluate(() => JSON.parse(localStorage.getItem('cardbinder.v1')).cards);
      const tpOk = (o, pid) => !!o && o.c.tp === pid && o.c.img === `https://tcgplayer-cdn.tcgplayer.com/product/${pid}_400w.jpg` && o.c.p[o.v] && (o.c.p[o.v].m ?? o.c.p[o.v].mid ?? o.c.p[o.v].lo) > 0 && o.c.via === 'tcgcsv.com' && /^\d{4}-\d\d-\d\d$/.test(o.c.pd);
      ok(`${label}: her five McDonald’s 2026 cards, a set the library doesn’t have, get TCGplayer’s picture and price (${['x-m26-15-8-tyranitar', 'x-m26-15-15-wooloo'].map(id => hc[id] && `${hc[id].v} $${(hc[id].c.p[hc[id].v] || {}).m}`)})`,
        listed && tpOk(hc['x-m26-15-8-tyranitar'], 730423) && tpOk(hc['x-m26-15-13-eevee'], 730430) && tpOk(hc['x-m26-15-3-palafin'], 730418) && tpOk(hc['x-m26-15-4-pikachu'], 730419) && tpOk(hc['x-m26-15-15-wooloo'], 730432)
        && hc['x-m26-15-15-wooloo'].v === 'normal' && hc['x-m26-15-8-tyranitar'].v === 'holofoil' && hc['x-m26-15-8-tyranitar'].c.x);
      // TCGplayer lists them as promos, each with its type (Tyranitar's it writes "Dark")
      const TYP = { 'x-m26-15-8-tyranitar': 'Darkness', 'x-m26-15-13-eevee': 'Colorless', 'x-m26-15-3-palafin': 'Water', 'x-m26-15-4-pikachu': 'Lightning', 'x-m26-15-15-wooloo': 'Colorless' };
      ok(`${label}: and TCGplayer’s rarity and type, so none of them is “not known yet” (${Object.keys(TYP).map(id => hc[id] && `${hc[id].c.name} ${hc[id].c.rarity} ${hc[id].c.types}`).join(', ')})`,
        Object.entries(TYP).every(([id, t]) => { const c = hc[id] && hc[id].c; return !!c && c.rarity === 'Promo' && c.sup === 'Pokémon' && c.types.join() === t && c.g.tpr === 'Promo' && c.g.tpt === t && c.x; }));
      ok(`${label}: and so does her McDonald’s 2024 Umbreon, which the library lists without either (the library’s MCD24 is TCGplayer’s M24)`, tpOk(hc['2024sv-9'], 614378) && hc['2024sv-9'].c.src === 't');
      await hp.goto(base + '#binder'); await hp.waitForSelector('.leaf .sec');
      ok(`${label}: the binder shows TCGplayer’s pictures for them`, await hp.locator('.pocket[data-card="x-m26-15-8-tyranitar"] img[src*="tcgplayer-cdn.tcgplayer.com/product/730423_"], .pocket[data-card="2024sv-9"] img[src*="tcgplayer-cdn.tcgplayer.com/product/614378_"]').count() === (label === 'desktop' ? 2 : 1));
      ok(`${label}: the binder opens by set and number`, await hp.$eval('#bSort', s => s.value) === 'set');
      const secs = async () => (await hp.$$eval('.leaf .sec', l => l.map(x => (x.querySelector('.t').textContent + ' ' + x.querySelector('.n').textContent).replace(/\s+/g, ' ').trim())));
      const bys = await secs();
      ok(`${label}: each set is a section, oldest first, with how many of it she has (${bys.join(' / ')})`, label === 'desktop'
        ? JSON.stringify(bys) === JSON.stringify(['Lost Origin 2 of 196', 'Twilight Masquerade 1 of 167', "McDonald's Collection 2024 2 of 15", "McDonald's Promos 2026 5 of 15"])
        : bys.length === 3 && /^Lost Origin/.test(bys[0]) && /^Twilight Masquerade 1 of 167/.test(bys[1]));
      const order = await hp.$$eval('.pocket[data-card]', l => l.map(x => x.dataset.card));
      ok(`${label}: and inside a set, by number: Paras 004 before Rhydon 090, Chandelure on its own in Twilight Masquerade`, order[0] === 'swsh11-004' && order[1] === 'swsh11-090' && order[2] === 'sv06-038');
      ok(`${label}: a set starts on a new row of the page`, await hp.evaluate(() => { const l = document.querySelector('.leaf'), p = [...l.children]; const i = p.findIndex(x => x.dataset && x.dataset.card === 'sv06-038');
        return p[i - 1].classList.contains('sec') && p[i + 1].classList.contains('empty') && p[i + 2].classList.contains('empty'); }));
      if (label === 'phone') { await hp.click('#next'); ok(`${label}: the next page carries on with McDonald’s 2026, named as TCGplayer lists it`, /^McDonald's Promos 2026 5 of 15/.test((await secs())[0])); await hp.click('#prev'); }
      await hp.screenshot({ path: `${out}/${label}-sections.png`, fullPage: true });
      await hp.click('[data-card="sv06-038"]'); await hp.waitForSelector('.sheet [data-ver]');
      const sh = await hp.textContent('.sheet');
      ok(`${label}: Chandelure 038/167 is a Rare with a holo picture, and her copy counts as the holo`, /Rare Holo/.test(sh) && /Rare: Black star ★ and a holo \(foil\) picture/.test(sh)
        && await hp.getAttribute('.sheet [data-ver="holofoil"]', 'aria-pressed') === 'true');
      // closing it: the ✕ stays put however far down the card is scrolled, a phone has a Close bar and the dark strip above
      // it, a tap outside and Escape work, and Back closes the card instead of leaving the binder
      const scrolls = await hp.$eval('#modal .sheet', s => { s.scrollTop = s.scrollHeight; return s.scrollHeight > s.clientHeight + 20; });
      const xOn = await hp.evaluate(() => { const b = document.querySelector('#mClose').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return b.top >= 0 && b.bottom <= innerHeight && b.width >= 44 && !!e && !!e.closest('#mClose'); });
      ok(`${label}: the card's ✕ is still on screen when the card is scrolled to the bottom${scrolls ? '' : ' (it fits without scrolling)'}`, xOn && (label === 'desktop' || scrolls));
      if (label === 'phone') {
        ok(`${label}: a wide Close bar sits under the card`, await hp.evaluate(() => { const b = document.querySelector('.shutbar .btn').getBoundingClientRect(); return b.bottom <= innerHeight && b.width >= 300 && b.height >= 48; }));
        await hp.screenshot({ path: `${out}/${label}-card-close.png` });
        await hp.evaluate(() => { const t = document.createElement('div'); t.className = 'toast'; t.id = 'probeToast'; t.textContent = 'A message'; document.body.appendChild(t); });
        ok(`${label}: a message shows above the Close bar, not over it`, await hp.evaluate(() => document.querySelector('#probeToast').getBoundingClientRect().bottom <= document.querySelector('.shutbar').getBoundingClientRect().top));
        await hp.evaluate(() => document.querySelector('#probeToast').remove());
        await hp.click('.shutbar .btn'); ok(`${label}: Close closes it`, await shutDone(hp));
        await hp.click('[data-card="sv06-038"]'); await hp.waitForSelector('.sheet');
        await hp.touchscreen.tap(195, 22); ok(`${label}: so does a tap on the dark strip above it`, await shutDone(hp));
      } else {
        await hp.mouse.click(30, 450); ok(`${label}: a click outside the card closes it`, await shutDone(hp));
      }
      await hp.click('[data-card="sv06-038"]'); await hp.waitForSelector('.sheet');
      await hp.keyboard.press('Escape'); ok(`${label}: Escape closes it`, await shutDone(hp));
      await hp.goBack(); await hp.waitForTimeout(300);
      ok(`${label}: once it is closed, Back isn't spent on it: it goes where she was before (${hp.url().replace(/^.*#/, '#')})`, /#add$/.test(hp.url()));
      await hp.goto(base + '#binder'); await hp.waitForSelector('.leaf .sec');
      await hp.click('[data-card="sv06-038"]'); await hp.waitForSelector('.sheet');
      await hp.goBack();
      ok(`${label}: Back (or a swipe back) closes the card and stays in the binder`, await shutDone(hp) && /#binder$/.test(hp.url()) && await hp.locator('.leaf .sec').count() > 0);
      await hp.click('[data-card="sv06-038"]'); await hp.waitForSelector('.sheet');
      await hp.click('.sheet .facts a[data-close]'); await hp.waitForSelector('.sethead');
      ok(`${label}: the card's set link opens its set`, /#set-sv06$/.test(hp.url()) && !(await hp.locator('#modal .sheet').count()));
      await hp.goBack(); await hp.waitForSelector('.leaf .sec');
      ok(`${label}: and Back from the set comes straight back to the binder`, /#binder$/.test(hp.url()) && !(await hp.locator('#modal .sheet').count()));
      if (label === 'phone') { const fa = await hp.$eval('details.filters > summary', s => [s.textContent.trim(), getComputedStyle(s, '::before').content]); await hp.click('details.filters summary');
        ok(`${label}: the filters’ fold has a turning arrow (${fa} → ${await hp.$eval('details.filters > summary', s => getComputedStyle(s, '::before').content)})`, /^Sort and filter/.test(fa[0]) && fa[1] === '"▸"'
          && await hp.$eval('details.filters > summary', s => getComputedStyle(s, '::before').content) === '"▾"'); }
      await hp.selectOption('#bSort', 'rare'); await hp.waitForSelector('.leaf .sec >> text=Uncommon');
      const byr = await secs();
      ok(`${label}: rarest first: Rare, Uncommon, Common, then Promo, her McDonald’s cards among them (${byr.join(' / ')})`, label === 'desktop'
        ? JSON.stringify(byr) === JSON.stringify(['★ Rare 1 card', '◆ Uncommon 1 card', '● Common 1 card', 'P Promo 7 cards']) : byr[0] === '★ Rare 1 card' && byr[1] === '◆ Uncommon 1 card');
      ok(`${label}: with nothing “not known yet”, the filters don’t offer it`, await hp.locator('#bTier option[value="-1"]').count() === 0
        && await hp.locator('#bType option', { hasText: 'Type not known yet' }).count() === 0 && await hp.locator('#bType option', { hasText: 'Darkness' }).count() === 1);
      await hp.reload(); await hp.waitForSelector('.leaf .sec');
      ok(`${label}: her choice of order is remembered`, await hp.$eval('#bSort', s => s.value) === 'rare');
      // the set the library doesn't have, as TCGplayer lists it: all fifteen, hers among them
      await hp.goto(base + '#set-x-m26-15'); await hp.waitForSelector('.grid > .tile >> nth=14', { timeout: 30000 });
      const xst = (await hp.textContent('main')).replace(/\s+/g, ' ');
      ok(`${label}: her McDonald’s 2026 set page shows all 15 cards with TCGplayer’s pictures, 5 of them hers`, await hp.locator('.grid > .tile').count() === 15 && await hp.locator('.grid > .tile img[src*="tcgplayer-cdn.tcgplayer.com"]').count() === 15
        && await hp.locator('.grid > .tile .own').count() === 5 && await hp.locator('.grid > .tile.miss').count() === 10 && /I have ?5 of 15/.test(xst) && /Still missing ?10/.test(xst)
        && /from TCGplayer’s list of the cards it sells, as it was on \d+ \w+ \d{4}/.test(xst) && /Printed M26 · numbered out of 15 · 15 cards/.test(xst));
      await hp.click('.seg [data-show="miss"]');
      ok(`${label}: Missing shows the 10 she still needs`, await hp.locator('.grid > .tile').count() === 10 && await hp.locator('.grid [data-card="x-m26-15-5-mimikyu"]').count() === 1);
      await hp.click('[data-quick="x-m26-15-5-mimikyu"]');
      const mim = await hp.evaluate(() => JSON.parse(localStorage.getItem('cardbinder.v1')).cards['x-m26-15-5-mimikyu']);
      ok(`${label}: one tap adds a missing one, with its picture and price, kept as printed so the library can take it over later`, !!mim && mim.q === 1 && mim.c.x && mim.c.tp === 730420 && mim.v === 'holofoil' && mim.c.p.holofoil.m > 0
        && mim.c.g.number === '005/015' && mim.c.g.set_code === 'M26' && await hp.locator('.grid > .tile').count() === 9);
      await hp.click('.seg [data-show="all"]'); await hp.screenshot({ path: `${out}/${label}-tcgplayer-set.png`, fullPage: true });
      await hp.click('.grid [data-card="x-m26-15-8-tyranitar"]'); await hp.waitForSelector('#xSym'); // the grid's: a card in a folded panel above it may match too
      const tsh = (await hp.textContent('.sheet')).replace(/\s+/g, ' ');
      ok(`${label}: its card view shows TCGplayer’s picture and price, and says where they are from`, /tcgplayer-cdn\.tcgplayer\.com\/product\/730423_in_1000x1000\.jpg/.test(await hp.getAttribute('.sheet img.big', 'src') || '')
        && /its picture and price are from TCGplayer’s list of the cards it sells/.test(tsh) && /Picture ?TCGplayer’s, from its list/.test(tsh) && /TCGplayer’s going rate on \d{1,2} [A-Z][a-z]+ \d{4}/.test(tsh) && !/via tcgcsv/.test(tsh)
        && /US\$\d+\.\d\d/.test(await hp.textContent('.sheet .price')) && await hp.locator('label[for=myPic]').count() === 0);
      await hp.screenshot({ path: `${out}/${label}-tcgplayer-card.png` });
      const ty = () => hp.evaluate(() => { const c = JSON.parse(localStorage.getItem('cardbinder.v1')).cards['x-m26-15-8-tyranitar'].c; return [c.rarity, c.sup, c.types.join(), c.g.symBy, c.g.typeBy].join('|'); });
      ok(`${label}: a card the library doesn’t have says its rarity and type are from TCGplayer’s list, and still asks what is printed on it`, /What’s printed on your card\?/.test(tsh) && /P Promo/.test(tsh)
        && /Rarity: Promo, from TCGplayer’s list · Type: Darkness, from TCGplayer’s list\./.test(tsh) && /Happy Meals/.test(tsh) && !/“PROMO” star symbol instead/.test(tsh) /* a McDonald's card has no PROMO star */ && await hp.$eval('#xType', s => s.value) === 'Darkness'
        && await hp.$eval('#xSym', s => s.value) === '' /* a promo may have a PROMO star or nothing: not chosen for her */);
      await hp.selectOption('#xSym', 'none'); await hp.selectOption('#xType', 'Psychic');
      const sx = (await hp.textContent('.sheet')).replace(/\s+/g, ' ');
      ok(`${label}: what she picks comes before TCGplayer’s list (${await ty()})`, /No rarity symbol/.test(sx) && /Rarity: you picked it · Type: you picked it/.test(sx) && await ty() === 'No rarity symbol|Pokémon|Psychic|you|you');
      await closeCard(hp); await hp.goto(base + '#binder'); await hp.reload(); await hp.waitForSelector('.leaf .sec'); await hp.waitForLoadState('networkidle'); await hp.waitForTimeout(800);
      ok(`${label}: and TCGplayer’s list doesn’t undo it when the page opens again (${await ty()})`, await ty() === 'No rarity symbol|Pokémon|Psychic|you|you' && await hp.locator('#bType option', { hasText: 'Psychic' }).count() === 1);
      await hp.goto(base + '#set-x-m26-15'); await hp.click('.grid [data-card="x-m26-15-8-tyranitar"]'); await hp.waitForSelector('#xSym');
      await hp.selectOption('#xSym', ''); await hp.selectOption('#xType', '');
      ok(`${label}: “Not sure” hands both back to TCGplayer’s list (${await ty()})`, await ty() === 'Promo|Pokémon|Darkness||' && /Rarity: Promo, from TCGplayer’s list/.test(await hp.textContent('.sheet')));
      await closeCard(hp);
      await hp.goto(base + '#sets'); await hp.waitForSelector('.setcard');
      const m26 = (await hp.textContent('.setcard:has-text("McDonald\'s Promos 2026")')).replace(/\s+/g, ' ');
      ok(`${label}: the Sets list says where a set the library lacks is from (${m26})`, /from TCGplayer’s list ?6 cards · 6 of 15/.test(m26) /* her five and the Mimikyu added above */ && !/card library/.test(m26));
      const sorder = await hp.$$eval('.setcard > b', l => l.map(b => b.textContent.trim()));
      ok(`${label}: her sets come with the most of her cards first, the newer first between two the same (${sorder.join(' / ')})`,
        JSON.stringify(sorder) === JSON.stringify(["McDonald's Promos 2026", "McDonald's Collection 2024", 'Lost Origin', 'Twilight Masquerade']) && /most cards from first/.test(await hp.textContent('.setsort')));
      await hp.goto(base + '#value'); await hp.waitForSelector('#refresh');
      const vt = (await hp.textContent('#main')).replace(/\s+/g, ' ');
      ok(`${label}: the Value page names its days in words, and no card or type is “not known yet”`, /Prices from \d{1,2} \w+ \d{4}/.test(vt) && !/not known yet|Not in the card library/i.test(vt));
      await hp.goto(base + '#rarity'); await hp.waitForSelector('tbody tr');
      ok(`${label}: the rarity guide explains cards with no rarity symbol`, await hp.locator('tbody tr:has-text("No rarity symbol")').count() === 1);
      ok(`${label}: no script errors in her binder ${herrs.join(' | ')}`, herrs.length === 0);
      await hctx.close();
    }

    /* ---- is it a fair trade? her cards on one side, a friend's on the other ---- */
    {
      const tctx = await browser.newContext(opts);
      // prices planted, and dated ahead so nothing looks them up again: each verdict is known. They are the card library's
      // cards (src 't': without it they'd be taken for cards saved under the old library's ids and swapped for the real
      // ones, prices and all, whenever its set list came in first), and their set's code is one TCGplayer doesn't use,
      // so TCGplayer's list can't give the card planted with no price a price
      const pc = (id, name, no, setName, pt, m, q, v = 'normal') => ({ q, v, at: 1, c: { id, name, no, rarity: 'Common', types: ['Fire'], sup: 'Pokémon', sub: [], artist: '', img: '', big: '',
        p: m == null ? {} : { [v]: { m, lo: null, mid: null, hi: null } }, via: 'TCGdex', pd: '2099-01-01', src: 't', set: { id: id.replace(/-[^-]+$/, ''), name: setName, series: 'Scarlet & Violet', pt, t: pt, date: '2024-01-01', sym: '', code: 'ZZNOTCG' } } });
      const TR = { v: 1, hist: [], cur: { code: 'USD', rate: 1.37 }, info: {},
        cards: { 'sv06-038': pc('sv06-038', 'Chandelure', '38', 'Twilight Masquerade', 167, 0.5, 2), 'swsh11-004': pc('swsh11-004', 'Paras', '4', 'Lost Origin', 196, 0.2, 1),
          'sv04-200': pc('sv04-200', 'Charizard', '200', 'Paradox Rift', 182, 12.5, 1, 'holofoil') },
        wish: { 'sv03.5-151': pc('sv03.5-151', 'Mew ex', '151', '151', 165, 0.9, 1).c, 'sv03.5-199': pc('sv03.5-199', 'Charizard ex', '199', '151', 165, 30, 1).c,
          'sv03.5-001': pc('sv03.5-001', 'Bulbasaur', '1', '151', 165, null, 1).c } };
      await tctx.addInitScript(o => { if (!localStorage.getItem('cardbinder.v1')) localStorage.setItem('cardbinder.v1', o); }, JSON.stringify(TR));
      const tp = await tctx.newPage();
      const terrs = []; tp.on('pageerror', e => terrs.push(e.message)); tp.on('console', m => m.type() === 'error' && !/Failed to load resource|blocked by CORS policy/.test(m.text()) && terrs.push(m.text()));
      await tp.goto(base + '#trade'); await tp.waitForSelector('.tsay');
      const say = async () => (await tp.textContent('.tsay h3')).trim(), beam = () => tp.$eval('.beam', n => n.style.transform);
      // the colour the verdict is written in, and what a colour of the page's comes to
      const verdictInk = () => tp.$eval('.tsay h3', h => getComputedStyle(h).color);
      const hue = css => tp.evaluate(c => { const e = document.createElement('i'); e.style.color = c; document.body.append(e); const v = getComputedStyle(e).color; e.remove(); return v; }, css);
      const mineDb = () => tp.evaluate(() => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); return { cards: Object.fromEntries(Object.entries(d.cards).map(([k, o]) => [k, o.q])), wish: Object.keys(d.wish).sort() }; });
      ok(`${label}: a sum said with “about” is rounded as it is said: cents under 10 dollars, then dollars, tens and hundreds`, JSON.stringify(await tp.evaluate(() => typeof moneyAbout === 'function' && [1.7, 0.1, 12.6, 99.6, 986.37, 2885.04].map(moneyAbout)))
        === JSON.stringify(['US$1.70', 'US$0.10', 'US$13', 'US$100', 'US$990', 'US$2,900']));
      ok(`${label}: Trade is a tab, and fits beside the others`, await tp.getAttribute('.tabs a[data-tab="trade"]', 'aria-current') === 'page' && await tp.$eval('.tabs', n => n.scrollWidth <= n.clientWidth + 1));
      ok(`${label}: the trade page starts by asking for both sides, with nothing to swap yet`, await say() === 'Pick the cards for each side' && await tp.locator('#tDo').count() === 0);
      ok(`${label}: her spares come first, saying how many she can spare, with each card's set and number (five Pikachus look alike in words)`, await tp.getAttribute('.mv [data-tgive] >> nth=0', 'data-tgive') === 'sv06-038'
        && /you have 2, 1 spare/.test(await tp.textContent('[data-tgive="sv06-038"]')) && /Twilight Masquerade · 38\/167/.test(await tp.textContent('[data-tgive="sv06-038"]')));
      await tp.click('[data-tgive="sv06-038"]'); await tp.click('[data-tgive="sv06-038"]');
      ok(`${label}: she can give only as many as she has`, await tp.isDisabled('[data-tgive="sv06-038"]') && /all in the trade/.test(await tp.textContent('[data-tgive="sv06-038"]'))
        && /2 × US\$0\.50/.test(await tp.textContent('.tside >> nth=0')) && await say() === 'Now pick what you’d get');
      await tp.click('[data-tget="sv03.5-151"]');
      ok(`${label}: US$1.00 for US$0.90 is about even, in green, the seesaw tips a little to her side, and “We swapped” is the yellow button (${await beam()})`, await say() === 'About even: a fair trade' && /within US\$0\.10/.test(await tp.textContent('.tsay')) && await beam() === 'rotate(-1.1deg)'
        && await verdictInk() === await hue('var(--good)') && await tp.locator('#tDo.go').count() === 1);
      if (label === 'phone') { // up among her cards, picking (the seesaw is under both sides), the verdict follows her; a tap on it goes to the seesaw
        await tp.evaluate(() => scrollTo(0, 0)); await tp.waitForTimeout(400);
        const bar = await tp.locator('#tBar:not(.off)').isVisible() && /About even/.test(await tp.textContent('#tBar'));
        await tp.click('#tBar'); await tp.waitForTimeout(1200);
        const up = await tp.evaluate(() => { const r = document.querySelector('.tsay').getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight / 2; });
        ok(`${label}: picking her cards, far from the seesaw, the verdict follows her in a bar at the bottom, and a tap on it goes to the seesaw, where the bar goes`, bar && up && await tp.locator('#tBar.off').count() === 1); }
      await tp.click('[data-tget="sv03.5-151"]'); await tp.click('[data-tget="sv03.5-151"]');
      ok(`${label}: US$1.00 for three Mew ex at US$0.90 leans a little her way: it says so, with how to even it out, not in green, and “We swapped” is no longer the yellow button (${await beam()})`,
        await say() === 'You’d get a bit more: about US$1.70' && /from your side would make it even/.test(await tp.textContent('.tsay')) && !/grown-up/.test(await tp.textContent('.tsay'))
        && await verdictInk() !== await hue('var(--good)') && await verdictInk() !== await hue('light-dark(#a3471b,#ffab7a)')
        && await tp.locator('#tDo').count() === 1 && await tp.locator('#tDo.go').count() === 0);
      await tp.click('[data-tdrop="get:sv03.5-151"]'); await tp.click('[data-tdrop="get:sv03.5-151"]');
      await tp.click('[data-tdrop="get:sv03.5-151"]'); await tp.click('[data-tget="sv03.5-199"]');
      const amber = async () => await verdictInk() === await hue('light-dark(#a3471b,#ffab7a)') && await tp.$eval('#tBar > b', b => getComputedStyle(b).color) === await hue('light-dark(#a3471b,#ffab7a)');
      ok(`${label}: getting a US$30 card for US$1 says plainly it isn’t fair to her friend (about US$29, in whole dollars), in amber, how to make it fair, to show a grown-up, and “We swapped” still works but isn’t the yellow button (${await beam()})`,
        await say() === 'Not fair to your friend: you’d get about US$29 more' && /Not fair to your friend/.test(await tp.textContent('#tBar')) && await amber()
        && /pick a cheaper card of theirs, or add cards from your side worth about US\$29\. The best/.test(await tp.textContent('.tsay')) && /show a grown-up/.test(await tp.textContent('.tsay'))
        && !/\$20/.test(await tp.textContent('.tsay')) && await beam() === 'rotate(10deg)' && await tp.locator('#tDo').count() === 1 && await tp.locator('#tDo.go').count() === 0 && await tp.isEnabled('#tDo'));
      await tp.click('[data-tdrop="get:sv03.5-199"]'); await tp.click('[data-tgive="sv04-200"]'); await tp.click('[data-tget="sv03.5-151"]');
      ok(`${label}: giving US$13.50 for US$0.90 says plainly it isn’t fair to her (about US$13, not US$12.60), in amber`, await say() === 'Not fair to you: you’d give about US$13 more' && await amber()
        && /Ask your friend to add cards worth about US\$13,/.test(await tp.textContent('.tsay')) && !/grown-up/.test(await tp.textContent('.tsay')) && /^rotate\(-/.test(await beam()) && await tp.locator('#tDo.go').count() === 0);
      await tp.click('[data-tget="sv03.5-001"]');
      ok(`${label}: a card with no price yet means it can’t tell`, await say() === 'Can’t tell yet' && /1 card here has no price yet/.test(await tp.textContent('.tsay')) && await beam() === 'rotate(0deg)');
      await tp.click('[data-tdrop="get:sv03.5-001"]'); await tp.click('[data-tdrop="give:sv04-200"]');
      await tp.screenshot({ path: `${out}/${label}-trade.png`, fullPage: true });
      await tp.click('#tDo');
      const sw = await tp.textContent('.toast'), after = await mineDb();
      ok(`${label}: “We swapped” takes her two Chandelures out and puts the Mew ex in, off her wishlist (${sw})`, /^Swapped: 2 cards out, 1 in\. Enjoy them!/.test(sw) && !after.cards['sv06-038'] && after.cards['sv03.5-151'] === 1
        && !after.wish.includes('sv03.5-151') && after.cards['sv04-200'] === 1 && await say() === 'Pick the cards for each side');
      await tp.click('.toast .undo');
      const back = await mineDb();
      ok(`${label}: and Undo puts it all back`, back.cards['sv06-038'] === 2 && !back.cards['sv03.5-151'] && back.wish.includes('sv03.5-151'));
      // a friend's card from the card library: found by its number, with its versions
      await tp.fill('#tSQ', 'Pikachu 25/165'); await tp.click('#tForm button[type=submit]');
      const fc = await tp.waitForSelector('[data-tget="sv03.5-025"]', { timeout: 60000 }).then(() => true, () => false);
      if (fc) await tp.click('[data-tget="sv03.5-025"]');
      const priced = fc && await tp.waitForFunction(() => { const r = document.querySelector('.tside:has([data-tdrop="get:sv03.5-025"]) .trow .tv b'); return !!r && /^US\$[\d,]+\.\d\d$/.test(r.textContent) && !!document.querySelector('[data-tgv="sv03.5-025"]'); }, null, { timeout: 60000 }).then(() => true, () => false);
      const vs = priced ? await tp.$$eval('[data-tgv="sv03.5-025"] option', l => l.map(o => o.value)) : [];
      if (vs.length > 1) await tp.selectOption('[data-tgv="sv03.5-025"]', vs[1]);
      ok(`${label}: their card is found in the card library by its number, priced, and its version can be picked (${vs.join(', ')})`, fc && priced && vs.length > 1 && await tp.$eval('[data-tgv="sv03.5-025"]', (s, v) => s.value === v, vs[1]));
      await tp.click('#tClear');
      // from a card in her binder: Trade it puts it in, and Back goes to the binder, not to the card
      await tp.goto(base + '#binder'); if (label === 'phone') await tp.click('details.filters summary'); await tp.fill('#bQ', 'Paras'); await tp.click('.pocket[data-card="swsh11-004"]'); await tp.waitForSelector('[data-ttrade]');
      await tp.click('[data-ttrade="give:swsh11-004"]'); await tp.waitForSelector('.tsay');
      ok(`${label}: “Trade it” on a card of hers puts it on her side of a trade`, (await tp.evaluate(() => location.hash)) === '#trade' && await tp.locator('#modal .sheet').count() === 0 && /Paras/.test(await tp.textContent('.tside >> nth=0')));
      ok(`${label}: and her own list folds to one button, so finding their card is next on the screen; the button opens her list again`, await tp.locator('[data-tgive]').count() === 0
        && await tp.$eval('#tSQ', e => e.getBoundingClientRect().bottom <= innerHeight) && (await tp.click('#tMine'), await tp.locator('[data-tgive="swsh11-004"]').count() === 1));
      await tp.goBack(); await tp.waitForSelector('.leaf');
      ok(`${label}: and Back goes to the binder`, (await tp.evaluate(() => location.hash)) === '#binder' && await tp.locator('#modal .sheet').count() === 0);
      // the Value page, on a binder whose rarest card is also its most valuable: rare is not the same as valuable is shown
      // with a less rare card of hers that sells for far more than a rarer one, and the tiles say something new
      const rar = (o, rarity) => (o.c.rarity = rarity, o);
      const VB = Object.assign({}, TR, { wish: {}, cards: { 'sv06-038': TR.cards['sv06-038'], 'swsh11-004': TR.cards['swsh11-004'],
        'sv04-200': rar(pc('sv04-200', 'Charizard', '200', 'Paradox Rift', 182, 12.5, 1, 'holofoil'), 'Rare Holo'), 'sv03.5-151': rar(pc('sv03.5-151', 'Mew ex', '151', '151', 165, 0.9, 1, 'holofoil'), 'Double Rare'),
        'sv03.5-199': rar(pc('sv03.5-199', 'Charizard ex', '199', '151', 165, 30, 1, 'holofoil'), 'Special Illustration Rare') } });
      await tp.waitForLoadState('networkidle'); await tp.waitForTimeout(500);
      await tp.evaluate(o => localStorage.setItem('cardbinder.v1', o), JSON.stringify(VB)); await tp.reload(); await tp.goto(base + '#value'); await tp.waitForSelector('.kpi.hero');
      const vk = (await tp.textContent('.kpis')).replace(/\s+/g, ' '), rv = (await tp.textContent('#rareVal').catch(() => '')).replace(/\s+/g, ' ');
      ok(`${label}: the Value page shows rare isn’t valuable with her own cards, when her rarest is also her most valuable (${rv})`, rv === 'Your Charizard from Paradox Rift (2024) is a Rare Holo and sells for US$12.50. Your Mew ex from 151 (2024) is a rarer kind of card (a Double Rare), but sells for just US$0.90.'
        && !/Your rarest card is/.test(await tp.textContent('#main')) && (await tp.textContent('main h2')).trim() === 'What my binder is worth');
      ok(`${label}: its tiles say what share her top card is and what a typical card sells for, each number level with its neighbours (${vk})`, /My top card is ?67% ?of what my binder is worth/.test(vk)
        && /A typical card ?US\$0\.70 ?half of my cards sell for less/.test(vk) && !/different|every card has a price/.test(vk)
        && await tp.$$eval('.kpi', l => { const rows = {}; for (const k of l) { const t = Math.round(k.getBoundingClientRect().top); (rows[t] = rows[t] || []).push(k.querySelector('b').getBoundingClientRect().top); }
          return Object.values(rows).every(r => r.every(v => Math.abs(v - r[0]) <= 1)); }));
      // the pair is two cards of one set when she has such a pair, even when two cards of different times differ by more; and
      // a holo from 1999 is never “only a Rare” (it was the rarest card in Base Set), while a Common is only a Common
      const BS = { id: 'base1', name: 'Base Set', series: 'Base', pt: 102, t: 102, date: '1999-01-09', sym: '', code: 'BS' }, onSet = (o, set) => (Object.assign(o.c.set, set), o);
      const VB2 = Object.assign({}, TR, { wish: {}, cards: { 'base1-4': onSet(rar(pc('base1-4', 'Charizard', '4', 'Base Set', 102, 300, 1, 'holofoil'), 'Rare Holo'), BS),
        'sv02-279': rar(pc('sv02-279', 'Basic Water Energy', '279', 'Paldea Evolved', 193, 7, 1, 'holofoil'), 'Hyper Rare'),
        'sv03.5-025': pc('sv03.5-025', 'Pikachu', '25', '151', 165, 5, 1), 'sv03.5-151': rar(pc('sv03.5-151', 'Mew ex', '151', '151', 165, 0.9, 1, 'holofoil'), 'Double Rare') } });
      const rvOf = async db => { await tp.evaluate(o => localStorage.setItem('cardbinder.v1', o), JSON.stringify(db)); await tp.reload(); await tp.waitForSelector('.kpi.hero');
        return (await tp.textContent('#rareVal').catch(() => '')).replace(/\s+/g, ' '); };
      const rv2 = await rvOf(VB2), rv3 = await rvOf(Object.assign({}, VB2, { cards: { 'base1-4': VB2.cards['base1-4'], 'sv02-279': VB2.cards['sv02-279'] } }));
      ok(`${label}: rare isn’t valuable is shown with two cards of one set first, and a 1999 holo isn’t called “only a Rare” (${rv2} / ${rv3})`,
        rv2 === 'Your Pikachu from 151 (2024) is only a Common, but it sells for US$5.00. Your Mew ex from the same set is a rarer kind of card (a Double Rare) and sells for just US$0.90.'
        && rv3 === 'Your Charizard from Base Set (1999) is a Rare Holo and sells for US$300.00. Your Basic Water Energy from Paldea Evolved (2024) is a rarer kind of card (a Hyper Rare), but sells for just US$7.00.'
        && !/Your oldest card/.test(await tp.textContent('.panel:has(#rareVal)')) /* the Charizard's year is said once */);
      ok(`${label}: no script errors in a trade ${terrs.join(' | ')}`, terrs.length === 0);
      await tctx.close();
    }

    /* ---- where the value is in a set, and what its packs and boxes sell for in the shops ---- */
    {
      const sctx = await browser.newContext(opts);
      await sctx.addInitScript(o => { if (!localStorage.getItem('cardbinder.v1')) localStorage.setItem('cardbinder.v1', o); }, JSON.stringify({ v: 1, cards: {}, wish: {}, hist: [], cur: { code: 'USD', rate: 1.37 }, info: {} }));
      const sp = await sctx.newPage();
      const serrs = []; sp.on('pageerror', e => serrs.push(e.message)); sp.on('console', m => m.type() === 'error' && !/Failed to load resource|blocked by CORS policy/.test(m.text()) && serrs.push(m.text()));
      // what TCGplayer's list says, so the checks follow the prices week to week
      const rd = f => JSON.parse(fs.readFileSync(path.join(root, 'tcgp', f), 'utf8'));
      const PF = rd('24448.json'), PH = rd('h/24448.json'), SI = rd('sealed.json'), SETS = new Map(rd('sets.json').sets.map(x => [x[0], x]));
      const go = id => { const r = PF.s.find(x => x[1] === id); return r && r[3].normal[0]; };
      const usd = n => 'US$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), cad = n => usd(n * 1.37).replace('US$', 'CA$');
      const wide = () => sp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await sp.goto(base + '#shop'); await shows(sp, '.newsets .srow', `${label}-shop`);
      const newest = SETS.get(SI.rows.find(r => SETS.get(r[0])[1] === 'en')[0])[3].replace(/^[A-Za-z]{1,6}\d{0,3}[a-z]?:\s*/, '');
      const sets = await sp.$$eval('.newsets h4', l => l.map(h => h.textContent.trim()));
      ok(`${label}: “In the shops” is part of the Value tab, beside “My cards”`, await sp.getAttribute('.tabs a[data-tab="value"]', 'aria-current') === 'page' && await sp.getAttribute('.vnav a[href="#shop"]', 'aria-current') === 'page');
      ok(`${label}: it shows the newest sets, newest first, each with its booster pack (${sets.join(', ')})`, sets.length >= 4 && sets[0] === newest
        && await sp.$$eval('.newsets .panel', l => l.every(p => [...p.querySelectorAll('.srow b')].some(b => /^(Sleeved )?Booster Pack$/.test(b.textContent))))
        && !/Costco|Sam's Club/.test(await sp.textContent('.newsets')));
      await sp.fill('#shQ', 'phantasmal etb');
      const found = await sp.$$eval('.slist .srow', l => l.map(a => a.getAttribute('href') + ' ' + a.querySelector('b').textContent));
      ok(`${label}: “phantasmal etb” finds its Elite Trainer Boxes (${found.length})`, found.some(x => /^#shop-654136 /.test(x)) && found.every(x => /Phantasmal Flames.*Elite Trainer Box/.test(x)));
      await sp.click('a[href="#shop-654136"]'); await shows(sp, '#shPrice', `${label}-etb`);
      const m = go(654136), etb = async () => (await sp.textContent('main')).replace(/\s+/g, ' ');
      const et = await etb();
      ok(`${label}: a product’s page has one way back to the shops, and says “In the shops” once (${(et.match(/In the shops/g) || []).length})`,
        await sp.locator('main .vnav').count() === 0 && await sp.locator('main a#shBack[href="#shop"]').count() === 1 && (et.match(/In the shops/g) || []).length === 1);
      const lay = await sp.evaluate(() => { const R = q => (document.querySelector(q) || document.querySelector('.prod')).getBoundingClientRect(), pr = R('.prod'), im = R('.prod > img'), ck = R('.panel.check'), pk = R('.prod > p'), h = R('.prod h2');
        return { gap: Math.round(ck.top - Math.max(pr.bottom, im.bottom)), packs: Math.round(pk.left), edge: Math.round(innerWidth <= 500 ? ck.left : h.left) }; });
      ok(`${label}: its photo is clear of the panel under it, and what’s inside lines up on the left (${JSON.stringify(lay)})`, lay.gap >= 12 && Math.abs(lay.packs - lay.edge) <= 1);
      ok(`${label}: an Elite Trainer Box says how many packs are inside, its going rate, and what a pack in it costs (${usd(m)}, ${usd(m / 9)} a pack)`, /9 booster packs inside/.test(et)
        && et.includes('Going rate' + usd(m)) && et.includes('A pack inside costs' + usd(m / 9)) && /cheapest of this set: US\$[\d.,]+ in the /.test(et));
      const pts = await sp.$eval('svg[data-line] path', p => (p.getAttribute('d').match(/[ML]/g) || []).length).catch(() => 0);
      ok(`${label}: and a chart of what it has sold for, from before it came out (${pts} points of ${PH.d.length} days)`, pts >= PH.d.length - 3 && /After the set came out it was US\$[\d.,]+ \(November 2025\)/.test(et));
      const verdict = async n => { await sp.fill('#shPrice', String(n)); await sp.waitForTimeout(150); return (await sp.textContent('.shv h3')).trim(); };
      const say = async () => (await sp.textContent('.shv p')).trim(), whole = n => 'US$' + (n >= 100 ? Math.round(n / 10) * 10 : Math.round(n)).toLocaleString('en-US');
      const good = await verdict((m * 0.5).toFixed(2)), lo = await say(), even = await verdict(m.toFixed(2)), high = await verdict((m * 2).toFixed(2)), hi = await say();
      ok(`${label}: the verdict starts with how far the shop’s price is from the going rate (${lo} / ${hi})`,
        lo.startsWith(`About ${whole(m - +(m * 0.5).toFixed(2))} less than it sells for online (${usd(m)}). That’s ${usd(+(m * 0.5).toFixed(2) / 9)} a pack.`)
        && hi.startsWith(`About ${whole(+(m * 2).toFixed(2) - m)} more than it sells for online (${usd(m)}, before shipping).`));
      if (label === 'desktop') ok(`${label}: the shop’s name box is no wider than a name needs`, await sp.$eval('label:has(#shWhere)', l => l.getBoundingClientRect().width) <= 320);
      ok(`${label}: a shop’s price of half the going rate is a good price, the going rate is about it, and twice it is more (${good} / ${even} / ${high})`,
        good === 'A good price' && even === 'About the going rate' && high === 'More than its going rate' && /a pack/.test(await sp.textContent('.shv')) && await sp.locator('svg[data-line] line').count() === 1);
      const far = await verdict((m * 0.3).toFixed(2)), farSay = await say();
      ok(`${label}: a price far below the going rate isn’t cheered as a good price: it says to check it’s sealed and real, and the price typed (${far}: ${farSay})`,
        far === 'Far below what it sells for' && /check it’s sealed and real, and that you typed the price right/.test(farSay) && !/good price|a pack/i.test(farSay));
      await verdict((m * 0.5).toFixed(2)); await sp.fill('#shWhere', 'the corner shop'); await sp.click('#shSave');
      await sp.click('#shBack');
      ok(`${label}: and “◀ In the shops” goes back to them`, (await sp.evaluate(() => location.hash)) === '#shop' && await shows(sp, '.vnav a[href="#shop"][aria-current="page"]', `${label}-back`));
      await sp.goto(base + '#shop'); await sp.reload(); await shows(sp, '.seen', `${label}-seen`);
      const seen = (await sp.textContent('.srow.seen')).replace(/\s+/g, ' ');
      ok(`${label}: a saved price is kept under “Prices I’ve seen”, with the shop, and what it goes for now (${seen})`, /Phantasmal Flames Elite Trainer Box/.test(seen) && /at the corner shop/.test(seen)
        && /A good price/.test(seen) && seen.includes('now' + usd(m)));
      await sp.click('[data-unsee="0"]');
      const gone = await sp.locator('.srow.seen').count(); await sp.click('.toast .undo');
      ok(`${label}: and it can be forgotten, with Undo`, gone === 0 && await sp.locator('.srow.seen').count() === 1);
      // in Canadian dollars, a price she types is in Canadian dollars too
      await sp.evaluate(() => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); d.cur = { code: 'CAD', rate: 1.37 }; localStorage.setItem('cardbinder.v1', JSON.stringify(d)); });
      await sp.goto(base + '#shop-654136'); await sp.reload(); await shows(sp, '#shPrice', `${label}-etb-cad`);
      ok(`${label}: in Canadian dollars the going rate and the shop’s price are both in them (${cad(m)})`, (await etb()).includes('Going rate' + cad(m)) && /\(CA\$\)/.test(await sp.textContent('.check label'))
        && await verdict((m * 1.37).toFixed(2)) === 'About the going rate' && await verdict(m.toFixed(2)) === 'A good price');
      await sp.evaluate(() => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); d.cur = { code: 'USD', rate: 1.37 }; localStorage.setItem('cardbinder.v1', JSON.stringify(d)); });
      if (label === 'phone') ok(`${label}: the shop pages fit the screen (${await wide()}px)`, await wide() <= 1);
      // a set's page: where its value is, and its packs and boxes
      await sp.goto(base + '#set-me02'); await sp.reload();
      // they start folded, each with its headline showing, so the set's cards come first; opened, they stay open
      await sp.waitForSelector('details.worth > summary', { timeout: 60000 });
      ok(`${label}: on a set’s page where its value is and its packs and boxes are folded, so her cards come first`, await sp.locator('details.worth:not([open])').count() === 1
        && await sp.locator('details.shops:not([open])').count() <= 1 && await sp.locator('.grid .tile').first().isVisible());
      await sp.click('details.worth > summary');
      const priced = await shows(sp, '.worth .spread', `${label}-worth`, 180000);
      ok(`${label}: folded, it said its headline`, /half of what it’s worth is in just \d+ cards?|cards sell for under/.test(await sp.textContent('details.worth > summary')));
      const wt = priced ? (await sp.textContent('.worth')).replace(/\s+/g, ' ') : '', n = +((wt.match(/Of the (\d+) cards here with a price/) || [])[1] || 0);
      const bandSum = priced ? (await sp.$$eval('.bandl b', l => l.map(b => +b.textContent))).reduce((a, b) => a + b, 0) : -1;
      ok(`${label}: a set’s page says where its value is: its ${n} priced cards in price bands, and what each rarity typically sells for`, n >= 100 && bandSum === n
        && /sell for under US\$1/.test(wt) && await sp.locator('.rart tbody tr').count() >= 6 && /Special Illustration Rare/.test(await sp.textContent('.rart')));
      if (priced) await sp.click('[data-band="me02:4"]').catch(() => {});
      const big = priced ? await sp.$$eval('.worth .mv button', l => l.map(b => +((b.textContent.match(/US\$([\d,]+\.\d\d)/) || [])[1] || '0').replace(/,/g, ''))) : [];
      ok(`${label}: and the cards worth looking out for in a band she picks (${big.length} at US$100 and up)`, big.length >= 1 && big.every(v => v >= 100));
      await sp.waitForSelector('details.shops > summary', { timeout: 60000 });
      if (!await sp.locator('details.shops[open]').count()) await sp.click('details.shops > summary');
      await shows(sp, '.shops .srow', `${label}-shops`);
      ok(`${label}: folded, the shops said what a pack sells for`, /a booster pack sells for about US\$\d/.test(await sp.textContent('details.shops > summary')));
      ok(`${label}: “more: blisters, tins…” has an arrow, as the other folds do`, await sp.$eval('details.more > summary', s => getComputedStyle(s, '::before').content).catch(() => '') === '"▸"');
      const st = (await sp.textContent('.shops')).replace(/\s+/g, ' ');
      ok(`${label}: and what its packs and boxes go for: a pack ${usd(go(654144))}, a box ${usd(go(654137))} for 36 packs (${usd(go(654137) / 36)} a pack)`,
        st.includes(usd(go(654144))) && st.includes(`36 booster packs · ${usd(go(654137) / 36)} a pack`) && st.includes(usd(go(654160))) && /6 booster packs/.test(st)
        && /up|down|about the same/.test(st) && await sp.locator('.shops .spark').count() >= 4 && /Of its packs, bundles and boxes, the cheapest packs right now are in the/.test(st));
      await sp.click('.shops a.srow[href="#shop-654137"]');
      ok(`${label}: and each opens its own page`, (await sp.evaluate(() => location.hash)) === '#shop-654137' && await shows(sp, '#shPrice', `${label}-box`) && /36 booster packs inside/.test(await sp.textContent('main')));
      if (label === 'phone') { await sp.goBack(); await shows(sp, '.shops .srow', `${label}-shops2`); ok(`${label}: a set’s page with them still fits the screen (${await wide()}px)`, await wide() <= 1); }
      // a count of packs that can’t be believed isn’t shown, nor a price a pack from it: TCGplayer’s words were once read
      // “2 plastic condition markers • 16 booster packs” as 2, and a bundle of 4 Mini Tins as one tin’s 2
      await sp.goto(base + '#shop-662302'); await shows(sp, '#shPrice', `${label}-tins`);
      const tins = (await sp.textContent('main')).replace(/\s+/g, ' ');
      ok(`${label}: a count of packs below what the name says (4 Mini Tins), below what an Ultra-Premium Collection or a Build & Battle Stadium holds, or one pack in a tin, isn’t shown, nor a price a pack`,
        !/\b[1-3] booster packs? inside/.test(tins) && !/A pack inside costs/.test(tins) && await sp.evaluate(() => packsIn('151 Ultra-Premium Collection', 2) === null
          && packsIn("Sam's Club 151 (4 Mini Tins + 4 Promo Cards Bundle)", 2) === null && packsIn('30th Celebration 2-Pack Blister', 1) === null && packsIn('V Powers Tin [Pikachu V]', 1) === null
          && packsIn('Lost Origin Build & Battle Stadium', 4) === null && packsIn('Phantasmal Flames Elite Trainer Box', 9) === 9 && packsIn('Base Set 2 Booster Pack', 1) === 1 && packsIn('Stellar Crown Premium Checklane Blister [Roaring Moon]', 1) === 1));
      // a collection TCGplayer files with a set it isn’t from (the Charizard Ultra-Premium Collection, with Lost Origin)
      await sp.goto(base + '#shop-282401'); await shows(sp, '#shPrice', `${label}-upc`);
      const upc = (await sp.textContent('main')).replace(/\s+/g, ' ');
      ok(`${label}: a collection filed with a set it isn’t from doesn’t take the set’s day, and its first saved price goes by its month (${(upc.match(/In \w+ 20\d\d it was [A-Z]{2}\$[\d.,]*\d/) || [''])[0]})`,
        /TCGplayer lists it with Lost Origin/.test(upc) && !/came out/.test(upc) && /In February 2024 it was [A-Z]{2}\$[\d.,]+/.test(upc));
      // names as the page shows them
      await sp.goto(base + '#shop'); await shows(sp, '#shQ', `${label}-names`); await sp.fill('#shQ', 'pokemon center etb');
      const pcs = await sp.$$eval('.slist .srow b', l => l.map(b => b.textContent));
      ok(`${label}: product names are shown tidily, “Pokémon” with its é and the page’s own apostrophe (${pcs.slice(0, 2).join(' / ')})`, pcs.some(t => /Pokémon Center Elite Trainer Box/.test(t)) && pcs.every(t => !/Pokemon|'/.test(t)));
      await sp.goto(base + '#sets'); await sp.waitForSelector('#anySet option[value="swsh11"]', { state: 'attached', timeout: 60000 }).catch(() => {});
      const picks = await sp.$$eval('#anySet option', l => l.map(o => o.textContent));
      ok(`${label}: the sets to choose from don’t say a year twice, and a Trainer Kit has its capitals (${picks.filter(t => /McDonald’s Collection 202|Trainer Kit/.test(t)).slice(0, 2).join(' / ')})`,
        picks.length > 100 && picks.includes('McDonald’s Collection 2024') && !picks.some(t => /\b(\d{4})\b.*\(\1\)/.test(t) || /trainer Kit/.test(t)));
      ok(`${label}: no script errors in the shops ${serrs.join(' | ')}`, serrs.length === 0);
      await sctx.close();
    }

    /* ---- a Japanese card: found in the Japanese card library, in its real set ---- */
    {
      const jctx = await browser.newContext(opts);
      // as her phone holds it: read from a photo before the page knew Japanese cards, so added as printed in a set "M2"
      // that the web lookup then took for an English set
      const JX = { v: 1, hist: [], cur: { code: 'USD', rate: 1.37 }, wish: {}, cards: {
        'x-m2-80-84-': { q: 1, v: '', at: 5, c: { id: 'x-m2-80-84-', name: 'ジュゴン', no: '84', rarity: 'Illustration Rare', types: ['Water'], sup: 'Pokémon', sub: [], artist: '', img: '', big: '', p: {}, x: true,
          set: { id: 'x-m2-80', name: 'Set M2', series: 'Not in the card library yet', pt: 80, t: 80, date: '', sym: '', code: 'M2' },
          g: { name: 'ジュゴン', number: '084/080', set_code: 'M2', finish: 'holo', symbol: 'gold_star', symBy: 'photo', type: 'Water', typeBy: 'photo' } } } },
        info: { 'x-m2-80': { at: '2026-12-09', found: true, name: 'Mega Evolution—Phantasmal Flames', released: '2025-11', about: 'A stand-in.', highlights: [], total: 0, cards: [], sources: [] } } };
      await jctx.addInitScript(o => { if (!localStorage.getItem('cardbinder.v1')) localStorage.setItem('cardbinder.v1', o); }, JSON.stringify(JX));
      const jp = await jctx.newPage();
      const jerrs = []; jp.on('pageerror', e => jerrs.push(e.message)); jp.on('console', m => m.type() === 'error' && !/Failed to load resource|blocked by CORS policy/.test(m.text()) && jerrs.push(m.text()));
      await jp.goto(base + '#binder');
      const moved = await jp.waitForFunction(() => { const c = JSON.parse(localStorage.getItem('cardbinder.v1')).cards; return !c['x-m2-80-84-'] && !!c['ja-M2-084']; }, null, { timeout: 90000 }).then(() => true, () => false);
      const jc = moved ? await jp.evaluate(() => JSON.parse(localStorage.getItem('cardbinder.v1')).cards['ja-M2-084']) : { q: 0, c: { set: {} } };
      ok(`${label}: her Japanese card added as printed is found in the Japanese card library when the page opens`, moved && jc.q === 1 && jc.c.name === 'ジュゴン'
        && jc.c.set.id === 'ja-M2' && jc.c.set.name === 'インフェルノX' && jc.c.set.code === 'M2' && jc.c.set.pt === 80 && jc.c.set.date === '2025-09-26');
      ok(`${label}: with its rarity, its Pokémon's English name and a Cardmarket price (${jc.c.rarity}, ${jc.c.en}, €${jc.c.cm})`, jc.c.rarity === 'Illustration Rare' && jc.c.en === 'Dewgong' && jc.c.cm > 0 && jc.v === 'holofoil');
      const jt = await jp.waitForSelector('.toast >> text=/filed in/', { timeout: 20000 }).then(e => e.textContent(), () => '');
      ok(`${label}: a message says where it went (${jt})`, /^ジュゴン · Dewgong is from a Japanese set the card library has: it’s now filed in インフェルノX \(Japanese\)/.test(jt));
      await jp.waitForSelector('.leaf .sec');
      const jsec = (await jp.textContent('.leaf .sec')).replace(/\s+/g, ' ').trim();
      ok(`${label}: the binder files it under its real set, named as a Japanese set (${jsec})`, /^インフェルノX \(Japanese\) ?1 of 80$/.test(jsec));
      // the Japanese library has no picture of it and prices it in euros only; TCGplayer's list has both
      await jp.waitForFunction(() => { const o = JSON.parse(localStorage.getItem('cardbinder.v1')).cards['ja-M2-084']; return o && o.c.tp === 655863; }, null, { timeout: 60000 }).catch(() => {});
      const jt2 = await jp.evaluate(() => JSON.parse(localStorage.getItem('cardbinder.v1')).cards['ja-M2-084']);
      ok(`${label}: it takes TCGplayer’s picture and its US-dollar market price (${jt2.v} $${(jt2.c.p[jt2.v] || {}).m})`, jt2.c.img === 'https://tcgplayer-cdn.tcgplayer.com/product/655863_400w.jpg' && jt2.v === 'holofoil' && (jt2.c.p.holofoil.m ?? jt2.c.p.holofoil.mid ?? jt2.c.p.holofoil.lo) > 0 && jt2.c.via === 'tcgcsv.com');
      await jp.click('.pocket[data-card="ja-M2-084"]'); await jp.waitForSelector('#mTitle'); await jp.waitForFunction(() => { const i = document.querySelector('.sheet img.big'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 20000 }).catch(() => {});
      const shape = await jp.evaluate(() => { const R = s => document.querySelector(s).getBoundingClientRect(), b = R('.sheet img.big'), t = R('#mTitle');
        const meet = (x, y) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1;
        return { ratio: b.height / b.width, clear: !meet(t, b), w: document.querySelector('.sheet img.big').naturalWidth }; });
      ok(`${label}: the card view shows the picture, card-shaped, clear of the title (${shape.ratio.toFixed(2)}, ${shape.w}px wide)`, Math.abs(shape.ratio - 88 / 63) < 0.05 && shape.clear && shape.w > 300);
      const jsh = (await jp.textContent('.sheet')).replace(/\s+/g, ' ');
      ok(`${label}: its card view says it is printed in Japanese, names the Pokémon in English, and where its picture and price are from`, /Printed in ?Japanese · the Pokémon is Dewgong/.test(jsh)
        && /Picture ?TCGplayer’s, from its list/.test(jsh) && /TCGplayer’s going rate on \d{1,2} [A-Z][a-z]+ \d{4}/.test(jsh) && !/via tcgcsv|An estimate from Cardmarket/.test(jsh)
        && /Secret rare/.test(jsh) && /Set ?インフェルノX \(Japanese\) \(2025\)/.test(jsh));
      ok(`${label}: and says the letters a Japanese card prints for its rarity, not an English symbol, and its number as printed (${(jsh.match(/Ultra rare: .{0,110}/) || [''])[0]})`,
        /Japanese cards print the rarity as letters after the number, not as a symbol: this one says AR\./.test(jsh) && !/gold star|★/.test(jsh) && /Number ?084\/080 ?Artist/.test(jsh));
      await jp.screenshot({ path: `${out}/${label}-japanese-card.png` });
      await closeCard(jp);
      await jp.reload(); await jp.goto(base + '#sets'); await jp.waitForSelector('.setcard');
      const jsets = (await jp.textContent('.setlist')).replace(/\s+/g, ' ');
      ok(`${label}: the Sets tab lists it as a Japanese set, and the old guess at its set is gone (${jsets})`, /インフェルノX \(Japanese\) ?Japanese set M2 · September 2025 ?1 card · 0 of 80, plus 1 secret/.test(jsets) && await jp.locator('.setcard .sx i').count() === 1 /* her secret card, a gold mark past the bar's end */
        && await jp.evaluate(() => { const d = JSON.parse(localStorage.getItem('cardbinder.v1')); return !d.info['x-m2-80'] && Object.keys(d.cards).join() === 'ja-M2-084'; }));
      await jp.goto(base + '#set-ja-M2'); await jp.waitForSelector('.grid .tile', { timeout: 90000 });
      await jp.waitForFunction(() => !/Counting the rarities/.test(document.querySelector('main').textContent), null, { timeout: 120000 }).catch(() => {});
      const jst = (await jp.textContent('main')).replace(/\s+/g, ' '), jn = +((jst.match(/· (\d+) cards \(80 numbered/) || [])[1] || 0);
      ok(`${label}: its set page is the whole Japanese set, every card counted by rarity (${jn} cards)`, jn >= 116 && await jp.locator('.grid > .tile').count() === jn
        && /A Japanese set · code M2 · came out in Japan 26 September 2025/.test(jst) && /Illustration Rare ?\d+ cards/.test(jst) && /look for the letters M2/.test(jst));
      ok(`${label}: and shows what she has of it, and its most valuable cards at TCGplayer’s prices`, /I have ?0 of 80/.test(jst) && /plus 1 secret/.test(jst) && /Its most valuable cards right now ?\(TCGplayer market price\)/.test(jst));
      const jpics = await jp.$$eval('.grid > .tile img', l => l.filter(i => /^https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/\d+_400w\.jpg$/.test(i.getAttribute('src'))).length);
      ok(`${label}: every card in the set has TCGplayer’s picture (${jpics} of ${jn})`, jpics === jn && await jp.locator('.about .mv button img[src*="tcgplayer-cdn"]').count() === 3);
      await jp.screenshot({ path: `${out}/${label}-japanese-set.png` });
      if (label === 'desktop') {
        const m = await jp.evaluate(async () => { const r = async g => { const x = await cardBinder.matchGuess(g); return [x.status, x.card && x.card.id, x.options.map(o => o.id).join()]; };
          return { read: await r({ name: 'ジュゴン', language: 'japanese', number: '084/080', set_code: 'M2' }), reg: await r({ name: 'ジュゴン', language: 'japanese', number: '084/080', set_code: 'J M2' }),
            named: await r({ name: 'ジュゴン', number: '022/080', set_code: '' }), other: await r({ name: 'ピカチュウ', language: 'japanese', number: '084/080', set_code: 'M2' }),
            unknown: await r({ name: 'ピカチュウ', language: 'japanese', number: '001/050', set_code: 'ZZ9' }), foreign: await r({ name: 'ジュゴン', language: 'other', number: '084/080', set_code: 'M2' }), english: await r({ name: 'Chandelure', language: 'english', number: '038/167', set_code: 'TWM' }) }; });
        ok(`${label}: a Japanese card read from a photo is found by its set code and number, even with the regulation letter read with the code (${m.read} / ${m.reg})`, m.read[0] === 'found' && m.read[1] === 'ja-M2-084' && m.reg[1] === 'ja-M2-084');
        ok(`${label}: with no code printed, by its name and number (${m.named})`, m.named[0] === 'found' && m.named[1] === 'ja-M2-022');
        ok(`${label}: a name that doesn't match is only offered, an unknown code is a set the library doesn't have yet, a card the reader says is in another language isn't looked for in Japanese, and English cards are matched as before (${m.other} / ${m.unknown} / ${m.foreign} / ${m.english})`,
          m.other[0] === 'choose' && m.other[2] === 'ja-M2-084' && m.unknown[0] === 'missing' && m.foreign[1] !== 'ja-M2-084' && m.english[0] === 'found' && m.english[1] === 'sv06-038');
      }
      ok(`${label}: no script errors with a Japanese card ${jerrs.join(' | ')}`, jerrs.length === 0);
      await jctx.close();
    }

    /* ---- a redraw nobody asked for never takes what she is typing or the button she is pressing. The set list arriving
       redrew the Add page at once: a photo-reader key half typed was wiped, and "Save key" lost about one press in two.
       Here the set list is held back until the key is typed and the button is held down, then let through. ---- */
    {
      const rctx = await browser.newContext(opts); let letGo; const held = new Promise(r => { letGo = r; }); let setsDone = null;
      await rctx.route('**/api.tcgdex.net/**', async route => {
        if (/\{ sets \{/.test(route.request().postData() || '')) { await held; setsDone = Date.now(); } route.continue(); });
      const rp = await rctx.newPage(); await rp.goto(base + '#add');
      await rp.click('summary:has-text("Set up the photo reader")');
      await rp.fill('#pkey', 'sk-ant-test-0123456789abcdef');
      const sv = rp.locator('#pkForm button[type=submit]'); await sv.scrollIntoViewIfNeeded(); const bx = await sv.boundingBox();
      await rp.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await rp.mouse.down();
      letGo(); await rp.waitForFunction(() => { try { return !!JSON.parse(localStorage.getItem('cardbinder.sets3') || 'null'); } catch (e) { return false; } }, null, { timeout: 60000 });
      await rp.waitForTimeout(900); // the page would redraw now, if it were going to
      const kept = await rp.$eval('#pkey', i => i.value).catch(() => '');
      await rp.mouse.up(); await rp.waitForTimeout(300);
      ok(`${label}: the set list arriving while the key is typed and "Save key" is held down keeps both (${kept ? 'typed key kept' : 'typed key wiped'}, ${setsDone ? 'set list came' : 'set list never came'})`,
        !!setsDone && kept === 'sk-ant-test-0123456789abcdef' && await rp.evaluate(() => localStorage.getItem('cardbinder.photokey') === 'sk-ant-test-0123456789abcdef') && await rp.locator('label[for=snap]').isVisible());
      await rctx.close();
    }

    /* ---- add by photo. Claude itself is NOT called here: api.anthropic.com is answered by a stand-in below, so these
       checks prove the request the page sends and what it does with an answer, not how well the real model reads. ---- */
    const pctx = await browser.newContext(opts);
    // a set too new for TCGplayer's list too (as McDonald's 2026 was for its first weeks): the list isn't served here, so
    // these checks go on proving what happens to a card nobody has a picture or price of
    await pctx.route('**/tcgp/**', route => route.fulfill({ status: 404, body: '' }));
    let mode = 'ok'; const sent = [], setReqs = [];
    const PAGE = { title: 'A page the stand-in search returned', url: 'https://example.org/set-page' };
    const READING = { note: 'The bottom row has some glare.', cards: [
      { name: 'Chandelure', number: '038/167', set_code: 'TWM', finish: 'reverse_holo', where: 'top left', confidence: 'high' },
      { name: 'Pikachu', number: '58/102', set_code: '', finish: 'normal', where: 'top middle', confidence: 'medium' },
      { name: 'Pikachu', number: '', set_code: '', finish: 'unsure', where: 'bottom right', confidence: 'low' },
      { name: '', number: '', set_code: '', finish: 'unsure', where: 'bottom left', confidence: 'low' },
      // two cards from a real photo: a 2026 McDonald's Eevee from a set the card library doesn't have (POP Series 3 has an
      // Eevee 13/17, which must not stand in for it), and a Lost Origin Rhydon that it does have
      { name: 'Eevee', number: '013/015', set_code: 'M26', rarity_symbol: 'none', type: 'Colorless', finish: 'holo', where: 'middle left', confidence: 'high' },
      { name: 'Rhydon', number: '090/196', set_code: 'LOR', finish: 'normal', where: 'middle', confidence: 'high' }] };
    // where each card is in the test photo as it is sent: the nine cards are drawn upright on a photo stored sideways, so in
    // the photo turned upright each card lies on its side, its top to the right. The third reading gets a box no card can have.
    const SLOT = [0, 1, -1, 3, 4, 5];
    const boxOf = (n, w) => { const i = SLOT[n]; if (i < 0) return { box: { left: 0, top: 0, right: 0, bottom: 0 }, top: 'up' };
      const k = w / 3024, x0 = 200 + (i % 3) * 1300, y0 = 150 + Math.floor(i / 3) * 950;
      return { box: { left: Math.round((3024 - y0 - 840) * k), top: Math.round(x0 * k), right: Math.round((3024 - y0) * k), bottom: Math.round((x0 + 600) * k) }, top: 'right' }; };
    await pctx.route('https://api.anthropic.com/**', async route => {
      const rq = route.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
      if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const body = rq.postDataJSON();
      if (body && Array.isArray(body.tools) && body.tools.some(t => t.name === 'set_facts')) {
        setReqs.push(body);
        const ans = (content, stop, container) => route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({
          id: 'msg_set', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 9000, output_tokens: 400 }, ...(container ? { container } : {}) }) });
        const unknown = /M26/.test(JSON.stringify(body.messages[0].content));
        if (body.messages.length === 1) return ans([{ type: 'server_tool_use', id: 'srvtoolu_1', name: 'web_search', input: { query: 'stand-in' } },
          { type: 'web_search_tool_result', tool_use_id: 'srvtoolu_1', content: [{ type: 'web_search_result', url: PAGE.url, title: PAGE.title, encrypted_content: 'x', page_age: null }] }], 'pause_turn', { id: 'container_set_1', expires_at: '2099-01-01T00:00:00Z' });
        // the set the library has: the answer comes back written out the first time, and only on being asked again with the tool
        if (!unknown && body.messages.length === 2) return ans([{ type: 'text', text: 'Twilight Masquerade is a set from 2024.' }], 'end_turn');
        return ans([{ type: 'tool_use', id: 'toolu_1', name: 'set_facts', input: unknown
          ? { found: true, name: 'Stand-in Promo Set', released: '2026-02', about: 'A stand-in answer for the checks.', highlights: ['First stand-in highlight'], total: 15,
              cards: Array.from({ length: 15 }, (_, i) => ({ number: String(i + 1).padStart(3, '0') + '/015', name: i === 12 ? 'Eevee' : i === 7 ? 'Tyranitar' : 'Stand-in card ' + (i + 1) })),
              sources: [PAGE, { title: 'A page nobody searched', url: 'https://made-up.example/page' }] }
          : { found: true, name: 'Twilight Masquerade', released: '2024-05-24', about: 'A stand-in story of the set.', highlights: ['A stand-in highlight'], total: 0, cards: [], sources: [PAGE] } }], 'tool_use');
      }
      sent.push({ headers: await rq.allHeaders(), body, url: rq.url() });
      if (mode === '401') return route.fulfill({ status: 401, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
      const refusal = mode === 'refusal';
      const [sw] = jpegSize(Buffer.from(body.messages[0].content[0].source.data, 'base64'));
      const reading = { note: READING.note, cards: READING.cards.map((c, n) => ({ ...c, ...boxOf(n, sw) })) };
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({
        id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
        content: refusal ? [] : [{ type: 'text', text: JSON.stringify(reading) }],
        stop_reason: refusal ? 'refusal' : 'end_turn', stop_sequence: null, usage: { input_tokens: 4700, output_tokens: 300 } }) });
    });
    const pg = await pctx.newPage();
    const perrs = []; pg.on('pageerror', e => perrs.push(e.message)); pg.on('console', m => m.type() === 'error' && !/Failed to load resource|blocked by CORS policy/.test(m.text()) && perrs.push(m.text()));
    await pg.goto(base + '#add');
    ok(`${label}: photo reader asks a grown-up to set it up first`, await pg.locator('text=A grown-up sets this up once').isVisible() && (await pg.locator('label[for=snap]').count()) === 0);
    const kd = async () => pg.$eval('.keyd > summary', s => getComputedStyle(s, '::before').content);
    const kd0 = await kd(); await pg.click('summary:has-text("Set up the photo reader")');
    ok(`${label}: “Set up the photo reader” has an arrow that turns when it opens (${kd0} ${await kd()})`, kd0 === '"▸"' && await kd() === '"▾"');
    await pg.fill('#pkey', 'hello'); await pg.click('#pkForm button[type=submit]');
    ok(`${label}: a key that isn't a key is refused`, /doesn’t look like/.test(await pg.textContent('.toast')));
    const KEY = 'sk-ant-test-0123456789abcdef';
    await pg.fill('#pkey', KEY); await pg.click('#pkForm button[type=submit]');
    ok(`${label}: once the key is saved, the camera button shows`, await pg.locator('label[for=snap]').isVisible() && await pg.locator('label[for=pick]').isVisible());
    ok(`${label}: the key is kept apart from the collection and its backups`, await pg.evaluate(() => localStorage.getItem('cardbinder.photokey') === 'sk-ant-test-0123456789abcdef' && !/sk-ant/.test(localStorage.getItem('cardbinder.v1') || '')));
    // a 12-megapixel photo of nine "cards", stored sideways as phones do, with a made-up location in its EXIF block
    const b64 = await pg.evaluate(async () => {
      const cv = document.createElement('canvas'); cv.width = 4032; cv.height = 3024; const g = cv.getContext('2d');
      g.fillStyle = '#286'; g.fillRect(0, 0, 4032, 3024);
      for (let i = 0; i < 9; i++) { const x = 200 + (i % 3) * 1300, y = 150 + Math.floor(i / 3) * 950; g.fillStyle = '#fd3'; g.fillRect(x, y, 600, 840); g.fillStyle = '#000'; g.font = '80px sans-serif'; g.fillText('Card ' + (i + 1), x + 60, y + 150); }
      const a = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.8))).arrayBuffer());
      const txt = new Uint8Array([...new TextEncoder().encode('Exif\0\0MM'), 0, 0x2A, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0, ...new TextEncoder().encode('GPS-SECRET-PLACE')]);
      const len = txt.length + 2;
      const app1 = new Uint8Array([0xFF, 0xE1, len >> 8, len & 255, ...txt]);
      const o = new Uint8Array(a.length + app1.length); o.set(a.subarray(0, 2)); o.set(app1, 2); o.set(a.subarray(2), 2 + app1.length);
      let s = ''; for (const x of o) s += String.fromCharCode(x); return btoa(s);
    });
    const photo = { name: 'cards.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
    ok(`${label}: (the test photo carries a location)`, photo.buffer.includes('GPS-SECRET-PLACE'));
    await pg.setInputFiles('#pick', photo);
    await pg.waitForSelector('text=/6 cards found/', { timeout: 120000 });
    await pg.waitForFunction(() => !document.querySelector('.pk .spin'), null, { timeout: 120000 });
    const rq = sent[0] || { headers: {}, body: {} }; const b = rq.body || {};
    ok(`${label}: one photo, one request`, sent.length === 1 && rq.url === 'https://api.anthropic.com/v1/messages');
    ok(`${label}: request asks for the model, low effort and a fixed answer shape`, b.model === 'claude-opus-5-5' && b.output_config && b.output_config.effort === 'low' && b.output_config.format && b.output_config.format.type === 'json_schema' && b.output_config.format.schema.properties.cards);
    ok(`${label}: request turns on the refusal fallback`, b.fallbacks === 'default' && /server-side-fallback-2026-07-01/.test(rq.headers['anthropic-beta'] || ''));
    ok(`${label}: request carries the key and the browser header`, (rq.headers['x-api-key'] === KEY || rq.headers['authorization'] === 'Bearer ' + KEY) && rq.headers['anthropic-dangerous-direct-browser-access'] === 'true');
    const img = Buffer.from(((((b.messages || [])[0] || {}).content || [])[0] || {}).source?.data || '', 'base64');
    const [w, h] = jpegSize(img);
    ok(`${label}: photo sent at the size Claude reads (${w}×${h})`, Math.max(w, h) > 1500 && Math.max(w, h) <= 2576 && Math.ceil(w / 28) * Math.ceil(h / 28) <= 4784);
    ok(`${label}: a photo stored sideways is sent upright`, h > w);
    ok(`${label}: the reader is told a card shiny all over is a holo`, /shiny all over/.test(b.system || ''));
    ok(`${label}: the location and other camera data are not sent`, img.length > 1000 && img[0] === 0xFF && img[1] === 0xD8 && !img.includes('GPS-SECRET-PLACE') && !img.includes('Exif'));
    ok(`${label}: Chandelure 038/167 TWM is found, as a reverse holo`, await pg.locator('.pk.on [data-card="sv06-038"]').count() === 1 && await pg.$eval('.pk:has([data-card="sv06-038"]) select', s => s.value) === 'reverseHolofoil');
    ok(`${label}: Pikachu 58/102 is found in Base`, await pg.locator('.pk.on [data-card="base1-58"]').count() === 1);
    ok(`${label}: a card read only by name offers choices`, await pg.locator('text=/Couldn’t read the number. Which Pikachu is it/').isVisible() && await pg.locator('[data-phs="Pikachu"]').isVisible() && await pg.locator('[data-pho]').count() >= 2);
    ok(`${label}: an unreadable card says so`, await pg.locator('text=Couldn’t find this card.').isVisible());
    ok(`${label}: Rhydon 090/196 LOR is found in Lost Origin`, await pg.locator('.pk.on [data-card="swsh11-090"]').count() === 1);
    ok(`${label}: Eevee 013/015 M26 is not mistaken for another set's Eevee`, (await pg.locator('.pk [data-card^="pop"], .pk [data-card^="20"]').count()) === 0);
    const rev = await pg.textContent('.review');
    ok(`${label}: it is ticked to add as printed, and the list says why once`, await pg.locator('.pk.on [data-card="x-m26-15-13-eevee"]').count() === 1 && /1 card here is from set M26, which the card library doesn’t have yet\. It’s added as printed, without a price, and its picture is from your photo/.test(rev.replace(/\s+/g, ' ')));
    if (!/1 card here is from set M26/.test(rev)) console.log('     review list:', rev.replace(/\s+/g, ' ').slice(0, 900));
    ok(`${label}: retake advice is shown`, await pg.locator('text=/some glare/').isVisible());
    ok(`${label}: one button adds the cards it is sure of`, /^Add 4 cards to my binder$/.test((await pg.textContent('#phAdd')).trim()));
    // a picture for every card the library has no picture of, cut from her photo where Claude marked it
    const rs = ((((b.output_config || {}).format || {}).schema || { properties: { cards: { items: { required: [] } } } }).properties.cards.items);
    ok(`${label}: the reader is told the photo's size and asked where each card is and which way it faces`,
      ((((b.messages || [])[0] || {}).content || [])[1] || {}).text === `Read the cards in this photo. It is ${w} × ${h} pixels.` && ['box', 'top'].every(k => rs.required.includes(k)));
    const EVR = '.pk:has([data-card="x-m26-15-13-eevee"])';
    const cutSrc = await pg.getAttribute(`${EVR} .pkimg img`, 'src');
    const look = src => pg.evaluate(src => new Promise(r => { const i = new Image(); i.onerror = () => r(null); i.onload = () => {
      const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, at = (x, y) => { const k = (y * c.width + x) * 4; return [d[k], d[k + 1], d[k + 2]]; };
      const card = ([R, G, B]) => R > 200 && G > 170 && B < 120;
      let top = 0, low = 0, left = 0, right = 0;
      for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) { const [R, G, B] = at(x, y); if (R + G + B < 200) { if (y < c.height / 4) top++; if (y > c.height / 2) low++; if (x < c.width / 2) left++; else right++; } }
      r({ w: c.width, h: c.height, mid: card(at(c.width >> 1, c.height >> 1)), corners: [at(8, 8), at(c.width - 9, 8), at(8, c.height - 9), at(c.width - 9, c.height - 9)].every(card), top, low, left, right }); }; i.src = src; }), src);
    const px = cutSrc ? await look(cutSrc) : null;
    ok(`${label}: Eevee, which the library has no picture of, gets its picture cut from the photo: the whole card, stood upright (${JSON.stringify(px)})`,
      /^data:image\/jpeg/.test(cutSrc || '') && !!px && px.w === 360 && px.h === 503 && px.mid && px.corners && px.top > 20 && px.low === 0 && px.left > px.right);
    ok(`${label}: the list says where its picture comes from, and offers to fix it or go without`, /Its picture is cut from this photo/.test(await pg.textContent(EVR))
      && await pg.locator(`${EVR} [data-phfix]`).count() === 1 && await pg.locator(`${EVR} [data-phnocut]`).count() === 1);
    ok(`${label}: a card the library has a picture of keeps the library's`, /assets\.tcgdex\.net/.test(await pg.getAttribute('.pk:has([data-card="swsh11-090"]) .pkimg img', 'src') || '')
      && await pg.locator('.pk:has([data-card="swsh11-090"]) [data-phfix]').count() === 0);
    await pg.screenshot({ path: `${out}/${label}-photo.png`, fullPage: true });
    await pg.locator('[data-pho]').first().click();
    ok(`${label}: picking a choice adds it to the list`, /^Add 5 cards to my binder$/.test((await pg.textContent('#phAdd')).trim()));
    await pg.click('#phAdd');
    ok(`${label}: all added at once, Eevee with its picture`, (await pg.textContent('#nCards')) === '5' && /Added 5 cards to your binder, 1 with a picture from your photo/.test(await pg.textContent('.toast'))
      && await pg.evaluate(u => JSON.parse(localStorage.getItem('cardbinder.pics') || '{}')['x-m26-15-13-eevee'] === u, cutSrc));
    ok(`${label}: added with the version read from the photo`, await pg.evaluate(() => JSON.parse(localStorage.getItem('cardbinder.v1')).cards['sv06-038'].v === 'reverseHolofoil'));
    ok(`${label}: the photo itself is not kept on the device, only Eevee's card-sized cut`, await pg.evaluate(() => { let n = 0, jpeg = false;
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), v = localStorage.getItem(k) || ''; if (k !== 'cardbinder.pics') { n += v.length; jpeg = jpeg || /\/9j\//.test(v); } }
      const p = JSON.parse(localStorage.getItem('cardbinder.pics') || '{}'); return n < 60000 && !jpeg && JSON.stringify(Object.keys(p)) === '["x-m26-15-13-eevee"]' && p['x-m26-15-13-eevee'].length < 120000; }));
    await pg.click('.toast .undo');
    ok(`${label}: Undo takes the whole photo's cards back out`, (await pg.textContent('#nCards')) === '0');
    // the same photo again, kept this time
    await pg.setInputFiles('#pick', photo);
    await pg.waitForSelector('text=/6 cards found/', { timeout: 120000 });
    await pg.waitForFunction(() => !document.querySelector('.pk .spin'), null, { timeout: 120000 });
    await pg.click('#phAdd');
    ok(`${label}: kept: four cards`, (await pg.textContent('#nCards')) === '4');
    const ub = await pg.$eval('.toast .undo', e => [e.offsetWidth, e.scrollWidth, e.getBoundingClientRect().right <= innerWidth]);
    ok(`${label}: the Undo button is whole (${ub})`, ub[0] >= ub[1] && ub[2]);
    // her cards from before pictures were cut have none: a new photo of one gives it its picture straight away
    await pg.evaluate(() => { const p = JSON.parse(localStorage.getItem('cardbinder.pics') || '{}'); delete p['x-m26-15-13-eevee']; localStorage.setItem('cardbinder.pics', JSON.stringify(p)); });
    await pg.reload(); await pg.waitForSelector('label[for=pick]');
    await pg.setInputFiles('#pick', photo);
    await pg.waitForSelector('text=/6 cards found/', { timeout: 120000 });
    await pg.waitForFunction(() => !document.querySelector('.pk .spin'), null, { timeout: 120000 });
    ok(`${label}: cards already in the binder say so, in case it's the same card again`, (await pg.locator('.pk .have').count()) === 4 && /Already in your binder/.test(await pg.textContent('.pk:has([data-card="sv06-038"])')));
    const pnow = () => pg.evaluate(() => JSON.parse(localStorage.getItem('cardbinder.pics') || '{}')['x-m26-15-13-eevee'] || '');
    const p1 = await pnow();
    ok(`${label}: a card already in her binder without a picture gets it from the new photo straight away`, /Its picture is added to your binder, cut from this photo/.test(await pg.textContent(EVR)) && /^data:image\/jpeg/.test(p1));
    await pg.click(`${EVR} [data-phfix]`); await pg.waitForSelector('.crop #cropC');
    ok(`${label}: Fix picture opens the picture cutter framed on the card`, await pg.evaluate(() => {
      const C = document.querySelector('#cropC'), F = document.querySelector('#cropF'), V = document.querySelector('#cropV'), g = C.getContext('2d'), d = C.width / V.clientWidth;
      const at = (x, y) => [...g.getImageData(Math.round(x * d), Math.round(y * d), 1, 1).data], card = ([R, G, B]) => R > 200 && G > 170 && B < 120;
      const l = F.offsetLeft, t = F.offsetTop, w = F.offsetWidth, h = F.offsetHeight;
      return [at(l + w / 2, t + h / 2), at(l + 8, t + 8), at(l + w - 8, t + 8), at(l + 8, t + h - 8), at(l + w - 8, t + h - 8)].every(card); }));
    await pg.screenshot({ path: `${out}/${label}-fixcut.png` });
    await pg.click('#cropIn'); await pg.click('#cropOk'); await pg.waitForSelector('.crop', { state: 'detached' });
    const p2 = await pnow();
    ok(`${label}: and the fixed picture is the one kept`, /^data:image\/jpeg/.test(p2) && p2 !== p1 && /Picture changed/.test(await pg.textContent('.toast')) && (await pg.getAttribute(`${EVR} .pkimg img`, 'src')) === p2);
    await pg.click(`${EVR} [data-phnocut]`);
    ok(`${label}: No picture takes it off again`, !(await pnow()) && /No picture\./.test(await pg.textContent(EVR)) && await pg.locator(`${EVR} [data-phcut]`).count() === 1);
    await pg.click('#phClear');
    await toPocket(pg, base, '.pocket .alt.xc');
    ok(`${label}: a card added as printed has a placeholder in the binder`, /Eevee\s*13\/15\s*M26/.test(await pg.textContent('.pocket .alt.xc')));
    const rsc = (((((sent[0] || {}).body || {}).output_config || {}).format || {}).schema || { properties: { cards: { items: { required: [], properties: {} } } } }).properties.cards.items;
    ok(`${label}: the reader is asked for the symbol after the number and the type`, ['rarity_symbol', 'type'].every(k => rsc.required.includes(k)) && (rsc.properties.rarity_symbol || { enum: [] }).enum.includes('none'));
    ok(`${label}: and the language the card is printed in, so a Japanese card is looked up in the Japanese library`, rsc.required.includes('language') && (rsc.properties.language || { enum: [] }).enum.includes('japanese')
      && /Japanese cards print letters there instead: C is "circle"/.test(((sent[0] || {}).body || {}).system || ''));
    ok(`${label}: and a card added as printed is sorted by them: no symbol is a promo, and its type`, await pg.evaluate(() => { const c = JSON.parse(localStorage.getItem('cardbinder.v1')).cards['x-m26-15-13-eevee'].c;
      return c.rarity === 'No rarity symbol' && c.types[0] === 'Colorless' && c.sup === 'Pokémon' && c.g.symBy === 'photo'; }));
    await pg.goto(base + '#set-x-m26-15');
    ok(`${label}: its set page says the library doesn't have the set yet`, /doesn’t have this set yet/.test(await pg.textContent('#main')) && (await pg.locator('.grid > .tile').count()) === 1);
    await pg.waitForSelector('.about .web .src', { timeout: 60000 });
    const q0 = setReqs[0] || { tools: [], messages: [{}] }, q1 = setReqs[1] || { messages: [] };
    ok(`${label}: a set the library doesn't have is looked up on the web by itself (${setReqs.length} requests)`, setReqs.length === 2 && q0.model === 'claude-opus-5-5'
      && q0.tools.some(t => t.type === 'web_search_20260318' && t.max_uses === 5) && q0.tools.some(t => t.name === 'set_facts' && t.strict === true)
      && /set code: M26/.test(q0.messages[0].content) && /Eevee 013\/015/.test(q0.messages[0].content));
    ok(`${label}: a paused search is sent back as it was, and carries on in the same workspace`, q1.messages.length === 2 && q1.messages[1].role === 'assistant' && q1.messages[1].content.some(b => b.type === 'server_tool_use')
      && q1.container === 'container_set_1' && !q0.container);
    const xm = await pg.textContent('#main');
    ok(`${label}: its page shows what was found, with the set's real name`, /Stand-in Promo Set/.test(await pg.textContent('h2')) && /A stand-in answer for the checks/.test(xm) && /Came out: February 2026/.test(xm) && /Found on the web by Claude, an AI/.test(xm));
    ok(`${label}: only pages that came back from the search are shown as sources`, await pg.locator('.about .src a[href="https://example.org/set-page"]').count() === 1 && await pg.locator('.about a[href*="made-up.example"]').count() === 0);
    ok(`${label}: and every card in it, with the ones she has ticked`, await pg.locator('.ck li').count() === 15 && await pg.locator('.ck li.on').count() === 1 && /✓ have it/.test(await pg.textContent('.ck li.on')));
    // her own picture for a card the library has no picture of: pick a photo, fit the frame, keep it
    const EV = 'x-m26-15-13-eevee';
    await toPocket(pg, base, `.pocket[data-card="${EV}"]`);
    await pg.click(`.pocket[data-card="${EV}"]`);
    await pg.waitForSelector('label[for=myPic]');
    ok(`${label}: a card with no picture offers to add one`, /Add a picture/.test(await pg.textContent('label[for=myPic]')) && /no picture of this card yet/.test(await pg.textContent('.sheet')));
    await pg.setInputFiles('#myPic', photo);
    await pg.waitForSelector('.crop #cropC');
    const cropShot = () => pg.evaluate(() => document.querySelector('#cropC').toDataURL());
    const z0 = +(await pg.inputValue('#cropZ')); const s0 = await cropShot();
    await pg.click('#cropIn'); await pg.click('#cropIn');
    const z1 = +(await pg.inputValue('#cropZ')); const s1 = await cropShot();
    const vb = await pg.locator('#cropV').boundingBox();
    await pg.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2); await pg.mouse.down();
    await pg.mouse.move(vb.x + vb.width / 2 + 60, vb.y + vb.height / 2 + 40, { steps: 6 }); await pg.mouse.up();
    const s2 = await cropShot();
    ok(`${label}: the frame zooms in (${z0} → ${z1}) and the photo moves under it`, z1 > z0 && s1 !== s0 && s2 !== s1);
    const cw = await pg.evaluate(() => { const b = document.querySelector('.cropbox').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth + 1 && b.top >= 0; });
    ok(`${label}: the picture cutter fits the screen`, cw);
    await pg.screenshot({ path: `${out}/${label}-crop.png` });
    await pg.click('#cropOk');
    await pg.waitForSelector('.crop', { state: 'detached' });
    const mineNow = await pg.evaluate(id => { const u = JSON.parse(localStorage.getItem('cardbinder.pics') || '{}')[id]; if (!u) return null;
      return new Promise(r => { const i = new Image(); i.onload = () => r({ w: i.naturalWidth, h: i.naturalHeight, kb: Math.round(u.length / 1024) }); i.onerror = () => r(null); i.src = u; }); }, EV);
    ok(`${label}: the picture is kept on the device, card-shaped (${mineNow && `${mineNow.w}×${mineNow.h}, ${mineNow.kb} KB`})`, !!mineNow && mineNow.w === 360 && mineNow.h === 503 && mineNow.kb < 200);
    ok(`${label}: the card view and the binder show it, and say whose it is`, /^data:image\/jpeg/.test(await pg.getAttribute('.sheet img.big', 'src')) && /your own photo, kept on this device/.test(await pg.textContent('.sheet'))
      && /Change picture/.test(await pg.textContent('label[for=myPic]')) && /^data:image\/jpeg/.test(await pg.getAttribute(`.pocket[data-card="${EV}"] img`, 'src')));
    ok(`${label}: the collection itself stays small`, !/data:image/.test(await pg.evaluate(() => localStorage.getItem('cardbinder.v1'))));
    await closeCard(pg); await pg.reload(); await toPocket(pg, base, `.pocket[data-card="${EV}"]`);
    ok(`${label}: the picture is still there after the page reloads`, /^data:image\/jpeg/.test(await pg.getAttribute(`.pocket[data-card="${EV}"] img`, 'src')));
    await pg.goto(base + '#value'); await pg.waitForSelector('#export');
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('#export')]);
    const bk = await dl.path(); const bj = JSON.parse(fs.readFileSync(bk, 'utf8'));
    ok(`${label}: a backup carries the picture`, bj.pics && /^data:image\/jpeg/.test(bj.pics[EV] || '') && !!bj.cards[EV]);
    ok(`${label}: the Value page says when the last backup was (${(await pg.textContent('#bkWhen')).trim()})`, /^Last backup: \d{1,2} \w+ \d{4} · nothing added since/.test((await pg.textContent('#bkWhen')).trim())
      && Object.keys(bj.bk.q).length === Object.keys(bj.cards).length);
    await pg.goto(base + '#binder'); await pg.waitForSelector('.binder');
    ok(`${label}: and the binder stops asking for one`, await pg.locator('.bkdue').count() === 0);
    await toPocket(pg, base, `.pocket[data-card="${EV}"]`);
    await pg.click(`.pocket[data-card="${EV}"]`); await pg.waitForSelector('#picDel'); await pg.click('#picDel');
    ok(`${label}: Remove picture takes it out again`, await pg.locator('.sheet .alt.xc').count() === 1 && /Add a picture/.test(await pg.textContent('label[for=myPic]'))
      && await pg.evaluate(id => !JSON.parse(localStorage.getItem('cardbinder.pics') || '{}')[id], EV));
    const xshape = await pg.evaluate(() => { const R = s => document.querySelector(s).getBoundingClientRect(), b = R('.sheet .big'), r = R('.sheet .picrow'), t = R('#mTitle');
      const meet = (x, y) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1;
      return { ratio: b.height / b.width, clear: !meet(b, r) && !meet(t, r) && !meet(t, b) }; });
    ok(`${label}: a card without a picture keeps a card's shape in the card view, and nothing lies over it (${xshape.ratio.toFixed(2)})`, Math.abs(xshape.ratio - 88 / 63) < 0.03 && xshape.clear);
    await closeCard(pg); await pg.goto(base + '#value'); await pg.waitForSelector('#import', { state: 'attached' });
    await pg.setInputFiles('#import', bk);
    await pg.waitForSelector('.toast >> text=/Loaded a backup/');
    await toPocket(pg, base, `.pocket[data-card="${EV}"]`);
    ok(`${label}: loading the backup brings the picture back`, /^data:image\/jpeg/.test(await pg.getAttribute(`.pocket[data-card="${EV}"] img`, 'src')));
    // a card added as printed whose set the library has after all is swapped in by Refresh prices. The page is still
    // saving the prices it fetched for the cards just added, so wait until it is quiet, then plant the card and reload.
    await pg.waitForLoadState('networkidle'); await pg.waitForTimeout(1000);
    await pg.evaluate(() => { const db = JSON.parse(localStorage.getItem('cardbinder.v1')); db.cards['x-twm-167-38-chandelure'] = { q: 1, v: '', at: Date.now(), c: {
      id: 'x-twm-167-38-chandelure', name: 'Chandelure', no: '38', rarity: 'Not in the card library yet', types: [], sup: '', sub: [], artist: '', img: '', big: '', p: {}, x: true,
      set: { id: 'x-twm-167', name: 'Set TWM', series: 'Not in the card library yet', pt: 167, t: 167, date: '', sym: '', code: 'TWM' },
      g: { name: 'Chandelure', number: '038/167', set_code: 'TWM', finish: 'reverse_holo' } } }; localStorage.setItem('cardbinder.v1', JSON.stringify(db));
      const pp = JSON.parse(localStorage.getItem('cardbinder.pics') || '{}'); pp['x-twm-167-38-chandelure'] = pp['x-m26-15-13-eevee']; localStorage.setItem('cardbinder.pics', JSON.stringify(pp)); });
    await pg.reload(); await pg.goto(base + '#value'); await pg.waitForSelector('#refresh');
    ok(`${label}: (the planted card is there)`, await pg.evaluate(() => !!JSON.parse(localStorage.getItem('cardbinder.v1')).cards['x-twm-167-38-chandelure']));
    await pg.click('#refresh');
    const rt = await (await pg.waitForSelector('.toast >> text=/Prices checked|Could not/', { timeout: 120000 })).textContent();
    ok(`${label}: Check today’s prices swaps in the real card (${rt})`, /1 added as printed was found in the card library\. 1 is from sets the library doesn’t have yet$/.test(rt)
      && await pg.evaluate(() => { const c = JSON.parse(localStorage.getItem('cardbinder.v1')).cards; return !c['x-twm-167-38-chandelure'] && c['sv06-038'].q === 2 && !!c['x-m26-15-13-eevee']; }));
    ok(`${label}: her picture of a swapped card goes with it, and the library's own picture still shows`, await pg.evaluate(() => { const p = JSON.parse(localStorage.getItem('cardbinder.pics')); return !p['x-twm-167-38-chandelure'] && /^data:image/.test(p['sv06-038'] || '') && /^data:image/.test(p['x-m26-15-13-eevee'] || ''); })
      && await toPocket(pg, base, '.pocket[data-card="sv06-038"]') === 1 && /assets\.tcgdex\.net/.test(await pg.getAttribute('.pocket[data-card="sv06-038"] img', 'src') || ''));
    await pg.goto(base + '#set-x-m26-15'); await pg.waitForSelector('.ck li');
    const nb = +(await pg.textContent('#nCards'));
    await pg.click('[data-xadd="x-m26-15:7"]');
    ok(`${label}: “I have it” adds a card from the list as printed`, await pg.locator('.ck li.on').count() === 2 && +(await pg.textContent('#nCards')) === nb + 1
      && await pg.evaluate(() => !!JSON.parse(localStorage.getItem('cardbinder.v1')).cards['x-m26-15-8-tyranitar']));
    await pg.reload(); await pg.waitForSelector('.ck li');
    ok(`${label}: the set isn't looked up again once it's known`, setReqs.length === 2);
    await pg.screenshot({ path: `${out}/${label}-xset.png`, fullPage: true });
    await pg.goto(base + '#sets'); await pg.waitForSelector('.setcard');
    ok(`${label}: the Sets tab uses the name that was found`, /Stand-in Promo Set/.test(await pg.textContent('.setlist')));
    // a set the library has: its story, on request
    await pg.goto(base + '#set-sv06'); await pg.waitForSelector('[data-ask="sv06"]', { timeout: 60000 });
    await pg.click('[data-ask="sv06"]');
    await pg.waitForSelector('.about .web >> text=A stand-in story of the set', { timeout: 60000 });
    const s3 = setReqs[setReqs.length - 1];
    ok(`${label}: “Tell me more” asks about the set by name and shows the answer with its source`, setReqs.length === 5 && /"Twilight Masquerade"/.test(setReqs[2].messages[0].content) && /Leave cards empty/.test(setReqs[2].messages[0].content)
      && await pg.locator('.about .src a[href="https://example.org/set-page"]').count() === 1);
    ok(`${label}: an answer written out instead of filled in is asked for once more, with the tool`, s3.messages.length === 4 && s3.messages[2].role === 'assistant' && s3.messages[3].role === 'user'
      && /set_facts/.test(s3.messages[3].content) && s3.container === 'container_set_1');
    await pg.screenshot({ path: `${out}/${label}-about.png`, fullPage: true });
    await pg.goto(base + '#add'); await pg.waitForSelector('label[for=pick]');
    mode = '401'; await pg.setInputFiles('#pick', photo);
    ok(`${label}: a wrong key says so in plain words`, await shows(pg, 'text=/key isn’t working/', `${label}-401`));
    // the chooser she opened, then the page redrawn (as when prices come in while she picks), then her photo: it is still read
    await pg.click('#phClear'); const opened = await pg.$('#pick');
    await pg.evaluate(() => { const m = document.getElementById('main'); m.innerHTML = m.innerHTML; });
    mode = 'refusal'; await opened.setInputFiles(photo);
    ok(`${label}: a photo chosen while the page redraws is still read, and a refusal says so in plain words`, await shows(pg, 'text=/wouldn’t read this photo/', `${label}-refusal`));
    ok(`${label}: the file choosers are outside what is redrawn`, await pg.evaluate(() => ['snap', 'pick', 'import', 'myPic'].every(id => { const el = document.getElementById(id);
      return el && document.querySelectorAll('#' + id).length === 1 && !document.getElementById('main').contains(el) && !document.getElementById('modal').contains(el); })));
    if (await pg.locator('#phClear').count()) await pg.click('#phClear');
    const pwide = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`${label}: photo panel fits the screen (${pwide}px)`, pwide <= 1);
    ok(`${label}: no script errors in the photo flow ${perrs.join(' | ')}`, perrs.length === 0);
    await pctx.close();
  }
  await browser.close(); srv.close();
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
