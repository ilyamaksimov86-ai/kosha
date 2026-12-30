import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read = path => readFile(new URL('../'+path,import.meta.url),'utf8');

test('users can zoom through native pinch and accessibility gestures',async()=>{
  const html=await read('index.html'), app=await read('js/app.js'), css=await read('styles.css');
  assert.doesNotMatch(html,/maximum-scale|user-scalable\s*=\s*no/);
  assert.doesNotMatch(app, /\['gesturestart','gesturechange'\]|touches.length > 1|event\.ctrlKey && event\.cancelable/);
  assert.match(css,/touch-action: pan-x pan-y pinch-zoom/);
});

test('immediate support is reachable throughout onboarding, and rating is optional',async()=>{
  const app=await read('js/app.js');
  const onboarding=app.slice(app.indexOf('function renderOnboarding()'),app.indexOf('function renderHome()'));
  assert.match(onboarding,/step > 0[^\n]+data-quick=/);
  const wave=app.slice(app.indexOf('function renderWaveFlow('),app.indexOf('function renderButterflies('));
  assert.match(wave,/data-wave-practice="stone"[^>]*>Заземление/);
  assert.match(wave,/data-wave-exit-unrated>Закончить без записи/);
  assert.match(app,/\[data-wave-exit-unrated\][^\n]+navigate\('home'\)/);
});

test('a long display name cannot push immediate support down several rows',async()=>{
  const css=await read('styles.css');
  assert.match(css,/\.today \.display-title\s*\{[^}]*overflow-wrap:anywhere;[^}]*-webkit-line-clamp:2/);
});
