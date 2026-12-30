import { PRACTICES } from './practice-scripts.js';
import { playSoundscape } from './audio.js';
import { icon } from './kosha-art.js';

const formatTime = n => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0');
export function cueAt(session, elapsed) {
  return session.cues.findLast(cue => elapsed >= cue[0])?.[1] || '';
}
const defaultAudio = {
  async load(id, signal) {
    // Cached whole-file responses are not Range responses. A local blob URL
    // lets the native media player seek/resume on iOS, including offline.
    const res = await fetch(new URL('../assets/voice/practices/' + id + '.mp3', import.meta.url), { signal });
    if (!res.ok) throw Error('Аудиозапись не загрузилась');
    const url = URL.createObjectURL(await res.blob());
    try {
      const track = new Audio(url);
      track.preload = 'auto';
      return { track, release() {
        track.pause();
        track.removeAttribute('src');
        track.load();
        URL.revokeObjectURL(url);
      }};
    } catch (e) { URL.revokeObjectURL(url); throw e; }
  },
  rain: seconds => playSoundscape('rain', seconds)
};

// State is ephemeral. An app-wide re-render can rebind the view without
// reopening the audio. Selecting a new practice always starts silent.
export function createPracticePlayer(env = defaultAudio, notify = () => {}) {
  let session = null, audio = null, request = null, hush = null;
  let phase = 'list', rain = false, message = '', generation = 0;
  const elapsed = () => Math.min(session?.duration || 0, audio?.track.currentTime || 0);
  function stopRain() { hush?.(); hush = null; }
  function applyRain() {
    stopRain();
    if (!rain || phase !== 'playing') return;
    try { hush = env.rain(Math.max(.25, session.duration - elapsed())); }
    catch { rain = false; message = 'Дождь недоступен. Можно продолжить без фона.'; }
  }
  function release() {
    ++generation;
    request?.abort(); request = null;
    stopRain();
    if (audio) {
      const { track } = audio;
      track.onended = track.onerror = track.ontimeupdate = track.onpause = track.onplaying = track.onwaiting = null;
      audio.release(); audio = null;
    }
  }
  function reset() {
    release(); session = null; phase = 'list'; rain = false; message = '';
    notify();
  }
  async function select(id) {
    const picked = PRACTICES.find(p => p.id === id);
    if (!picked) return;
    release(); session = picked; rain = false; phase = 'loading'; message = '';
    request = new AbortController();
    const turn = generation;
    notify();
    try {
      const loaded = await env.load(id, request.signal);
      if (turn !== generation) { loaded.release(); return; }
      audio = loaded; phase = 'ready';
      const { track } = audio;
      track.onended = () => {
        stopRain(); phase = 'ended'; message = 'Практика закончилась. Можно выбрать другую или вернуться на главную.'; notify();
      };
      track.onplaying = () => { if (phase === 'starting' || phase === 'buffering') { phase = 'playing'; applyRain(); notify(); } };
      track.onwaiting = () => { if (phase === 'playing') { stopRain(); phase = 'buffering'; notify(); } };
      track.onpause = () => {
        // Native pause events are queued. Ignore one delivered after a new Play.
        if (track.paused !== false && !track.ended && ['starting','playing','buffering'].includes(phase)) { stopRain(); phase = 'paused'; notify(); }
      };
      track.onerror = () => { stopRain(); phase = 'error'; message = 'Запись недоступна. Полный текст можно прочитать ниже.'; notify(); };
      track.ontimeupdate = () => notify();
    } catch {
      if (turn !== generation) return;
      phase = 'error'; message = 'Запись недоступна. Полный текст можно прочитать ниже.';
    }
    notify();
  }
  async function play() {
    if (!audio || !['ready', 'paused', 'ended'].includes(phase)) return;
    // A previously interrupted play() may reject after this new attempt starts.
    const turn = ++generation;
    if (phase === 'ended') audio.track.currentTime = 0;
    phase = 'starting'; message = ''; notify();
    try { await audio.track.play(); }
    catch {
      if (turn !== generation || phase !== 'starting') return;
      phase = 'paused'; message = 'Не удалось начать воспроизведение. Попробуй ещё раз или открой текст ниже.'; notify();
    }
  }
  function pause() {
    if (!audio || !['playing','starting','buffering'].includes(phase)) return;
    phase = 'paused'; audio.track.pause(); stopRain(); notify();
  }
  function stop() {
    if (!audio) return;
    phase = 'ready'; audio.track.pause(); audio.track.currentTime = 0;
    message = 'Практика остановлена.'; stopRain(); notify();
  }
  function toggleRain() {
    rain = !rain; message = ''; applyRain(); notify();
  }
  return { select, play, pause, stop, reset, toggleRain, get state() {
    return { session, phase, rain, message, elapsed: elapsed() };
  }};
}

let region = null, lifetime = null, currentId = undefined;
const player = createPracticePlayer(defaultAudio, update);
export function closePractices() {
  lifetime?.abort(); lifetime = null;
  region = null; currentId = undefined; player.reset();
}

