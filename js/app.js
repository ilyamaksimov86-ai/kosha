import { configurePrivacy, installScreenCurtain, privacy, privacyGate, privacySettings } from './privacy-ui.js';
import { giveGift, greeting, preference, setPreference, shiftDay, weekStart } from './moments.js';
import { journalScreen, bindJournal } from './calendar.js';
import { nightScreen, bindNight, stopNight } from './night.js';
import { quietScreen, quietChoices, ritualStart, ritualScreen, advanceRitual, bindQuiet } from './quiet.js';
import { homeActions, homeScene } from './home.js';
import { practiceScreen, bindPractices, closePractices } from './practices.js';
import { giftsScreen, reward, bindGifts } from './companion.js';
import { bindReminders, checkReminder, reminderSettings } from './reminders.js';
import { speakGuide, stopGuide } from './audio.js';
import { renderKit, bindKit } from './kit.js';
import { TOPICS, favorites, practiceStats, similarFears, suggestedPractice, topicStats } from './insights.js';
import {
  BODY_PARTS,
  BUTTERFLY_TASKS,
  CAPSULE_MOODS,
  FEAR_HINTS,
  HORIZON_OPTIONS,
  KOSHA_PHRASES,
  computeBodyMap,
  computeCheckTimestamp,
  computeRealityStats,
  computeWaveStats,
  countCompletedButterflies,
  dateKey,
  formatRelativeDays,
  createInitialSyncSettings,
  loadLocalData,
  mergeDatasets,
  readDataset,
  loadSyncSettings,
  saveLocalData,
  saveSyncSettings,
  uid,
} from './data.js';
import {
  icon,
  renderButterfliesOrbit,
  renderButterflyIcon,
  renderKoshaSvg,
  renderTangledThreadSvg,
} from './kosha-art.js';
import {
  playGentleTone,
  playSoftPurrBurst,
  startAmbientPurr,
  stopAmbientPurr,
  triggerHaptic,
} from './audio.js';
import {
  createPairingUrl,
  isGitHubConfigured,
  syncPullAndMerge,
} from './sync.js';

const appEl = document.getElementById('app');
const toastRoot = document.getElementById('toast-root');
const metaTheme = document.getElementById('meta-theme-color');

const restored = await privacyGate(appEl);
const state = {
  data: restored ? readDataset(restored.diary) : loadLocalData(),
  sync: restored ? createInitialSyncSettings() : loadSyncSettings(),
  syncStatus: 'idle', // idle | syncing | synced | error
  route: 'home',
  ritual: null,
  nightFrom: 'home',
  nightDraft: '',
  journalFrom: 'path',
  calendarDay: dateKey(),
  monday: shiftDay(weekStart(dateKey()), -7),
  koshaPhrase: '',
  koshaMoodTemp: '',
  onboardingStep: 0,
  settingsFrom: 'home',
  kitFrom: 'home',
  storageError: false,
  syncDraft: null,

  fearDraft: {
    step: 1,
    anxietyBefore: 6,
    text: '',
    probability: 75,
    horizon: 'two_days',
    topic: '',
    planIfWorst: '',
    savedId: '',
  },

  waveDraft: {
    step: 1,
    bodyParts: [],
    exercises: [],
    quick: false,
    practice: 'breath', // breath | grid | stone
    breathMode: 'sigh', // sigh | calm446
    breathActive: false,
    purrOn: false,
    phaseLabel: 'Нажми, чтобы начать',
    startedAt: 0,
    durationSec: 0,
    beforeScore: 7,
    afterScore: null,
    gridNumbers: [],
    gridNext: 1,
    gridDone: false,
    gridWrong: 0,
    stoneHolding: false,
    stoneSeconds: 0,
    groundChecks: [false, false, false, false, false],
  },

  butterflySelected: 1,
  butterflyCelebration: null,

  eveningTab: 'checks', // checks | feeling
  outcomeNotes: {},

  capsuleDraft: {
    mood: 'quiet',
    note: '',
  },

  pathFilter: 'all', // all | pending | no | partial | yes
  newPlanTrigger: '',
  newPlanAction: '',
};

let pushTimer = null;
let breathTimer = null;
let waveElapsedTimer = null;
let stoneInterval = null;
let phraseTimer = null;
let speechRec = null;

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showToast(msg, { isError = false, ms = 2600 } = {}) {
  const el = document.createElement('div');
  el.className = `toast${isError ? ' error' : ''}`;
  el.textContent = msg;
  toastRoot.replaceChildren(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 200ms ease';
    setTimeout(() => el.remove(), 220);
  }, ms);
}

function setTheme(theme) {
  appEl.classList.remove('theme-wave', 'theme-evening');
  appEl.classList.toggle('theme-night', theme === 'night');
  document.documentElement.classList.toggle('night-sky', theme === 'night');
  let color = '#FAF5EE';
  if (theme === 'wave') {
    appEl.classList.add('theme-wave');
    color = '#EFF4F8';
  } else if (theme === 'evening') {
    appEl.classList.add('theme-evening');
    color = '#F3F6F1';
  }
  if (theme === 'night') color = '#161b2d';
  if (metaTheme) metaTheme.setAttribute('content', color);
}

let draft = restored?.draft && !state.data.fears.some(f=>f.id===restored.draft.id) ? restored.draft : null;
let clearDraftOnCommit = false;
let pending = 0;
const failures = new Set();
async function trackWrite(type, promise) {
  pending++;
  try { await promise; failures.delete(type); return true; }
  catch { failures.add(type); return false; }
  finally {
    pending--;
    state.storageError = failures.size > 0;
    document.getElementById('storage-warning').hidden = !state.storageError;
  }
}
function saveDiary() {
  if (privacy.open) {
    const clear = clearDraftOnCommit;
    return trackWrite('diary', privacy.saveDiary(state.data,clear)).then(ok=>{
      if(ok && clear){clearDraftOnCommit=false;failures.delete('draft');}
      return ok;
    });
  }
  state.storageError = !saveLocalData(state.data);
  document.getElementById('storage-warning').hidden = !state.storageError;
  return !state.storageError;
}
let draftVersion = 0, draftLabel = '';
function rememberDraft() {
  if(state.fearDraft.savedId) return;
  draft = structuredClone(state.fearDraft);
  const forget=appEl.querySelector('[data-forget-draft]');
  if(forget)forget.hidden=!draft.text;
  if(!privacy.open) return; // No plaintext autosave, even on storage or encryption errors.
  const version=++draftVersion;
  const label=msg=>{draftLabel=msg;const el=document.getElementById('draft-status');if(el)el.textContent=msg;};
  label('Сохраняю черновик…');
  void trackWrite('draft',privacy.saveDraft(draft)).then(ok=>{
    if(version===draftVersion)label(ok?'Черновик сохранён на устройстве':'Не удалось сохранить черновик');
  });
}
function persistLocal() {
  const saved=saveDiary();
  if(privacy.installed) return saved;
  if (isGitHubConfigured(state.sync)) {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => void performPullAndMerge(), 1500);
  }
  return saved;
}

let syncRunning = false;
let syncRequested = false;

async function performPullAndMerge({ silent = true, candidate = null } = {}) {
  if(privacy.installed) return;
  const settings = candidate || state.sync;
  if (!isGitHubConfigured(settings)) return;
  if (syncRunning) {
    if (candidate) showToast('Дождись окончания синхронизации');
    else syncRequested = true;
    return;
  }
  syncRunning = true;
  const previous = state.sync;
  state.syncStatus = 'syncing';
  updateSyncButtonIndicators();
  try {
    const res = await syncPullAndMerge(settings, structuredClone(state.data));
    if (state.sync !== previous) return;
    // Keep edits made while the request was in flight.
    state.data = mergeDatasets(state.data, res.data);
    saveDiary();
    state.sync = { ...settings, ghRemoteSha: res.sha, lastSyncAt: Date.now(), lastSyncError: '' };
    state.syncStatus = 'synced';
    if (candidate) state.syncDraft = null;
    if (!saveSyncSettings(state.sync)) {
      showToast('Не удалось сохранить настройки на устройстве', { isError: true });
    } else if (!silent) showToast('Синхронизировано с GitHub');
    if (state.route === 'evening' && !state.capsuleDraft.dirty) loadCapsuleDraft();
    if (['home', 'path', 'evening', 'settings', 'kit', 'gifts', 'calendar', 'letters'].includes(state.route) &&
        (!silent || !appEl.querySelector('input:focus, textarea:focus, details[open]'))) render();
  } catch (err) {
    if (state.sync !== previous) return;
    const message = err?.message || 'Не удалось связаться с GitHub';
    if (!candidate) {
      state.sync.lastSyncError = message;
      saveSyncSettings(state.sync);
    }
    state.syncStatus = candidate ? 'idle' : 'error';
    if (!silent) showToast(message, { isError: true, ms: 5000 });
    if (state.route === 'settings' && !candidate && !appEl.querySelector('input:focus')) render();
  } finally {
    syncRunning = false;
    updateSyncButtonIndicators();
    if (syncRequested) {
      syncRequested = false;
      void performPullAndMerge();
    }
  }
}

function updateSyncButtonIndicators() {
  appEl.querySelectorAll('[data-sync-connect], [data-sync-pull], [data-sync-disconnect]').forEach(btn => {
    btn.disabled = syncRunning;
    if (btn.hasAttribute('data-sync-connect')) {
      btn.textContent = syncRunning ? 'Синхронизация…' : 'Проверить и синхронизировать';
    }
  });
  document.querySelectorAll('[data-sync-indicator]').forEach((el) => {
    el.classList.remove('synced', 'syncing', 'error');
    if (isGitHubConfigured(state.sync)) {
      if (state.syncStatus === 'syncing') el.classList.add('syncing');
      else if (state.syncStatus === 'error') el.classList.add('error');
      else if (state.sync.lastSyncAt) el.classList.add('synced');
    }
  });
}

function guideEnabled() {
  return preference(state.data,'voice') && !state.waveDraft.guideFailed;
}

function guideUnavailable() {
  // A playback failure on one device must not switch off the guide everywhere.
  if (!guideEnabled()) return;
  state.waveDraft.guideFailed = true;
  if (state.route === 'wave') render();
  showToast('Не удалось включить голос. Проверь звук и обнови приложение.', { isError:true });
}

function cleanupWaveTimers() {
  stopGuide();
  clearTimeout(breathTimer);
  breathTimer = null;
  clearInterval(waveElapsedTimer);
  waveElapsedTimer = null;
  clearInterval(stoneInterval);
  stoneInterval = null;
  stopAmbientPurr();
  state.waveDraft.breathActive = false;
  state.waveDraft.phaseLabel = 'Нажми, чтобы начать';
  state.waveDraft.purrOn = false;
  state.waveDraft.stoneHolding = false;
}

function cleanupSpeech() {
  if (speechRec) {
    try {
      speechRec.onend = speechRec.onresult = speechRec.onerror = null;
      speechRec.stop();
    } catch {
      // ignore
    }
    speechRec = null;
  }
}

function navigate(route) {
  toastRoot.replaceChildren();
  if (state.route === 'practices' && route !== 'practices') closePractices();
  if (route === 'practices') stopGuide();
  if (state.route === 'night' && route !== 'night') stopNight();
  if (route === 'night') state.nightFrom = state.route;
  if (['letters','calendar'].includes(route) && !['letters','calendar'].includes(state.route)) {
    state.journalFrom = state.route;
    state.calendarDay = dateKey();
    state.monday = shiftDay(weekStart(dateKey()), -7);
  }
  if (state.route === 'wave' && route !== 'wave' && route !== 'kit') cleanupWaveTimers();
  if (state.route === 'fear' && route !== 'fear') cleanupSpeech();
  if (route !== 'ritual') state.ritual = null;
  if (route === 'settings') state.settingsFrom = state.route;
  if (state.route === 'settings' && route !== 'settings') state.syncDraft = null;
  if (route === 'capsule' || route === 'evening') {
    if (!state.capsuleDraft.dirty || state.capsuleDraft.day !== dateKey()) loadCapsuleDraft();
  }
  if (route === 'evening') state.eveningTab = 'checks';
  state.route = route;
  if (route === 'butterflies') {
    state.butterflyCelebration = null;
    const firstIncomplete = BUTTERFLY_TASKS.find((t) => {
      const e = state.data.butterflies[String(t.id)];
      return !(e && e.checks?.[0] && e.checks?.[1]);
    });
    if (firstIncomplete) state.butterflySelected = firstIncomplete.id;
  }
  render();
  window.scrollTo(0, 0);
}

function startFearFlow() {
  state.fearDraft = draft ? {...draft} : {
    id: uid('fear'),
    step: 1,
    anxietyBefore: 6,
    text: '',
    probability: 75,
    horizon: 'two_days',
    topic: '',
    planIfWorst: '',
    savedId: '',
  };
  navigate('fear');
}

