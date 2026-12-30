// Presence and rituals are optional, transient experiences. Nothing in this
// module receives diary text, stores an answer, or sends a request.
import { icon, renderKoshaSvg } from './kosha-art.js';
import { suggestedPractice, EXERCISES } from './insights.js';
import { startAmbientPurr, stopAmbientPurr } from './audio.js';

const rituals = {
  morning: { label:'Утренняя минутка', prompts:[
    'Как ты спала?', 'Как себя чувствуешь?', 'Что сегодня волнует?',
  ], close:'Пусть сегодня найдётся место для того, что тебе приятно.' },
  evening: { label:'Вечерняя минутка', prompts:[
    'Что сегодня было хорошего?', 'Что получилось преодолеть?', 'Что можно оставить до завтра?',
  ], close:'На сегодня можно остановиться. Если хочется, немного посиди рядом со мной.' },
};

export function quietChoices(waves) {
  const pick = suggestedPractice(waves);
  return `<section class="quiet-choices" aria-label="Ещё немного времени для себя">
    <details class="details-box"><summary>Минутка для себя ${icon('chevronDown',15)}</summary>
      <p class="small muted">Три вопроса, около минуты. Любой можно пропустить.</p>
      <div class="ritual-links">${Object.entries(rituals).map(([id,r]) =>
        `<button type="button" class="btn btn-secondary" data-ritual="${id}">${r.label}</button>`).join('')}</div>
    </details>
    ${pick ? `<details class="details-box" data-recommended><summary>Что раньше помогало ${icon('chevronDown',15)}</summary>
      <p class="small">После упражнения «${pick.label}» оценка тревоги снижалась в ${pick.lighter} из ${pick.count} сеансов с двумя оценками. Можно попробовать снова.</p>
      <button type="button" class="btn btn-secondary" data-quick="${pick.id}">Открыть «${pick.label}»</button>
    </details>` : ''}
  </section>`;
}

function topbar(first) {
  const id = Object.hasOwn(EXERCISES, first) ? first : 'sigh';
  return `<header class="quiet-topbar">
    <button type="button" data-nav="home">${icon('back',18)} На главную</button>
    <button type="button" data-quick="${id}">${icon('wave',18)} Меня накрывает</button>
  </header>`;
}

export function quietScreen(style, first) {
  const art = style === 'disney' ? 'disney' : 'pixar';
  return `<main class="screen no-nav quiet-room">
    ${topbar(first)}
    <div class="quiet-center"><div class="quiet-heading"><h1>Просто побудь со мной</h1>
      <p>Я рядом. Можно ничего не делать.</p></div>
      <button type="button" class="quiet-cat" data-pet-quiet aria-label="Погладить Кошу">
        ${renderKoshaSvg({ style:art, mood:'calm', size:480, label:'' })}
      </button>
      <p class="small quiet-whisper" role="status">Можно погладить Кошу.</p>
    </div>
    <button type="button" class="quiet-sound" data-quiet-sound aria-pressed="false">Включить мурчание</button>
    <p class="tiny quiet-audio-note">Тихая имитация мурчания</p>
  </main>`;
}

export function ritualStart(kind) {
  return {kind: Object.hasOwn(rituals,kind) ? kind : 'morning', step:0};
}
export function advanceRitual({kind,step}) {
  return step < rituals[kind].prompts.length ? {kind,step:step+1} : null;
}

export function ritualScreen(draft, first) {
  const {kind,step} = draft;
  const r = rituals[kind];
  const question = r.prompts[step];
  return `<main class="screen no-nav quiet-ritual">${topbar(first)}
    <div class="ritual-content">
      <span class="topbar-meta">${r.label}${question ? ' · ' + (step+1) + ' из ' + r.prompts.length : ''}</span>
      <h1 class="page-title">${question || (kind === 'morning' ? 'Пожелание на утро' : 'Время для отдыха')}</h1>
      ${question ? `<p class="subtitle">Можно ответить про себя или записать пару слов. Ответ исчезнет при переходе дальше.</p>
        <label class="field"><span class="small">Только для себя, необязательно</span>
        <textarea rows="2" maxlength="320" class="textarea" autocomplete="off" spellcheck="false" placeholder="Мой ответ"></textarea></label>
        <button type="button" class="btn btn-primary btn-full" data-ritual-next>Дальше</button>
        <button type="button" class="btn btn-ghost btn-full" data-ritual-next>Пропустить</button>`
      : `<p class="subtitle">${r.close}</p>
         ${kind === 'evening' ? '<button type="button" class="btn btn-secondary btn-full" data-nav="quiet">Побыть с Кошей</button>' : ''}
         <button type="button" class="btn btn-primary btn-full" data-nav="home">На главную</button>`}
    </div>
  </main>`;
}

// No animation loop or autonomous audio. Taps, strokes, Enter and Space give
// the same single response. All temporary resources belong to this route.
export function bindQuiet(root, leave) {
  const cat = root.querySelector('[data-pet-quiet]');
  const toggle = root.querySelector('[data-quiet-sound]');
  const whisper = root.querySelector('.quiet-whisper');
  const img = cat?.querySelector('img');
  let timer = null, on = false, contact = null;
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const abort = new AbortController();
  const options = {signal:abort.signal};
  const resetSound = () => {
    if (on) stopAmbientPurr();
    on = false;
    if (toggle) { toggle.setAttribute('aria-pressed','false'); toggle.textContent = 'Включить мурчание'; }
  };
  doc.addEventListener('keydown', e => { if (e.key === 'Escape') leave(); }, options);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) resetSound(); }, options);
  win.addEventListener('pagehide',resetSound,options);
  if (img) {
    const calm = img.getAttribute('src');
    const happy = calm.replace('-calm.webp','-happy.webp');
    const pet = () => {
      clearTimeout(timer);
      img.setAttribute('src',happy);
      if (whisper.textContent !== 'Москва прикрыла глаза.') whisper.textContent = 'Москва прикрыла глаза.';
      timer = setTimeout(() => { img.setAttribute('src',calm); whisper.textContent = 'Можно погладить Кошу.'; }, 2200);
    };
    cat.addEventListener('click',pet,options);
    cat.addEventListener('pointerdown',e => { contact = e.isPrimary === false ? null : {id:e.pointerId,x:e.clientX,y:e.clientY}; },options);
    cat.addEventListener('pointermove',e => {
      if (contact?.id === e.pointerId && Math.hypot(e.clientX-contact.x,e.clientY-contact.y) >= 12) {
        contact = null; pet();
      }
    },options);
    for (const event of ['pointerup','pointercancel','pointerleave']) cat.addEventListener(event,() => { contact = null; },options);
    toggle.addEventListener('click',() => {
      if (on) return resetSound();
      try { on = startAmbientPurr() === true; } catch { on = false; }
      toggle.setAttribute('aria-pressed',String(on));
      toggle.textContent = on ? 'Выключить мурчание' : 'Включить мурчание';
      if (!on) whisper.textContent = 'Звук недоступен. Можно остаться в тишине.';
    },options);
  }
  return () => { abort.abort(); clearTimeout(timer); resetSound(); };
}
