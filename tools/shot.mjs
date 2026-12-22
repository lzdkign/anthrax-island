import { chromium, devices } from '/var/tmp/sand-playwright-runtime/476465a9273b94f67586ae2a0c6fc979/node_modules/playwright-core/index.mjs';
import fs from 'fs';
const views = JSON.parse(process.argv[2] || '[]'), OUT = process.env.OUT || '/workspace/anthrax-island-shots'; fs.mkdirSync(OUT, { recursive: true });
const device = process.env.DEV === 'desk' ? { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 } : { ...devices['iPhone 14 Pro landscape'] };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(device); const page = await ctx.newPage();
const errs = []; page.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
await page.goto((process.env.URL || 'http://localhost:8821/') + (process.env.Q || ''));
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 300000 });
if (process.env.INTRO) await page.screenshot({ path: `${OUT}/intro.png` });
if (!(process.env.Q || '').includes('skip')) { await page.click('#enter', { force: true }); await page.waitForTimeout(800); }
for (const v of views) {
  if (v.eval) { const r = await page.evaluate(v.eval); if (r !== undefined) console.log(v.name, 'eval ->', JSON.stringify(r)); }
  await page.waitForTimeout(v.wait || 2000);
  if (v.name) { await page.screenshot({ path: `${OUT}/${v.name}.png`, timeout: 120000 }); console.log('shot', v.name); }
}
console.log('ERRSTATE', await page.evaluate(() => window.__error || ''));
console.log('ERRORS:', errs.length ? [...new Set(errs)].slice(0, 25).join('\n') : 'none');
await browser.close();