function shuffled16() {
  const arr = Array.from({ length: 16 }, (_, i) => i + 1);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function startWaveFlow(initialScore = 7, bodyPreselect = [], quickExercise = '') {
  cleanupWaveTimers();
  state.waveDraft = {
    step: 1,
    bodyParts: [...bodyPreselect],
    exercises: [],
    quick: false,
    practice: 'breath',
    breathMode: 'sigh',
    breathActive: false,
    purrOn: false,
    phaseLabel: 'Нажми, чтобы начать',
    startedAt: 0,
    durationSec: 0,
    beforeScore: Math.max(1, Math.min(10, Number(initialScore) || 7)),
    afterScore: null,
    gridNumbers: shuffled16(),
    gridNext: 1,
    gridDone: false,
    gridWrong: 0,
    stoneHolding: false,
    stoneSeconds: 0,
    groundChecks: [false, false, false, false, false],
  };
  if (quickExercise) {
    state.waveDraft.quick = true;
    state.waveDraft.beforeScore = null;
    resumePractice(quickExercise);
  } else navigate('wave');
}

function trackExercise(id) {
  const w = state.waveDraft;
  if (!w.exercises.includes(id)) w.exercises.push(id);
}

function resumePractice(id) {
  const w = state.waveDraft;
  w.step = 2;
  w.startedAt = Date.now() - w.durationSec * 1000;
  if (id) {
    w.practice = ['grid','stone'].includes(id) ? id : 'breath';
    if (w.practice === 'breath') w.breathMode = id;
  }
  w.breathActive = Boolean(id && w.practice === 'breath');
  if (w.breathActive) trackExercise(id);
  // The quick shortcut can leave a playing voice practice. Use the same
  // route cleanup as Back/Home before starting any new sound.
  navigate('wave');
  if (w.breathActive) {
    runBreathCycle();
  } else if (id === 'stone' && guideEnabled()) {
    speakGuide('stone',guideUnavailable);
  }
  startWaveTimer();
}

function pausePractice() {
  const w = state.waveDraft;
  w.durationSec = Math.max(0, Math.round((Date.now() - w.startedAt) / 1000));
  cleanupWaveTimers();
}

function formatTodayRu() {
  const d = new Date();
  const formatted = d.toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function anxietyCaption(val) {
  if (val <= 2) return 'почти спокойно';
  if (val <= 4) return 'лёгкий фон';
  if (val <= 6) return 'заметно тревожно';
  if (val <= 8) return 'сильно накрывает';
  return 'очень остро, я рядом';
}

function scoreTone(val) {
  if (val >= 7) return 'high';
  if (val >= 4) return 'mid';
  return 'low';
}

function pluralWaves(n) {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return 'волн';
  if (last === 1) return 'волну';
  if (last >= 2 && last <= 4) return 'волны';
  return 'волн';
}

function probTone(prob) {
  if (prob >= 70) return 'high';
  if (prob >= 40) return 'mid';
  return 'low';
}

function syncBtnClass() {
  if (!isGitHubConfigured(state.sync)) return 'icon-btn';
  if (state.syncStatus === 'syncing') return 'icon-btn sync-dot syncing';
  if (state.syncStatus === 'error') return 'icon-btn sync-dot error';
  if (state.sync.lastSyncAt) return 'icon-btn sync-dot synced';
  return 'icon-btn sync-dot';
}

function renderBottomNav(active) {
  const pendingDue = getDueFears().length;
  return `
<div class="bottom-nav-wrap">
  <nav class="bottom-nav" aria-label="Основная навигация">
    <button type="button" class="nav-item${active === 'home' ? ' active' : ''}" data-nav="home">
      ${icon('sun', 18)}
      <span>Сегодня</span>
    </button>
    <button type="button" class="nav-item${active === 'evening' ? ' active' : ''}" data-nav="evening">
      ${icon('moon', 18)}
      <span>Вечер</span>
      ${pendingDue > 0 ? '<span class="nav-dot" aria-label="Есть записи для проверки"></span>' : ''}
    </button>
    <button type="button" class="nav-item${active === 'path' ? ' active' : ''}" data-nav="path">
      ${icon('path', 18)}
      <span>Мой путь</span>
    </button>
  </nav>
</div>`;
}

function formatCheck(ts) {
  return new Date(ts).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function latestCapsule() {
  return state.data.capsules.filter(c => c.dateKey === dateKey())
    .sort((a, b) => b.updatedAt - a.updatedAt)[0];
}

function loadCapsuleDraft() {
  const today = latestCapsule();
  state.capsuleDraft = { day: dateKey(), mood: today?.mood || 'quiet', note: today?.note || '', base: today?.updatedAt ?? null };
}

function getDueFears() {
  const now = Date.now();
  return state.data.fears
    .filter((f) => f.status === 'pending' && Number(f.checkAt || 0) <= now)
    .sort((a, b) => Number(a.checkAt || 0) - Number(b.checkAt || 0));
}

function getUpcomingFears() {
  const now = Date.now();
  return state.data.fears
    .filter((f) => f.status === 'pending' && Number(f.checkAt || 0) > now)
    .sort((a, b) => Number(a.checkAt || 0) - Number(b.checkAt || 0));
}

/* ---------- Screens ---------- */

function renderKosha(opts = {}) {
  return renderKoshaSvg({ ...opts, style: state.data.profile.artStyle || 'pixar' });
}

function renderStylePicker(compact = false) {
  const current = state.data.profile.artStyle === 'disney' ? 'disney' : 'pixar';
  const items = [
    { id: 'pixar', title: 'Pixar', sub: 'Объёмный 3D', img: './assets/kosha/pixar-calm.webp' },
    { id: 'disney', title: 'Disney', sub: 'Тёплый 2D', img: './assets/kosha/disney-calm.webp' },
  ];
  return `
<div class="style-picker${compact ? ' compact' : ''}" role="radiogroup" aria-label="Стиль Коши">
  ${items
    .map(
      (it) => `
    <button type="button" class="style-card${current === it.id ? ' selected' : ''}" role="radio" tabindex="${current === it.id ? 0 : -1}" aria-checked="${current === it.id}" data-art-style="${it.id}">
      <span class="style-check">${icon('check', 13)}</span>
      <img class="style-preview" src="${it.img}" alt="" decoding="async">
      <span class="style-title">${it.title}</span>
      <span class="style-sub">${it.sub}</span>
    </button>`
    )
    .join('')}
</div>`;
}

function renderOnboarding() {
  setTheme('home');
  const step = state.onboardingStep;
  const dots = [0, 1, 2]
    .map((i) => `<span class="step-dot${i === step ? ' active' : i < step ? ' done' : ''}"></span>`)
    .join('');

  let body = '';
  if (step === 0) {
    body = `
      <div class="onboarding-center">
        <div class="kosha-stage">
          <div class="kosha-ring r2"></div>
          <div class="kosha-ring r1"></div>
          ${renderKosha({ mood: 'calm', size: 196 })}
        </div>
        <h1 class="display-title">Привет, я <span class="accent">Коша</span>.</h1>
        <p class="subtitle">Я — твоя кошка Москва. Вместе можем перевести дыхание или записать то, что тревожит, и вернуться к этому позже.</p>
      </div>
      <div class="flow-footer">
        <button type="button" class="btn btn-primary btn-full" data-quick="${favorites(state.data.kit)[0]?.exercise || 'sigh'}">Меня накрывает</button>
        <button type="button" class="btn btn-secondary btn-full" data-onb-next>Дальше</button>
        <button type="button" class="btn btn-ghost btn-full" data-onb-finish>Пропустить</button>
      </div>
    `;
  } else if (step === 1) {
    body = `
      <div class="onboarding-center">
        <h1 class="page-title">Мысль и факт</h1>
        <p class="subtitle">Запиши, чего боишься, и выбери время проверки. Позже сравни ожидания с тем, что произошло.</p>
        <div class="card mt-20" style="width:100%;text-align:left;">
          <div class="small muted">Пример мысли</div>
          <p class="fear-card-quote">«Я не успею сдать отчёт»</p>
          <div class="small muted">Что случилось вечером</div>
          <p class="subtitle">Я закончила вовремя и отправила отчёт.</p>
        </div>
        <p class="subtitle mt-16">Можно вернуться в любой день. Никаких штрафов за пропуски.</p>
      </div>
      <div class="flow-footer">
        <button type="button" class="btn btn-primary btn-full" data-onb-next>Хочу так</button>
        <button type="button" class="btn btn-ghost btn-full" data-onb-prev>Назад</button>
      </div>
    `;
  } else {
    body = `
      <div class="onboarding-center" style="align-items:stretch;text-align:left;width:100%;">
        <h1 class="page-title center">Познакомимся?</h1>
        <p class="subtitle center">Выбери стиль Москвы — его всегда можно поменять в настройках.</p>
        <div class="mt-12">${renderStylePicker(true)}</div>
        <div class="card mt-12">
          <div class="field">
            <label for="onb-name">Как к тебе обращаться</label>
            <input id="onb-name" class="input" type="text" placeholder="Например, Аня" value="${esc(state.data.profile.userName)}" maxlength="40">
          </div>
          <div class="field">
            <label for="onb-time">Время вечернего разбора</label>
            <input id="onb-time" class="input tabular" type="time" value="${esc(state.data.profile.eveningTime || '21:00')}">
          </div>
        </div>
      </div>
      <div class="flow-footer">
        <button type="button" class="btn btn-primary btn-full" data-onb-finish>Начать с Кошей</button>
        <button type="button" class="btn btn-ghost btn-full" data-onb-prev>Назад</button>
      </div>
    `;
  }

  return `
<main class="screen no-nav">
  <div class="topbar">
    <div class="step-dots" role="img" aria-label="Шаг ${state.route === 'onboarding' ? state.onboardingStep + 1 : state.fearDraft.step} из 3">${dots}</div>
    ${step > 0 ? `<button type="button" class="chip kit-link" data-quick="${favorites(state.data.kit)[0]?.exercise || 'sigh'}">Меня накрывает</button>` : '<span class="topbar-meta">Москва рядом</span>'}
  </div>
  <div class="onboarding-card">${body}</div>
</main>`;
}

function renderHome() {
  setTheme('home');
  const bfDone = countCompletedButterflies(state.data.butterflies);
  const first = favorites(state.data.kit)[0]?.exercise || 'sigh';
  const dueCount = getDueFears().length;
  const todayCapsule = latestCapsule();
  const name = (state.data.profile.userName || '').trim();
  const hello = greeting(state.data);
  const tint = {morning:'#f8eedf',day:'#e6f2ee',evening:'#f7dcd2',night:'#262e49'};
  if (metaTheme) metaTheme.setAttribute('content',tint[hello.period]);

  const subtitle = state.koshaPhrase || hello.line;

  return `
<main class="screen today period-${hello.period}">
  <header class="topbar">
    <span class="topbar-meta">${esc(formatTodayRu())}</span>
    <div class="topbar-actions">
      <button type="button" class="home-butterflies" data-nav="butterflies" aria-label="Бабочки · ${bfDone} из 10">
        ${renderButterflyIcon('#b78e63',23)} Бабочки
      </button>
      <button type="button" class="${syncBtnClass()}" data-nav="settings" data-sync-indicator aria-label="Настройки и синхронизация GitHub">
        ${isGitHubConfigured(state.sync) ? icon('cloud', 18) : icon('settings', 18)}
      </button>
    </div>
  </header>
  <h1 class="display-title">${hello.title}${name ? `, ${esc(name)}` : ''}</h1>
  <p class="subtitle" role="status">${esc(subtitle)}</p>
  ${homeScene(state.data,hello,Boolean(state.koshaMoodTemp))}
  ${homeActions(first,Boolean(todayCapsule))}
  <button type="button" class="btn btn-secondary btn-full kosha-practice-entry" data-nav="practices">
    ${icon('wave', 18)} Голосовые практики
  </button>
  ${quietChoices(state.data.waves)}
  ${state.data.morningNotes.some(n=>!n.done && n.dueAt<=Date.now()) ? '<button type="button" class="btn btn-secondary btn-full mt-12" data-nav="night">Открыть ночную записку</button>' : ''}
  ${dueCount ? `<button type="button" class="btn btn-secondary btn-full mt-12" data-nav="evening">Вечер · к проверке ${dueCount}</button>` : ''}

</main>
${renderBottomNav('home')}`;
}

function renderFearFlow() {
  setTheme('home');
  const d = state.fearDraft;
  const dots = [1, 2, 3]
    .map((i) => `<span class="step-dot${i === d.step ? ' active' : i < d.step ? ' done' : ''}"></span>`)
    .join('');

  if (d.step === 1) {
    const mood = d.anxietyBefore >= 7 ? 'worried' : d.anxietyBefore >= 4 ? 'listening' : 'calm';
    const segs = Array.from({ length: 10 }, (_, i) => {
      const val = i + 1;
      const active = val <= d.anxietyBefore;
      return `<button type="button" class="meter-seg${active ? ` active ${scoreTone(d.anxietyBefore)}` : ''}" data-fear-score="${val}" aria-label="Уровень тревоги ${val} из 10"></button>`;
    }).join('');
    return `
<main class="screen no-nav">
  <div class="topbar">
    <button type="button" class="icon-btn" data-nav="home" aria-label="Закрыть разбор">${icon('close', 18)}</button>
    <div class="step-dots" role="img" aria-label="Шаг ${state.route === 'onboarding' ? state.onboardingStep + 1 : state.fearDraft.step} из 3">${dots}</div>
    <span style="width:40px"></span>
  </div>
  <h1 class="page-title">Насколько тревожно прямо сейчас?</h1>
  <p class="subtitle">Оцени как получится — здесь нет правильной цифры.</p>

  <div class="kosha-stage compact">
    <div class="kosha-ring r1"></div>
    ${renderKosha({ mood, size: 166 })}
  </div>

  <div class="stepper-row">
    <button type="button" class="stepper-btn" data-fear-step-delta="-1" ${d.anxietyBefore === 1 ? 'disabled' : ''} aria-label="Уменьшить">${icon('minus', 20)}</button>
    <div class="stepper-value tabular" id="fear-score-value" role="status">${d.anxietyBefore}</div>
    <button type="button" class="stepper-btn" data-fear-step-delta="1" ${d.anxietyBefore === 10 ? 'disabled' : ''} aria-label="Увеличить">${icon('plus', 20)}</button>
  </div>
  <div class="stepper-caption" id="fear-score-caption">${esc(anxietyCaption(d.anxietyBefore))}</div>
  <div class="meter-segments" id="fear-meter">${segs}</div>
  <div class="meter-legend"><span>1 — спокойно</span><span>10 — сильнее некуда</span></div>

  ${d.anxietyBefore >= 7 ? `
  <div class="center mt-16">
    <button type="button" class="link-inline" data-jump-wave>Слишком сильно для текста? Сначала переждать волну →</button>
  </div>` : ''}

  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-fear-goto="2">Дальше</button>
  </div>
</main>`;
  }

  if (d.step === 2) {
    const progress = Math.min(1, (d.text || '').trim().length / 36);
    const hasSpeech = !privacy.open && typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    return `
<main class="screen no-nav">
  <div class="topbar">
    <button type="button" class="icon-btn" data-fear-goto="1" aria-label="Назад">${icon('back', 18)}</button>
    <div class="step-dots" role="img" aria-label="Шаг ${state.route === 'onboarding' ? state.onboardingStep + 1 : state.fearDraft.step} из 3">${dots}</div>
    <span class="topbar-meta tabular">${d.anxietyBefore}/10</span>
  </div>
  <h1 class="page-title">Чего ты боишься? Одной строкой.</h1>
  <p class="subtitle">Напиши своими словами или выбери пример.</p>
  <p class="small muted" id="draft-status">${privacy.open ? (draftLabel || 'Черновик сохраняется только на этом устройстве') : 'Черновик останется в этой вкладке до её закрытия. Для автосохранения включи защиту в настройках.'}</p>
  <button type="button" class="link-inline" data-forget-draft ${d.text ? '' : 'hidden'}>Удалить черновик</button>

  <div id="tangle-container">${renderTangledThreadSvg(progress)}</div>

  <div class="field">
    <label for="fear-text-input">Твоя мысль</label>
    <textarea id="fear-text-input" class="textarea" rows="2" placeholder="Например: отчёт не понравится, или я всех подведу" maxlength="240">${esc(d.text)}</textarea>
  </div>

  ${hasSpeech ? `
  <button type="button" class="voice-btn" id="voice-input-btn" data-voice-toggle>
    ${icon('mic', 17)}
    <span>Сказать голосом</span>
  </button>` : ''}

  <details class="details-box thought-examples">
    <summary>Примеры мыслей ${icon('chevronDown',16)}</summary>
    <div class="chip-wrap">
    ${FEAR_HINTS.map((h) => `<button type="button" class="chip soft" data-fear-hint="${esc(h)}">${esc(h)}</button>`).join('')}
    </div>
  </details>

  <div class="topic-field">
    <label for="fear-topic">Тема тревоги <span class="muted">· по желанию</span></label>
    ${topicSelect(d.topic, 'fear-topic')}
  </div>
  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" id="fear-next-2" data-fear-goto="3" ${d.text.trim() ? '' : 'disabled'}>Дальше</button>
  </div>
</main>`;
  }

  if (d.step === 3) {
    const tone = probTone(d.probability);
    const probClass = tone === 'high' ? '' : tone;
    return `
<main class="screen no-nav">
  <div class="topbar">
    <button type="button" class="icon-btn" data-fear-goto="2" aria-label="Назад">${icon('back', 18)}</button>
    <div class="step-dots" role="img" aria-label="Шаг ${state.route === 'onboarding' ? state.onboardingStep + 1 : state.fearDraft.step} из 3">${dots}</div>
    <span style="width:40px"></span>
  </div>
  <h1 class="page-title">Насколько ты уверена, что это случится?</h1>
  <p class="subtitle">«${esc(d.text.trim())}»</p>

  <div class="prob-readout">
    <div class="prob-num tabular ${probClass}" id="prob-num">${d.probability}%</div>
    <div class="prob-sub">уверенности прямо сейчас</div>
  </div>

  <input id="prob-slider" class="range-slider" type="range" min="0" max="100" step="5" value="${d.probability}" aria-label="Вероятность события в процентах">
  <div class="meter-legend" style="max-width:100%;"><span>не случится</span><span>точно случится</span></div>

  <div class="mt-20">
    <div class="small muted" style="margin-bottom:8px;font-weight:500;">Когда ты это узнаешь?</div>
    <div class="chip-wrap">
      ${HORIZON_OPTIONS.map((opt) => `
        <button type="button" class="chip${d.horizon === opt.id ? ' selected' : ''}" data-fear-horizon="${opt.id}">${esc(opt.label)}</button>
      `).join('')}
    </div>
  </div>

  <details class="details-box"${d.planIfWorst ? ' open' : ''}>
    <summary>
      <span>Если всё же случится — как справлюсь (необязательно)</span>
      ${icon('chevronDown', 16)}
    </summary>
    <textarea aria-label="Как я справлюсь" id="fear-plan-input" class="textarea" rows="2" placeholder="Один спокойный шаг: что сделаю, если подтвердится" maxlength="240">${esc(d.planIfWorst)}</textarea>
  </details>

  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-fear-save>Записать и отпустить</button>
  </div>
</main>`;
  }

  // Step 4: saved confirmation
  const saved = state.data.fears.find(f => f.id === d.savedId);
  const checkAt = saved?.checkAt;
  return `
<main class="screen no-nav">
  <div class="topbar">
    <span style="width:40px"></span>
    <span class="topbar-meta">${state.storageError ? 'Не сохранено на устройстве' : 'Сохранено'}</span>
    <span style="width:40px"></span>
  </div>
  <div class="onboarding-center">
    <div class="kosha-stage compact">
      <div class="kosha-ring r1"></div>
      ${renderKosha({ mood: 'calm', size: 176 })}
    </div>
    <h1 class="page-title">${state.storageError ? 'Мысль открыта в этой вкладке' : 'Мысль записана.'}</h1>
    <p class="subtitle">Проверка в разделе «Вечер» · ${checkAt <= Date.now() ? 'уже доступна' : formatCheck(checkAt)}. Можно вернуться позже.</p>
    <div class="card mt-16" style="width:100%;text-align:left;">
      <div class="small muted">Твоя мысль</div>
      <div class="fear-card-quote" style="margin:6px 0 8px;">«${esc(d.text.trim())}»</div>
      <span class="prob-pill tabular ${probTone(d.probability)}">Вероятность: ${d.probability}%</span>
      ${d.topic ? `<span class="small muted">${TOPICS[d.topic]}</span>` : ''}
      ${renderSimilar(saved)}
    </div>
  </div>
  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-nav="home">Отпустить до проверки</button>
    <button type="button" class="btn btn-secondary btn-full" data-jump-wave>Переждать волну сейчас</button>
  </div>
</main>`;
}

function formatDuration(seconds) {
  return seconds < 60 ? `${seconds} с` : `${Math.floor(seconds / 60)} мин ${seconds % 60} с`;
}

function renderWaveFlow() {
  setTheme('wave');
  const w = state.waveDraft;

  if (w.step === 1) {
    return `
<main class="screen no-nav">
  <div class="topbar">
    <button type="button" class="icon-btn" data-nav="home" aria-label="Закрыть волну">${icon('close', 18)}</button>
    <span class="topbar-meta">Волна</span>
    <span style="width:40px"></span>
  </div>

  <div class="kosha-stage compact">
    <div class="kosha-ring r2"></div>
    <div class="kosha-ring r1"></div>
    ${renderKosha({ mood: 'breathing', size: 164 })}
  </div>

  <h1 class="page-title center">Где ты сейчас чувствуешь тревогу?</h1>
  <p class="subtitle center">Можно выбрать несколько мест или пропустить.</p>

  <div class="chip-wrap mt-16" style="justify-content:center;">
    ${BODY_PARTS.map((p) => {
      const sel = w.bodyParts.includes(p.id);
      return `<button type="button" class="chip${sel ? ' selected' : ''}" data-wave-body="${p.id}">${esc(p.label)}</button>`;
    }).join('')}
  </div>

  <div class="field mt-20">
    <div class="row-between">
      <label for="wave-before-slider">Сила волны сейчас</label>
      <span class="small tabular" id="wave-before-val" style="font-weight:600;">${w.beforeScore} из 10</span>
    </div>
    <input id="wave-before-slider" class="range-slider" type="range" min="1" max="10" step="1" value="${w.beforeScore}" style="--range-mid:var(--slate);">
  </div>

  ${renderSuggestion()}
  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-wave-start-practice>Переждать волну</button>
    <button type="button" class="btn btn-ghost btn-full" data-wave-skip-body>Пропустить отметку тела</button>
  </div>
</main>`;
  }

  if (w.step === 2) {
    const mins = Math.floor(w.durationSec / 60);
    const secs = String(w.durationSec % 60).padStart(2, '0');
    const cycleSec = w.breathMode === 'sigh' ? '9s' : '14s';
    let practiceBody = '';

    if (w.practice === 'breath') {
      practiceBody = `
        <div class="chip-wrap" style="justify-content:center;">
          <button type="button" class="chip${w.breathMode === 'sigh' ? ' selected' : ''}" data-breath-mode="sigh">Двойной вдох и выдох</button>
          <button type="button" class="chip${w.breathMode === 'calm446' ? ' selected' : ''}" data-breath-mode="calm446">Ритм 4–4–6</button>
        </div>

        <div class="kosha-stage" style="--breath-cycle:${cycleSec};">
          <div class="kosha-ring r2${w.breathActive ? ' breathing' : ''}"></div>
          <div class="kosha-ring r1${w.breathActive ? ' breathing' : ''}"></div>
          ${renderKosha({ mood: w.breathActive ? 'breathing' : 'calm', size: 186 })}
        </div>

        <div class="breath-phase-label" id="breath-phase" role="status">${esc(w.phaseLabel)}</div>
        <div class="breath-timer tabular" id="wave-elapsed">Время с волной: ${mins}:${secs}</div>

        <div class="home-cta-row mt-16" style="margin-bottom:4px;">
          <button type="button" class="btn btn-primary" data-breath-toggle>
            ${w.breathActive ? 'Пауза' : 'Дышать с Кошей'}
          </button>
          <button type="button" class="icon-btn" data-purr-toggle aria-label="${w.purrOn ? 'Выключить мурчание' : 'Включить тихое мурчание'}">
            ${w.purrOn ? icon('volumeOn', 18) : icon('volumeOff', 18)}
          </button>
        </div>
      `;
    } else if (w.practice === 'grid') {
      practiceBody = `
        <div class="card mt-12">
          <div class="row-between">
            <span class="small muted">Нажимай по порядку</span>
            <span class="small tabular" style="font-weight:600;">${w.gridDone ? 'Готово' : `Следующее: ${w.gridNext}`}</span>
          </div>
          <div class="schulte-grid">
            ${w.gridNumbers.map((num) => {
              const done = num < w.gridNext;
              const wrong = w.gridWrong === num;
              return `<button type="button" class="schulte-cell tabular${done ? ' done' : ''}${wrong ? ' wrong' : ''}" data-grid-num="${num}" ${done ? 'disabled' : ''}>${num}</button>`;
            }).join('')}
          </div>
          <div class="row-between">
            <span class="tiny muted tabular" id="wave-elapsed">Время с волной: ${mins}:${secs}</span>
            <button type="button" class="btn-ghost" data-grid-reset style="min-height:36px;padding:4px 10px;">
              ${icon('refresh', 14)} Перемешать
            </button>
          </div>
        </div>
      `;
    } else {
      const groundItems = [
        '5 вещей, которые я вижу вокруг',
        '4 ощущения в теле (одежда, опора, воздух)',
        '3 звука, которые слышно прямо сейчас',
        '2 запаха (или просто вдохни воздух)',
        '1 медленный глоток воды или выдох',
      ];
      practiceBody = `
        <div class="stone-stage">
          <div class="stone-ripple${w.stoneHolding ? ' active' : ''}"></div>
          <button type="button" class="stone-btn${w.stoneHolding ? ' holding' : ''}" id="stone-hold-btn">
            <span id="stone-label">${w.stoneHolding ? `Держу · ${w.stoneSeconds}с` : 'Зажми камень'}</span>
          </button>
          <p class="small muted center mt-12" style="max-width:260px;">Удерживай пальцем или пробелом. <span class="tabular" id="wave-elapsed">${mins}:${secs}</span></p>
        </div>
        <div class="ground-list" role="group" aria-label="Заземление 5–4–3–2–1">
          ${groundItems.map((txt, idx) => `
            <button type="button" class="ground-item${w.groundChecks[idx] ? ' checked' : ''}" data-ground-check="${idx}">
              <span class="check-box">${icon('check', 13)}</span>
              <span>${esc(txt)}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    return `
<main class="screen no-nav">
  <div class="topbar">
    ${w.quick ? '' : `<button type="button" class="icon-btn" data-wave-back-1 aria-label="Назад">${icon('back', 18)}</button>`}
    <span class="topbar-meta tabular">${w.quick ? 'Я рядом' : 'Было ' + w.beforeScore}</span>
    <button type="button" class="chip kit-link" data-kit>${icon('plus',15)} Аптечка</button>
    <button type="button" class="icon-btn" data-nav="home" aria-label="Выйти на главную">${icon('close', 18)}</button>
  </div>

  <div class="segmented three" style="margin-top:4px;">
    <button type="button" class="seg-btn${w.practice === 'breath' ? ' active' : ''}" data-wave-practice="breath">Дыхание</button>
    <button type="button" class="seg-btn${w.practice === 'grid' ? ' active' : ''}" data-wave-practice="grid">Сетка 4×4</button>
    <button type="button" class="seg-btn${w.practice === 'stone' ? ' active' : ''}" data-wave-practice="stone" aria-label="Камень и заземление 5–4–3–2–1">Заземление</button>
  </div>

  ${practiceBody}
  ${w.practice !== 'grid' ? `<button type="button" class="guide-button" data-guide aria-pressed="${guideEnabled()}">
    ${icon('volumeOn',16)} Голос Коши · ${guideEnabled() ? 'вкл' : 'выкл'}
  </button>` : ''}

  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-wave-goto-after>Оценить, как сейчас</button>
  </div>
</main>`;
  }

  if (w.step === 3) {
    return `
<main class="screen no-nav">
  <div class="topbar">
    <button type="button" class="icon-btn" data-wave-back-2 aria-label="Назад">${icon('back', 18)}</button>
    <span class="topbar-meta">Как сейчас</span>
    <span style="width:40px"></span>
  </div>
  <div class="kosha-stage compact">
    <div class="kosha-ring r1"></div>
    ${renderKosha({ mood: 'calm', size: 168 })}
  </div>
  <h1 class="page-title center">Насколько волна ощущается сейчас?</h1>
  <div class="score-options" role="group" aria-label="Сила волны после упражнения">
    ${Array.from({length: 10}, (_, i) => `
      <button type="button" class="chip${w.afterScore === i + 1 ? ' selected' : ''}" data-after-score="${i + 1}">${i + 1}</button>
    `).join('')}
  </div>
  <div class="meter-legend"><span>1 — спокойно</span><span>10 — очень сильно</span></div>
  <div class="stepper-caption" role="status">${w.afterScore == null ? 'Выбери оценку' : esc(anxietyCaption(w.afterScore))}${w.quick ? '' : ' · было ' + w.beforeScore}</div>
  ${w.quick ? `<div class="topic-field">
    <label for="quick-before">Как было в начале? <span class="muted">· по желанию</span></label>
    <select class="select" id="quick-before"><option value="">Не помню / пропустить</option>
      ${Array.from({length:10}, (_,i) => `<option ${w.beforeScore === i+1 ? 'selected' : ''}>${i+1}</option>`).join('')}
    </select>
  </div>` : ''}
  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-wave-finish ${w.afterScore == null ? 'disabled' : ''}>Посмотреть итог</button>
    <button type="button" class="btn btn-ghost btn-full" data-wave-exit-unrated>Закончить без записи</button>
  </div>
</main>`;
  }

  // Step 4: summary
  const diff = w.beforeScore === null ? null : w.beforeScore - w.afterScore;
  const change = diff === null ? 'Спасибо, что отметила своё состояние.' : diff > 0 ? 'Стало немного легче.' : diff < 0 ? 'Сейчас тревога сильнее.' : 'Ощущения пока те же.';
  const message = `${change} Можно отдохнуть или попробовать другое упражнение.`;
  return `
<main class="screen no-nav">
  <div class="topbar">
    <span style="width:40px"></span>
    <span class="topbar-meta">Время с волной · ${formatDuration(w.durationSec)}</span>
    <span style="width:40px"></span>
  </div>
  <div class="kosha-stage">
    <div class="kosha-ring r2"></div>
    <div class="kosha-ring r1"></div>
    ${renderKosha({ mood: diff > 0 ? 'happy' : 'calm', size: 184 })}
  </div>
  <div class="center">
    <h1 class="display-title tabular">${diff === null ? `Сейчас ${w.afterScore} из 10` : `Было ${w.beforeScore}.<br>Стало ${w.afterScore}.`}</h1>
    <p class="subtitle" style="max-width:30ch;margin:12px auto 0;">${esc(message)}</p>
  </div>
  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-nav="home">На главную</button>
    <button type="button" class="btn btn-ghost btn-full" data-start-wave>Побуду в волне ещё</button>
  </div>
</main>`;
}

function renderButterflies() {
  setTheme('home');
  const bfDone = countCompletedButterflies(state.data.butterflies);
  const task = BUTTERFLY_TASKS.find((t) => t.id === state.butterflySelected) || BUTTERFLY_TASKS[0];
  const entry = state.data.butterflies[String(task.id)] || { checks: [false, false] };
  const isCompleted = Boolean(entry.checks?.[0] && entry.checks?.[1]);
  const celebrating = state.butterflyCelebration === task.id;
  const remaining = Math.max(0, 10 - bfDone);

  return `
<main class="screen">
  <div class="topbar">
    <button type="button" class="icon-btn" data-nav="home" aria-label="Назад">${icon('back', 18)}</button>
    <span class="topbar-meta tabular">${bfDone} из 10</span>
    <span style="width:40px"></span>
  </div>

  <h1 class="page-title center">Твои бабочки</h1>
  <p class="subtitle center">Выполни оба шага, и рядом с Кошей появится бабочка. Спешить не нужно.</p>

  <div class="kosha-stage compact">
    <div class="kosha-ring r2"></div>
    <div class="kosha-ring r1"></div>
    ${renderButterfliesOrbit(bfDone, 96)}
    ${renderKosha({ mood: celebrating ? 'happy' : 'calm', size: 152 })}
  </div>

  <div class="card">
    ${celebrating ? `
      <div class="center" style="padding:10px 0;">
        <div style="width:42px;height:42px;border-radius:50%;background:var(--sage-soft);color:var(--sage);display:inline-flex;align-items:center;justify-content:center;margin-bottom:10px;">
          ${icon('check', 22)}
        </div>
        <h2 class="section-title">Ещё одна бабочка.</h2>
        <p class="subtitle">Она уже летает вокруг Коши. ${remaining > 0 ? `Осталось ${remaining}.` : 'Все 10 собраны!'}</p>
        <button type="button" class="btn btn-secondary mt-12" data-bf-dismiss-celeb>Дальше</button>
      </div>
    ` : `
      <div class="center" style="margin-bottom:12px;">
        ${renderButterflyIcon(task.color, 34)}
        <div class="tiny muted tabular mt-8" style="font-weight:600;">Бабочка ${task.id} из 10</div>
        <h2 class="section-title mt-8">${esc(task.title)}</h2>
        <p class="small muted" style="margin:4px 0 0;">${esc(task.subtitle)}</p>
      </div>
      ${task.steps.map((stepTxt, idx) => {
        const checked = Boolean(entry.checks?.[idx]);
        return `
          <button type="button" class="bf-step${checked ? ' checked' : ''}" data-bf-toggle="${task.id}:${idx}">
            <span class="check-box">${icon('check', 13)}</span>
            <span>${esc(stepTxt)}</span>
          </button>`;
      }).join('')}
      ${isCompleted ? `<div class="tiny center mt-12" style="color:var(--sage);font-weight:600;">Эта бабочка уже рядом с Москвой</div>` : ''}
    `}
  </div>

  <div class="bf-strip" aria-label="Выбор бабочки">
    ${BUTTERFLY_TASKS.map((t) => {
      const e = state.data.butterflies[String(t.id)];
      const done = Boolean(e && e.checks?.[0] && e.checks?.[1]);
      return `
        <button type="button" aria-label="${t.id}. ${esc(t.title)}${done ? ', выполнено' : ''}" class="bf-pill${t.id === task.id ? ' active' : ''}${done ? ' done' : ''}" data-bf-select="${t.id}">
          ${renderButterflyIcon(done ? t.color : '#CFC5B8', 18)}
          <span class="tabular">${t.id}</span>
        </button>`;
    }).join('')}
  </div>
</main>
${renderBottomNav('home')}`;
}

function renderCapsule() {
  setTheme('home');
  const existing = latestCapsule();
  const mood = state.capsuleDraft.mood;
  return `
<main class="screen no-nav">
  <div class="topbar">
    <button type="button" class="icon-btn" data-nav="home" aria-label="Назад">${icon('back', 18)}</button>
    <span class="topbar-meta">Капсула дня</span>
    <span style="width:40px"></span>
  </div>
  <h1 class="page-title">Как проходит этот день?</h1>
  <p class="subtitle">Одно слово и, если хочется, короткая заметка — просто чтобы замечать фон.</p>

  <div class="chip-wrap mt-16">
    ${CAPSULE_MOODS.map((m) => `
      <button type="button" class="chip${mood === m.id ? ' selected' : ''}" data-capsule-mood="${m.id}">${esc(m.label)}</button>
    `).join('')}
  </div>

  <div class="field mt-16">
    <label for="capsule-note">Пара слов для себя (необязательно)</label>
    <textarea id="capsule-note" class="textarea" rows="3" placeholder="Что сегодня поддерживало или забирало силы" maxlength="320">${esc(state.capsuleDraft.note)}</textarea>
  </div>

  ${existing ? `
    <div class="card mt-16" style="background:var(--surface-soft);">
      <div class="tiny muted">Сегодня уже записано</div>
      <div class="small mt-8">${esc(CAPSULE_MOODS.find((m) => m.id === existing.mood)?.label || existing.mood)}${existing.note ? `: «${esc(existing.note)}»` : ''}</div>
    </div>` : ''}

  <div class="flow-footer">
    <button type="button" class="btn btn-primary btn-full" data-capsule-save>${existing ? 'Обновить капсулу' : 'Сохранить капсулу'}</button>
  </div>
</main>`;
}

function renderEvening() {
  setTheme('evening');
  const due = getDueFears();
  const upcoming = getUpcomingFears();
  const bfDone = countCompletedButterflies(state.data.butterflies);
  const eveningTime = state.data.profile.eveningTime || '21:00';

  let content = '';
  if (state.eveningTab === 'checks') {
    if (due.length === 0) {
      content = `
        <div class="card center" style="position:relative;overflow:hidden;padding:24px 18px;">
          <div class="kosha-stage compact" style="margin-top:0;">
            <div class="kosha-ring r1"></div>
            ${renderButterfliesOrbit(bfDone, 84)}
            ${renderKosha({ mood: 'sleeping', size: 162 })}
          </div>
          <h2 class="section-title">${upcoming.length ? 'Пока нет проверок' : 'Всё разобрано'}</h2>
          <p class="subtitle">${upcoming.length ? 'Ближайшая проверка · ' + formatCheck(upcoming[0].checkAt) : 'Можно отдыхать. Коша посторожит.'}</p>
        </div>

        ${upcoming.length > 0 ? `
          <details class="details-box mt-16">
            <summary>
              <span>Ещё в ожидании (${upcoming.length})</span>
              ${icon('chevronDown', 16)}
            </summary>
            <div class="stack-md">
              ${upcoming.map((f) => renderFearCheckCard(f, { early: true })).join('')}
            </div>
          </details>
        ` : ''}
      `;
    } else {
      content = `
        <div class="stack-md">
          ${due.map((f) => renderFearCheckCard(f)).join('')}
        </div>
        ${upcoming.length > 0 ? `
          <details class="details-box mt-16">
            <summary>
              <span>Будут ждать позже (${upcoming.length})</span>
              ${icon('chevronDown', 16)}
            </summary>
            <div class="stack-md">
              ${upcoming.map((f) => renderFearCheckCard(f, { early: true })).join('')}
            </div>
          </details>
        ` : ''}
      `;
    }
  } else {
    content = `
      <div class="card">
        <h2 class="section-title">Капсула дня</h2>
        <p class="subtitle">Капсула общая с главным экраном. ${latestCapsule() ? 'Здесь можно обновить сегодняшнюю запись.' : 'Оставь пару слов о сегодняшнем дне.'}</p>
        <div class="chip-wrap mt-12">
          ${CAPSULE_MOODS.map((m) => `
            <button type="button" class="chip${state.capsuleDraft.mood === m.id ? ' selected' : ''}" data-capsule-mood="${m.id}">${esc(m.label)}</button>
          `).join('')}
        </div>
        <div class="field mt-12">
          <label for="evening-note-input">Мысль на ночь</label>
          <textarea id="evening-note-input" class="textarea" rows="3" placeholder="Не нужно решать — просто оставить на бумаге" maxlength="320">${esc(state.capsuleDraft.note)}</textarea>
        </div>
        <button type="button" class="btn btn-primary btn-full mt-12" data-capsule-save>${latestCapsule() ? 'Обновить капсулу' : 'Сохранить капсулу'}</button>
      </div>
    `;
  }

  return `
<main class="screen">
  <header class="topbar">
    <span class="topbar-meta tabular">Вечер · ${esc(eveningTime)}</span>
    <button type="button" class="${syncBtnClass()}" data-nav="settings" data-sync-indicator aria-label="Настройки и синхронизация">
      ${isGitHubConfigured(state.sync) ? icon('cloud', 18) : icon('settings', 18)}
    </button>
  </header>

  <div>
    <h1 class="page-title">${state.eveningTab === 'feeling' ? 'Как прошёл день?' : due.length ? 'А что было на деле?' : 'Закроем день'}</h1>
    <p class="subtitle">${
      state.eveningTab === 'feeling' ? 'Можно просто выбрать настроение.' : due.length > 0
        ? 'Подошёл срок проверить записи — без оценок, просто по факту.'
        : 'Сегодня нечего срочно разбирать. Это тоже хороший день.'
    }</p>
  </div>

  <div class="segmented">
    <button type="button" class="seg-btn${state.eveningTab === 'feeling' ? ' active' : ''}" data-evening-tab="feeling">Что чувствуешь</button>
    <button type="button" class="seg-btn${state.eveningTab === 'checks' ? ' active' : ''}" data-evening-tab="checks">
      <span>Что случилось</span>
      <span class="seg-count tabular">${due.length}</span>
    </button>
  </div>

  ${content}
  <button type="button" class="btn btn-secondary mt-16" data-nav="night">${icon('moon',17)} Уснуть с Кошей</button>
</main>
${renderBottomNav('evening')}`;
}

function renderFearCheckCard(f, { early = false } = {}) {
  const tone = probTone(f.probability);
  const noteVal = state.outcomeNotes[f.id] || '';
  return `
<div class="card" style="${early ? 'padding:14px;background:var(--surface-solid);' : ''}">
  <div class="row-between">
    <span class="tiny muted">${early ? formatCheck(f.checkAt) : `Тебя пугало · ${esc(formatRelativeDays(f.createdAt))}`}</span>
    <span class="prob-pill tabular ${tone}">Прогноз: ${f.probability}%</span>
  </div>
  <div class="fear-card-quote">«${esc(f.text)}»</div>
  <div class="small muted" style="font-weight:500;">Это случилось? Ответ сразу сохранится.</div>
  <input class="input mt-8" style="padding:10px 13px;font-size:16px;" type="text" aria-label="Как было на деле" placeholder="Заметка по желанию" value="${esc(noteVal)}" data-outcome-note="${esc(f.id)}">
  <div class="verdict-row mt-8">
    <button type="button" class="verdict-btn no" data-verdict="${esc(f.id)}:no">Нет</button>
    <button type="button" class="verdict-btn partial" data-verdict="${esc(f.id)}:partial">Частично</button>
    <button type="button" class="verdict-btn yes" data-verdict="${esc(f.id)}:yes">Да</button>
  </div>

</div>`;
}

function topicSelect(topic, id, fearId = '') {
  return `<select class="select topic-select" id="${esc(id)}" aria-label="Тема тревоги"
    ${fearId ? `data-topic-id="${esc(fearId)}"` : ''}>
    <option value="">Без темы</option>
    ${Object.entries(TOPICS).map(([key,label]) =>
      `<option value="${key}" ${topic === key ? 'selected' : ''}>${label}</option>`).join('')}
  </select>`;
}

function renderSimilar(fear) {
  if (!fear) return '';
  const matches = similarFears(fear, state.data.fears);
  if (!matches.length) return '';
  const stats = computeRealityStats(matches);
  const verdicts = { no:'Не сбылось', yes:'Сбылось', partial:'Частично' };
  return `<details class="details-box similar">
    <summary>Похожие мысли · ${matches.length} ${icon('chevronDown',16)}</summary>
    <p class="small">Не сбылось · ${stats.noCount}<br>Частично · ${stats.partialCount}<br>Сбылось · ${stats.yesCount}</p>
    <p class="small muted">Совпадения по словам и теме. В этот раз всё может сложиться иначе.</p>
    ${matches.slice(0,5).map(f => `<div class="similar-entry">
      <div class="tiny muted">${esc(formatCheck(f.createdAt))} · ${verdicts[f.status]}</div>
      <div>«${esc(f.text)}»</div>
      ${f.outcomeNote ? `<div class="small muted">На деле · ${esc(f.outcomeNote)}</div>` : ''}
    </div>`).join('')}
    ${matches.length > 5 ? '<p class="small muted">Показаны пять самых близких совпадений.</p>' : ''}
  </details>`;
}

function renderTopics() {
  const rows = topicStats(state.data.fears);
  return `<div class="card">
    <h2 class="section-title">Темы тревог</h2>
    ${rows.length ? `<div class="stats-table"><table>
      <thead><tr><th>Тема</th><th>Всего</th><th>Проверено</th><th>Не сбылось</th></tr></thead>
      <tbody>${rows.map(row => `<tr><th scope="row">${row.label}</th>
        <td>${row.count}</td><td>${row.checked}</td>
        <td>${row.percent == null ? '—' : row.percent + '%'}</td></tr>`).join('')}</tbody>
    </table></div>
    <p class="small muted">Процент рассчитан только по проверенным записям с темой.</p>` :
    '<p class="small muted">Выбери тему при записи мысли или в истории ниже. Здесь появятся твои наблюдения.</p>'}
  </div>`;
}

function renderSuggestion() {
  const pick = suggestedPractice(state.data.waves);
  return pick ? `<div class="card suggestion">
    <p class="small">После упражнения «${pick.label}» оценка снижалась в ${pick.lighter} из ${pick.count} сеансов с двумя оценками.</p>
    <button type="button" class="btn btn-secondary btn-full" data-quick="${pick.id}">Повторить · ${pick.label}</button>
  </div>` : '';
}

function renderExercises() {
  const rows = practiceStats(state.data.waves);
  const score = n => n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  return `<div class="card">
    <h2 class="section-title">Мои упражнения</h2>
    ${rows.length ? `<p class="small muted">Сравнение до и после — только для сеансов с одним упражнением и двумя оценками. Смешанные сеансы учитываются в числе запусков каждого упражнения.</p>
      ${rows.map(row => `<div class="practice-stat">
        <div class="row-between"><strong>${row.label}</strong>
        <span class="tabular">${row.count ? score(row.before) + ' → ' + score(row.after) : '—'}</span></div>
        <div class="tiny muted">Сеансов · ${row.uses} &nbsp; Сравнений · ${row.count}</div>
      </div>`).join('')}
      ${renderSuggestion()}` : '<p class="small muted">После первого упражнения с итоговой оценкой здесь появятся результаты. Ранние версии не различали, какие упражнения ты попробовала.</p>'}
  </div>`;
}

function renderPath() {
  setTheme('home');
  const stats = computeRealityStats(state.data.fears);
  const waveStats = computeWaveStats(state.data.waves);
  const bodyMap = computeBodyMap(state.data.waves);
  const maxBody = Math.max(1, ...bodyMap.map((b) => b.count));
  const usePersonal = stats.totalChecked >= 1;

  const filteredFears = state.data.fears.filter((f) => {
    if (state.pathFilter === 'all') return true;
    return f.status === state.pathFilter;
  });

  const dotsHtml = usePersonal
    ? state.data.fears
        .filter((f) => f.status !== 'pending')
        .slice(0, 20)
        .map((f) => `<span class="stat-dot${f.status === 'yes' ? ' yes' : f.status === 'partial' ? ' partial' : ''}" title="${esc(f.text)}"></span>`)
        .join('')
    : '';

  return `
<main class="screen">
  <header class="topbar">
    <span class="topbar-meta">Личные цифры</span>
    <button type="button" class="${syncBtnClass()}" data-nav="settings" data-sync-indicator aria-label="Настройки и синхронизация">
      ${isGitHubConfigured(state.sync) ? icon('cloud', 18) : icon('settings', 18)}
    </button>
  </header>

  <h1 class="page-title">Мой путь</h1>
  <div class="home-links journal-links">
    <button type="button" data-nav="calendar">${icon('calendar',17)} Календарь</button>
    <button type="button" data-nav="letters">${icon('mail',17)} Письма Коши</button>
  </div>

  <div class="card mt-16">
    <div class="row-between">
      ${usePersonal ? `<div class="big-stat tabular">${stats.notHappenedPct}%</div>`
        : '<h2 class="section-title">Пока нет проверенных записей</h2>'}
      ${renderKosha({ mood: 'calm', size: 96 })}
    </div>
    ${usePersonal ? `
      <p class="subtitle">Не сбылось · ${stats.noCount} из ${stats.totalChecked}</p>
      <div class="stat-dots" aria-hidden="true">${dotsHtml}</div>
      <div class="small muted tabular">Частично · ${stats.partialCount} · Сбылось · ${stats.yesCount}</div>
      <div class="small muted tabular">Средняя оценка вероятности · ${stats.avgProb}%</div>
    ` : state.data.fears.length ? `
      <p class="small muted">Когда узнаешь результат, отметь его в разделе «Вечер».</p>
      <button type="button" class="btn btn-secondary btn-full" data-nav="evening">Открыть «Вечер»</button>
    ` : `
      <p class="small muted">Запиши мысль и вернись к ней позже. Здесь появятся твои результаты.</p>
      <button type="button" class="btn btn-secondary btn-full" data-start-fear>Записать мысль</button>
    `}
  </div>

  ${renderTopics()}

  <div class="card">
    <h2 class="section-title">До и после «Волны»</h2>
    ${
      waveStats.count > 0
        ? `
      <div class="wave-compare">
        <span class="big-stat tabular" style="font-size:38px;">${waveStats.avgBefore} → ${waveStats.avgAfter}</span>
      </div>
      <p class="small muted center" style="margin:0;">Среднее за ${waveStats.count} ${pluralWaves(waveStats.count)} · ${formatDuration(waveStats.avgDurationSec)}</p>
    `
        : `<p class="small muted mt-8" style="margin-bottom:0;">Для сравнения нужны две оценки. В «Волне» отметь, как было в начале и в конце.</p>`
    }
  </div>

  ${renderExercises()}

  <div class="card">
    <h2 class="section-title">Карта тела</h2>
    ${
      bodyMap.some((b) => b.count > 0)
        ? `<div class="mt-12">${bodyMap
            .filter((b) => b.count > 0)
            .map(
              (b) => `
          <div class="bar-row">
            <span>${esc(b.label)}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.round((b.count / maxBody) * 100)}%"></div></div>
            <span class="tiny muted tabular" style="text-align:right;">${b.count}</span>
          </div>`
            )
            .join('')}</div>`
        : `<p class="small muted mt-8" style="margin-bottom:0;">Когда отмечаешь ощущения в «Волне», здесь появляется карта, где чаще живёт тревога.</p>`
    }
  </div>

  <div class="card">
    <h2 class="section-title">Планы «Если… то я…»</h2>
    <p class="small muted" style="margin:4px 0 10px;">Простые опорные шаги на случай, если тревога заговорит.</p>
    <div>
      ${state.data.plans
        .map(
          (p) => `
        <div class="plan-item">
          <div class="row-between" style="align-items:flex-start;">
            <div style="flex:1;min-width:0;">
              <div class="plan-trigger">${esc(p.trigger)}</div>
              <div class="plan-action">${esc(p.action)}</div>
            </div>
            <button type="button" class="insight-close" data-plan-delete="${esc(p.id)}" aria-label="Удалить план">
              ${icon('trash', 15)}
            </button>
          </div>
        </div>`
        )
        .join('')}
    </div>
    <details class="details-box">
      <summary>
        <span>Добавить свой план</span>
        ${icon('plus', 15)}
      </summary>
      <div class="field">
        <label for="plan-trigger">Если…</label>
        <input id="plan-trigger" class="input" type="text" placeholder="Например: перед важным звонком" value="${esc(state.newPlanTrigger)}" maxlength="120">
      </div>
      <div class="field">
        <label for="plan-action">То я…</label>
        <textarea id="plan-action" class="textarea" rows="2" placeholder="Сделаю три длинных выдоха и начну с первой фразы" maxlength="220">${esc(state.newPlanAction)}</textarea>
      </div>
      <button type="button" class="btn btn-secondary btn-full mt-12" data-plan-add>Сохранить план</button>
    </details>
  </div>

  <div class="card">
    <h2 class="section-title">История записей</h2>
    <div class="chip-wrap mt-12" style="margin-bottom:8px;">
      ${[
        { id: 'all', label: 'Все' },
        { id: 'pending', label: 'Ждут' },
        { id: 'no', label: 'Не сбылось' },
        { id: 'partial', label: 'Частично' },
        { id: 'yes', label: 'Сбылось' },
      ]
        .map(
          (f) => `<button type="button" class="chip${state.pathFilter === f.id ? ' selected' : ''}" style="min-height:36px;padding:6px 12px;font-size:12.5px;" data-path-filter="${f.id}">${f.label}</button>`
        )
        .join('')}
    </div>
    ${
      filteredFears.length === 0
        ? `<div class="empty-note">${state.data.fears.length ? 'По этому фильтру записей нет.' : 'Запиши первую мысль на главном экране.'}</div>`
        : filteredFears
            .map((f) => {
              const statusLabels = {
                pending: 'Ждёт проверки',
                no: 'Не сбылось',
                partial: 'Частично',
                yes: 'Сбылось',
              };
              return `
          <div class="history-item">
            <div class="history-head">
              <span>${esc(formatRelativeDays(f.createdAt))} · прогноз ${f.probability}%</span>
              <span class="status-tag ${esc(f.status)}">${statusLabels[f.status] || 'Записано'}</span>
            </div>
            <div style="font-size:14.5px;line-height:1.4;">«${esc(f.text)}»</div>
            ${topicSelect(f.topic, 'topic-' + f.id, f.id)}
            ${f.status === 'pending' ? renderSimilar(f) : ''}
            ${f.outcomeNote ? `<div class="tiny muted">На деле: ${esc(f.outcomeNote)}</div>` : ''}
            <div class="row-between" style="justify-content:flex-end;gap:4px;">
              ${f.status === 'pending' ? `<button type="button" class="btn-ghost" style="min-height:34px;font-size:12.5px;" data-check-now="${esc(f.id)}">Проверить</button>` : ''}
              <button type="button" class="btn-danger-ghost" data-fear-delete="${esc(f.id)}">Удалить</button>
            </div>
          </div>`;
            })
            .join('')
    }
  </div>
</main>
${renderBottomNav('path')}`;
}

function renderSettings() {
  const fields = state.syncDraft || state.sync;
  setTheme('home');
  const configured = isGitHubConfigured(state.sync);
  const lastSyncStr = state.sync.lastSyncAt
    ? new Date(state.sync.lastSyncAt).toLocaleString('ru-RU', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'ещё не выполнялась';

  let statusClass = 'sync-status-box';
  let statusText = 'Синхронизация не подключена. Записи хранятся только на этом устройстве.';
  if (configured) {
    if (state.sync.lastSyncError) {
      statusClass += ' err';
      statusText = `Ошибка: ${state.sync.lastSyncError}`;
    } else if (state.sync.lastSyncAt) {
      statusClass += ' ok';
      statusText = `Подключено к ${state.sync.ghRepo} · последняя синхронизация: ${lastSyncStr}`;
    } else {
      statusText = `Готово к подключению (${state.sync.ghRepo}). Нажмите «Проверить и синхронизировать».`;
    }
  }

  return `
<main class="screen no-nav">
  <header class="topbar">
    <button type="button" class="icon-btn" data-nav="${state.settingsFrom}" aria-label="Назад">${icon('back', 18)}</button>
    <span class="topbar-meta">Настройки</span>
    <span style="width:40px"></span>
  </header>

  <h1 class="page-title">Коша и синхронизация</h1>
  <p class="subtitle">Дневник работает и без подключения к GitHub.</p>
  ${privacySettings(privacy.open)}

  <div class="card mt-16">
    <h2 class="section-title">Стиль Коши</h2>
    <p class="small muted" style="margin:4px 0 12px;">Выбранный портрет появится на всех экранах.</p>
    ${renderStylePicker(false)}
  </div>

  <div class="card">
    <h2 class="section-title">Предпочтения</h2>
    <div class="toggle-row">
      <span>Крупный текст</span>
      <button type="button" class="switch${preference(state.data,'largeText') ? ' on' : ''}" data-choice="largeText" aria-label="Крупный текст"></button>
    </div>
    <div class="field mt-12">
      <label for="pref-name">Как обращаться</label>
      <input id="pref-name" class="input" type="text" value="${esc(state.data.profile.userName)}" placeholder="Имя (необязательно)" maxlength="40">
    </div>
    <div class="field">
      <label for="pref-time">Время вечернего разбора</label>
      <input id="pref-time" class="input tabular" type="time" value="${esc(state.data.profile.eveningTime || '21:00')}">
    </div>
    <div class="toggle-row mt-8">
      <div>
        <div style="font-size:14.5px;font-weight:500;">Мягкое мурчание и звуки</div>
        <div class="tiny muted">При нажатии на Кошу и сохранении записи</div>
      </div>
      <button type="button" class="switch${state.data.profile.soundEnabled ? ' on' : ''}" data-toggle-pref="soundEnabled" aria-label="Мягкое мурчание и звуки"></button>
    </div>
    <div class="toggle-row">
      <div>
        <div style="font-size:14.5px;font-weight:500;">Лёгкая вибрация</div>
        <div class="tiny muted">На смену фаз дыхания (если поддерживает телефон)</div>
      </div>
      <button type="button" class="switch${state.data.profile.hapticEnabled ? ' on' : ''}" data-toggle-pref="hapticEnabled" aria-label="Лёгкая вибрация"></button>
    </div>
  </div>

  ${reminderSettings(state.data,icon)}
${privacy.open ? '' : `  <div class="card">
    <h2 class="section-title">Синхронизация GitHub</h2>
    <div class="${statusClass} mt-12">${esc(statusText)}</div>

    <div class="field">
      <label for="gh-repo">Приватный репозиторий</label>
      <input id="gh-repo" class="input" type="text" value="${esc(fields.ghRepo)}" placeholder="ilyamaksimov86-ai/kosha-data" autocapitalize="off" autocomplete="off">
    </div>
    <div class="field">
      <label for="gh-path">Файл данных</label>
      <input id="gh-path" class="input" type="text" value="${esc(fields.ghPath)}" placeholder="data.json" autocapitalize="off" autocomplete="off">
    </div>
    <div class="field">
      <label for="gh-token">GitHub Token (Fine-grained PAT)</label>
      <input id="gh-token" class="input" type="password" value="${esc(fields.ghToken)}" placeholder="github_pat_..." autocomplete="off">
    </div>

    <div class="stack-sm mt-16">
      <button type="button" class="btn btn-primary btn-full" data-sync-connect>Проверить и синхронизировать</button>
      ${configured ? `
        <button type="button" class="btn btn-secondary btn-full" data-sync-pair>
          ${icon('copy', 16)} Скопировать ссылку без токена
        </button>
        <button type="button" class="btn btn-ghost btn-full" data-sync-pull>Синхронизировать сейчас</button>
        <button type="button" class="btn-danger-ghost" style="align-self:center;" data-sync-disconnect>Отключить токен на этом устройстве</button>
      ` : ''}
    </div>

    <details class="details-box">
      <summary>
        <span>Как получить токен (3 шага)</span>
        ${icon('chevronDown', 16)}
      </summary>
      <ol class="small muted" style="padding-left:18px;margin:0;line-height:1.55;">
        <li>На GitHub откройте Settings → Developer settings → Personal access tokens → Fine-grained tokens.</li>
        <li>Выберите <strong>Only select repositories</strong> → <strong>kosha-data</strong>.</li>
        <li>В Permissions → Repository permissions включите <strong>Contents: Read and write</strong> и скопируйте токен сюда.</li>
      </ol>
      <p class="tiny muted" style="margin:8px 0 0;">Токен хранится в браузере этого устройства. На другом устройстве введи его отдельно.</p>
    </details>
  </div>

`}
  <div class="card">
    <h2 class="section-title">Резервная копия</h2>
    <p class="small muted">JSON содержит дневник, ночные записки и аптечку, включая фото, сообщения и номер близкого. Храни файл в надёжном месте.</p>
    <div class="stack-sm mt-12">
      <button type="button" class="btn btn-secondary btn-full" data-export-json>
        ${icon('download', 16)} Экспорт JSON
      </button>
      <button type="button" class="btn btn-secondary btn-full" data-import-json>
        ${icon('upload', 16)} Импорт JSON
      </button>
      <input id="import-json-input" type="file" accept="application/json,.json" hidden>
    </div>
  </div>
</main>`;
}

/* ---------- Render & Binding ---------- */

let lastScreen = '';
let unbindQuiet = null;
function render() {
  unbindQuiet?.();
  unbindQuiet = null;
  const scrollTop = appEl.querySelector('main')?.scrollTop || 0;
  const active = document.activeElement;
  const focusKey = active?.getAttributeNames().find(key => key.startsWith('data-'));
  const focusValue = focusKey && active.getAttribute(focusKey);
  const openPanels = Array.from(appEl.querySelectorAll('details'), panel => panel.open);
  if (!state.data.profile.onboardingDone && !['settings','wave','kit'].includes(state.route)) {
    state.route = 'onboarding';
  }
  const step = { ritual: (state.ritual?.step ?? 0) + 1, onboarding: state.onboardingStep, wave: state.waveDraft.step, fear: state.fearDraft.step }[state.route];
  const screen = `${state.route}:${step || 0}`;
  const changed = screen !== lastScreen;
  lastScreen = screen;
  appEl.dataset.route = state.route;
  appEl.classList.toggle('large-text',preference(state.data,'largeText'));
  appEl.classList.toggle('new-screen', changed);
  switch (state.route) {
    case 'practices':
      setTheme('home');
      appEl.innerHTML = practiceScreen();
      break;
    case 'quiet':
    case 'ritual': {
      setTheme('home');
      const first = favorites(state.data.kit)[0]?.exercise || 'sigh';
      appEl.innerHTML = state.route === 'quiet'
        ? quietScreen(state.data.profile.artStyle, first)
        : ritualScreen(state.ritual || ritualStart('morning'), first);
      unbindQuiet = bindQuiet(appEl, () => navigate('home'));
      break;
    }
    case 'night':
      setTheme('night');
      appEl.innerHTML = nightScreen(state,renderKosha,esc);
      break;
    case 'gifts':
      setTheme('home');
      appEl.innerHTML = giftsScreen(state.data,renderKosha);
      break;
    case 'calendar':
    case 'letters':
      setTheme('home');
      appEl.innerHTML = journalScreen(state,esc);
      break;
    case 'kit':
      setTheme('home');
      appEl.innerHTML = renderKit(state.data.kit, esc, isGitHubConfigured(state.sync), state.kitFrom === 'wave');
      break;
    case 'onboarding':
      appEl.innerHTML = renderOnboarding();
      break;
    case 'fear':
      appEl.innerHTML = renderFearFlow();
      break;
    case 'wave':
      appEl.innerHTML = renderWaveFlow();
      break;
    case 'butterflies':
      appEl.innerHTML = renderButterflies();
      break;
    case 'capsule':
      appEl.innerHTML = renderCapsule();
      break;
    case 'evening':
      appEl.innerHTML = renderEvening();
      break;
    case 'path':
      appEl.innerHTML = renderPath();
      break;
    case 'settings':
      appEl.innerHTML = renderSettings();
      break;
    default:
      appEl.innerHTML = renderHome();
  }
  bindDynamicHandlers();
  updateSyncButtonIndicators();
  appEl.querySelector('.nav-item.active')?.setAttribute('aria-current', 'page');
  appEl.querySelectorAll('.seg-btn, .chip:not(.soft):not(.kit-link), .ground-item, .bf-step, .bf-pill').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.matches('.selected, .active, .checked')));
  });
  appEl.querySelectorAll('[data-fear-score]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.fearScore) === state.fearDraft.anxietyBefore));
  });
  appEl.querySelectorAll('.switch').forEach(btn => {
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-checked', String(btn.classList.contains('on')));
  });
  if (changed) {
    window.scrollTo(0, 0);
    const target = appEl.querySelector('h1') || appEl.querySelector('main');
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  } else {
    appEl.querySelectorAll('details').forEach((panel, i) => {
      if (openPanels[i]) panel.open = true;
    });
    appEl.querySelector('main').scrollTop = scrollTop;
    const target = focusKey && Array.from(appEl.querySelectorAll(`[${focusKey}]`))
      .find(el => el.getAttribute(focusKey) === focusValue && !el.disabled);
    if (active?.hasAttribute('data-bf-toggle') && state.butterflyCelebration) {
      const next = appEl.querySelector('[data-bf-dismiss-celeb]');
      next?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: 'nearest' });
    } else if (target) target.focus({ preventScroll: true });
    else if (active?.id) document.getElementById(active.id)?.focus({ preventScroll: true });
  }
}

