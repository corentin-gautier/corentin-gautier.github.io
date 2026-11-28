// Loads a page at a width and writes what it draws to JSON (see extract.js)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const [, , url, width, out, ds] = process.argv;
const fn = readFileSync(new URL('./extract.js', import.meta.url), 'utf8').replace(/^\/\/[^\n]*\n/, '').trim().replace(/;$/, '');
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +width, height: 900 } });
if (ds) await p.route('https://corentingautier.dev/design-system/**', (r) => r.fulfill({ path: ds + new URL(r.request().url()).pathname.split('/design-system/')[1] }));
await p.addInitScript(() => localStorage.setItem('no-thanks', JSON.stringify({ revision: 1, consent: {}, date: Date.now() })));
await p.goto(url, { waitUntil: 'networkidle' });
await p.addStyleTag({ content: '.site-header{position:static!important} *{transition:none!important;animation:none!important}' });
await p.evaluate(async () => { document.querySelectorAll('img[loading=lazy]').forEach((i) => { i.loading = 'eager'; }); await Promise.all([...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))); });
await p.waitForTimeout(800);
await p.evaluate(() => scrollTo(0, 0));
const data = await p.evaluate(`(${fn})()`);
writeFileSync(out, JSON.stringify(data));
console.log(out, data.regions.length, 'regions', data.regions.reduce((n, r) => n + r.items.length, 0), 'items', data.height);
await b.close();
