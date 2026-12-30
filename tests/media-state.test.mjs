import test from 'node:test';
import assert from 'node:assert/strict';
import {createPracticePlayer} from '../js/practices.js';

test('an interrupted play request cannot overwrite a newer pending start', async () => {
  const pending = [];
  const track = {
    currentTime: 0, paused: true,
    play() { this.paused = false; return new Promise((resolve,reject) => pending.push({resolve,reject})); },
    pause() { this.paused = true; }
  };
  const p = createPracticePlayer({load: async () => ({track, release() {}})});
  await p.select('fear');
  const first = p.play();
  p.pause();
  const second = p.play();
  pending[0].reject(new Error('interrupted by pause')); await first;
  assert.equal(p.state.phase, 'starting');
  // This event belongs to the prior pause. The element already resumed.
  track.onpause();
  assert.equal(p.state.phase, 'starting');
  track.onplaying(); pending[1].resolve(); await second;
  assert.equal(p.state.phase, 'playing');
});
