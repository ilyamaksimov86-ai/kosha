import { createVault, VAULT_KEY } from './privacy.js';
import { DATA_STORAGE_KEY } from './data.js';

let release;
function holdWriter() {
 if(release) return Promise.resolve();
 if(!navigator.locks) return Promise.reject(Error('В этом браузере недоступна безопасная работа с вкладками.'));
 return new Promise((ok,fail)=>{
   navigator.locks.request('kosha-protected-writer-v1',{ifAvailable:true},lock=>{
     if(!lock) return fail(Error('Закрой другие вкладки Коши и попробуй снова.'));
     return new Promise(done=>{release=()=>{release=null;done();};ok();});
   }).catch(fail);
 });
}
let backend;
const store=()=>backend ||= createVault(localStorage);
export const privacy={
 get open(){return Boolean(backend?.open);},
 get installed(){try{return localStorage.getItem(VAULT_KEY)!==null;}catch{return true;}},
 saveDiary:(data,clear)=>store().saveDiary(data,clear),
 saveDraft:d=>store().saveDraft(d),
 wait:()=>store().wait()
};
function markup(message,setup=false){
 return '<h1 class="page-title">'+(setup?'Защитить дневник':'Дневник закрыт')+'</h1><p class="subtitle">'+message+'</p>'+
 '<form><div class="field"><label>Пароль<input class="input" type="password" name="pass" autocomplete="'+(setup?'new-password':'current-password')+'" required '+(setup?'minlength="12"':'')+'></label></div>'+
 (setup?'<div class="field"><label>Повтори пароль<input class="input" type="password" name="again" autocomplete="new-password" required></label></div>':'')+
 '<p class="small muted" role="alert"></p><button class="btn btn-primary btn-full">'+(setup?'Зашифровать на устройстве':'Открыть')+'</button>'+
 (setup?'<button type="button" class="btn btn-ghost btn-full" data-cancel>Отмена</button>':'')+'</form>'+
 (setup?'':'<details class="details-box mt-16"><summary>Меня накрывает · помощь без входа</summary><p>Если удобно, почувствуй опору под стопами. Найди глазами три предмета рядом. Какого они цвета? Можно остановиться в любой момент.</p><p class="small muted">Здесь ничего не записывается.</p></details>');
}
function prompt(root,content,action,onCancel) {
 root.innerHTML=content;
 const f=root.querySelector('form'), msg=f.querySelector('[role=alert]'), btn=f.querySelector('button');
 f.onsubmit=async e=>{
   e.preventDefault(); if(btn.disabled)return;
   const pass=f.elements.pass.value;
   if(f.elements.again && f.elements.again.value!==pass){msg.textContent='Пароли не совпадают.';return;}
   btn.disabled=true;if(f.querySelector('[data-cancel]'))f.querySelector('[data-cancel]').disabled=true;
   try{await action(pass);}
   catch(err){msg.textContent=err?.message||'Не удалось открыть дневник.';f.elements.pass.value='';f.elements.pass.focus();}
   finally{btn.disabled=false;if(f.querySelector('[data-cancel]'))f.querySelector('[data-cancel]').disabled=false;}
 };
 if(onCancel)f.querySelector('[data-cancel]').onclick=onCancel;
}
export async function privacyGate(root) {
 if(!privacy.installed)return null;
 const screen=document.createElement('main');screen.className='screen no-nav';root.replaceChildren(screen);
 return new Promise(resolve=>{
   prompt(screen,markup('Введи пароль этого устройства. Без него расшифровать записи нельзя.'),async pass=>{
     await holdWriter(); let out;
     try{out=await store().unlock(pass);} catch{release?.();throw Error('Проверь пароль. Если файл повреждён, нужна резервная копия. Записи не изменены.');}
     const legacy=localStorage.getItem(DATA_STORAGE_KEY);
     if(legacy!==null){
       let equal=false;
       try{equal=JSON.stringify(JSON.parse(legacy))===JSON.stringify(out.diary);}catch{}
       if(!equal){
         // Never overwrite a second, divergent diary after interrupted conversion.
         screen.innerHTML='<h1>Две локальные копии</h1><p>Обе сохранены. Экспортируй обе версии для восстановления. Эти файлы открытые: храни их в надёжном месте.</p>';
         for(const [name,raw] of [['открытая',legacy],['защищённая',JSON.stringify(out.diary)]]){
           const a=document.createElement('a');a.textContent='Скачать: '+name;a.className='btn btn-secondary btn-full';a.download='kosha-'+name+'.json';a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));screen.append(a);
         }
         return;
       }
       if(!window.confirm('Шифрование раньше прервалось. Защищённая и открытая копии совпадают. Удалить открытую копию и войти?')){release?.();throw Error('Обе копии сохранены.');}
       localStorage.removeItem(DATA_STORAGE_KEY);
     }
     screen.replaceChildren();resolve(out);
   });
 });
}
export function privacySettings(open){
 return '<section class="card mt-16"><h2 class="section-title">Защита дневника</h2><p class="small muted">'+(open?
 'Дневник и черновик мысли зашифрованы на этом устройстве. GitHub отключён. Пароль нужен при входе и при возвращении во вкладку.':
 'Сейчас дневник не зашифрован. Можно защитить его паролем на этом устройстве. После этого черновик мысли тоже будет сохраняться зашифрованным, без отправки в GitHub.')+
 '</p><button type="button" class="btn btn-secondary btn-full" data-privacy>'+ (open?'Закрыть дневник':'Включить защиту')+'</button></section>';
}
export function configurePrivacy(root,{data,draft,blocked,toast,onLock}){
 const button=root.querySelector('[data-privacy]');if(!button)return;
 button.onclick=async()=>{
   if(privacy.open)return onLock();
   if(blocked())return toast('Сначала отключи GitHub и дождись сохранения дневника.',{isError:true});
   if(!crypto.subtle || !navigator.locks)return toast('Для защиты нужен современный браузер и HTTPS.',{isError:true});
   const modal=document.createElement('dialog');modal.className='card';modal.style.cssText='max-width:min(90vw,28rem);max-height:85dvh;overflow:auto;margin:auto';
   const close=()=>{modal.close();modal.remove();};document.body.append(modal);
   const raw=localStorage.getItem(DATA_STORAGE_KEY);
   prompt(modal,markup('Закрой остальные вкладки Коши. Придумай пароль от 12 символов: сброса нет. Защита действует только здесь. Прежние экспорты, копии в GitHub, его история и другие устройства не изменятся.',true),async pass=>{
     try{
       if(blocked())throw Error('Сначала отключи GitHub и сохрани изменения.');
       await holdWriter();await store().enable(pass,data,raw,draft);
     } catch(err){release?.();throw err;}
     location.reload();
   },close);
   modal.addEventListener('cancel',e=>{e.preventDefault();if(!modal.querySelector('button').disabled)close();});
   modal.showModal();
 };
}

