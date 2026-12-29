import test from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../js/data.js';
import * as sync from '../js/sync.js';

const settings = { ghRepo: 'owner/private', ghToken: 'dummy', ghPath: 'data.json' };
const remoteFile = (payload, sha = 'first') => Response.json({
  sha, content: Buffer.from(JSON.stringify(payload)).toString('base64')
});
const entry = id => ({ id, text: 'Пример', status: 'pending', probability: 50, createdAt: 123, updatedAt: 123 });

test('empty personal statistics do not report an observed percentage', () => {
  assert.equal(data.computeRealityStats([]).notHappenedPct, null);
});
test('evening check cannot slip to tomorrow after the selected time', () => {
  const late = +new Date(2026, 11, 31, 23, 47);
  assert.equal(data.computeCheckTimestamp('evening', '21:00', late), late);
  assert.equal(data.computeCheckTimestamp('evening', '21:00', late - 4*3600000), +new Date(2026,11,31,21));
});
test('a fresh device cannot resurrect a deleted starter plan', () => {
  const first = data.createInitialData();
  first.plans.shift();
  first.deletedIds.push({id:'plan_default_1', deletedAt:1000});
  assert.equal(data.mergeDatasets(first, data.createInitialData()).plans.length, 2);
});
test('reject malformed backups before writing anything', () => {
  for (const bad of [{fears:[]}, {...data.createInitialData(), waves:[{id:'w',bodyParts:42}]},
    {...data.createInitialData(), fears:[{...entry('f'),probability:'bad'}]}]) {
    assert.throws(() => data.readDataset(bad), /формат/);
  }
  assert.deepEqual(data.readDataset(data.createInitialData()).fears, []);
});
test('device link does not carry credentials', () => {
  assert.equal(sync.createPairingUrl('https://example.org/kosha/?x=1#pair=dummy'), 'https://example.org/kosha/');
});
test('every sync stops before accessing files in a public repo', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({private:false}));
  await assert.rejects(sync.syncPullAndMerge(settings, data.createInitialData()), /приватн/);
  assert.equal(fetch.mock.callCount(), 1);
});
test('offline entries and concurrent edits survive a conflict, even on first push', async t => {
  const local = data.createInitialData(), incoming = data.createInitialData();
  local.fears.push(entry('offline'));
  incoming.fears.push(entry('phone'));
  const writes = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (!url.includes('/contents/')) return Response.json({private:true});
    if (options.method === 'PUT') {
      const {sha,content} = JSON.parse(options.body);
      writes.push({sha, fears: JSON.parse(Buffer.from(content, 'base64')).fears});
      if(writes.length === 1) {
        incoming.fears.push(entry('concurrent'));
        return new Response(null, {status:409});
      }
      return Response.json({content:{sha:'saved'}});
    }
    return remoteFile(incoming, writes.length ? 'second' : 'first');
  });
  const result = await sync.syncPullAndMerge(settings, local);
  assert.equal(result.sha, 'saved');
  assert.equal(writes[0].fears.length, 2);
  assert.equal(writes[1].sha, 'second');
  assert.deepEqual(writes[1].fears.map(f => f.id).sort(), ['concurrent','offline','phone']);
});
test('unchanged sync reads only, no commit', async t => {
  const local = data.createInitialData();
  const fetch = t.mock.method(globalThis, 'fetch', async url =>
    url.includes('/contents/') ? remoteFile(local) : Response.json({private:true}));
  await sync.syncPullAndMerge(settings, local);
  assert.equal(fetch.mock.callCount(),2);
});

test('storage failures are reported to the UI', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    setItem() { throw new Error('quota'); },
  }});
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  assert.equal(data.saveLocalData(data.createInitialData()), false);
  assert.equal(data.saveSyncSettings(settings), false);
});

test('invalid remote file is never overwritten', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url =>
    url.includes('/contents/') ? remoteFile({fears:[]}) : Response.json({private:true}));
  await assert.rejects(sync.syncPullAndMerge(settings, data.createInitialData()), /формат/);
  assert.equal(fetch.mock.callCount(), 2);
});

test('a new file is created once without a SHA or token', async t => {
  const local = data.createInitialData();
  local.fears.push(entry('local'));
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (!url.includes('/contents/')) return Response.json({private:true});
    if (options.method !== 'PUT') return new Response(null, {status:404});
    const body = JSON.parse(options.body);
    assert.equal(body.sha, undefined);
    const text = Buffer.from(body.content, 'base64').toString();
    assert.equal(text.includes(settings.ghToken), false);
    assert.equal(JSON.parse(text).fears[0].text, 'Пример');
    return Response.json({content:{sha:'new'}});
  });
  assert.equal((await sync.syncPullAndMerge(settings, local)).sha, 'new');
});
