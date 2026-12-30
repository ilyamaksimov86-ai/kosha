import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRACTICES } from '../js/practice-scripts.js';
import { createPracticePlayer, cueAt, practiceScreen } from '../js/practices.js';

test('all six practices have a local recording and ordered captions for the requested duration', () => {
  assert.deepEqual(PRACTICES.map(p => p.duration), [120,180,180,300,600,180]);
  assert.equal(new Set(PRACTICES.map(p=>p.id)).size, 6);
  for (const p of PRACTICES) {
    assert.equal(p.cues[0][0],0);
    p.cues.forEach(([s,t],i) => {
      assert.ok(t.length > 10 && s < p.duration);
      if (i) assert.ok(s > p.cues[i-1][0] + 8);
      assert.equal(cueAt(p,s),t);
    });
    const media = readFileSync(new URL('../assets/voice/practices/'+p.id+'.mp3', import.meta.url));
    assert.ok(media.length > 10000); assert.equal(media.toString('ascii',0,3), 'ID3');
  }
  assert.match(practiceScreen(), /data-quick="sigh"/);
});
const makeRecording = () => {
  const sample = { released:false };
  sample.track = { currentTime:0, ended:false, plays:0, pauses:0,
    async play() { this.plays++; this.onplaying?.(); }, pause() { this.pauses++; this.onpause?.(); } };
  sample.release = () => { sample.track.pause(); sample.released = true; };
  return sample;
};
test('session selection and rain choice stay silent until Play; pause/resume/stop reset correctly', async () => {
  const a = makeRecording(); let bg = 0;
  const p = createPracticePlayer({load:async()=>a, rain:()=>{bg++;return ()=>{bg--;};}});
  await p.select('fear'); p.toggleRain();
  assert.equal(a.track.plays,0); assert.equal(bg,0);
  await p.play(); assert.equal(bg,1);
  a.track.currentTime = 32; p.pause(); assert.equal(bg,0); assert.equal(p.state.elapsed,32);
  await p.play(); assert.equal(bg,1); assert.equal(a.track.currentTime,32);
  p.stop(); assert.equal(p.state.phase,'ready'); assert.equal(bg,0); assert.equal(p.state.elapsed,0);
  await p.play(); a.track.ended = true; a.track.onended();
  assert.equal(p.state.phase,'ended'); assert.equal(bg,0);
  p.reset(); assert.equal(a.released,true); assert.equal(p.state.session,null);
});
test('leaving during loading releases stale audio and cannot restart it; errors allow transcript', async () => {
  let finish, signal;
  const p = createPracticePlayer({load:(_,sig)=>{ signal=sig; return new Promise(r=>{finish=r;}); }});
  const pending = p.select('sleep'); assert.equal(p.state.phase,'loading');
  p.reset(); assert.ok(signal.aborted);
  const a = makeRecording(); finish(a); await pending;
  assert.ok(a.released); assert.equal(a.track.plays,0); assert.equal(p.state.phase,'list');
  const offline = createPracticePlayer({load:async()=>{throw Error('offline');}});
  await offline.select('morning');
  assert.equal(offline.state.phase,'error'); assert.ok(offline.state.session.cues.length);
});
test('opening a different practice stops current audio; device pause stops ambient', async () => {
  const first = makeRecording(), second = makeRecording(); let stopped = false;
  const p = createPracticePlayer({load:async id => id === 'fear' ? first : second,
    rain:()=>()=>{stopped=true;} });
  await p.select('fear'); p.toggleRain(); await p.play();
  first.track.pause(); assert.equal(p.state.phase,'paused'); assert.ok(stopped);
  await p.select('sleep'); assert.ok(first.released); assert.equal(second.track.plays,0); assert.equal(p.state.rain,false);
});
