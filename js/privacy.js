// Local-only vault; fixed v1 parameters, fresh random IV for every encryption.
// Keys are non-extractable and live in memory, never in storage.
import { DATA_STORAGE_KEY, VAULT_KEY, readDataset } from './data.js';
export { VAULT_KEY };
const enc = new TextEncoder(), dec = new TextDecoder();
const random = n => crypto.getRandomValues(new Uint8Array(n));
function b64(bytes) {
 let s = '';
 for(let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(s);
}
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function derive(pass,salt) {
 const key=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},key,
   {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function seal(key,field,json) {
 const iv=random(12);
 const out=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode('kosha:v1:'+field)},key,enc.encode(json));
 return {iv:b64(iv),body:b64(new Uint8Array(out))};
}
async function read(key,field,entry) {
 const out=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(entry.iv),additionalData:enc.encode('kosha:v1:'+field)},key,bytes(entry.body));
 return JSON.parse(dec.decode(out));
}
export function createVault(storage) {
 let key=null, revision=null, queue=Promise.resolve();
 const conflict=()=>{throw Error('Дневник изменился в другой вкладке. Запись остановлена.');};
 const serialized = fn => {const next=queue.then(fn);queue=next.catch(()=>{});return next;};
 function availableRevision() {
   if(!key || revision!==storage.getItem(VAULT_KEY)) conflict();
 }
 function write(field,json,clearDraft=false) {
   return serialized(async()=>{
     availableRevision();const v=JSON.parse(revision);
     v[field]=await seal(key,field,json);
     if(clearDraft) v.draft=await seal(key,'draft','null');
     availableRevision();const next=JSON.stringify(v);
     storage.setItem(VAULT_KEY,next);revision=next;
   });
 }
 return {
   get open(){return !!key;},
   async enable(pass,data,expectedLegacy,draft=null) {
     if(pass.length<12) throw Error('Нужно не менее 12 символов.');
     if(expectedLegacy!==null) readDataset(JSON.parse(expectedLegacy)); // Never migrate malformed source.
     readDataset(data);
     const raw=JSON.stringify(expectedLegacy === null ? data : JSON.parse(expectedLegacy)), salt=random(16), k=await derive(pass,salt);
     const draftJson=JSON.stringify(draft);
     const next=JSON.stringify({v:1,salt:b64(salt),diary:await seal(k,'diary',raw),draft:await seal(k,'draft',draftJson)});
     const check=JSON.parse(next);
     if(JSON.stringify(await read(k,'diary',check.diary))!==raw || JSON.stringify(await read(k,'draft',check.draft))!==draftJson) throw Error('Не удалось проверить копию.');
     if(storage.getItem(VAULT_KEY)!==null || storage.getItem(DATA_STORAGE_KEY)!==expectedLegacy) conflict();
     storage.setItem(VAULT_KEY,next);
     if(storage.getItem(VAULT_KEY)!==next) throw Error('Не удалось записать защищённую копию.');
     // If cleanup fails or the page closes here, retain BOTH copies for explicit recovery.
     storage.removeItem(DATA_STORAGE_KEY);
     if(storage.getItem(DATA_STORAGE_KEY)!==null) throw Error('Открытая копия осталась на устройстве.');
     revision=next;key=k;
   },
   async unlock(pass){
     const raw=storage.getItem(VAULT_KEY), v=JSON.parse(raw);
     if(v?.v!==1 || bytes(v.salt).length!==16) throw Error('Неизвестный формат защиты.');
     const k=await derive(pass,bytes(v.salt));
     const diary=await read(k,'diary',v.diary),draft=await read(k,'draft',v.draft);
     readDataset(diary);
     if(storage.getItem(VAULT_KEY)!==raw)conflict();
     key=k;revision=raw;
     return {diary,draft};
   },
   saveDiary:(data,clearDraft=false)=>write('diary',JSON.stringify(data),clearDraft),
   saveDraft:draft=>write('draft',JSON.stringify(draft)),
   wait:()=>queue,
 };
}
