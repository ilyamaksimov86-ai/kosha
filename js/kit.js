import { uid } from './data.js';
import { icon } from './kosha-art.js';
import { EXERCISES, favorites } from './insights.js';

async function compressPhoto(file) {
  if (!file?.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error();
  const image = new Image();
  const url = URL.createObjectURL(file);
  try {
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    for (const limit of [1080, 800, 560, 360]) {
      const scale = Math.min(1, limit / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      context.fillStyle = '#fffdf9';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', 0.78).split(',')[1];
      if (jpeg && jpeg.length <= 240000) return jpeg;
    }
    throw new Error();
  } finally {
    URL.revokeObjectURL(url);
  }
}

function removeButton(item, name) {
  return `<button type="button" class="icon-btn" data-remove-kit="${item.id}" aria-label="Удалить ${name}">${icon('trash',16)}</button>`;
}

export function renderKit(kit, esc, connected, inWave) {
  const favs = favorites(kit);
  const contact = kit.find(i => i.kind === 'contact');
  const photos = kit.filter(i => i.kind === 'photo');
  const notes = kit.filter(i => i.kind === 'note');
  const order = [...new Set([...favs.map(i => i.exercise), ...Object.keys(EXERCISES)])];
  return `<main class="screen no-nav toolkit">
    <header class="topbar">
      <button type="button" class="icon-btn" data-kit-back aria-label="Назад">${icon('back',18)}</button>
      <span class="topbar-meta">${inWave ? 'Вернуться к упражнению' : 'Мои опоры'}</span>
      <span style="width:44px"></span>
    </header>
    <h1 class="page-title">Аптечка спокойствия</h1>
    <p class="subtitle">Собери здесь то, что помогает тебе в трудную минуту.</p>
    ${contact ? `<a class="btn btn-primary btn-full mt-16" href="tel:${contact.phone}">Позвонить · ${esc(contact.name)}</a>` : ''}
    ${photos.length ? `<div class="kit-photos" aria-label="Мои фотографии">${photos.map((item,i) => `
      <figure><img alt="Моё фото ${i+1}" src="data:image/jpeg;base64,${item.jpeg}">${removeButton(item,'фото '+(i+1))}</figure>`).join('')}</div>` : ''}
    ${notes.map(item => `<section class="card kit-note">
      <div><p>${esc(item.text)}</p><span class="small muted">${esc(item.author || 'Моя фраза')}</span></div>
      ${removeButton(item, 'фразу')}
    </section>`).join('')}
    <section class="card mt-16">
      <h2 class="section-title">Избранные упражнения</h2>
      <p class="small muted">Звёздочкой можно отметить несколько упражнений. Кнопка «Меня накрывает» запустит ${favs.length ? 'последнее выбранное' : 'дыхание'}.</p>
      ${order.map(id => {
        const selected = favs.some(f => f.exercise === id);
        return `<div class="exercise-line">
          <button type="button" class="exercise-go" data-quick="${id}">
            <strong>${EXERCISES[id]}</strong>
            <span>${order[0] === id ? 'Быстрый старт' : 'Начать'}</span>
          </button>
          <button type="button" class="icon-btn star-toggle" data-fav="${id}" aria-label="Избранное · ${EXERCISES[id]}" aria-pressed="${selected}">${icon('sparkle',23)}</button>
        </div>`;
      }).join('')}
    </section>
    <section class="card kit-editor">
      <h2 class="section-title">Личная поддержка</h2>
      <p class="small muted">${connected ? 'Аптечка синхронизируется с приватным репозиторием GitHub.' : 'Пока только на этом устройстве. Подключи GitHub в настройках для синхронизации.'} Фото, сообщения и номер входят в резервную копию. Удалённые данные могут остаться в истории GitHub.</p>
      <button type="button" class="btn btn-secondary btn-full" data-add-photo>${icon('plus',16)} Добавить фото</button>
      <input id="photo-file" type="file" hidden accept="image/*">
      <details class="details-box">
        <summary>Фраза или сообщение ${icon('chevronDown',16)}</summary>
        <form id="kit-note">
          <div class="field"><label for="kit-text">Слова поддержки</label>
          <textarea class="textarea" id="kit-text" name="words" required maxlength="600" rows="3" placeholder="Можно сделать маленький шаг"></textarea></div>
          <div class="field"><label for="kit-author">От кого (необязательно)</label>
          <input class="input" name="author" id="kit-author" maxlength="50" placeholder="Например, мама"></div>
          <button class="btn btn-primary btn-full mt-12">Сохранить слова</button>
        </form>
      </details>
      <details class="details-box">
        <summary>${contact ? 'Изменить контакт' : 'Добавить близкого человека'} ${icon('chevronDown',16)}</summary>
        <form id="kit-contact">
          <div class="field"><label for="kit-name">Имя близкого</label>
          <input class="input" id="kit-name" required name="person" maxlength="40" value="${esc(contact?.name)}"></div>
          <div class="field"><label for="kit-phone">Телефон с кодом страны</label>
          <input class="input" id="kit-phone" type="tel" required name="phone" maxlength="26" value="${esc(contact?.phone)}"></div>
          <div class="row-between mt-12"><button class="btn btn-primary">Сохранить номер</button>${contact ? removeButton(contact, 'контакт') : ''}</div>
        </form>
      </details>
    </section>
  </main>`;
}

export function bindKit(root, { state, persist, render, back, toast }) {
  const notify = message => toast(message, { isError: true });
  const items = () => state.data.kit;
  function change(id, item) {
    const old = items().find(i => i.id === id);
    const deleted = state.data.deletedIds.find(i => i.id === id);
    const now = Math.max(Date.now(), (deleted?.deletedAt || 0) + 1, (old?.updatedAt || 0) + 1);
    state.data.kit = items().filter(i => i.id !== id);
    if (item) state.data.kit.unshift({ ...item, id, createdAt: old?.createdAt || now, updatedAt: now });
    else state.data.deletedIds.unshift({ id, deletedAt: now });
    persist();
    if (state.route !== 'kit') return;
    // Keep unfinished form values across changes elsewhere in the kit.
    const drafts = Array.from(root.querySelectorAll('.toolkit form input, .toolkit form textarea'))
      .filter(field => field.value !== field.defaultValue &&
        !(id === 'contact' && field.form.id === 'kit-contact') &&
        !(item?.kind === 'note' && field.form.id === 'kit-note'))
      .map(field => [field.id, field.value]);
    render();
    for (const [key, value] of drafts) root.querySelector('#' + key).value = value;
  }
  root.querySelector('[data-kit-back]').onclick = back;
  root.querySelectorAll('[data-remove-kit]').forEach(button => {
    button.onclick = () => {
      if (window.confirm('Убрать из аптечки на всех подключённых устройствах?')) change(button.dataset.removeKit, null);
    };
  });
  root.querySelectorAll('[data-fav]').forEach(button => {
    button.onclick = () => {
      const exercise = button.dataset.fav;
      const id = 'fav_' + exercise;
      change(id, items().some(item => item.id === id) ? null : { kind: 'favorite', exercise });
    };
  });
  const input = root.querySelector('#photo-file');
  const upload = root.querySelector('[data-add-photo]');
  upload.onclick = () => input.click();
  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    upload.disabled = true;
    upload.textContent = 'Подготовка фото…';
    try {
      const jpeg = await compressPhoto(file);
      change(uid('photo'), { kind: 'photo', jpeg });
      if (state.route === 'kit') window.scrollTo(0, 0);
    } catch {
      notify('Не удалось добавить фото. Попробуй JPEG или PNG.');
    } finally {
      input.value = '';
      upload.disabled = false;
      upload.textContent = 'Добавить фото';
    }
  };
  root.querySelector('#kit-note').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.target);
    const text = form.get('words').trim();
    if (!text) return notify('Напиши несколько слов');
    change(uid('note'), { kind: 'note', text, author: form.get('author').trim() });
    window.scrollTo(0, 0);
  };
  root.querySelector('#kit-contact').onsubmit = event => {
    event.preventDefault();
    const form = new FormData(event.target);
    const name = form.get('person').trim();
    const phone = form.get('phone').replace(/[\s()-]/g, '');
    if (!name || !/^\+?\d{5,15}$/.test(phone)) return notify('Проверь имя и номер телефона');
    change('contact', { kind: 'contact', name, phone });
    window.scrollTo(0, 0);
  };
}