function bindDynamicHandlers() {
  configurePrivacy(appEl,{data:state.data,draft,blocked:()=>syncRunning || state.storageError || isGitHubConfigured(loadSyncSettings()),toast:showToast,
    onLock:async()=>{await privacy.wait(); if(failures.size) return showToast('Не все изменения сохранены. Сначала экспортируй копию.',{isError:true});location.reload();}
  });
  appEl.querySelector('[data-forget-draft]')?.addEventListener('click',async()=>{
    if(!window.confirm('Удалить незавершённую мысль на этом устройстве?'))return;
    if(privacy.open && !await trackWrite('draft',privacy.saveDraft(null)))return;
    ++draftVersion;draft=null;draftLabel='';startFearFlow();
  });
  const actions = { state, persist:persistLocal, render, toast:showToast };
  appEl.querySelectorAll('[data-choice]').forEach(btn => {
    btn.onclick = () => {
      const key = btn.dataset.choice;
      setPreference(state.data,key,!preference(state.data,key));
      persistLocal();
      render();
    };
  });
  if (state.route === 'practices') bindPractices(appEl);
  bindGifts(appEl,actions);
  bindNight(appEl,actions);
  bindJournal(appEl,state,render);
  bindReminders(appEl,actions);
  appEl.querySelector('[data-guide]')?.addEventListener('click', () => {
    const on = !guideEnabled();
    state.waveDraft.guideFailed = false;
    setPreference(state.data,'voice',on);
    persistLocal();
    render();
    if (!on) return stopGuide();
    const w = state.waveDraft;
    if (w.practice === 'breath' && w.breathActive) speakGuide(w.phaseCue,guideUnavailable,w.phaseEnd);
    else speakGuide(w.practice === 'stone' ? 'stone' : 'welcome', guideUnavailable);
  });
  if (state.route === 'kit') {
    bindKit(appEl, {
      state, persist: persistLocal, render, toast: showToast,
      back: () => state.kitFrom === 'wave' ? resumePractice() : navigate('home'),
    });
  }
  appEl.querySelectorAll('[data-kit]').forEach(btn => {
    btn.onclick = () => {
      state.kitFrom = state.route;
      if (state.route === 'wave') pausePractice();
      navigate('kit');
    };
  });
  appEl.querySelectorAll('[data-quick]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.quick;
      if (state.route === 'wave' || (state.route === 'kit' && state.kitFrom === 'wave')) resumePractice(id);
      else startWaveFlow(null, [], id);
    };
  });

  appEl.querySelectorAll('[data-ritual]').forEach(btn => {
    btn.onclick = () => { state.ritual = ritualStart(btn.dataset.ritual); navigate('ritual'); };
  });
  appEl.querySelectorAll('[data-ritual-next]').forEach(btn => {
    btn.onclick = () => {
      state.ritual = advanceRitual(state.ritual);
      if (state.ritual) render();
      else navigate('home');
    };
  });

  // Navigation
  appEl.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });

  // Preserve in-progress input across style changes and back/forward steps.
  document.getElementById('onb-name')?.addEventListener('input', e => {
    state.data.profile.userName = e.target.value;
  });
  document.getElementById('onb-time')?.addEventListener('input', e => {
    if (e.target.value) state.data.profile.eveningTime = e.target.value;
  });

  // Onboarding
  appEl.querySelector('[data-onb-next]')?.addEventListener('click', () => {
    state.onboardingStep = Math.min(2, state.onboardingStep + 1);
    render();
  });
  appEl.querySelector('[data-onb-prev]')?.addEventListener('click', () => {
    state.onboardingStep = Math.max(0, state.onboardingStep - 1);
    render();
  });
  appEl.querySelectorAll('[data-onb-finish]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nameInput = document.getElementById('onb-name');
      const timeInput = document.getElementById('onb-time');
      if (nameInput) state.data.profile.userName = nameInput.value.trim();
      if (timeInput && timeInput.value) state.data.profile.eveningTime = timeInput.value;
      state.data.profile.onboardingDone = true;
      // Skipping setup on a new device must not replace a configured profile.
      state.data.profile.updatedAt = nameInput || timeInput ? Date.now() : 1;
      persistLocal();
      navigate('home');
    });
  });

  // Home
  appEl.querySelector('[data-pet-kosha]')?.addEventListener('click', () => {
    const phrase = KOSHA_PHRASES[Math.floor(Math.random() * KOSHA_PHRASES.length)];
    state.koshaPhrase = phrase;
    if (giveGift(state.data,'leaf')) {
      state.koshaPhrase = 'Мурр! Принесла тебе листик мяты.';
      persistLocal();
    }
    state.koshaMoodTemp = 'happy';
    playSoftPurrBurst(state.data.profile.soundEnabled);
    triggerHaptic(18, state.data.profile.hapticEnabled);
    render();
    clearTimeout(phraseTimer);
    phraseTimer = setTimeout(() => {
      state.koshaMoodTemp = '';
      state.koshaPhrase = '';
      if (state.route === 'home') render();
    }, 2400);
  });
  appEl.querySelector('[data-start-fear]')?.addEventListener('click', startFearFlow);
  appEl.querySelector('[data-start-wave]')?.addEventListener('click', () => {
    const w = state.waveDraft;
    if (state.route === 'wave') startWaveFlow(w.afterScore, w.bodyParts);
    else startWaveFlow();
  });
  document.getElementById('fear-topic')?.addEventListener('change', event => {
    state.fearDraft.topic = event.target.value;
    rememberDraft();
  });
  appEl.querySelectorAll('[data-topic-id]').forEach(select => {
    select.onchange = () => {
      const fear = state.data.fears.find(f => f.id === select.dataset.topicId);
      if (!fear) return;
      fear.topic = select.value;
      fear.topicUpdatedAt = Math.max(Date.now(), (fear.topicUpdatedAt || 0) + 1);
      persistLocal();
      render();
    };
  });

  // Fear flow
  appEl.querySelectorAll('[data-fear-score]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.fearDraft.anxietyBefore = Number(btn.dataset.fearScore);
      rememberDraft();
      render();
    });
  });
  appEl.querySelectorAll('[data-fear-step-delta]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = Number(btn.dataset.fearStepDelta);
      state.fearDraft.anxietyBefore = Math.max(1, Math.min(10, state.fearDraft.anxietyBefore + delta));
      rememberDraft();
      triggerHaptic(10, state.data.profile.hapticEnabled);
      render();
    });
  });
  appEl.querySelectorAll('[data-fear-goto]').forEach((btn) => {
    btn.addEventListener('click', () => {
      cleanupSpeech();
      state.fearDraft.step = Number(btn.dataset.fearGoto);
      rememberDraft();
      render();
    });
  });
  appEl.querySelectorAll('[data-jump-wave]').forEach((btn) => {
    btn.addEventListener('click', () => startWaveFlow(state.fearDraft.anxietyBefore));
  });

  const fearTextInput = document.getElementById('fear-text-input');
  if (fearTextInput) {
    fearTextInput.addEventListener('input', () => {
      state.fearDraft.text = fearTextInput.value;
      rememberDraft();
      const nextBtn = document.getElementById('fear-next-2');
      if (nextBtn) nextBtn.disabled = !state.fearDraft.text.trim();
      const tangleBox = document.getElementById('tangle-container');
      if (tangleBox) {
        const progress = Math.min(1, state.fearDraft.text.trim().length / 36);
        tangleBox.innerHTML = renderTangledThreadSvg(progress);
      }
    });
  }
  appEl.querySelectorAll('[data-fear-hint]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const text = state.fearDraft.text.trim();
      if (text && !FEAR_HINTS.includes(text) && !window.confirm('Заменить введённый текст примером?')) return;
      cleanupSpeech();
      state.fearDraft.text = btn.dataset.fearHint;
      rememberDraft();
      btn.closest('details').open = false;
      render();
    });
  });
  const voiceBtn = document.getElementById('voice-input-btn');
  if (voiceBtn) {
    voiceBtn.addEventListener('click', () => toggleVoiceInput(voiceBtn));
  }

  const probSlider = document.getElementById('prob-slider');
  if (probSlider) {
    probSlider.addEventListener('input', () => {
      const val = Number(probSlider.value);
      state.fearDraft.probability = val;
      rememberDraft();
      const numEl = document.getElementById('prob-num');
      if (numEl) {
        numEl.textContent = `${val}%`;
        numEl.classList.remove('mid', 'low');
        const t = probTone(val);
        if (t !== 'high') numEl.classList.add(t);
      }
    });
  }
  appEl.querySelectorAll('[data-fear-horizon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.fearDraft.horizon = btn.dataset.fearHorizon;
      rememberDraft();
      render();
    });
  });
  const fearPlanInput = document.getElementById('fear-plan-input');
  if (fearPlanInput) {
    fearPlanInput.addEventListener('input', () => {
      state.fearDraft.planIfWorst = fearPlanInput.value;
      rememberDraft();
    });
  }
  appEl.querySelector('[data-fear-save]')?.addEventListener('click', async e => {
    e.currentTarget.disabled=true;
    const now = Date.now();
    const item = {
      id: state.fearDraft.id || uid('fear'),
      text: state.fearDraft.text.trim(),
      topic: state.fearDraft.topic,
      anxietyBefore: state.fearDraft.anxietyBefore,
      anxietyAfter: null,
      probability: state.fearDraft.probability,
      horizon: state.fearDraft.horizon,
      checkAt: computeCheckTimestamp(state.fearDraft.horizon, state.data.profile.eveningTime, now),
      createdAt: now,
      updatedAt: now,
      status: 'pending',
      outcomeNote: '',
      planIfWorst: (state.fearDraft.planIfWorst || '').trim(),
      checkedAt: 0,
    };
    state.data.fears.unshift(item);
    state.fearDraft.savedId = item.id;
    if (item.planIfWorst) {
      state.data.plans.unshift({
        id: uid('plan'),
        trigger: `Если: ${item.text}`,
        action: item.planIfWorst,
        createdAt: now,
        updatedAt: now,
      });
    }
    state.fearDraft.step = 4;
    clearDraftOnCommit=true;
    if(await persistLocal()){++draftVersion;draft=null;draftLabel='';clearDraftOnCommit=false;}
    playGentleTone(432, state.data.profile.soundEnabled);
    render();
  });

  // Wave flow
  appEl.querySelectorAll('[data-wave-body]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.waveBody;
      const list = state.waveDraft.bodyParts;
      const idx = list.indexOf(id);
      if (idx >= 0) list.splice(idx, 1);
      else list.push(id);
      render();
    });
  });
  const waveBeforeSlider = document.getElementById('wave-before-slider');
  if (waveBeforeSlider) {
    waveBeforeSlider.addEventListener('input', () => {
      state.waveDraft.beforeScore = Number(waveBeforeSlider.value);
      const valEl = document.getElementById('wave-before-val');
      if (valEl) valEl.textContent = `${state.waveDraft.beforeScore} из 10`;
    });
  }
  const enterWavePractice = () => {
    state.waveDraft.afterScore = null;
    state.waveDraft.exercises = [];
    state.waveDraft.durationSec = 0;
    resumePractice();
  };
  appEl.querySelector('[data-wave-start-practice]')?.addEventListener('click', enterWavePractice);
  appEl.querySelector('[data-wave-skip-body]')?.addEventListener('click', () => {
    state.waveDraft.bodyParts = [];
    enterWavePractice();
  });
  appEl.querySelector('[data-wave-back-1]')?.addEventListener('click', () => {
    cleanupWaveTimers();
    state.waveDraft.step = 1;
    state.waveDraft.exercises = [];
    state.waveDraft.durationSec = 0;
    state.waveDraft.afterScore = null;
    render();
  });
  appEl.querySelector('[data-wave-back-2]')?.addEventListener('click', () => resumePractice());
  document.getElementById('quick-before')?.addEventListener('change', event => {
    state.waveDraft.beforeScore = Number(event.target.value) || null;
  });
  appEl.querySelectorAll('[data-wave-practice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.waveDraft.practice === btn.dataset.wavePractice) return;
      cleanupWaveTimers();
      startWaveTimer();
      state.waveDraft.practice = btn.dataset.wavePractice;
      if (state.waveDraft.practice === 'stone' && guideEnabled()) {
        speakGuide('stone',guideUnavailable);
      }
      if (state.waveDraft.practice === 'grid' && state.waveDraft.gridNumbers.length === 0) {
        state.waveDraft.gridNumbers = shuffled16();
      }
      render();
    });
  });
  appEl.querySelectorAll('[data-breath-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.waveDraft.breathMode = btn.dataset.breathMode;
      if (state.waveDraft.breathActive) {
        trackExercise(state.waveDraft.breathMode);
        runBreathCycle();
      }
      render();
    });
  });
  appEl.querySelector('[data-breath-toggle]')?.addEventListener('click', () => {
    if (state.waveDraft.breathActive) {
      clearTimeout(breathTimer);
      breathTimer = null;
      state.waveDraft.breathActive = false;
      stopGuide();
      state.waveDraft.phaseLabel = 'Пауза';
      render();
    } else {
      state.waveDraft.breathActive = true;
      trackExercise(state.waveDraft.breathMode);
      runBreathCycle();
      render();
    }
  });
  appEl.querySelector('[data-purr-toggle]')?.addEventListener('click', () => {
    state.waveDraft.purrOn = !state.waveDraft.purrOn;
    if (state.waveDraft.purrOn) startAmbientPurr();
    else stopAmbientPurr();
    render();
  });

  // Attention grid
  appEl.querySelectorAll('[data-grid-num]').forEach((btn) => {
    btn.addEventListener('click', () => {
      trackExercise('grid');
      const n = Number(btn.dataset.gridNum);
      if (n === state.waveDraft.gridNext) {
        state.waveDraft.gridWrong = 0;
        state.waveDraft.gridNext += 1;
        triggerHaptic(12, state.data.profile.hapticEnabled);
        if (state.waveDraft.gridNext > 16) {
          state.waveDraft.gridDone = true;
          playGentleTone(440, state.data.profile.soundEnabled);
        }
      } else {
        state.waveDraft.gridWrong = n;
        setTimeout(() => {
          state.waveDraft.gridWrong = 0;
          if (state.route === 'wave' && state.waveDraft.step === 2 && state.waveDraft.practice === 'grid') render();
        }, 320);
      }
      render();
    });
  });
  appEl.querySelector('[data-grid-reset]')?.addEventListener('click', () => {
    state.waveDraft.gridNumbers = shuffled16();
    state.waveDraft.gridNext = 1;
    state.waveDraft.gridDone = false;
    state.waveDraft.gridWrong = 0;
    render();
  });

  // Stone hold
  const stoneBtn = document.getElementById('stone-hold-btn');
  if (stoneBtn) {
    const startHold = (e) => {
      e.preventDefault();
      if (state.waveDraft.stoneHolding) return;
      trackExercise('stone');
      state.waveDraft.stoneSeconds = 0;
      state.waveDraft.stoneHolding = true;
      stoneBtn.classList.add('holding');
      appEl.querySelector('.stone-ripple')?.classList.add('active');
      triggerHaptic(16, state.data.profile.hapticEnabled);
      clearInterval(stoneInterval);
      stoneInterval = setInterval(() => {
        state.waveDraft.stoneSeconds += 1;
        const lbl = document.getElementById('stone-label');
        if (lbl) lbl.textContent = `Держу · ${state.waveDraft.stoneSeconds}с`;
      }, 1000);
    };
    const endHold = () => {
      if (!state.waveDraft.stoneHolding) return;
      state.waveDraft.stoneHolding = false;
      stoneBtn.classList.remove('holding');
      appEl.querySelector('.stone-ripple')?.classList.remove('active');
      clearInterval(stoneInterval);
      stoneInterval = null;
      const lbl = document.getElementById('stone-label');
      if (lbl) lbl.textContent = 'Зажми камень';
    };
    stoneBtn.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') startHold(e);
    });
    stoneBtn.addEventListener('keyup', e => {
      if (e.key === ' ' || e.key === 'Enter') endHold();
    });
    stoneBtn.addEventListener('blur', endHold);
    stoneBtn.addEventListener('pointerdown', startHold);
    stoneBtn.addEventListener('pointerup', endHold);
    stoneBtn.addEventListener('pointercancel', endHold);
    stoneBtn.addEventListener('pointerleave', endHold);
  }
  appEl.querySelectorAll('[data-ground-check]').forEach((btn) => {
    btn.addEventListener('click', () => {
      trackExercise('stone');
      const idx = Number(btn.dataset.groundCheck);
      state.waveDraft.groundChecks[idx] = !state.waveDraft.groundChecks[idx];
      if (state.waveDraft.groundChecks[idx] && guideEnabled()) {
        const next = state.waveDraft.groundChecks.indexOf(false);
        speakGuide(['five','four','three','two','one'][next] || 'rest',guideUnavailable);
      }
      triggerHaptic(10, state.data.profile.hapticEnabled);
      render();
    });
  });

  appEl.querySelector('[data-wave-goto-after]')?.addEventListener('click', () => {
    pausePractice();
    state.waveDraft.step = 3;
    render();
  });
  appEl.querySelectorAll('[data-after-score]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.waveDraft.afterScore = Number(btn.dataset.afterScore);
      triggerHaptic(10, state.data.profile.hapticEnabled);
      render();
    });
  });
  appEl.querySelector('[data-wave-exit-unrated]')?.addEventListener('click', () => navigate('home'));
  appEl.querySelector('[data-wave-finish]')?.addEventListener('click', () => {
    cleanupWaveTimers();
    const now = Date.now();
    if (state.waveDraft.afterScore == null) return;
    const durationSec = state.waveDraft.durationSec;
    state.data.waves.unshift({
      id: uid('wave'),
      beforeScore: state.waveDraft.beforeScore,
      afterScore: state.waveDraft.afterScore,
      durationSec,
      bodyParts: [...state.waveDraft.bodyParts],
      practice: state.waveDraft.practice,
      exercises: [...state.waveDraft.exercises],
      quick: state.waveDraft.quick,
      createdAt: now,
      updatedAt: now,
    });
    if (state.waveDraft.exercises.length) reward(state.data,'shell',showToast);
    persistLocal();
    state.waveDraft.step = 4;
    render();
  });

  // Butterflies
  appEl.querySelectorAll('[data-bf-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.butterflyCelebration = null;
      state.butterflySelected = Number(btn.dataset.bfSelect);
      render();
      appEl.querySelector('.card')?.scrollIntoView({block: 'nearest'});
    });
  });
  appEl.querySelectorAll('[data-bf-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [idStr, idxStr] = btn.dataset.bfToggle.split(':');
      const idx = Number(idxStr);
      const prev = state.data.butterflies[idStr] || { checks: [false, false], completedAt: 0, updatedAt: 0 };
      const wasDone = Boolean(prev.checks?.[0] && prev.checks?.[1]);
      const nextChecks = [Boolean(prev.checks?.[0]), Boolean(prev.checks?.[1])];
      nextChecks[idx] = !nextChecks[idx];
      const nowDone = Boolean(nextChecks[0] && nextChecks[1]);
      const now = Date.now();
      state.data.butterflies[idStr] = {
        checks: nextChecks,
        completedAt: nowDone ? prev.completedAt || now : 0,
        updatedAt: now,
      };
      if (nowDone) reward(state.data,'feather',showToast);
      persistLocal();
      triggerHaptic(nowDone ? [20, 40, 20] : 12, state.data.profile.hapticEnabled);
      if (!wasDone && nowDone) {
        state.butterflyCelebration = Number(idStr);
        playGentleTone(523.25, state.data.profile.soundEnabled);
      }
      render();
    });
  });
  appEl.querySelector('[data-bf-dismiss-celeb]')?.addEventListener('click', () => {
    state.butterflyCelebration = null;
    const next = BUTTERFLY_TASKS.find((t) => {
      const e = state.data.butterflies[String(t.id)];
      return !(e && e.checks?.[0] && e.checks?.[1]);
    });
    if (next) state.butterflySelected = next.id;
    render();
  });

  // Both entry points edit the same daily capsule.
  appEl.querySelectorAll('[data-capsule-mood]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.capsuleDraft.dirty = true;
      state.capsuleDraft.mood = btn.dataset.capsuleMood;
      render();
    });
  });
  appEl.querySelector('#capsule-note, #evening-note-input')?.addEventListener('input', e => {
    state.capsuleDraft.dirty = true;
    state.capsuleDraft.note = e.target.value;
  });
  appEl.querySelector('[data-capsule-save]')?.addEventListener('click', async () => {
    const now = Date.now();
    const existing = latestCapsule();
    if (state.capsuleDraft.base !== (existing?.updatedAt ?? null) &&
        !window.confirm('Капсула изменилась с момента открытия. Сохранить текст из этой формы поверх новой версии?')) return;
    const capsule = {
      id: existing?.id || uid('cap'), dateKey: dateKey(now),
      mood: state.capsuleDraft.mood, note: state.capsuleDraft.note.trim(),
      createdAt: existing?.createdAt || now, updatedAt: now,
    };
    if (existing) Object.assign(existing, capsule);
    else state.data.capsules.unshift(capsule);
    const firstFlower = giveGift(state.data,'flower');
    state.capsuleDraft.base = now;
    state.capsuleDraft.dirty = false;
    await persistLocal();
    if (state.route === 'capsule') navigate('home');
    else {
      state.eveningTab = 'checks';
      render();
    }
    if (!state.storageError) showToast(firstFlower ? 'Капсула сохранена. Москва принесла ромашку!' : 'Капсула дня сохранена');
  });

  appEl.querySelectorAll('[data-evening-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!state.capsuleDraft.dirty) loadCapsuleDraft();
      state.eveningTab = btn.dataset.eveningTab;
      render();
    });
  });
  appEl.querySelectorAll('[data-outcome-note]').forEach((input) => {
    input.addEventListener('input', () => {
      state.outcomeNotes[input.dataset.outcomeNote] = input.value;
    });
  });
  appEl.querySelectorAll('[data-verdict]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [fearId, verdict] = btn.dataset.verdict.split(':');
      const fear = state.data.fears.find((f) => f.id === fearId);
      if (!fear) return;
      const now = Date.now();
      fear.status = verdict;
      fear.outcomeNote = (state.outcomeNotes[fearId] || '').trim();
      fear.checkedAt = now;
      fear.updatedAt = now;
      delete state.outcomeNotes[fearId];
      await persistLocal();
      triggerHaptic(18, state.data.profile.hapticEnabled);
      if (!state.storageError) showToast(verdict === 'no' ? 'Записали факт: не сбылось' : 'Факт сохранён');
      render();
    });
  });

  // Path
  appEl.querySelectorAll('[data-path-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pathFilter = btn.dataset.pathFilter;
      render();
    });
  });
  const planTrigger = document.getElementById('plan-trigger');
  const planAction = document.getElementById('plan-action');
  if (planTrigger) planTrigger.addEventListener('input', () => { state.newPlanTrigger = planTrigger.value; });
  if (planAction) planAction.addEventListener('input', () => { state.newPlanAction = planAction.value; });
  appEl.querySelector('[data-plan-add]')?.addEventListener('click', async () => {
    const t = state.newPlanTrigger.trim();
    const a = state.newPlanAction.trim();
    if (!t || !a) {
      showToast('Заполни оба поля плана', { isError: true });
      return;
    }
    const now = Date.now();
    state.data.plans.unshift({ id: uid('plan'), trigger: t, action: a, createdAt: now, updatedAt: now });
    state.newPlanTrigger = '';
    state.newPlanAction = '';
    await persistLocal();
    if (!state.storageError) showToast('План сохранён');
    render();
  });
  appEl.querySelectorAll('[data-plan-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!window.confirm('Удалить этот план?')) return;
      const id = btn.dataset.planDelete;
      state.data.plans = state.data.plans.filter((p) => p.id !== id);
      state.data.deletedIds.unshift({ id, deletedAt: Date.now() });
      persistLocal();
      render();
    });
  });
  appEl.querySelectorAll('[data-check-now]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fear = state.data.fears.find((f) => f.id === btn.dataset.checkNow);
      if (!fear) return;
      navigate('evening');
      const field = Array.from(appEl.querySelectorAll('[data-outcome-note]'))
        .find(input => input.dataset.outcomeNote === fear.id);
      if (field) {
        const details = field.closest('details');
        if (details) details.open = true;
        field.closest('.card').scrollIntoView({ block: 'center' });
      }
    });
  });
  appEl.querySelectorAll('[data-fear-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Удалить эту запись из дневника и статистики?')) return;
      const id = btn.dataset.fearDelete;
      state.data.fears = state.data.fears.filter((f) => f.id !== id);
      state.data.deletedIds.unshift({ id, deletedAt: Date.now() });
      await persistLocal();
      if (!state.storageError) showToast('Запись удалена');
      render();
    });
  });

  // Art style switcher (Pixar 3D / Disney 2D)
  appEl.querySelectorAll('[data-art-style]').forEach((btn) => {
    btn.addEventListener('keydown', e => {
      if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const other = appEl.querySelector('[data-art-style][aria-checked="false"]');
      other?.focus();
      other?.click();
    });
    btn.addEventListener('click', () => {
      const style = btn.dataset.artStyle === 'disney' ? 'disney' : 'pixar';
      if (state.data.profile.artStyle === style) return;
      state.data.profile.artStyle = style;
      state.data.profile.updatedAt = Date.now();
      persistLocal();
      triggerHaptic(12, state.data.profile.hapticEnabled);
      render();
    });
  });

  // Settings & GitHub sync
  const prefName = document.getElementById('pref-name');
  if (prefName) {
    prefName.addEventListener('change', () => {
      state.data.profile.userName = prefName.value.trim();
      state.data.profile.updatedAt = Date.now();
      persistLocal();
    });
  }
  const prefTime = document.getElementById('pref-time');
  if (prefTime) {
    prefTime.addEventListener('change', () => {
      if (!prefTime.value) {
        prefTime.value = state.data.profile.eveningTime;
        return;
      }
      state.data.profile.eveningTime = prefTime.value;
      document.getElementById('reminder-time').textContent = prefTime.value;
      state.data.profile.updatedAt = Date.now();
      persistLocal();
    });
  }
  appEl.querySelectorAll('[data-toggle-pref]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.togglePref;
      state.data.profile[key] = !state.data.profile[key];
      state.data.profile.updatedAt = Date.now();
      persistLocal();
      if (key === 'soundEnabled' && state.data.profile.soundEnabled) playSoftPurrBurst(true);
      render();
    });
  });

  const readSyncForm = () => ({
    ghRepo: document.getElementById('gh-repo').value.trim(),
    ghPath: document.getElementById('gh-path').value.trim() || 'data.json',
    ghToken: document.getElementById('gh-token').value.trim(),
  });
  appEl.querySelectorAll('#gh-repo, #gh-path, #gh-token').forEach(input => {
    input.addEventListener('input', () => { state.syncDraft = readSyncForm(); });
  });
  appEl.querySelector('[data-sync-connect]')?.addEventListener('click', () => {
    const candidate = readSyncForm();
    if (!isGitHubConfigured(candidate)) {
      showToast('Укажи репозиторий и токен GitHub', { isError: true });
      return;
    }
    if (!window.confirm(`Объединить записи этого устройства с ${candidate.ghRepo}/${candidate.ghPath}? Дневник, ночные записки и аптечка, включая номер, сообщения и фото, будут видны всем с доступом к репозиторию.`)) return;
    clearTimeout(pushTimer);
    void performPullAndMerge({ silent: false, candidate });
  });

  appEl.querySelector('[data-sync-pull]')?.addEventListener('click', () => {
    void performPullAndMerge({ silent: false });
  });

  appEl.querySelector('[data-sync-pair]')?.addEventListener('click', async () => {
    const url = createPairingUrl();
    try {
      await navigator.clipboard.writeText(url);
      showToast('Ссылка скопирована. На телефоне введи токен отдельно.');
    } catch {
      window.prompt('Скопируйте ссылку для телефона:', url);
    }
  });

  appEl.querySelector('[data-sync-disconnect]')?.addEventListener('click', () => {
    clearTimeout(pushTimer);
    state.syncDraft = null;
    state.sync = { ...state.sync, ghToken: '', ghRemoteSha: '', lastSyncAt: 0, lastSyncError: '' };
    if (!saveSyncSettings(state.sync)) {
      showToast('Не удалось удалить токен из хранилища браузера', { isError: true });
      render();
      return;
    }
    state.syncStatus = 'idle';
    showToast('Токен удалён с этого устройства');
    render();
  });

  appEl.querySelector('[data-export-json]')?.addEventListener('click', () => {
    if(privacy.open && !window.confirm('Скачать открытую копию без пароля? Любой, кто получит файл, сможет прочитать записи.'))return;
    const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kosha-backup-${dateKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Начата загрузка резервной копии');
  });

  const importInput = document.getElementById('import-json-input');
  if (importInput) {
    appEl.querySelector('[data-import-json]').addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = readDataset(JSON.parse(text));
        if (!window.confirm('Объединить копию с дневником? При совпадении записей останется более свежая версия.')) return;
        state.data = mergeDatasets(state.data, parsed);
        await persistLocal();
        if (!state.storageError) showToast('Копия объединена с дневником');
        render();
      } catch {
        showToast('Не удалось прочитать копию Коши. Дневник не изменён.', { isError: true });
      } finally {
        importInput.value = '';
      }
    });
  }
}

