import { CAPSULE_MOODS } from './data.js';
import { icon } from './kosha-art.js';
import { dayKey, moveMonth, shiftDay, weekStart, weekSummary } from './moments.js';

const format = (key, opts = { day:'numeric', month:'long' }) =>
  new Date(key + 'T12:00:00').toLocaleDateString('ru-RU', opts);

function counted(n, forms) {
  const last = n % 10;
  const index = n % 100 >= 11 && n % 100 <= 14 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2;
  return n + ' ' + forms[index];
}

export function weeklyLetter(data, monday) {
  const s = weekSummary(data, monday);
  const lines = [];
  if (s.written) lines.push(`Ты записала ${counted(s.written, ['мысль','мысли','мыслей'])}.`);
  if (s.checked) {
    lines.push(`Ты проверила ${counted(s.checked, ['прогноз','прогноза','прогнозов'])}. ${s.no ? 'Не сбылось ' + s.no + ' из ' + s.checked + '.' : 'Спасибо, что вернулась к своим записям.'}`);
  }
  if (s.waves) lines.push(`Мы с тобой ${counted(s.waves, ['раз','раза','раз'])} прошли «Волну».`);
  if (s.days) lines.push(`В календаре ${counted(s.days, ['день','дня','дней'])} с отметкой настроения.`);
  if (!lines.length) lines.push('На этой неделе в дневнике пока тихо. Мне приятно, что ты заглянула.');
  return lines.join(' ');
}

function letter(data, monday) {
  const current = weekStart(dayKey());
  return `<article class="letter" aria-live="polite">
    <div class="row-between">
      <button type="button" class="icon-btn" data-week="-7" aria-label="Предыдущая неделя">${icon('back')}</button>
      <span class="small">${format(monday)} — ${format(shiftDay(monday, 6), {day:'numeric',month:'long',year:'numeric'})}</span>
      <button type="button" class="icon-btn next" data-week="7" aria-label="Следующая неделя" ${monday >= current ? 'disabled' : ''}>${icon('back')}</button>
    </div>
    <h2 class="section-title">${monday === current ? 'Эта неделя ещё идёт' : 'Письмо за неделю'}</h2>
    <p>${weeklyLetter(data, monday)}</p>
    <p>${['Я рядом. Мурр.', 'Я оставила тебе тёплое место у окна.', 'Обнимаю мягкими лапами.'][Math.floor(Date.parse(monday)/604800000)%3] || 'Я рядом.'}</p>
    <div class="signature">Твоя Москва ${icon('sparkle',18)}</div>
  </article>`;
}

function calendar(data, key, esc) {
  const today = dayKey();
  const month = key.slice(0,7);
  const first = month + '-01';
  const days = new Date(moveMonth(first,1) + 'T12:00:00');
  days.setDate(0);
  const capsules = new Map();
  for (const c of data.capsules) {
    if (!capsules.has(c.dateKey)) capsules.set(c.dateKey, []);
    capsules.get(c.dateKey).push(c);
  }
  const mood = c => CAPSULE_MOODS.find(m => m.id === c?.mood);
  const cells = Array.from({length:days.getDate()}, (_,i) => {
    const date = month + '-' + String(i+1).padStart(2,'0');
    const record = capsules.get(date)?.[0];
    const m = mood(record);
    return `<button type="button" data-day="${date}" aria-label="${format(date)}${record ? ', ' + (m?.label || 'Капсула') : ''}" aria-pressed="${date === key}"
      ${date === today ? 'aria-current="date"' : ''} ${date > today ? 'disabled' : ''}
      ${i ? '' : 'style="grid-column-start:' + ((new Date(first+'T12:00:00').getDay()+6)%7+1) + '"'}>${i+1}
      ${record ? `<i class="mood-dot ${m?.id || ''}"></i>` : ''}</button>`;
  });
  const records = capsules.get(key) || [];
  return `<section class="card month">
    <div class="row-between">
      <button type="button" class="icon-btn" data-month="-1" aria-label="Предыдущий месяц">${icon('back')}</button>
      <h2 class="section-title">${format(key,{month:'long', year:'numeric'})}</h2>
      <button type="button" class="icon-btn next" data-month="1" aria-label="Следующий месяц" ${month >= today.slice(0,7) ? 'disabled' : ''}>${icon('back')}</button>
    </div>
    <div class="month-grid">${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d => `<span>${d}</span>`).join('')}${cells.join('')}</div>
    <div class="month-key">${CAPSULE_MOODS.map(m => `<span><i class="mood-dot ${m.id}"></i>${m.label}</span>`).join('')}</div>
  </section>
  <section class="card day-detail" aria-live="polite">
    <div class="row-between"><h2 class="section-title">${format(key)}</h2>${key !== today ? '<button type="button" class="chip soft" data-day="'+today+'">Сегодня</button>' : ''}</div>
    ${records.length ? records.map(c => `<p><strong>${esc(mood(c)?.label || 'Капсула')}</strong>${c.note ? '<br>' + esc(c.note) : ''}</p>`).join('') : '<p class="small muted">Нет капсулы за этот день.</p>'}
    ${key === today ? `<button type="button" class="btn btn-secondary btn-full" data-nav="capsule">${records.length ? 'Открыть капсулу' : 'Отметить настроение'}</button>` : ''}
  </section>`;
}

export function journalScreen(state, esc) {
  const letters = state.route === 'letters';
  return `<main class="screen no-nav">
    <div class="topbar">
      <button type="button" class="icon-btn" data-nav="${state.journalFrom}" aria-label="Назад">${icon('back')}</button>
      <span class="topbar-meta">Мой путь</span>
    </div>
    <h1 class="page-title">${letters ? 'Письма от Коши' : 'Календарь настроения'}</h1>
    <div class="segmented">
      <button type="button" class="seg-btn${letters ? '' : ' active'}" data-nav="calendar">Календарь</button>
      <button type="button" class="seg-btn${letters ? ' active' : ''}" data-nav="letters">Письма</button>
    </div>
    ${letters ? letter(state.data, state.monday) : calendar(state.data,state.calendarDay,esc)}
    ${letters ? '<p class="small muted">Каждый понедельник здесь появляется письмо за прошлую неделю. Письма составляются на устройстве и не отправляются по почте.</p>' : ''}
  </main>`;
}

export function bindJournal(root, state, render) {
  root.querySelectorAll('[data-day],[data-week],[data-month]').forEach(button => {
    button.onclick = () => {
      const {day,week,month} = button.dataset;
      if (day) state.calendarDay = day;
      if (week) state.monday = shiftDay(state.monday, Number(week));
      if (month) {
        const date = moveMonth(state.calendarDay,Number(month));
        state.calendarDay = date > dayKey() ? dayKey() : date;
      }
      render();
    };
  });
}
