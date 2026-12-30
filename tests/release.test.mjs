import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialData, readDataset, mergeDatasets, computeWaveStats } from '../js/data.js';
import { favorites, practiceStats, similarFears, suggestedPractice, topicStats } from '../js/insights.js';
import { syncPullAndMerge } from '../js/sync.js';

const fear = { id: 'fear_a', text: 'Вдруг не успею и подведу', probability: 60,
  status: 'pending', topic: 'work', createdAt: 1, updatedAt: 1 };
const quick = { id: 'wave_a', quick: true, beforeScore: null, afterScore: 3,
  exercises: ['grid'], bodyParts: [], createdAt: 2, updatedAt: 2 };
const grid = { ...quick, beforeScore: 7 };
const photo = { id: 'photo_test_1', kind: 'photo', jpeg: '/9j/YWJj', createdAt: 8, updatedAt: 8 };
const settings = { ghRepo: 'test/private', ghPath: 'diary/test.json', ghToken: 'test-token' };

function diary() {
  const data = createInitialData();
  data.profile.onboardingDone = true;
  data.profile.userName = 'Тест';
  data.fears = [{ ...fear }];
  data.waves = [{ ...quick }];
  data.kit = [
    { ...photo },
    { id: 'contact', kind: 'contact', name: 'Друг', phone: '+12025550144', createdAt: 7, updatedAt: 7 },
    { id: 'note_1', kind: 'note', text: 'Я рядом', author: 'Друг', createdAt: 6, updatedAt: 6 },
    { id: 'fav_grid', kind: 'favorite', exercise: 'grid', createdAt: 5, updatedAt: 5 },
  ];
  return data;
}

test('similar thoughts use checked outcomes, meaningful words and compatible topics', () => {
  const match = { ...fear, id: 'previous', text: 'Не успею и подведу', status: 'no' };
  const candidates = [match, { ...match, id: fear.id }, { ...match, id: 'b', topic: 'health' },
    { ...match, id: 'c', status: 'pending' }, { ...match, id: 'd', text: 'Вдруг заболею' }];
  assert.deepEqual(similarFears(fear, candidates), [match]);
  assert.deepEqual(similarFears({ ...fear, text: 'Я боюсь' }, [{ ...match, text: 'Я боюсь' }]), []);
  const [work, health] = topicStats([fear, match, { ...match, status: 'partial' },
    { ...fear, topic: 'health' }, { ...match, topic: '' }]);
  assert.deepEqual([work.count, work.checked, work.percent, health.percent], [3, 2, 50, null]);
});

test('only single-exercise paired ratings count towards a suggestion', () => {
  const waves = [quick, { ...grid, exercises: ['grid','stone'] },
    { ...grid, exercises: undefined, practice: 'grid' }, grid, grid];
  assert.equal(computeWaveStats(waves).count, 4);
  const [a,b] = practiceStats(waves);
  assert.deepEqual([a.uses,a.count,a.before,a.after,b.uses,b.count], [4,2,7,3,1,0]);
  assert.equal(suggestedPractice(waves), undefined);
  assert.equal(suggestedPractice([...waves, grid]).id, 'grid');
  assert.equal(suggestedPractice([grid, { ...grid, afterScore: 9 }, { ...grid, afterScore: 7 }]), undefined);
});

test('legacy backups, offline kit, and invalid entries', () => {
  const old = createInitialData();
  delete old.kit;
  old.waves.push({ id:'wave', practice:'grid', beforeScore:5, afterScore:3, bodyParts:[] });
  assert.deepEqual(readDataset(old).kit, []);
  const data = diary();
  assert.deepEqual(readDataset(JSON.parse(JSON.stringify(data))), data);
  for (const bad of [{ ...photo, id: 'photo_../secret' }, { ...photo, jpeg: 'bad' },
    { ...data.kit[1], phone: '12345" onclick="' }, { ...data.kit[3], exercise: 'other' }]) {
    assert.throws(() => readDataset({ ...data, kit: [bad] }), /формат/);
  }
  assert.throws(() => readDataset({ ...data, kit: [photo, photo] }), /формат/);
  assert.throws(() => readDataset({ ...data, waves: [{ ...quick, quick:false }] }), /формат/);
});

test('independent topic and outcome edits merge in either direction, favorites can be re-added', () => {
  const a = diary(), b = diary();
  Object.assign(a.fears[0], { status: 'no', checkedAt: 11, updatedAt: 11, outcomeNote: 'Успела' });
  Object.assign(b.fears[0], { topic: 'future', topicUpdatedAt: 12 });
  b.deletedIds.push({ id: 'fav_grid', deletedAt: 10 });
  b.kit.pop();
  for (const result of [mergeDatasets(a,b), mergeDatasets(b,a)]) {
    assert.deepEqual(result.fears[0], { ...a.fears[0], topic: 'future', topicUpdatedAt: 12 });
    assert.equal(favorites(result.kit).length, 0);
  }
  a.kit[3].updatedAt = 13;
  assert.equal(favorites(mergeDatasets(a,b).kit)[0].exercise, 'grid');
});

