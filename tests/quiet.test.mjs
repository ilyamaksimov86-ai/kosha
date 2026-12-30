import test from 'node:test';
import assert from 'node:assert/strict';
import { quietScreen, ritualScreen, quietChoices, ritualStart, advanceRitual } from '../js/quiet.js';

test('presence is silent, ungraded, and does not require stroking the cat', () => {
  const html = quietScreen('disney','stone');
  assert.match(html,/disney-calm\.webp/);
  assert.match(html,/data-pet-quiet/);
  assert.match(html,/data-nav="home"/);
  assert.match(html,/data-quick="stone"/);
  assert.doesNotMatch(html,/<audio|<form|<input|data-score|data-quiet-sound|мурчание|таймер|балл/i);
  assert.match(quietScreen('" unsafe','bogus'),/pixar-calm\.webp/);
  assert.match(quietScreen('bogus','bogus'),/data-quick="sigh"/);
});

test('each routine can be skipped in full and restarted; no history is needed', () => {
  for (const kind of ['morning','evening']) {
    const start = ritualStart(kind);
    let current = start, count = 0;
    while (current) {
      const html = ritualScreen(current,'grid');
      if (current.step < 3) assert.match(html,/Пропустить/);
      assert.match(html,/data-nav="home"/);
      assert.match(html,/data-quick="grid"/);
      assert.doesNotMatch(html,/required|type="submit"/);
      current = advanceRitual(current);
      assert.ok(++count < 6);
    }
    assert.ok(count >= 2);
    assert.equal(start.step,0);
  }
});

test('optional suggestions require observed benefit and never echo a record', () => {
  const privateText = 'SYNTHETIC PRIVATE WORDS';
  const session = { beforeScore:7, afterScore:4, exercises:['grid'], text:privateText };
  for (const waves of [[],[session,session],[{...session,exercises:['grid','stone']},session,session]]) {
    assert.doesNotMatch(quietChoices(waves),/data-recommended|SYNTHETIC/);
  }
  const html = quietChoices([session,session,session]);
  assert.match(html,/data-recommended/);
  assert.match(html,/data-quick="grid"/);
  assert.doesNotMatch(html,/SYNTHETIC/);
});
