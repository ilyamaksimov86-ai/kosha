import { icon } from './kosha-art.js';
import { uid } from './data.js';
import { SOUNDS, nextMorning, preference, setPreference } from './moments.js';
import { playSoundscape, stopGuide, speakGuide, guidePlaying } from './audio.js';
import { reward } from './companion.js';

let end = 0, timer = null, silence = null;
let dimTimer = null;
let currentSound = '', duration = 0;
const clock = time => new Date(time).toLocaleTimeString('ru-RU', {hour:'2-digit',minute:'2-digit'});
const remaining = () => {
  const secs = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  return Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2,'0');
};

export function stopNight() {
  clearTimeout(dimTimer);
  clearInterval(timer);
  timer = null;
  silence?.();
  silence = null;
  stopGuide();
  end = 0;
}

export function morningCard(data, esc, night = false) {
  const notes = data.morningNotes.filter(n => night || (!n.done && n.dueAt <= Date.now()));
  if (!notes.length) return '';
  return `<section class="card morning-list mt-12">
    <h2 class="section-title">${night ? 'Записки до утра' : 'Записка с ночи'}</h2>
    ${notes.map(n => `<details class="details-box">
      <summary>${new Date(n.createdAt).toLocaleDateString('ru-RU',{day:'numeric', month:'long'})} · ${n.done ? 'Прочитано' : n.dueAt > Date.now() ? 'До ' + clock(n.dueAt) : 'Прочитать'} ${icon('chevronDown',15)}</summary>
      <p>${esc(n.text)}</p>
      <div class="row-between">
        ${n.done ? '' : `<button type="button" class="btn btn-secondary" data-read-note="${n.id}">Прочитано</button>`}
        <button type="button" class="btn-danger-ghost" data-delete-note="${n.id}">Удалить</button>
      </div>
    </details>`).join('')}
  </section>`;
}

export function nightScreen(state, cat, esc) {
  const sound = end ? currentSound : preference(state.data,'sound');
  const minutes = end ? duration : preference(state.data,'minutes');
  const symbol = { purr:'paw', rain:'rain', fire:'fire', sea:'wave' };
  return `<main class="screen no-nav night">
    <button type="button" class="wake-night" hidden>Показать настройки</button>
    <header class="topbar">
      <button type="button" class="icon-btn" data-nav="${state.nightFrom}" aria-label="Закрыть ночной режим">${icon('close')}</button>
      <span class="topbar-meta">${end ? 'Звук до ' + clock(end) : 'Москва рядом'}</span>
    </header>
    <h1 class="page-title center">Уснуть с Кошей</h1>
    <div class="night-stage${end ? ' playing' : ''}">
      <div class="crescent"></div>
      ${[1,2,3,4,5,6].map(i=>`<span class="star s${i}">${icon('sparkle', i%2 ? 13 : 9)}</span>`).join('')}
      ${cat({ mood:'sleeping', size:186 })}
    </div>
    <div class="night-sounds" role="group" aria-label="Звуки для сна">
      ${Object.entries(SOUNDS).map(([id,label]) => `<button type="button" data-sound="${id}" aria-pressed="${sound===id}">${icon(symbol[id],22)}${label}${sound === id ? icon('check',13) : ''}</button>`).join('')}
    </div>
    <div class="night-length" role="group" aria-label="Таймер сна">
      ${[10,20,30].map(n=>`<button type="button" data-length="${n}" aria-pressed="${minutes===n}" ${end ? 'disabled' : ''}>${minutes === n ? icon('check',14) : ''}${n} мин</button>`).join('')}
    </div>
    <button type="button" class="btn btn-full btn-primary tabular" data-night-toggle>${end ? 'Остановить · <span id="countdown">'+remaining()+'</span>' : 'Включить · ' + SOUNDS[sound]}</button>
    <p class="small muted center">${end ? 'Звук плавно стихнет к концу таймера.' : 'Оставь экран открытым. При блокировке звук может прерваться.'}</p>
    <button type="button" class="btn btn-ghost" data-night-guide aria-pressed="${guidePlaying()}">${icon('volumeOn',17)} <span>${guidePlaying() ? 'Остановить голос' : 'Послушать Кошу'}</span></button>
    <details class="details-box">
      <summary>Оставить мысль до утра ${icon('chevronDown',16)}</summary>
      <form id="night-form">
        <label class="small" for="night-note">Открою записку на главной в 07:00</label>
        <textarea id="night-note" class="textarea mt-8" rows="2" maxlength="320" required placeholder="К этому можно вернуться утром">${esc(state.nightDraft)}</textarea>
        <button class="btn btn-secondary btn-full mt-8">Сохранить до утра</button>
      </form>
    </details>
    ${morningCard(state.data,esc,true)}
  </main>`;
}

