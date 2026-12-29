// Private GitHub repository auto-sync with SHA conflict guard and safe merge.
// Mirrors the workout-diary sync architecture: talks directly to api.github.com
// using a user-supplied fine-grained PAT stored strictly in device localStorage.

import { mergeDatasets, normalizeData } from './data.js';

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

function toBase64Url(str) {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url) {
  const normalized = String(b64url).replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return base64ToUtf8(normalized + pad);
}

export function isGitHubConfigured(settings) {
  return Boolean((settings?.ghToken || '').trim() && (settings?.ghRepo || '').trim());
}

async function ghFetch(token, path, options = {}) {
  return fetch(`https://api.github.com${path}`, {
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

export async function testGitHubConnection(settings) {
  const repo = (settings?.ghRepo || '').trim();
  const token = (settings?.ghToken || '').trim();
  if (!repo || !token) throw new Error('Укажите репозиторий и токен GitHub.');
  const res = await ghFetch(token, `/repos/${repo}`);
  if (res.status === 401) throw new Error('Токен не принят (HTTP 401). Проверьте, что он не истёк.');
  if (res.status === 404) throw new Error('Репозиторий не найден или токену не дан доступ к нему.');
  if (!res.ok) throw new Error(`GitHub ответил HTTP ${res.status}.`);
  const info = await res.json();
  return { fullName: info.full_name, isPrivate: Boolean(info.private) };
}

export async function pullRemoteDataset(settings) {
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
  if (!meta.content) throw new Error('Пустой файл в GitHub');
  const payload = normalizeData(JSON.parse(base64ToUtf8(meta.content)));
  return { status: 'ok', sha: meta.sha || '', payload };
}

export async function pushRemoteDataset(settings, localData, { forceOverwrite = false } = {}) {
  const repo = settings.ghRepo.trim();
  const filePath = encodeRepoPath(settings.ghPath || 'data.json');

  let currentSha = '';
  let dataToWrite = normalizeData(localData);

  const headRes = await ghFetch(settings.ghToken, `/repos/${repo}/contents/${filePath}?t=${Date.now()}`);
  if (headRes.ok) {
    const meta = await headRes.json();
    currentSha = meta.sha || '';
    if (!forceOverwrite && settings.ghRemoteSha && currentSha && currentSha !== settings.ghRemoteSha) {
      const remotePayload = meta.content ? normalizeData(JSON.parse(base64ToUtf8(meta.content))) : null;
      if (remotePayload) {
        dataToWrite = mergeDatasets(localData, remotePayload);
      }
    }
  } else if (headRes.status !== 404) {
    throw new Error(`GitHub HTTP ${headRes.status}`);
  }

  const envelope = {
    ...dataToWrite,
    _sync: {
      updated_at: Date.now(),
      app: 'kosha',
    },
  };
  const content = utf8ToBase64(JSON.stringify(envelope, null, 2));
  const summaryCount = (dataToWrite.fears || []).length;
  const putRes = await ghFetch(settings.ghToken, `/repos/${repo}/contents/${filePath}`, {
    method: 'PUT',
    body: JSON.stringify({
      message: `Kosha sync (${summaryCount} records)`,
      content,
      ...(currentSha ? { sha: currentSha } : {}),
    }),
  });

  if (putRes.status === 409) {
    // Race condition: re-pull, merge, and try once more.
    const latest = await pullRemoteDataset(settings);
    const merged = latest.payload ? mergeDatasets(dataToWrite, latest.payload) : dataToWrite;
    const retryEnvelope = {
      ...merged,
      _sync: { updated_at: Date.now(), app: 'kosha' },
    };
    const retryRes = await ghFetch(settings.ghToken, `/repos/${repo}/contents/${filePath}`, {
      method: 'PUT',
      body: JSON.stringify({
        message: `Kosha sync merged (${(merged.fears || []).length} records)`,
        content: utf8ToBase64(JSON.stringify(retryEnvelope, null, 2)),
        ...(latest.sha ? { sha: latest.sha } : {}),
      }),
    });
    if (!retryRes.ok) throw new Error(`HTTP ${retryRes.status}`);
    const retryJson = await retryRes.json();
    return { status: 'merged', sha: retryJson?.content?.sha || latest.sha, data: merged };
  }

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => '');
    throw new Error(`HTTP ${putRes.status}${errText ? ': ' + errText.slice(0, 90) : ''}`);
  }
  const putJson = await putRes.json();
  const newSha = putJson?.content?.sha || currentSha;
  return { status: 'ok', sha: newSha, data: dataToWrite };
}

export async function syncPullAndMerge(settings, localData) {
  const pulled = await pullRemoteDataset(settings);
  if (pulled.status === 'not_found' || !pulled.payload) {
    const pushed = await pushRemoteDataset({ ...settings, ghRemoteSha: '' }, localData, { forceOverwrite: true });
    return { status: 'initialized', sha: pushed.sha, data: pushed.data };
  }
  const merged = mergeDatasets(localData, pulled.payload);
  return { status: 'ok', sha: pulled.sha, data: merged };
}

export function createPairingUrl(settings, baseUrl = window.location.href.split('#')[0]) {
  const payload = {
    r: (settings?.ghRepo || '').trim(),
    p: (settings?.ghPath || 'data.json').trim(),
    t: (settings?.ghToken || '').trim(),
  };
  return `${baseUrl}#pair=${toBase64Url(JSON.stringify(payload))}`;
}

export function parsePairingHash() {
  const hash = window.location.hash || '';
  if (!hash.startsWith('#pair=')) return null;
  try {
    const encoded = hash.slice('#pair='.length);
    const parsed = JSON.parse(fromBase64Url(encoded));
    if (!parsed || !parsed.t || !parsed.r) return null;
    // Immediately strip token from URL bar so it never stays in browser history.
    history.replaceState(null, '', window.location.pathname + window.location.search);
    return {
      ghRepo: String(parsed.r).trim(),
      ghPath: String(parsed.p || 'data.json').trim(),
      ghToken: String(parsed.t).trim(),
    };
  } catch {
    return null;
  }
}
