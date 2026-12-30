import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import vm from 'node:vm';

test('offline install includes local assets, respects /kosha/ scope and preserves other apps', async () => {
  const scope = 'https://example.org/kosha/';
  const handlers = {}, deleted = [], entries = new Map();
  const caches = {
    open: async () => ({
      async addAll(requests) {
        for (const {url} of requests) {
          assert.ok(url.startsWith(scope));
          const file = url.slice(scope.length) || 'index.html';
          await access(new URL('../' + file, import.meta.url));
          entries.set(url, file);
        }
      }
    }),
    keys: async () => ['kosha-shell-v3', 'another-app'],
    delete: async key => deleted.push(key),
    match: async key => entries.get(typeof key === 'string' ? new URL(key,scope).href : key.url),
  };
  const self = {
    registration: {scope}, clients: {claim() {}}, skipWaiting() {},
    addEventListener(name, handler) { handlers[name] = handler; },
  };
  vm.runInNewContext(await readFile(new URL('../sw.js',import.meta.url),'utf8'), {
    self, caches, URL, Request, fetch: () => { throw new Error('offline'); },
  });
  let result;
  const capture = promise => { result = promise; };
  for (const name of ['install','activate']) {
    handlers[name]({waitUntil:capture});
    await result;
  }
  for (const module of ['moments','calendar','night','companion','reminders','audio','home']) {
    assert.ok(entries.has(scope+'js/'+module+'.js'));
  }
  let opened;
  self.clients.openWindow = url => { opened = url; };
  handlers.notificationclick({notification:{tag:'kosha-evening',close(){}},waitUntil:capture});
  await result;
  assert.equal(opened,scope+'?view=evening');
  assert.deepEqual(deleted, ['kosha-shell-v3']);
  for (const [path, expected] of [['','index.html'],['js/app.js','js/app.js'],
    ['assets/voice/kosha-ru.mp3','assets/voice/kosha-ru.mp3'],
    ['js/kit.js','js/kit.js'],['js/insights.js','js/insights.js'],['styles.css','styles.css']]) {
    handlers.fetch({request:{method:'GET',url:scope+path,mode:path ? 'cors':'navigate'},respondWith:capture});
    assert.equal(await result, expected);
  }
  for (const url of ['https://api.github.com/repos/owner/private','https://example.org/other/']) {
    handlers.fetch({request:{method:'GET',url},respondWith:() => assert.fail('unexpected interception')});
  }
});
