import { calendarAlarm, dayKey, reminderDue, preference, setPreference } from './moments.js';

const LAST = 'kosha_last_evening';
let sent = '';
try { sent = localStorage.getItem(LAST) || ''; } catch { /* memory-only fallback */ }

export function reminderSettings(data, icon) {
  const enabled = preference(data, 'reminder');
  const permission = window.Notification?.permission;
  const label = permission === 'granted' ? 'Системные уведомления на этом устройстве разрешены.' :
    permission === 'denied' ? 'Системные уведомления отключены в браузере.' :
      'Если браузер не поддерживает уведомления, напомню внутри приложения.';
  return `<div class="card">
    <h2 class="section-title">Вечернее напоминание</h2>
    <div class="toggle-row">
      <span>Напоминать в <span id="reminder-time">${data.profile.eveningTime}</span></span>
      <button type="button" class="switch${enabled ? ' on' : ''}" data-remind aria-label="Вечернее напоминание"></button>
    </div>
    <p class="small muted">Время можно изменить выше. Коша напоминает раз в день, пока приложение открыто или при возвращении в него.</p>
    ${enabled ? `<p class="small muted">${label}</p>
      ${permission === 'default' ? '<button type="button" class="btn btn-secondary btn-full" data-permission>Разрешить уведомления</button>' : ''}` : ''}
    <details class="details-box">
      <summary>Когда приложение закрыто ${icon('chevronDown',16)}</summary>
      <p class="small muted">Сохрани ежедневное событие в календарь устройства. В файле нет записей дневника. Менять время и отключать событие нужно в самом календаре.</p>
      <button type="button" class="btn btn-secondary btn-full" data-ics>${icon('download',16)} Скачать событие .ics</button>
    </details>
  </div>`;
}

export function bindReminders(root, { state, render, persist, toast }) {
  root.querySelector('[data-remind]')?.addEventListener('click', () => {
    setPreference(state.data, 'reminder', !preference(state.data, 'reminder'));
    persist();
    render();
  });
  root.querySelector('[data-permission]')?.addEventListener('click', async () => {
    try {
      await Notification.requestPermission();
      if (state.route === 'settings') render();
    } catch { toast('Разрешение можно изменить в настройках браузера.'); }
  });
  root.querySelector('[data-ics]')?.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'kosha-evening.ics';
    link.href = URL.createObjectURL(new Blob([calendarAlarm(state.data.profile.eveningTime)], {type:'text/calendar;charset=utf-8'}));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  });
}

export async function checkReminder(state, toast) {
  if (!['home','path','butterflies','evening'].includes(state.route) ||
      document.visibilityState !== 'visible' || !reminderDue(state.data, sent)) return;
  sent = dayKey();
  try { localStorage.setItem(LAST, sent); } catch { /* keep the in-memory marker */ }
  if (state.route === 'evening') return;
  if (window.Notification?.permission === 'granted' && navigator.serviceWorker) {
    try {
      const sw = await navigator.serviceWorker.getRegistration();
      if (sw?.active) {
        await sw.showNotification('Коша', {
          body:'Можно заглянуть в «Вечер». Я рядом.', tag:'kosha-evening',
          icon: new URL('icons/icon-192.png', sw.scope).href, silent:true,
        });
        return;
      }
    } catch { /* browser denied system notifications */ }
  }
  toast('Время для себя. Загляни в «Вечер», когда захочешь.', { ms: 6500 });
}
