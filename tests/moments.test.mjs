import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialData, readDataset, mergeDatasets } from '../js/data.js';
import { calendarAlarm, nextMorning, preference, setPreference, moveMonth, shiftDay, weekStart,
  timeOfDay, greeting, weekSummary, giveGift, reminderDue } from '../js/moments.js';
import { weeklyLetter } from '../js/calendar.js';
import { morningCard } from '../js/night.js';
import { soundTexture, playSoundscape, speakGuide, guidePlaying, stopGuide } from '../js/audio.js';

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

test('voice prompts do not queue, unavailable speech degrades gracefully', t => {
  const lines = [];
  let failures = 0;
  globalThis.window = {dispatchEvent(){},SpeechSynthesisUtterance:class { constructor(text){this.text=text;} },
    speechSynthesis:{getVoices:()=>[],speak:u=>lines.push(u),cancel:()=>lines.pop()}};
  t.after(()=>{delete globalThis.window;});
  speakGuide('Вдох',()=>failures++);
  speakGuide('Выдох',()=>failures++);
  assert.equal(lines.length,1);
  assert.equal(lines[0].lang,'ru-RU');
  assert.equal(lines[0].text,'Выдох');
  stopGuide();
  assert.equal(guidePlaying(),false);
  delete window.speechSynthesis;
  speakGuide('Вдох',()=>failures++);
  assert.equal(failures,1);
});
