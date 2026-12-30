import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createInitialData, DATA_STORAGE_KEY } from '../js/data.js';
const file = new URL('../js/privacy.js', import.meta.url);
const pass = 'test passphrase synthetic 19';
const memory = () => {
 const m = new Map();
 return {getItem:k=>m.get(k) ?? null, setItem:(k,v)=>m.set(k,v), removeItem:k=>m.delete(k), values:()=>Array.from(m.values())};
};
const getModule = async () => {assert.ok(existsSync(file), 'protected store has not been implemented'); return import(file)};
test('explicit conversion removes plaintext only after verification and reopens diary + local draft', async () => {
 const {createVault,VAULT_KEY} = await getModule(); const s=memory(), a=createVault(s), data=createInitialData(); data.profile.userName='Синтетическое имя';
 const raw=JSON.stringify(data);s.setItem(DATA_STORAGE_KEY,raw);
 await a.enable(pass,data,raw);
 assert.equal(s.getItem(DATA_STORAGE_KEY),null);
 await a.saveDraft({text:'Синтетический черновик'}); await a.saveDiary(data);
 assert.ok(s.getItem(VAULT_KEY));assert.doesNotMatch(s.values().join(''), /Синтетическ|test passphrase/);
 const b=createVault(s);await assert.rejects(b.unlock('не тот пароль'));assert.equal(b.open,false);
 const restored=await b.unlock(pass);assert.deepEqual(restored.diary,data);assert.equal(restored.draft.text,'Синтетический черновик');
 await b.saveDiary(data,true);assert.equal((await createVault(s).unlock(pass)).draft,null);
});
test('changed legacy data, quota failure and damaged ciphertext never start a fresh diary', async () => {
 const {createVault,VAULT_KEY}=await getModule();const s=memory(),data=createInitialData(),a=createVault(s);
 s.setItem(DATA_STORAGE_KEY,'changed');await assert.rejects(a.enable(pass,data,'old'));assert.equal(s.getItem(DATA_STORAGE_KEY),'changed');assert.equal(s.getItem(VAULT_KEY),null);
 const raw=JSON.stringify(data); s.setItem(DATA_STORAGE_KEY,raw);
 await assert.rejects(createVault({...s,setItem:()=>{throw Error('quota')}}).enable(pass,data,raw));assert.equal(s.getItem(DATA_STORAGE_KEY),raw);
 await a.enable(pass,data,raw);s.setItem(VAULT_KEY,'damaged');await assert.rejects(createVault(s).unlock(pass));
 await assert.rejects(a.saveDiary(data));assert.equal(s.getItem(VAULT_KEY),'damaged');assert.equal(s.getItem(DATA_STORAGE_KEY),null);
});
test('unprotected save refuses plaintext once this device has a vault', async () => {
 const {saveLocalData}=await import('../js/data.js');const {VAULT_KEY}=await getModule();
 const s=memory();globalThis.localStorage=s;s.setItem(VAULT_KEY,'existing');
 try{assert.equal(saveLocalData(createInitialData()),false);assert.equal(s.getItem(DATA_STORAGE_KEY),null);}
 finally{delete globalThis.localStorage;}
});

test('enabling protection preserves the current tab-only draft across the first reload', async () => {
 const {createVault} = await getModule(), s=memory(), data=createInitialData();
 const draft={id:'fear_test', step:1, text:'TEST_UNFINISHED', planIfWorst:'TEST_PLAN'};
 const raw=JSON.stringify(data);s.setItem(DATA_STORAGE_KEY,raw);
 await createVault(s).enable(pass,data,raw,draft);
 assert.doesNotMatch(s.values().join(''), /TEST_UNFINISHED|TEST_PLAN/);
 assert.deepEqual((await createVault(s).unlock(pass)).draft,draft);
});

test('a concurrent legacy edit is retained; cleanup interruption also retains a verified copy', async () => {
 const {createVault,VAULT_KEY}=await getModule();
 const s=memory(), data=createInitialData(), raw=JSON.stringify(data);
 const newer=JSON.stringify({...data,profile:{...data.profile,userName:'UPDATED_TEST'}});
 s.setItem(DATA_STORAGE_KEY,newer);
 await assert.rejects(createVault(s).enable(pass,data,raw),/другой вкладке/);
 assert.equal(s.getItem(DATA_STORAGE_KEY),newer);assert.equal(s.getItem(VAULT_KEY),null);
 let protectedCopy;
 const interrupted={...s,removeItem:k=>{
   assert.equal(k,DATA_STORAGE_KEY);
   protectedCopy=s.getItem(VAULT_KEY);
   throw Error('interrupted');
 }};
 await assert.rejects(createVault(interrupted).enable(pass,data,newer,{text:'test draft'}),/interrupted/);
 assert.ok(protectedCopy); assert.equal(s.getItem(DATA_STORAGE_KEY),newer);
 const recovered=await createVault(s).unlock(pass);
 assert.equal(recovered.diary.profile.userName,'UPDATED_TEST');
 assert.equal(recovered.draft.text,'test draft');
});
