// Local calendar dates. Always move by calendar days, including across DST.
export function dayKey(value = Date.now()) {
  const d = new Date(value);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

export function shiftDay(key, days) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + days);
  return dayKey(d);
}

export function moveMonth(key, offset) {
  const d = new Date(key + 'T12:00:00');
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return dayKey(d);
}

export function weekStart(key) {
  return shiftDay(key, -((new Date(key + 'T12:00:00').getDay() + 6) % 7));
}

export function nextMorning(now = Date.now()) {
  const d = new Date(now);
  d.setHours(7, 0, 0, 0);
  if (+d <= now) d.setDate(d.getDate() + 1);
  return +d;
}

export const SOUNDS = { purr: 'Мурчание', rain: 'Дождь', fire: 'Камин', sea: 'Море' };
export const GIFTS = {
  leaf: ['Листик мяты', 'Нашла его на подоконнике. Потри листик в ладонях и представь, как пахнет лето.'],
  shell: ['Ракушка', 'Приложи её к уху. Я слышу море, а ты?'],
  star: ['Звезда', 'Поймала кусочек ночного неба для твоей подушки.'],
  flower: ['Ромашка', 'У этой ромашки все лепестки говорят «можно отдохнуть».'],
  feather: ['Пёрышко', 'Пока я за ним гонялась, оно само село мне на нос.'],
};
export const WEATHER = { clear:'Ясно', clouds:'Облака', rain:'Дождь', snow:'Снег' };
const defaults = { largeText:false, garden:true, weather:'clear', sound: 'purr', minutes: 20, voice: false, reminder: false, selected: '' };

export function validPreference(p) {
  if (!Number.isFinite(p.updatedAt)) return false;
  switch (p.id) {
    case 'weather': return typeof p.value === 'string' && Object.hasOwn(WEATHER, p.value);
    case 'garden': case 'largeText': case 'voice': case 'reminder': return typeof p.value === 'boolean';
    case 'minutes': return [10,20,30].includes(p.value);
    case 'sound': return typeof p.value === 'string' && Object.hasOwn(SOUNDS, p.value);
    case 'selected': return typeof p.value === 'string' && (!p.value || Object.hasOwn(GIFTS, p.value));
    default: return false;
  }
}

export function preference(data, id) {
  return data.preferences.find(p => p.id === id)?.value ?? defaults[id];
}

export function setPreference(data, id, value) {
  const prev = data.preferences.find(p => p.id === id);
  if (prev?.value === value) return;
  const now = Math.max(Date.now(), (prev?.updatedAt || 0) + 1);
  const item = { id, value, updatedAt: now, createdAt: prev?.createdAt ?? now };
  if (!validPreference(item)) throw new Error('Неизвестная настройка');
  if (prev) Object.assign(prev, item);
  else data.preferences.unshift(item);
}

export function validMorningNote(n) {
  return typeof n.id === 'string' && /^morning_[a-z0-9_]+$/.test(n.id) && typeof n.text === 'string' &&
    n.text.trim().length > 0 && n.text.length <= 320 && Number.isFinite(n.createdAt) &&
    Number.isFinite(n.dueAt) && n.dueAt > n.createdAt && Number.isFinite(n.updatedAt) &&
    (n.done === true || n.done === false);
}

export function validGift(g) {
  return typeof g.id === 'string' && Object.hasOwn(GIFTS, g.id) && Number.isFinite(g.createdAt) && Number.isFinite(g.updatedAt);
}

export function giveGift(data, id, now = Date.now()) {
  if (!Object.hasOwn(GIFTS, id) || data.gifts.some(g => g.id === id)) return false;
  data.gifts.unshift({ id, createdAt: now, updatedAt: now });
  setPreference(data, 'selected', id);
  return true;
}

export function timeOfDay(hour) {
  if (hour < 6 || hour >= 21) return 'night';
  if (hour < 12) return 'morning';
  return hour < 18 ? 'day' : 'evening';
}

export function greeting(data, now = Date.now()) {
  const period = timeOfDay(new Date(now).getHours());
  const mood = { morning:'calm', day:'calm', evening:'sleeping', night:'sleeping' }[period];
  const title = { morning:'Доброе утро', day:'Добрый день', evening:'Добрый вечер', night:'Доброй ночи' }[period];
  const fresh = t => t && t <= now && now - t < 60 * 60 * 1000;
  const events = [
    ...data.capsules.map(c => [c.updatedAt, 'Я положила твою капсулу на полку.']),
    ...data.waves.map(w => [w.createdAt, 'Я посижу с тобой ещё немного.']),
    ...data.fears.map(f => f.checkedAt ? [f.checkedAt, 'Спасибо, что вернулась к этой мысли.'] :
      [f.createdAt, 'Мысль записана. Можно сделать паузу.']),
    ...data.morningNotes.map(n => [n.createdAt, 'Я поберегу твою записку до утра.']),
  ].filter(([time]) => fresh(time)).sort((a,b) => b[0] - a[0]);
  const line = { morning:'Я рядом. Погладишь меня?', day:'Ловлю бабочек. Поиграем?',
    evening:'Сворачиваюсь клубочком. Садись рядом.', night:'Тихонько мурчу. Можно просто полежать.' }[period];
  return { period, title, mood, line: events[0]?.[1] || line };
}

export function weekSummary(data, monday) {
  const end = shiftDay(monday, 7);
  const within = key => key >= monday && key < end;
  const during = ts => Number.isFinite(ts) && ts > 0 && within(dayKey(ts));
  const checked = data.fears.filter(f => f.status !== 'pending' && during(f.checkedAt));
  return {
    written: data.fears.filter(f => during(f.createdAt)).length,
    checked: checked.length, no: checked.filter(f => f.status === 'no').length,
    waves: data.waves.filter(w => during(w.createdAt)).length,
    days: new Set(data.capsules.filter(c => within(c.dateKey)).map(c => c.dateKey)).size,
  };
}

// A single generic daily alarm, using the receiving calendar's local time.
export function calendarAlarm(time, now = Date.now()) {
  const today = dayKey(now);
  const start = new Date(today + 'T' + time + ':00').getTime() > now ? today : shiftDay(today, 1);
  const stamp = new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kosha//Evening//RU','BEGIN:VEVENT',
    'UID:kosha-evening@ilyamaksimov86-ai.github.io','DTSTAMP:' + stamp,
    'DTSTART:' + start.replaceAll('-', '') + 'T' + time.replace(':','') + '00',
    'DURATION:PT5M','RRULE:FREQ=DAILY','SUMMARY:Вечер с Кошей',
    'URL:https://ilyamaksimov86-ai.github.io/kosha/?view=evening','BEGIN:VALARM',
    'ACTION:DISPLAY','TRIGGER:PT0S','DESCRIPTION:Вечер с Кошей','END:VALARM',
    'END:VEVENT','END:VCALENDAR',''].join('\r\n');
}

export function reminderDue(data, last, now = Date.now()) {
  const key = dayKey(now);
  return preference(data, 'reminder') && last !== key &&
    now >= new Date(key + 'T' + data.profile.eveningTime + ':00').getTime();
}