function startWaveTimer() {
  clearInterval(waveElapsedTimer);
  waveElapsedTimer = setInterval(() => {
    if (state.route !== 'wave' || state.waveDraft.step !== 2) {
      clearInterval(waveElapsedTimer);
      waveElapsedTimer = null;
      return;
    }
    state.waveDraft.durationSec = Math.max(0, Math.floor((Date.now() - state.waveDraft.startedAt) / 1000));
    const el = document.getElementById('wave-elapsed');
    if (el) {
      const m = Math.floor(state.waveDraft.durationSec / 60);
      const s = String(state.waveDraft.durationSec % 60).padStart(2, '0');
      el.textContent = state.waveDraft.practice === 'stone' ? `${m}:${s}` : `Время с волной: ${m}:${s}`;
    }
  }, 1000);
}

function runBreathCycle() {
  clearTimeout(breathTimer);
  breathTimer = null;
  if (!state.waveDraft.breathActive || state.route !== 'wave' || state.waveDraft.step !== 2) return;

  const phases =
    state.waveDraft.breathMode === 'sigh'
      ? [
          { label: 'Спокойный вдох', cue: 'inhale', ms: 2600 },
          { label: 'Короткий довдох', cue: 'more', ms: 1200 },
          { label: 'Длинный мягкий выдох', cue: 'exhale', ms: 5200 },
        ]
      : [
          { label: 'Вдох', cue: 'inhale', ms: 4000 },
          { label: 'Пауза', cue: 'pause', ms: 4000 },
          { label: 'Медленный выдох', cue: 'exhale', ms: 6000 },
        ];

  let idx = 0;
  const tick = () => {
    if (!state.waveDraft.breathActive || state.route !== 'wave' || state.waveDraft.step !== 2) return;
    const phase = phases[idx % phases.length];
    state.waveDraft.phaseLabel = phase.label;
    state.waveDraft.phaseCue = phase.cue;
    state.waveDraft.phaseEnd = performance.now() + phase.ms;
    if (guideEnabled()) speakGuide(phase.cue,guideUnavailable,state.waveDraft.phaseEnd);
    const lbl = document.getElementById('breath-phase');
    if (lbl) lbl.textContent = phase.label;
    triggerHaptic(14, state.data.profile.hapticEnabled);
    idx += 1;
    breathTimer = setTimeout(tick, phase.ms);
  };
  tick();
}