function mockRepo(t) {
  const files = new Map();
  const repo = { files, writes: 0, fail: '', manifest: () =>
    JSON.parse(Buffer.from(files.get(settings.ghPath).content, 'base64')) };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const path = new URL(url).pathname.split('/contents/')[1];
    if (!path) return Response.json({ private: true });
    const prev = files.get(path);
    if (!options.method) return prev ? Response.json(prev) : new Response(null, {status:404});
    if (repo.fail === options.method + ' ' + path) return new Response(null, { status: 503 });
    const body = JSON.parse(options.body);
    if (body.sha !== prev?.sha) return new Response(null, { status: 409 });
    const sha = String(++repo.writes);
    if (options.method === 'DELETE') files.delete(path);
    else files.set(path, { content: body.content, sha });
    return Response.json({ content: { sha } });
  });
  return repo;
}
const photoFile = settings.ghPath + '.photos/' + photo.id + '.jpg';
const exchange = async data => (await syncPullAndMerge(settings, data)).data;
function removeKit(data) {
  data.deletedIds = data.kit.map((item,i) => ({ id: item.id, deletedAt: 20-i }));
  data.kit = [];
}

test('two devices share kit, preferences, fears and waves, clean up files and avoid redundant writes', async t => {
  const repo = mockRepo(t);
  const a = await exchange(diary());
  assert.equal(repo.files.get(photoFile).content, photo.jpeg);
  assert.equal(repo.manifest().kit[0].jpeg, undefined);
  assert.ok(!JSON.stringify(repo.manifest()).includes(settings.ghToken));
  const b = await exchange(createInitialData());
  assert.deepEqual(b, a);
  assert.equal(repo.writes, 2);
  removeKit(a);
  repo.fail = 'DELETE ' + photoFile;
  await assert.rejects(exchange(a), /удалить фото/);
  assert.deepEqual(repo.manifest()._sync.removePhotos, [photo.id]);
  repo.fail = '';
  assert.deepEqual((await exchange(b)).kit, []);
  assert.equal(repo.files.has(photoFile), false);
  assert.deepEqual(repo.manifest()._sync.removePhotos, []);
  const before = repo.writes;
  assert.deepEqual((await exchange(b)).kit, []);
  assert.equal(repo.writes, before);
});

test('interrupted upload followed by offline deletion leaves no unreferenced photo', async t => {
  const repo = mockRepo(t);
  const a = diary();
  repo.fail = 'PUT ' + settings.ghPath;
  await assert.rejects(exchange(a), /503/);
  assert.ok(repo.files.has(photoFile));
  removeKit(a);
  repo.fail = '';
  await exchange(a);
  assert.equal(repo.files.has(photoFile), false);
});

test('interrupted upload is reusable and a missing remote photo never overwrites the diary', async t => {
  const repo = mockRepo(t);
  repo.fail = 'PUT ' + settings.ghPath;
  await assert.rejects(exchange(diary()), /503/);
  repo.fail = '';
  await exchange(diary());
  assert.equal(repo.writes, 2);
  repo.files.delete(photoFile);
  await assert.rejects(exchange(createInitialData()), /Фото не найдено/);
  assert.equal(repo.writes, 2);
});

test('new features synchronize in both directions without losing independent offline preferences', async t => {
  const { preference, setPreference, giveGift } = await import('../js/moments.js');
  const repo = mockRepo(t);
  const a = diary();
  setPreference(a,'minutes',10);
  setPreference(a,'voice',true);
  setPreference(a,'weather','rain');
  giveGift(a,'shell');
  a.morningNotes.push({id:'morning_a_1',text:'Заметка',dueAt:30,createdAt:10,updatedAt:10,done:false});
  await exchange(a);
  const b = await exchange(createInitialData());
  assert.equal(preference(b,'minutes'),10);
  assert.equal(preference(b,'selected'),'shell');
  assert.equal(b.morningNotes[0].text,'Заметка');
  assert.equal(preference(b,'weather'),'rain');
  setPreference(b,'weather','snow');
  setPreference(b,'largeText',true);
  setPreference(a,'garden',false);
  setPreference(b,'sound','rain');
  setPreference(a,'reminder',true);
  Object.assign(b.morningNotes[0],{done:true,updatedAt:50});
  await exchange(b);
  const merged = await exchange(a);
  assert.equal(preference(merged,'sound'),'rain');
  assert.equal(preference(merged,'voice'),true);
  assert.equal(preference(merged,'weather'),'snow');
  assert.equal(preference(merged,'largeText'),true);
  assert.equal(preference(merged,'garden'),false);
  assert.equal(preference(await exchange(b),'garden'),false);
  assert.equal(preference(merged,'reminder'),true);
  assert.ok(merged.morningNotes[0].done);
  merged.morningNotes = [];
  merged.deletedIds.push({id:'morning_a_1',deletedAt:60});
  await exchange(merged);
  assert.equal((await exchange(b)).morningNotes.length,0);
  const before = repo.writes;
  await exchange(merged);
  assert.equal(repo.writes,before);
});
