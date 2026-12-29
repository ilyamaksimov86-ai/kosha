// Private GitHub repository auto-sync with SHA conflict guard and safe merge.
// Mirrors the workout-diary sync architecture: talks directly to api.github.com
// using a user-supplied fine-grained PAT stored strictly in device localStorage.

import { mergeDatasets, normalizeData, readDataset } from './data.js';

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

async function pullRemoteDataset(settings) {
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
  const payload = readDataset(JSON.parse(base64ToUtf8(meta.content)));
  return { status: 'ok', sha: meta.sha || '', payload };
}

// Read and merge before every write, including first connection and reconnect after offline edits.
export async function syncPullAndMerge(settings, localData) {
  let data = normalizeData(localData);
  const path = `/repos/${settings.ghRepo.trim()}/contents/${encodeRepoPath(settings.ghPath)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    await testGitHubConnection(settings);
    const { payload, sha } = await pullRemoteDataset(settings);
    if (payload) {
      data = mergeDatasets(data, payload);
      if (JSON.stringify(data) === JSON.stringify(payload)) return { sha, data };
    }
    const content = utf8ToBase64(JSON.stringify({
      ...data, _sync: { updated_at: Date.now(), app: 'kosha' },
    }, null, 2));
    const res = await ghFetch(settings.ghToken, path, {
      method: 'PUT',
      body: JSON.stringify({ message: 'Kosha sync', content, ...(sha ? { sha } : {}) }),
    });
    if (!attempt && (res.status === 409 || (res.status === 422 && !sha))) continue;
    if (!res.ok) throw new Error(`Не удалось сохранить в GitHub (HTTP ${res.status}).`);
    const result = await res.json();
    return { sha: result.content.sha, data };
  }
}

// The phone must supply its own token. Never put credentials in a shareable link.
export function createPairingUrl(baseUrl = window.location.href) {
  const url = new URL(baseUrl);
  url.hash = '';
  url.search = '';
  return url.href;
}