// Conceal the UI immediately on backgrounding, without discarding an unfinished
// form or interrupting a pending save. A full page close also drops the key.
export function installScreenCurtain(root, stopSensitiveInputs) {
 let curtain=null;
 const conceal=()=>{
   if(curtain||!privacy.open)return;
   stopSensitiveInputs();
   root.style.visibility='hidden';root.inert=true;
   document.getElementById('toast-root').style.visibility='hidden';
   curtain=document.createElement('dialog');
   curtain.setAttribute('aria-label','Дневник закрыт');
   curtain.className='screen no-nav';curtain.style.cssText='position:fixed;inset:0;border:0;margin:0 auto;width:100%;max-width:32rem;height:100%;max-height:100%;overflow:auto;background:#faf5ee;padding:2rem 1.25rem';
   document.body.append(curtain);
   prompt(curtain,markup('Введи пароль, чтобы вернуться. Незавершённая форма остаётся в этой вкладке.'),async pass=>{
     try{await createVault(localStorage).unlock(pass);}catch{throw Error('Не удалось открыть дневник. Проверь пароль.');}
     if(document.visibilityState!=='visible')throw Error('Вернись во вкладку, чтобы продолжить.');
     curtain.close();curtain.remove();curtain=null;root.style.visibility='';root.inert=false;
     document.getElementById('toast-root').style.visibility='';
   });
   curtain.addEventListener('cancel',e=>e.preventDefault());
   curtain.showModal();
 };
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')conceal();});
 window.addEventListener('pagehide',conceal);
}
