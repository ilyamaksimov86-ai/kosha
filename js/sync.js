// Private GitHub repository auto-sync with SHA conflict guard and safe merge.
// Mirrors the workout-diary sync architecture: talks directly to api.github.com
// using a user-supplied fine-grained PAT stored strictly in device localStorage.

import { isPhotoId } from './insights.js';
import { mergeDatasets, readDataset } from './data.js';

function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const binary = atob(String(b64).replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function isGitHubConfigured(settings) {
  return Boolean((settings?.ghToken || '').trim() && (settings?.ghRepo || '').trim());
}

async function ghFetch(token, path, options = {}) {
  return fetch(`https://api.github.com${path}`, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token.trim()}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
}

function encodeRepoPath(filePath) {
  return String(filePath || 'data.json')
    .trim()
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

async function testGitHubConnection(settings) {
  const repo = (settings?.ghRepo || '').trim();
  const token = (settings?.ghToken || '').trim();
  if (!repo || !token) throw new Error('Укажите репозиторий и токен GitHub.');
  if (!/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+$/.test(repo) ||
      repo.split('/').concat((settings.ghPath || 'data.json').split('/')).some(s => !s.trim() || /^\.{1,2}$/.test(s.trim()))) {
    throw new Error('Проверь имя репозитория и путь к файлу.');
  }
  const res = await ghFetch(token, `/repos/${repo}`);
  if (res.status === 401) throw new Error('Токен не принят (HTTP 401). Проверьте, что он не истёк.');
  if (res.status === 404) throw new Error('Репозиторий не найден или токену не дан доступ к нему.');
  if (!res.ok) throw new Error(`GitHub ответил HTTP ${res.status}.`);
  const info = await res.json();
  if (info.private !== true) throw new Error('Для дневника нужен приватный репозиторий GitHub.');
}

// JPEGs are immutable. A device keeps the compressed bytes for offline use,
// but GitHub stores only references in the diary and one file per photo.
function photoPath(settings, id) {
  if (!isPhotoId(id)) throw new Error('Неверное имя фото');
  return `/repos/${settings.ghRepo.trim()}/contents/${encodeRepoPath(settings.ghPath)}.photos/${id}.jpg`;
}

async function loadPhoto(settings, id) {
  const res = await ghFetch(settings.ghToken, photoPath(settings, id));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Не удалось прочитать фото (HTTP ${res.status})`);
  const file = await res.json();
  if (!file.sha || !file.content) throw new Error('Не удалось прочитать фото из аптечки');
  return { sha: file.sha, jpeg: file.content.replace(/\s/g, '') };
}

async function uploadPhoto(settings, item) {
  const res = await ghFetch(settings.ghToken, photoPath(settings, item.id), {
    method: 'PUT',
    body: JSON.stringify({ message: 'Kosha media', content: item.jpeg }),
  });
  if (res.ok) return;
  if (res.status === 409 || res.status === 422) {
    // A previous attempt may have uploaded the image before the diary conflicted.
    const existing = await loadPhoto(settings, item.id);
    if (existing?.jpeg === item.jpeg) return;
  }
  throw new Error(`Не удалось сохранить фото в GitHub (HTTP ${res.status})`);
}

async function removePhoto(settings, id) {
  const existing = await loadPhoto(settings, id);
  if (!existing) return;
  const res = await ghFetch(settings.ghToken, photoPath(settings, id), {
    method: 'DELETE', body: JSON.stringify({ message: 'Kosha remove media', sha: existing.sha }),
  });
  if (!res.ok && res.status !== 404) throw new Error('Не удалось удалить фото. Повтори синхронизацию.');
}

async function pullRemoteDataset(settings, local) {
  const repo = settings.ghRepo.trim();
  const filePath = encodeRepoPath(settings.ghPath || 'data.json');
  const res = await ghFetch(settings.ghToken, `/repos/${repo}/contents/${filePath}?t=${Date.now()}`);
  if (res.status === 404) {
    return { status: 'not_found', sha: '', payload: null };
  }
  if (!res.ok) {
    throw new Error(`GitHub HTTP ${res.status}`);
  }
  const meta = await res.json();
  if (!meta.content || !meta.sha) throw new Error('Не удалось прочитать файл в GitHub. Запись отменена.');
  const raw = JSON.parse(base64ToUtf8(meta.content));
  const cleanup = raw._sync?.removePhotos ?? [];
  if (!Array.isArray(cleanup) || cleanup.some(id => !isPhotoId(id))) throw new Error('Неверный формат списка фото');
  if (Array.isArray(raw.kit)) {
    for (const item of raw.kit) {
      if (item?.kind !== 'photo') continue;
      const cached = local.kit.find(i => i.kind === 'photo' && i.id === item.id);
      const photo = cached || await loadPhoto(settings, item.id);
      if (!photo) throw new Error('Фото не найдено в GitHub. Дневник на устройстве сохранён.');
      item.jpeg = photo.jpeg;
    }
  }
  return { sha: meta.sha, payload: readDataset(raw), cleanup };
}

// Read and merge before every write, including first connection and reconnect after offline edits.
export async function syncPullAndMerge(settings, localData) {
  let data = readDataset(localData);
  const path = `/repos/${settings.ghRepo.trim()}/contents/${encodeRepoPath(settings.ghPath)}`;
  const uploaded = new Set();
  for (let attempt = 0; attempt < 3; attempt++) {
    await testGitHubConnection(settings);
    const { payload, sha, cleanup = [] } = await pullRemoteDataset(settings, data);
    if (payload) data = mergeDatasets(data, payload);
    const remoteIds = new Set(payload?.kit.filter(i => i.kind === 'photo').map(i => i.id));
    const localIds = new Set(data.kit.filter(i => i.kind === 'photo').map(i => i.id));
    // Remove a file only after its reference was removed by a successful diary
    // commit. The cleanup list makes retries safe after interruptions.
    for (const id of cleanup) {
      if (!localIds.has(id) && data.deletedIds.some(t => t.id === id)) await removePhoto(settings, id);
    }
    if (payload && !cleanup.length && JSON.stringify(data) === JSON.stringify(payload)) return { sha, data };
    for (const item of data.kit) {
      if (item.kind === 'photo' && !remoteIds.has(item.id) && !uploaded.has(item.id)) {
        await uploadPhoto(settings, item);
        uploaded.add(item.id);
      }
    }
    // Also clean up a successful photo upload followed by a failed diary write
    // and an offline deletion. Only enqueue each newly seen deletion once.
    const knownDeleted = new Set(payload?.deletedIds.map(t => t.id));
    const removePhotos = data.deletedIds.map(t => t.id).filter(id => isPhotoId(id) &&
      !localIds.has(id) && (remoteIds.has(id) || !knownDeleted.has(id)));
    const kit = data.kit.map(({ jpeg, ...item }) => item);
    const content = utf8ToBase64(JSON.stringify({
      ...data, kit, _sync: { updated_at: Date.now(), app: 'kosha', removePhotos },
    }, null, 2));
    const res = await ghFetch(settings.ghToken, path, {
      method: 'PUT',
      body: JSON.stringify({ message: 'Kosha sync', content, ...(sha ? { sha } : {}) }),
    });
    if (res.status === 409 || (res.status === 422 && !sha)) continue;
    if (!res.ok) throw new Error(`Не удалось сохранить в GitHub (HTTP ${res.status}).`);
    const result = await res.json();
    if (!removePhotos.length) return { sha: result.content.sha, data };
  }
  throw new Error('Дневник изменился во время обмена. Повтори синхронизацию.');
}

// The phone must supply its own token. Never put credentials in a shareable link.
export function createPairingUrl(baseUrl = window.location.href) {
  const url = new URL(baseUrl);
  url.hash = '';
  url.search = '';
  return url.href;
}
