import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = async (path) => readFile(new URL('../' + path, import.meta.url),'utf8');

test('the 1.7 local feature modules are available inside the same offline shell', async () => {
  const sw = await read('sw.js');
  assert.match(sw, /kosha-shell-v10/);
  for (const name of ['quiet','practices','privacy','privacy-ui']) {
    assert.ok(sw.includes(`'./js/${name}.js'`), 'offline shell: ' + name);
    await read('js/' + name + '.js');
  }
});

test('spoken practices are an optional route and stop on route exit or page hide', async () => {
  const app = await read('js/app.js');
  assert.match(app,/data-nav="practices"/);
  assert.match(app,/case 'practices':[\s\S]+practiceScreen\(/);
  assert.match(app,/state\.route === 'practices' && route !== 'practices'\) closePractices\(\)/);
  assert.match(app,/window\.addEventListener\('pagehide',[\s\S]+closePractices\(\)/);
});

test('typefaces are bundled offline with no requests to Google Fonts', async () => {
  const html=await read('index.html');
  assert.doesNotMatch(html,/fonts\.googleapis\.com|fonts\.gstatic\.com/);
  const css=await read('assets/fonts/local-fonts.css');
  const sw=await read('sw.js');
  const assets=[...css.matchAll(/url\('([^']+)'\)/g)].map(x=>x[1]);
  assert.ok(assets.length>=4);
  for(const asset of assets) assert.ok(sw.includes("'./assets/fonts/"+asset+"'"));
  assert.ok(sw.includes("'./assets/fonts/local-fonts.css'"));
});
