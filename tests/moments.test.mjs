import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialData, readDataset, mergeDatasets } from '../js/data.js';
import { calendarAlarm, nextMorning, preference, setPreference, moveMonth, shiftDay, weekStart,
  timeOfDay, greeting, weekSummary, giveGift, reminderDue } from '../js/moments.js';
import { weeklyLetter } from '../js/calendar.js';
import { morningCard } from '../js/night.js';
import { soundTexture, playSoundscape } from '../js/audio.js';

const time = s => +new Date(s);
const note = { id:'morning_a_2', text:'<test>', createdAt:12, updatedAt:12, dueAt:30, done:false };

test('old diaries and exported new data load, invalid options cannot enter the diary', () => {
  const old = createInitialData();
  delete old.preferences;
  delete old.morningNotes;
  delete old.gifts;
  const data = readDataset(old);
  assert.equal(preference(data,'sound'),'purr');
  assert.equal(preference(data,'minutes'),20);
  assert.equal(preference(data,'voice'),false);
  data.morningNotes.push(note);
  giveGift(data,'star');
  setPreference(data,'sound','sea');
  assert.deepEqual(readDataset(JSON.parse(JSON.stringify(data))),data);
  for (const bad of [{preferences:[{id:'voice',value:'false',updatedAt:12}]},
    {gifts:[{id:'wrong',createdAt:5,updatedAt:5}]}, {morningNotes:[{...note,dueAt:5}]},
    {preferences:[{id:'minutes',value:-1,updatedAt:4}]}]) {
    assert.throws(() => readDataset({...old,...bad}),/формат/);
  }
});

test('Moscow reacts to time, recent activity and awards each gift once', () => {
  assert.deepEqual([4,6,12,18,21].map(timeOfDay),['night','morning','day','evening','night']);
  const data = createInitialData();
  const now = time('2026-12-24T13:00:00');
  data.waves.push({createdAt:now-10});
  assert.match(greeting(data,now).line,/посижу/);
  assert.match(greeting(data,now+3600001).line,/бабочек/);
  assert.equal(giveGift(data,'leaf'),true);
  assert.equal(giveGift(data,'leaf'),false);
  assert.equal(data.gifts.length,1);
  assert.equal(preference(data,'selected'),'leaf');
});

test('calendar handles leap years and week boundaries across New Year', () => {
  assert.equal(moveMonth('2024-01-31',1),'2024-02-29');
  assert.equal(moveMonth('2026-03-31',-1),'2026-02-28');
  assert.equal(shiftDay('2026-12-31',1),'2027-01-01');
  assert.equal(weekStart('2027-01-03'),'2026-12-28');
  assert.equal(weekStart('2027-01-04'),'2027-01-04');
});

test('letter counts creation and checks independently, no predictions or private notes', () => {
  const d = createInitialData();
  d.fears.push({text:'Секрет',createdAt:time('2026-12-27T23:59:59'),checkedAt:time('2026-12-28T00:00:00'),status:'no'},
    {text:'Секрет',createdAt:time('2027-01-03T23:59:59'),status:'pending'});
  d.capsules.push({dateKey:'2026-12-29'}, {dateKey:'2026-12-29'});
  d.waves.push({createdAt:time('2027-01-04T00:00:00')});
  assert.deepEqual(weekSummary(d,'2026-12-28'),{written:1,checked:1,no:1,waves:0,days:1});
  assert.match(weeklyLetter(d,'2026-12-28'),/Не сбылось 1 из 1/);
  assert.doesNotMatch(weeklyLetter(d,'2026-12-28'),/Секрет/);
  assert.doesNotMatch(weeklyLetter(d,'2027-01-11'),/Не сбылось/);
});

test('notes wait for the next local 07:00 and disappear from home once read', () => {
  const am = time('2026-10-25T07:00:00');
  assert.equal(nextMorning(am-1),am);
  assert.equal(nextMorning(am),time('2026-10-26T07:00:00'));
  assert.equal(nextMorning(time('2026-10-24T23:20:00')),am);
  const data = createInitialData();
  const esc = str => str.replaceAll('<','&lt;');
  data.morningNotes = [{...note,dueAt:Date.now()+60000}];
  assert.equal(morningCard(data,esc),'');
  data.morningNotes = [{...note}];
  assert.match(morningCard(data,esc),/&lt;test/);
  data.morningNotes[0].done = true;
  assert.equal(morningCard(data,esc),'');
  assert.match(morningCard(data,esc,true),/Прочитано/);
  const b = createInitialData();
  b.deletedIds.push({id:note.id,deletedAt:40});
  assert.deepEqual(mergeDatasets(b,data).morningNotes,[]);
});

