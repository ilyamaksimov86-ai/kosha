import { dayKey, validGift, validMorningNote, validPreference } from './moments.js';
import { EXERCISES, TOPICS, validKitItem } from './insights.js';

// Local data model, domain definitions, and deterministic conflict-free merge for GitHub sync.

export const DATA_STORAGE_KEY = 'kosha_data_v1';
export const VAULT_KEY = 'kosha_protected_device_v1';
export const SYNC_SETTINGS_KEY = 'kosha_sync_settings_v1';
export const DEFAULT_GH_REPO = 'ilyamaksimov86-ai/kosha-data';
export const DEFAULT_GH_PATH = 'data.json';

export const BODY_PARTS = [
  { id: 'chest', label: 'в груди' },
  { id: 'throat', label: 'в горле' },
  { id: 'stomach', label: 'в животе' },
  { id: 'hands', label: 'в руках' },
  { id: 'shoulders', label: 'в плечах' },
  { id: 'head', label: 'в голове' },
  { id: 'everywhere', label: 'везде сразу' },
];

export const HORIZON_OPTIONS = [
  { id: 'evening', label: 'Сегодня вечером', hours: 4 },
  { id: 'tomorrow', label: 'Завтра', hours: 24 },
  { id: 'two_days', label: 'Через 2 дня', hours: 48 },
  { id: 'week', label: 'Неделя', hours: 168 },
  { id: 'month', label: 'Месяц', hours: 720 },
];

export const FEAR_HINTS = [
  'Вдруг я всё испорчу',
  'Я кого-то обидела',
  'Плохие новости о здоровье',
  'Не успею и подведу',
];

export const CAPSULE_MOODS = [
  { id: 'quiet', label: 'Тихо' },
  { id: 'tired', label: 'Устала' },
  { id: 'tense', label: 'Напряжённо' },
  { id: 'warm', label: 'Тепло' },
  { id: 'scattered', label: 'Шумно в голове' },
];

export const BUTTERFLY_TASKS = [
  {
    id: 1,
    color: '#A9C2A1',
    accent: '#587454',
    title: 'Назвать вслух',
    subtitle: 'Мысль — это не факт, пока её не проверили',
    steps: [
      'Когда придёт тревога, скажи себе: «Это просто мысль, не событие»',
      'Запиши её в Кошу одной короткой строкой',
    ],
  },
  {
    id: 2,
    color: '#E5B496',
    accent: '#B56E48',
    title: 'Проверить',
    subtitle: 'Поставить прогноз и подождать фактов',
    steps: [
      'Начни разбор, напиши, чего боишься, и отметь, насколько это вероятно',
      'Добавь, как именно поймёшь, что это действительно случилось',
    ],
  },
  {
    id: 3,
    color: '#B8C9D4',
    accent: '#4F6E82',
    title: 'Выдохнуть длиннее',
    subtitle: 'Длинный выдох мягко замедляет пульс',
    steps: [
      'Сделай в «Волне» хотя бы 4 спокойных цикла дыхания с Кошей',
      'Заметь, что плечи опустились хотя бы на сантиметр',
    ],
  },
  {
    id: 4,
    color: '#E3C794',
    accent: '#A17737',
    title: 'Не гуглить',
    subtitle: 'Поиск тревожного ответа кормит петлю',
    steps: [
      'Один раз поймай желание погуглить симптом или повод',
      'Закрой вкладку и отложи проверку хотя бы на 20 минут',
    ],
  },
  {
    id: 5,
    color: '#DFB6B0',
    accent: '#9D5B52',
    title: 'Не спрашивать',
    subtitle: 'Перепроверка успокаивает на минуту, потом усиливает',
    steps: [
      'Целый день не спрашивай ни у кого, точно ли всё в порядке',
      'Не перечитывай уже отправленные сообщения по кругу',
    ],
  },
  {
    id: 6,
    color: '#B7CEBC',
    accent: '#4B7457',
    title: 'Отметить в теле',
    subtitle: 'Ощущение приходит и спадает само',
    steps: [
      'Открой «Волну» и отметь, где именно чувствуешь тревогу',
      'Побудь с этим местом минуту, ничего не пытаясь срочно чинить',
    ],
  },
  {
    id: 7,
    color: '#D4BEA8',
    accent: '#8B6B4D',
    title: 'Отложить до вечера',
    subtitle: 'У тревоги может быть своё время',
    steps: [
      'Выбери одну несрочную тревогу и запиши её на вечерний разбор',
      'Скажи ей: «Я вернусь к тебе в 21:00» — и вернись к текущему делу',
    ],
  },
  {
    id: 8,
    color: '#C2C8B5',
    accent: '#5E6C4D',
    title: 'План на крайний случай',
    subtitle: 'Неизвестность пугает сильнее, чем конкретика',
    steps: [
      'Для одного страха сформулируй простой план «если… то я…»',
      'Сохрани его в «Моём пути», чтобы не гонять в голове',
    ],
  },
  {
    id: 9,
    color: '#E6C2B5',
    accent: '#A46552',
    title: 'Один вечер без новостей',
    subtitle: 'Фон из чужой тревоги перегружает быстрее своего',
    steps: [
      'После 20:00 не открывай новостные каналы и бесконечные ленты',
      'Сделай тихое дело на 15 минут: чай, душ, кошка или книга',
    ],
  },
  {
    id: 10,
    color: '#C9D6CB',
    accent: '#4D6A54',
    title: 'Вернуться к цифрам',
    subtitle: 'Сравни свои ожидания с тем, что произошло',
    steps: [
      'Закрой вечером хотя бы один ранее записанный прогноз',
      'Посмотри в «Моём пути», сколько твоих страхов не сбылось',
    ],
  },
];

