// Live check of the photo reader's connection: node test/live-reader.cjs
// Sends one small photo from the page, unchanged, to the real api.anthropic.com with a MADE-UP key. Anthropic refuses the key
// before any model runs, so it costs nothing. It proves what the main checks cannot, because they answer for Anthropic:
// that a browser may call the API from a web page (CORS), that the bundled library sends the request, and that the page turns
// the refusal into its plain message. It does not test reading cards: that needs a real key.
// If your network re-signs HTTPS (some office or sandbox proxies do), the browser must trust that proxy: point BROWSER_HOME at a
// folder whose .pki/nssdb holds the proxy's certificate authority.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? 'ok   ' : 'FAIL ') + name); };
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(root, u === '/' ? 'index.html' : u);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(b); } });
}).listen(0);
(async () => {
  const browser = await chromium.launch({ env: { ...process.env, HOME: process.env.BROWSER_HOME || process.env.HOME } });
  const page = await browser.newPage();
  const answers = [], failures = [];
  page.on('response', async r => { if (r.url().startsWith('https://api.anthropic.com/')) answers.push({ status: r.status(), body: await r.text().catch(() => '') }); });
  page.on('requestfailed', r => { if (r.url().startsWith('https://api.anthropic.com/')) failures.push((r.failure() || {}).errorText); });
  await page.goto(`http://localhost:${srv.address().port}/#add`);
  await page.evaluate(() => localStorage.setItem('cardbinder.photokey', 'sk-ant-api03-made-up-key-for-a-connection-check-000000'));
  await page.reload();
  const b64 = await page.evaluate(async () => {
    const cv = document.createElement('canvas'); cv.width = 600; cv.height = 840; const g = cv.getContext('2d');
    g.fillStyle = '#fd3'; g.fillRect(0, 0, 600, 840); g.fillStyle = '#000'; g.font = '60px sans-serif'; g.fillText('Test card', 120, 420);
    const a = new Uint8Array(await (await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.8))).arrayBuffer());
    let s = ''; for (const x of a) s += String.fromCharCode(x); return btoa(s);
  });
  await page.setInputFiles('#pick', { name: 'card.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') });
  await page.waitForSelector('text=/key isn’t working|Couldn’t reach|had a problem|busy|couldn’t use|wouldn’t read/', { timeout: 120000 }).catch(() => {});
  const said = ((await page.textContent('.job').catch(() => '')) || '').replace(/\s+/g, ' ').trim();
  ok(`the browser reached api.anthropic.com${failures.length ? ' (failed: ' + failures.join(', ') + ')' : ''}`, answers.length > 0);
  ok(`Anthropic refused the made-up key (${answers.map(a => a.status).join(', ')})`, answers.some(a => a.status === 401 && /authentication_error/.test(a.body)));
  ok(`the page says so in plain words (${said})`, /key isn’t working/.test(said));
  await browser.close(); srv.close();
  console.log(`${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
