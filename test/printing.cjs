// Deterministic, network-free browser checks. Prices come from the checked-in
// product rows. The images are deliberately simple and carry no card artwork.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

async function run(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 810 } });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'binder.test' && /^\/(index\.html|tcgp\/(sets|\d+)\.json)$/.test(u.pathname))
      return route.fulfill({ path: path.join(root, u.pathname) });
    if (u.hostname === 'tcgplayer-cdn.tcgplayer.com' && u.pathname.endsWith('_400w.jpg')) {
      const fill = u.pathname.includes('657516') ? 'blue' : 'red';
      return route.fulfill({ contentType: 'image/svg+xml', headers: { 'Access-Control-Allow-Origin': '*' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="280"><rect width="100%" height="100%" fill="'+fill+'"/></svg>' });
    }
    return route.fulfill({ status:404, headers:{ 'Access-Control-Allow-Origin':'*' } });
  });
  await page.goto('https://binder.test/index.html#add');
  const search = async q => {
    await page.fill('#sQ', q);
    await page.click('#sForm button');
    await page.waitForSelector('.grid .tb');
  };
  await search('M2 084/080');
  assert.match(await page.innerText('.tb'), /Dewgong/);
  await search('MEW 025/165');
  assert.match(await page.innerText('.tb'), /Pikachu/);
  await page.click('.tb');
  await page.waitForFunction(() => document.querySelector('img.big')?.naturalWidth === 200);
  assert.match(await page.getAttribute('img.big','src'), /517033_400w/);
  const prices = require('../tcgp/23237.json').c.find(r => r[2] === 517033)[4];
  for (const finish of ['normal','reverseHolofoil']) {
    await page.click('[data-ver="'+finish+'"]');
    assert.equal(await page.innerText('.price'), 'US$'+prices[finish][0].toFixed(2));
  }
  await page.click('[data-addm]');
  await page.reload();
  assert.equal(await page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('cardbinder.v1')).cards)[0].v),'reverseHolofoil');
  await search('BS 004/102');
  assert.equal(await page.locator('.grid .tb').count(),2);
  const data = await page.evaluate(() => {
    const cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width=200; cv.height=280; g.fillStyle='blue'; g.fillRect(0,0,200,280);
    return cv.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#compareArt',{name:'blue.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await page.waitForSelector('text=/Compared 2 pictures/');
  assert.match(await page.locator('.tb').first().innerText(),/Black Dot Error/);
  await page.locator('.tb').first().click();
  assert.equal(await page.innerText('.price'),'No price yet');
  assert.match(await page.innerText('.sheet'),/Asking prices, not sales/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width + ': code lookup, image retry, finish, saved version, comparison and market isolation passed');
}
(async () => {
  const browser=await chromium.launch();
  try { for (const width of [375,1280]) await run(browser,width); }
  finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