test('evening reminder is opt-in and the local calendar export carries no diary data', () => {
  const d = createInitialData();
  const now = time('2026-12-31T21:00:00');
  assert.equal(reminderDue(d,'',now),false);
  setPreference(d,'reminder',true);
  assert.equal(reminderDue(d,'',now-1),false);
  assert.equal(reminderDue(d,'',now),true);
  assert.equal(reminderDue(d,'2026-12-31',now),false);
  const event = calendarAlarm('21:00',now);
  assert.match(event,/DTSTART:20270101T210000/);
  assert.match(event,/RRULE:FREQ=DAILY/);
  assert.match(event,/BEGIN:VALARM/);
  assert.ok(event.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!event.includes('ghToken'));
});

test('sleep sounds produce bounded, non-silent samples and smooth loop edges', () => {
  for (const sound of ['sea','rain','fire']) {
    const audio = soundTexture(sound,24000,2);
    assert.ok(audio.every(n => Math.abs(n) <= 1));
    assert.equal(Math.abs(audio[0]),0);
    assert.ok(Math.abs(audio.at(-1)) < 0.002);
    assert.ok(audio.some(n => Math.abs(n)>0.04));
  }
});

test('the audio clock has a hard stop even when the UI thread is suspended', t => {
  const stops = [];
  const param = {setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}};
  const node = () => ({gain:param,frequency:{},connect(){},start(){},stop(when){stops.push(when);}});
  const ctx = {currentTime:8,createGain:node,createBiquadFilter:node,createOscillator:node};
  globalThis.window = {AudioContext:class { constructor(){return ctx;} }};
  t.after(()=>{delete globalThis.window;});
  const stop = playSoundscape('purr',600);
  assert.deepEqual(stops,[608,608]);
  ctx.currentTime = 22;
  stop();
  assert.equal(stops.at(-1),22.23);
});

test('recorded prompts cancel during loading, never overlap or start too late', async t => {
  const { GUIDE_CUES, speakGuide, stopGuide, guidePlaying } = await import('../js/audio.js?prompts');
  const starts = [], stops = [], sources = [];
  const ctx = {
    currentTime: 2, destination: {},
    decodeAudioData: async () => ({}),
    createGain: () => ({gain:{setTargetAtTime(){}},connect(){},disconnect(){}}),
    createBufferSource() {
      const source = {context:ctx, connect(){}, start(...args){starts.push(args);}, stop(at){stops.push(at);}};
      sources.push(source);
      return source;
    },
  };
  globalThis.window = {dispatchEvent(){},AudioContext:class {constructor(){return ctx;}}};
  t.after(()=>{delete globalThis.window;});
  let failures = 0;
  const failed = () => failures++;
  const request = t.mock.method(globalThis,'fetch',async () => new Response(new Uint8Array([1])));
  const stopped = speakGuide('bedtime',failed);
  stopGuide();
  await stopped;
  assert.equal(starts.length,0);
  await Promise.all([speakGuide('inhale',failed),speakGuide('exhale',failed)]);
  assert.deepEqual(starts,[[0,...GUIDE_CUES.exhale]]);
  await speakGuide('bedtime',failed);
  sources[0].onended();
  assert.equal(guidePlaying(),true);
  assert.deepEqual(stops,[2.04]);
  sources[1].onended();
  assert.equal(guidePlaying(),false);
  await speakGuide('inhale',failed,performance.now()+100);
  assert.equal(starts.length,2);
  assert.equal(guidePlaying(),false);
  assert.ok(GUIDE_CUES.inhale[1] <= 2.6 && GUIDE_CUES.more[1] <= 1.2);
  assert.equal(request.mock.callCount(),1);
  assert.match(request.mock.calls[0].arguments[0].pathname,/assets\/voice\/kosha-ru\.mp3$/);
  assert.equal(failures,0);
  await speakGuide('unknown',failed);
  assert.equal(failures,1);
  assert.equal(guidePlaying(),false);
});

test('a missing voice file can be retried and a cancelled load stays silent', async t => {
  const {speakGuide,stopGuide,guidePlaying} = await import('../js/audio.js?retry');
  globalThis.window = {dispatchEvent(){},AudioContext:class {}};
  t.after(()=>{delete globalThis.window;});
  const request = t.mock.method(globalThis,'fetch',async () => new Response(null,{status:503}));
  let failures = 0;
  const failed = () => failures++;
  const pending = speakGuide('stone',failed);
  stopGuide();
  await pending;
  assert.equal(failures,0);
  await speakGuide('stone',failed);
  assert.equal(request.mock.callCount(),2);
  assert.equal(failures,1);
  assert.equal(guidePlaying(),false);
});