// Let the listener stop immediately. Other controls return on the first tap.
function autoDim(screen) {
  const wake = screen.querySelector('.wake-night');
  const reset = () => {
    if (!screen.isConnected) return;
    clearTimeout(dimTimer);
    screen.classList.remove('dimmed');
    wake.hidden = true;
    if (!end) return;
    dimTimer = setTimeout(() => {
      if (!end || !screen.isConnected || screen.querySelector('details[open], textarea:focus, :focus-visible')) return;
      if (guidePlaying()) return reset();
      screen.classList.add('dimmed');
      wake.hidden = false;
    }, 7000);
  };
  screen.addEventListener('click', () => { if (screen.isConnected) reset(); });
  screen.addEventListener('keydown', reset);
  screen.addEventListener('toggle', reset, true);
  reset();
}

export function bindNight(root, { state, render, toast, persist }) {
  root.querySelectorAll('[data-read-note],[data-delete-note]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.readNote || btn.dataset.deleteNote;
      const n = state.data.morningNotes.find(n => n.id === id);
      if (!n) return;
      if (btn.dataset.readNote) {
        n.done = true;
        n.updatedAt = Math.max(Date.now(), n.updatedAt + 1);
      } else {
        if (!window.confirm('Удалить записку на всех подключённых устройствах?')) return;
        state.data.morningNotes = state.data.morningNotes.filter(n => n.id !== id);
        state.data.deletedIds.unshift({id, deletedAt:Math.max(Date.now(), n.updatedAt + 1)});
      }
      persist();
      render();
    };
  });
  if (state.route !== 'night') return;
  autoDim(root.querySelector('.night'));
  const fail = () => {
    stopNight();
    toast('Не удалось включить звук на этом устройстве.',{isError:true});
    render();
  };
  root.querySelectorAll('[data-sound]').forEach(btn => {
    btn.onclick = () => {
      const kind = btn.dataset.sound;
      if (end && currentSound !== kind) {
        silence?.();
        currentSound = kind;
        try { silence = playSoundscape(kind, Math.max(0.1, (end - Date.now())/1000)); }
        catch { return fail(); }
      }
      setPreference(state.data,'sound',kind);
      persist();
      render();
    };
  });
  root.querySelectorAll('[data-length]').forEach(btn => {
    btn.onclick = () => {
      setPreference(state.data,'minutes',Number(btn.dataset.length));
      persist();
      render();
    };
  });
  root.querySelector('[data-night-toggle]').onclick = () => {
    if (end) stopNight();
    else {
      currentSound = preference(state.data,'sound');
      duration = preference(state.data,'minutes');
      end = Date.now() + duration * 60000;
      try { silence = playSoundscape(currentSound, duration * 60); }
      catch { return fail(); }
      reward(state.data, 'star', toast);
      persist();
      timer = setInterval(() => {
        if (Date.now() >= end) {
          stopNight();
          render();
          return;
        }
        const label = root.querySelector('#countdown');
        if (label) label.textContent = remaining();
      }, 1000);
    }
    render();
  };
  const guide = root.querySelector('[data-night-guide]');
  guide.onclick = () => {
    if (guide.getAttribute('aria-pressed') === 'true') {
      stopGuide();
      return;
    }
    guide.setAttribute('aria-pressed','true');
    guide.querySelector('span').textContent = 'Остановить голос';
    speakGuide('bedtime', () => {
      if (state.route === 'night') render();
      toast('Не удалось включить голос. Проверь звук и обнови приложение.');
    });
  };
  const field = root.querySelector('#night-note');
  field.oninput = () => { state.nightDraft = field.value; };
  root.querySelector('#night-form').onsubmit = async event => {
    event.preventDefault();
    const text = field.value.trim();
    if (!text) return toast('Напиши несколько слов.');
    const now = Date.now();
    state.data.morningNotes.unshift({ id:uid('morning'), text, createdAt:now, updatedAt:now, dueAt:nextMorning(now), done:false });
    state.nightDraft = '';
    field.closest('details').open = false;
    await persist();
    render();
    if (!state.storageError) toast('Записка сохранена до утра.');
  };
}