function toggleVoiceInput(btn) {
  if (privacy.open) return;
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) {
    showToast('Голосовой ввод не поддерживается в этом браузере', { isError: true });
    return;
  }
  if (speechRec) {
    cleanupSpeech();
    btn.classList.remove('recording');
    btn.querySelector('span').textContent = 'Сказать голосом';
    return;
  }
  try {
    speechRec = new Rec();
    speechRec.lang = 'ru-RU';
    speechRec.interimResults = true;
    speechRec.maxAlternatives = 1;
    btn.classList.add('recording');
    btn.querySelector('span').textContent = 'Слушаю… нажми чтобы остановить';

    const base = state.fearDraft.text ? `${state.fearDraft.text.trim()} ` : '';
    speechRec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      state.fearDraft.text = (base + transcript).trim().slice(0, 240);
      rememberDraft();
      const input = document.getElementById('fear-text-input');
      if (input) input.value = state.fearDraft.text;
      const nextBtn = document.getElementById('fear-next-2');
      if (nextBtn) nextBtn.disabled = !state.fearDraft.text.trim();
      const tangleBox = document.getElementById('tangle-container');
      if (tangleBox) {
        tangleBox.innerHTML = renderTangledThreadSvg(Math.min(1, state.fearDraft.text.length / 36));
      }
    };
    speechRec.onerror = () => {
      cleanupSpeech();
      btn.classList.remove('recording');
      btn.querySelector('span').textContent = 'Сказать голосом';
      showToast('Не удалось распознать голос', { isError: true });
    };
    speechRec.onend = () => {
      speechRec = null;
      if (document.body.contains(btn)) {
        btn.classList.remove('recording');
        btn.querySelector('span').textContent = 'Сказать голосом';
      }
    };
    speechRec.start();
  } catch {
    cleanupSpeech();
    btn.classList.remove('recording');
    btn.querySelector('span').textContent = 'Сказать голосом';
    showToast('Нет доступа к микрофону', { isError: true });
  }
}