export function practiceScreen() {
  return `<main class="screen no-nav">
    <header class="topbar">
      <button class="icon-btn" type="button" data-nav="home" aria-label="На главную">${icon('back',18)}</button>
      <span class="topbar-meta">Несколько минут для себя</span>
    </header>
    <h1 class="page-title">Голосовые практики</h1>
    <div class="mt-12" data-practice-region></div>
    <button type="button" class="btn btn-ghost btn-full mt-16" data-quick="sigh">Меня накрывает</button>
  </main>`;
}

function listView() {
  return `<p class="subtitle">Выбери, что тебе сейчас ближе. Запись начнётся только по твоей кнопке.</p>
    <section class="card mt-16" aria-label="Выбрать практику">
    ${PRACTICES.map(s => `<div class="exercise-line"><button type="button" class="exercise-go" data-practice-id="${s.id}">
      <strong>${s.title}</strong><span>${s.duration / 60} мин · ${s.intro}</span></button></div>`).join('')}
    </section>`;
}
function detailView(s) {
  return `<button type="button" class="btn btn-ghost" data-practice-list>${icon('back',15)} Все практики</button>
    <section class="card mt-12">
      <span class="topbar-meta">Практика · ${s.duration / 60} мин</span>
      <h2 class="section-title mt-8" tabindex="-1" data-practice-title>${s.title}</h2>
      <p>${s.intro}</p>
      <p class="mt-16" data-practice-cue></p>
      <p class="small muted tabular mt-8" data-practice-time></p>
      <div class="stack-sm mt-12">
        <button class="btn btn-primary btn-full" type="button" data-practice-play></button>
        <button class="btn btn-secondary btn-full" type="button" data-practice-stop>Остановить</button>
        <button class="btn btn-ghost btn-full" type="button" data-practice-rain aria-pressed="false">Фон: тихий дождь</button>
      </div>
      <p class="small muted mt-8" data-practice-status role="status"></p>
    </section>
    <details class="details-box mt-12"><summary>Прочитать без звука ${icon('chevronDown',16)}</summary>
      ${s.cues.map(([offset,text]) => `<p><span class="small muted">${formatTime(offset)}</span><br>${text}</p>`).join('')}
    </details>
    <p class="small muted mt-12">Запись озвучена синтезированным русским голосом. Приложение не включает микрофон и не озвучивает записи дневника.</p>`;
}
function update() {
  if (!region?.isConnected) return;
  const { session, phase, rain, message, elapsed } = player.state;
  const id = session?.id || null;
  if (currentId !== id) {
    region.innerHTML = session ? detailView(session) : listView();
    currentId = id;
  }
  if (!session) return;
  const node = q => region.querySelector('[data-practice-' + q + ']');
  const content = (q, txt) => { const el = node(q); if (el.textContent !== txt) el.textContent = txt; };
  const active = ['starting','buffering','playing'].includes(phase);
  const labels = { loading:'Загружается запись…', ready:'Слушать', paused:'Продолжить', ended:'Послушать ещё раз', error:'Загрузить запись ещё раз' };
  content('play', active ? 'Пауза' : labels[phase]);
  node('play').disabled = phase === 'loading';
  node('stop').disabled = !active && phase !== 'paused';
  node('rain').setAttribute('aria-pressed', String(rain));
  content('rain', 'Фон: тихий дождь · ' + (rain ? 'вкл' : 'выкл'));
  content('cue', ['ready','loading','error','ended'].includes(phase) ? '' : cueAt(session, elapsed));
  content('time', formatTime(elapsed) + ' / ' + formatTime(session.duration));
  content('status', message || (phase === 'paused' ? 'На паузе.' : phase === 'buffering' ? 'Загружается звук…' : ''));
}

export function bindPractices(root) {
  const next = root.querySelector('[data-practice-region]');
  if (!next) return;
  lifetime?.abort();
  lifetime = new AbortController();
  const options = { signal:lifetime.signal };
  region = next; currentId = undefined; update();
  region.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || !region.contains(button)) return;
    if (button.hasAttribute('data-practice-id')) {
      void player.select(button.dataset.practiceId);
      region.querySelector('[data-practice-title]')?.focus();
    } else if (button.hasAttribute('data-practice-list')) {
      const id = player.state.session?.id; player.reset();
      region.querySelector('[data-practice-id="' + id + '"]')?.focus();
    } else if (button.hasAttribute('data-practice-play')) {
      const { phase, session } = player.state;
      if (phase === 'error') void player.select(session.id);
      else if (['playing','buffering','starting'].includes(phase)) player.pause();
      else void player.play();
    } else if (button.hasAttribute('data-practice-stop')) player.stop();
    else if (button.hasAttribute('data-practice-rain')) player.toggleRain();
  }, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) player.pause(); }, options);
  window.addEventListener('pagehide', () => player.pause(), options);
}
