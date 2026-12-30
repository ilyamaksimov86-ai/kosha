import test from 'node:test';
import assert from 'node:assert/strict';
import { homeActions, homeScene } from '../js/home.js';
import { createInitialData, readDataset } from '../js/data.js';
import { giveGift, greeting, setPreference } from '../js/moments.js';

test('home has one gift entry, a day and night portrait and a pet reaction', () => {
  const d = createInitialData();
  const morning = greeting(d,new Date(2026,11,30,8));
  const night = greeting(d,new Date(2026,11,30,22));
  const scene = homeScene(d,morning,false);
  assert.match(scene,/pixar-calm\.webp/);
  assert.equal(scene.match(/data-nav="gifts"/g).length,1);
  assert.match(homeScene(d,morning,true),/pet-spark/);
  d.profile.artStyle = 'disney';
  const dark = homeScene(d,night,false);
  assert.match(dark,/disney-sleeping\.webp/);
  assert.match(dark,/sky-star/);
  assert.doesNotMatch(dark,/class="blink"/);
  const actions = homeActions('stone',true);
  for (const action of ['data-quick="stone"','data-start-fear','data-start-wave','data-nav="capsule"','data-kit','data-nav="night"']) {
    assert.equal(actions.split(action).length,2);
  }
});

test('weather and garden choices survive export and do not hide the gift collection', () => {
  const d = createInitialData();
  giveGift(d,'star');
  giveGift(d,'leaf');
  setPreference(d,'weather','snow');
  const scene = () => homeScene(readDataset(JSON.parse(JSON.stringify(d))),greeting(d),false);
  assert.match(scene(),/sky snow/);
  assert.match(scene(),/cushion/);
  setPreference(d,'garden',false);
  assert.doesNotMatch(scene(),/cushion/);
  assert.match(scene(),/Подарки Москвы · Листик мяты/);
  assert.throws(()=>setPreference(d,'weather','constructor'));
  assert.throws(()=>setPreference(d,'garden','false'));
  assert.throws(()=>setPreference(d,'largeText',1));
});
