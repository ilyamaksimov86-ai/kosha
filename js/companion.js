import { icon } from './kosha-art.js';
import { GIFTS, WEATHER, preference, setPreference, giveGift } from './moments.js';
import { EXERCISES, favorites, practiceStats } from './insights.js';

export function giftArt(id, size = 52) {
  const images = {
    leaf: '<path fill="#9eBC8f" d="M10 47Q3 14 51 7Q53 50 10 47Z"/><path d="M5 56Q26 27 42 17M18 40L16 28M26 31L40 30M32 26V17" stroke="#426543"/>',
    shell: '<path fill="#f2c2a4" d="M25 52 6 32Q1 22 12 19Q10 10 22 12Q32 1 42 12Q54 10 52 19Q63 22 58 32L39 52Z"/><path stroke="#aa6852" d="M12 19 27 47M22 12 30 47M42 12 34 47M52 19 37 47M23 53Q32 47 41 53"/>',
    star: '<path fill="#efc778" d="m32 4 8 19 20 2-15 14 4 20-17-10-17 10 4-20L4 25l20-2Z"/><path stroke="#fff5c8" d="m32 14-5 14-12 1"/>',
    flower: Array.from({length:8},(_,i)=>`<ellipse cx="32" cy="17" rx="8" ry="13" fill="#fffdf3" transform="rotate(${i*45} 32 32)"/>`).join('') + '<circle cx="32" cy="32" r="10" fill="#e7b35e"/>',
    feather: '<path fill="#b9cde1" d="M14 49Q5 27 32 10L34 18L39 7Q57-2 54 16L46 30L35 34H44Q29 53 14 49Z"/><path stroke="#526987" d="M6 59Q29 31 45 16"/>',
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" stroke="#74543660" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${images[id] || ''}</svg>`;
}

export function companionGift(data) {
  const selected = preference(data,'selected');
  const label = data.gifts.some(g => g.id === selected) ? GIFTS[selected]?.[0] : '';
  return `<button type="button" class="stage-gift" data-nav="gifts" aria-label="Подарки Москвы${label ? ' · '+label : ''}">
    <span>${label ? giftArt(selected,23) : icon('gift',19)}Подарки</span>
  </button>`;
}

export function giftsScreen(data, cat) {
  const selected = preference(data,'selected');
  const favorite = favorites(data.kit)[0]?.exercise;
  const regular = practiceStats(data.waves).filter(e => e.uses >= 3).sort((a,b) => b.uses - a.uses)[0];
  return `<main class="screen no-nav">
    <header class="topbar">
      <button type="button" class="icon-btn" data-nav="home" aria-label="Назад">${icon('back')}</button>
      <span class="topbar-meta">Маленькие находки</span>
    </header>
    <div class="center">${cat({mood:'happy',size:125})}</div>
    <h1 class="page-title">Подарки Москвы</h1>
    <p class="subtitle">${data.gifts.length ? 'Выбери, что оставить рядом со мной на главной.' : 'Погладь меня на главной. У меня для тебя кое-что есть.'}</p>
    ${favorite || regular ? `<p class="small">${favorite ? 'Помню твоё избранное' : 'Часто замечаю тебя за упражнением'} «${EXERCISES[favorite || regular.id]}».</p>` : ''}
    <section class="card garden-settings mt-16">
      <h2 class="section-title">Полянка Москвы</h2>
      <div class="chip-wrap mt-12" role="group" aria-label="Погода на главной">
        ${Object.entries(WEATHER).map(([key,label]) =>
          `<button type="button" class="chip${preference(data,'weather') === key ? ' selected' : ''}" data-weather="${key}">${label}</button>`).join('')}
      </div>
      <div class="toggle-row mt-8">
        <span>Украсить полянку</span>
        <button type="button" class="switch${preference(data,'garden') ? ' on' : ''}" data-choice="garden" aria-label="Украсить полянку"></button>
      </div>
      <p class="small muted">Другие находки появятся в траве. Вместе со звездой Москва получит подушку.</p>
    </section>
    ${data.gifts.map(g => `<button type="button" class="card gift-item" data-gift="${g.id}" aria-pressed="${g.id===selected}">
      ${giftArt(g.id)}
      <span><strong>${GIFTS[g.id][0]}</strong><span>${GIFTS[g.id][1]}</span>
      <small>${g.id===selected ? 'На главной · убрать' : 'Положить рядом'}</small></span>
    </button>`).join('')}
  </main>`;
}

export function reward(data, id, toast) {
  if (!giveGift(data,id)) return false;
  toast('Москва принесла подарок · ' + GIFTS[id][0]);
  return true;
}

export function bindGifts(root, { state, render, persist }) {
  root.querySelectorAll('[data-weather]').forEach(btn => {
    btn.onclick = () => {
      setPreference(state.data, 'weather', btn.dataset.weather);
      persist();
      render();
    };
  });
  root.querySelectorAll('[data-gift]').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.gift;
      setPreference(state.data, 'selected', preference(state.data, 'selected') === id ? '' : id);
      persist();
      render();
    };
  });
}