/* ---------- Boot ---------- */

async function boot() {
  if(privacy.open)installScreenCurtain(appEl,cleanupSpeech);
  const url = new URL(location.href);
  if (url.searchParams.get('view') === 'evening' && state.data.profile.onboardingDone) {
    state.route = 'evening';
    loadCapsuleDraft();
    history.replaceState(null,'',url.pathname);
  }
  if (location.hash.startsWith('#pair=')) {
    history.replaceState(null, '', location.pathname + location.search);
    showToast('Введи токен в настройках. Подключение по старой ссылке отключено.', { ms: 6000 });
  }
  render();
  if (isGitHubConfigured(state.sync)) void performPullAndMerge();

  // Register Service Worker safely with relative path
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  window.addEventListener('guideend', () => {
    const guide = appEl.querySelector('[data-night-guide]');
    if (guide) {
      guide.setAttribute('aria-pressed','false');
      guide.querySelector('span').textContent = 'Послушать Кошу';
    }
  });
  let lastHour = new Date().getHours();
  const tick = () => {
    if (document.hidden) return;
    const hour = new Date().getHours();
    if (hour !== lastHour && state.route === 'home') render();
    lastHour = hour;
    void checkReminder(state,showToast);
  };
  tick();
  setInterval(tick, 15000);
  window.addEventListener('pagehide', () => {
    if (state.route === 'practices') closePractices();
    if (state.route === 'night') stopNight();
    if (state.route === 'wave' && state.waveDraft.step === 2) pausePractice();
  });
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    if (state.route === 'wave' && state.waveDraft.step === 2) resumePractice();
    else render();
  });

  // Sync on return to app / coming back online
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    tick();
    if (state.route === 'home' || (state.route === 'evening' && state.eveningTab === 'checks' &&
        !appEl.querySelector('input:focus, details[open]'))) render();
    if (isGitHubConfigured(state.sync)) void performPullAndMerge();
  });
  window.addEventListener('online', () => {
    if (isGitHubConfigured(state.sync)) void performPullAndMerge();
  });
}

window.addEventListener('beforeunload', e=>{
  if(privacy.open && (pending || failures.size)){e.preventDefault();e.returnValue='';}
});
void boot();

// Keep native accessibility zoom and allow text selection in editable fields.
appEl.addEventListener('selectstart', event => {
  if (!event.target.closest?.('input,textarea,[contenteditable="true"]')) event.preventDefault();
});
