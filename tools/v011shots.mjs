import { chromium } from '/var/tmp/sand-playwright-runtime/476465a9273b94f67586ae2a0c6fc979/node_modules/playwright-core/index.mjs';
const OUT = '/workspace/anthrax-island-shots';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = []; page.on('console', m => { if (['error','warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', e => errs.push('pageerror: ' + e.message));
const shot = async n => { await page.screenshot({ path: `${OUT}/${n}.png`, timeout: 180000 }); console.log('shot', n); };
const frames = n => page.evaluate(n => new Promise(res => { let k = 0; const c = () => { if (++k >= n) res(); else requestAnimationFrame(c); }; requestAnimationFrame(c); }), n);
// intro + suits
await page.goto('http://localhost:8821/');
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 300000 });
await page.click('#enter', { force: true }); await page.waitForTimeout(3000); await frames(3);
await shot('v011-suits');
// play
await page.goto('http://localhost:8821/?skip=1');
await page.waitForFunction(() => window.__ready || window.__error, null, { timeout: 300000 });
await frames(4); await shot('v011-dock');
await page.click('#mapbtn', { force: true }); await frames(3); await shot('v011-map');
await page.click('#mapov .close', { force: true });
const tp = async (x, z, h) => { await page.evaluate(([x,z,h]) => window.__game.teleport(x, z, h), [x, z, h]); await frames(4); };
await tp(-62, 58, Math.PI); await shot('v011-camp');
await tp(-26, 12, Math.PI); await shot('v011-ruins');
await tp(66, 40, Math.PI); await shot('v011-charlie');
await tp(12, -40, Math.PI); await shot('v011-bunker');
// close-up front of hero on open ground
await tp(-40, 30, 0);
await page.evaluate(() => { const g = window.__game; g.look(g.hero.heading); });
await page.mouse.move(640, 360); await page.mouse.wheel(0, -2000);
await frames(6); await shot('v011-closeup-front');
// walk mid-stride
const start = async (x,z,h) => { await tp(x,z,h); };
await start(-40, 40, Math.PI);
await page.keyboard.down('KeyW');
await frames(40);
console.log('walk speed', await page.evaluate(() => window.__game.hero.speed));
await page.evaluate(() => { const g = window.__game; g.look(g.hero.heading + Math.PI / 2); });
await frames(3); await shot('v011-walk-stride');
await page.keyboard.up('KeyW'); await frames(10);
// run mid-stride
await start(-40, 40, Math.PI);
await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW');
await frames(40);
console.log('run speed', await page.evaluate(() => window.__game.hero.speed));
await page.evaluate(() => { const g = window.__game; g.look(g.hero.heading + Math.PI / 2); });
await frames(3); await shot('v011-run-stride');
await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
console.log('ERRSTATE', await page.evaluate(() => window.__error || ''));
console.log('ERRORS:', errs.length ? [...new Set(errs)].slice(0, 25).join('\n') : 'none');
await browser.close();