export const KOSHA_PHRASES = [
  'Мрр. Ты здесь, и этого уже достаточно.',
  'Москва тихо мурчит рядом. Спешить некуда.',
  'Тревога громкая, но она не умеет предсказывать будущее.',
  'Можно сделать один длинный выдох и отпустить плечи.',
  'Не обязательно всё решать прямо сейчас.',
  'Я рядом. Даже если мысли шумят.',
  'Одна строка в дневник — и в голове становится чуть тише.',
];

export function uid(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export { dayKey as dateKey };

export function createDefaultPlans() {
  const now = 0; // Starter plans must never supersede a deletion on another device.
  return [
    {
      id: 'plan_default_1',
      trigger: 'Если сообщение долго остаётся без ответа',
      action: 'Подожду 3 часа и займусь своим делом — молчание чаще означает занятость, а не обиду.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'plan_default_2',
      trigger: 'Если накроет волна перед сном',
      action: 'Запишу мысль одной строкой в Кошу, сделаю 4 длинных выдоха и отложу разбор до утра.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'plan_default_3',
      trigger: 'Если покажется, что я что-то испортила',
      action: 'Подожду фактов, а если правда есть ошибка — спокойно исправлю конкретный шаг.',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createInitialData() {
  const now = Date.now();
  return {
    version: 1,
    profile: {
      userName: '',
      eveningTime: '21:00',
      onboardingDone: false,
      soundEnabled: false,
      hapticEnabled: true,
      artStyle: 'pixar',
      dismissedInsightId: '',
      updatedAt: now,
    },
    preferences: [],
    gifts: [],
    morningNotes: [],
    kit: [],
    fears: [],
    waves: [],
    butterflies: {},
    capsules: [],
    plans: createDefaultPlans(),
    deletedIds: [],
  };
}

export function createInitialSyncSettings() {
  return {
    ghToken: '',
    ghRepo: DEFAULT_GH_REPO,
    ghPath: DEFAULT_GH_PATH,
    ghRemoteSha: '',
    lastSyncAt: 0,
    lastSyncError: '',
  };
}

export function normalizeData(raw) {
  const base = createInitialData();
  if (!raw || typeof raw !== 'object') return base;
  return {
    version: 1,
    profile: {
      ...base.profile,
      ...(raw.profile && typeof raw.profile === 'object' ? raw.profile : {}),
      artStyle: raw.profile?.artStyle === 'disney' ? 'disney' : 'pixar',
      updatedAt: Number(raw.profile?.updatedAt || base.profile.updatedAt),
    },
    preferences: Array.isArray(raw.preferences) ? raw.preferences.filter(i => i && validPreference(i)) : [],
    gifts: Array.isArray(raw.gifts) ? raw.gifts.filter(i => i && validGift(i)) : [],
    morningNotes: Array.isArray(raw.morningNotes) ? raw.morningNotes.filter(i => i && validMorningNote(i)) : [],
    kit: Array.isArray(raw.kit) ? raw.kit.filter(item => item && typeof item.id === 'string' && validKitItem(item)) : [],
    fears: Array.isArray(raw.fears) ? raw.fears.filter((x) => x && x.id) : [],
    waves: Array.isArray(raw.waves) ? raw.waves.filter((x) => x && x.id) : [],
    butterflies: raw.butterflies && typeof raw.butterflies === 'object' ? raw.butterflies : {},
    capsules: Array.isArray(raw.capsules) ? raw.capsules.filter((x) => x && x.id) : [],
    plans: Array.isArray(raw.plans) ? raw.plans.filter((x) => x && x.id) : createDefaultPlans(),
    deletedIds: Array.isArray(raw.deletedIds) ? raw.deletedIds.filter((x) => x && x.id) : [],
  };
}

// Reject incomplete or unrelated files before replacing or syncing a diary.
export function readDataset(raw) {
  const validList = (items, validate) => Array.isArray(items) && items.every(item =>
    typeof item?.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(item.id) && validate(item));
  const validScore = n => Number.isInteger(n) && n >= 1 && n <= 10;
  if (raw?.version !== 1 || typeof raw.profile?.userName !== 'string' ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.profile.eveningTime) ||
      (raw.preferences !== undefined && (!validList(raw.preferences, validPreference) ||
        new Set(raw.preferences.map(i => i.id)).size !== raw.preferences.length)) ||
      (raw.gifts !== undefined && (!validList(raw.gifts, validGift) ||
        new Set(raw.gifts.map(i => i.id)).size !== raw.gifts.length)) ||
      (raw.morningNotes !== undefined && (!validList(raw.morningNotes, validMorningNote) ||
        new Set(raw.morningNotes.map(i => i.id)).size !== raw.morningNotes.length)) ||
      (raw.kit !== undefined && (!validList(raw.kit, validKitItem) ||
        new Set(raw.kit.map(i => i.id)).size !== raw.kit.length)) ||
      !validList(raw.fears, f => typeof f.text === 'string' && (f.topic === undefined || f.topic === '' ||
        (typeof f.topic === 'string' && Object.hasOwn(TOPICS, f.topic))) &&
        (f.topicUpdatedAt === undefined || Number.isFinite(f.topicUpdatedAt)) &&
        ['pending', 'no', 'partial', 'yes'].includes(f.status) &&
        Number.isFinite(f.probability) && f.probability >= 0 && f.probability <= 100) ||
      !validList(raw.waves, w => (validScore(w.beforeScore) || (w.quick === true && w.beforeScore === null)) &&
        validScore(w.afterScore) && (w.exercises === undefined || (Array.isArray(w.exercises) &&
        new Set(w.exercises).size === w.exercises.length &&
        w.exercises.every(id => typeof id === 'string' && Object.hasOwn(EXERCISES, id)))) &&
        Array.isArray(w.bodyParts) && w.bodyParts.every(id => BODY_PARTS.some(p => p.id === id))) ||
      !validList(raw.plans, p => typeof p.trigger === 'string' && typeof p.action === 'string') ||
      !validList(raw.capsules, c => typeof c.dateKey === 'string' && typeof c.note === 'string') ||
      !validList(raw.deletedIds, d => Number.isFinite(d.deletedAt)) ||
      !raw.butterflies || typeof raw.butterflies !== 'object' || Array.isArray(raw.butterflies) ||
      !Object.entries(raw.butterflies).every(([k,v]) => /^([1-9]|10)$/.test(k) && Array.isArray(v?.checks))) {
    throw new Error('Неверный формат данных Коши. Проверь файл.');
  }
  return normalizeData(raw);
}

export function loadLocalData() {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) return createInitialData();
    return normalizeData(JSON.parse(raw));
  } catch {
    return createInitialData();
  }
}

export function saveLocalData(data) {
  try {
    if (localStorage.getItem(VAULT_KEY) !== null) return false;
    localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadSyncSettings() {
  try {
    const raw = localStorage.getItem(SYNC_SETTINGS_KEY);
    if (!raw) return createInitialSyncSettings();
    return { ...createInitialSyncSettings(), ...JSON.parse(raw) };
  } catch {
    return createInitialSyncSettings();
  }
}

export function saveSyncSettings(settings) {
  try {
    localStorage.setItem(SYNC_SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

function mergeArrayById(localArr, remoteArr, deletedMap, mergeFields) {
  const byId = new Map();
  for (const item of [...(localArr || []), ...(remoteArr || [])]) {
    if (!item || !item.id) continue;
    const deletedAt = deletedMap.get(item.id) || 0;
    const itemTs = Number(item.updatedAt || item.createdAt || 0);
    if (deletedAt && (item.id.startsWith('plan_default_') || deletedAt >= itemTs)) continue;
    const prev = byId.get(item.id);
    const latest = !prev || itemTs >= Number(prev.updatedAt || prev.createdAt || 0) ? item : prev;
    byId.set(item.id, prev && mergeFields ? mergeFields(latest, latest === item ? prev : item) : latest);
  }
  return Array.from(byId.values()).sort(
    (a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

// A phone can tag a fear while another device records its outcome.
function mergeFear(latest, other) {
  if ((other.topicUpdatedAt || 0) > (latest.topicUpdatedAt || 0)) {
    return { ...latest, topic: other.topic, topicUpdatedAt: other.topicUpdatedAt };
  }
  return latest;
}

export function mergeDatasets(localRaw, remoteRaw) {
  const local = normalizeData(localRaw);
  const remote = normalizeData(remoteRaw);

  // Retain one tombstone per id so long-offline devices cannot restore deleted media.
  const deletedMap = new Map();
  for (const entry of [...local.deletedIds, ...remote.deletedIds]) {
    if (!entry || !entry.id) continue;
    const ts = Number(entry.deletedAt || 0);
    const prev = deletedMap.get(entry.id) || 0;
    if (ts > prev) deletedMap.set(entry.id, ts);
  }
  const deletedIds = Array.from(deletedMap.entries())
    .map(([id, deletedAt]) => ({ id, deletedAt }))
    .sort((a, b) => b.deletedAt - a.deletedAt || a.id.localeCompare(b.id));

  // Merge profile by newest updatedAt (preserve onboardingDone if true on either side when user already started).
  const localProfileTs = Number(local.profile.updatedAt || 0);
  const remoteProfileTs = Number(remote.profile.updatedAt || 0);
  const baseProfile = local.profile.onboardingDone !== remote.profile.onboardingDone
    ? (remote.profile.onboardingDone ? remote.profile : local.profile)
    : (remoteProfileTs > localProfileTs ? remote.profile : local.profile);
  const profile = {
    ...baseProfile,
    onboardingDone: Boolean(local.profile.onboardingDone || remote.profile.onboardingDone),
    updatedAt: baseProfile.updatedAt,
  };

  // Merge butterflies dictionary by newest updatedAt per task id.
  const butterflies = {};
  const bfKeys = new Set([...Object.keys(local.butterflies), ...Object.keys(remote.butterflies)]);
  for (const k of bfKeys) {
    const l = local.butterflies[k];
    const r = remote.butterflies[k];
    if (!l) butterflies[k] = r;
    else if (!r) butterflies[k] = l;
    else butterflies[k] = Number(r.updatedAt || 0) > Number(l.updatedAt || 0) ? r : l;
  }

  return {
    version: 1,
    profile,
    preferences: mergeArrayById(local.preferences, remote.preferences, deletedMap),
    gifts: mergeArrayById(local.gifts, remote.gifts, deletedMap),
    morningNotes: mergeArrayById(local.morningNotes, remote.morningNotes, deletedMap),
    kit: mergeArrayById(local.kit, remote.kit, deletedMap),
    fears: mergeArrayById(local.fears, remote.fears, deletedMap, mergeFear),
    waves: mergeArrayById(local.waves, remote.waves, deletedMap),
    butterflies,
    capsules: mergeArrayById(local.capsules, remote.capsules, deletedMap),
    plans: mergeArrayById(local.plans, remote.plans, deletedMap),
    deletedIds,
  };
}

export function computeCheckTimestamp(horizonId, eveningTime = '21:00', now = Date.now()) {
  if (horizonId === 'evening') {
    const [h, m] = String(eveningTime || '21:00').split(':').map((n) => parseInt(n, 10) || 0);
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= now) {
      return now;
    }
    return d.getTime();
  }
  const opt = HORIZON_OPTIONS.find((o) => o.id === horizonId);
  return now + (opt ? opt.hours : 48) * 60 * 60 * 1000;
}

export function countCompletedButterflies(butterflies) {
  let count = 0;
  for (const task of BUTTERFLY_TASKS) {
    const entry = butterflies?.[String(task.id)];
    if (entry && Array.isArray(entry.checks) && entry.checks[0] && entry.checks[1]) {
      count += 1;
    }
  }
  return count;
}

export function computeRealityStats(fears) {
  const checked = (fears || []).filter((f) => f.status && f.status !== 'pending');
  const noCount = checked.filter((f) => f.status === 'no').length;
  const partialCount = checked.filter((f) => f.status === 'partial').length;
  const yesCount = checked.filter((f) => f.status === 'yes').length;
  const avgProb = checked.length
    ? Math.round(checked.reduce((sum, f) => sum + Number(f.probability || 0), 0) / checked.length)
    : 0;
  const notHappenedPct = checked.length ? Math.round((noCount / checked.length) * 100) : null;
  return {
    totalChecked: checked.length,
    noCount,
    partialCount,
    yesCount,
    avgProb,
    notHappenedPct,
  };
}

export function computeWaveStats(waves) {
  waves = (waves || []).filter(w => Number.isFinite(w.beforeScore) && Number.isFinite(w.afterScore));
  if (!waves.length) {
    return { count: 0, avgBefore: 0, avgAfter: 0, avgDrop: 0, avgDurationSec: 0 };
  }
  const n = waves.length;
  const avgBefore = waves.reduce((s, w) => s + Number(w.beforeScore || 0), 0) / n;
  const avgAfter = waves.reduce((s, w) => s + Number(w.afterScore || 0), 0) / n;
  const avgDurationSec = Math.round(waves.reduce((s, w) => s + Number(w.durationSec || 0), 0) / n);
  return {
    count: n,
    avgBefore: Number(avgBefore.toFixed(1)),
    avgAfter: Number(avgAfter.toFixed(1)),
    avgDrop: Number((avgBefore - avgAfter).toFixed(1)),
    avgDurationSec,
  };
}

export function computeBodyMap(waves) {
  const counts = {};
  for (const part of BODY_PARTS) counts[part.id] = 0;
  for (const wave of waves || []) {
    for (const partId of wave.bodyParts || []) {
      if (partId in counts) counts[partId] += 1;
    }
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return BODY_PARTS.map((p) => ({
    ...p,
    count: counts[p.id],
    pct: total ? Math.round((counts[p.id] / total) * 100) : 0,
  })).sort((a, b) => b.count - a.count);
}

export function formatRelativeDays(ts) {
  const diffMs = Date.now() - Number(ts || Date.now());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return mins <= 1 ? 'только что' : `${mins} мин назад`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ч назад`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'вчера';
  if (days >= 2 && days <= 4) return `${days} дня назад`;
  return `${days} дн. назад`;
}
