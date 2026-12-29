// Only user-marked topics and observed outcomes, never a diagnosis or a forecast.
export const TOPICS = {
  health: 'Здоровье', relationships: 'Отношения', work: 'Работа',
  money: 'Деньги', family: 'Близкие', future: 'Будущее', other: 'Другое',
};

export const EXERCISES = {
  sigh: 'Двойной вдох', calm446: 'Ритм 4–4–6', grid: 'Сетка 4×4', stone: 'Камень',
};

export function topicStats(fears) {
  return Object.entries(TOPICS).map(([key, label]) => {
    const rows = fears.filter(f => f.topic === key);
    const checked = rows.filter(f => f.status !== 'pending');
    const no = checked.filter(f => f.status === 'no').length;
    return { key, label, count: rows.length, checked: checked.length, no,
      percent: checked.length ? Math.round(100 * no / checked.length) : null };
  }).filter(row => row.count).sort((a, b) => b.count - a.count);
}

const ignored = new Set('боюсь страх страшно тревожно опять снова вдруг если когда очень меня будут будет могут может что мне мой моя мои или для про как это меня точно уже сейчас просто кажется переживаю из-за'.split(' '));
function terms(text) {
  const words = text.toLowerCase().replaceAll('ё','е').match(/[а-яa-z0-9]+/g) || [];
  return new Set(words.filter(word => word.length > 2 && !ignored.has(word))
    .map(word => word.replace(/^(.{4,}?)(ами|ями|ого|ему|ой|ом|ах|ях|ов|ам|ям|а|я|ы|и|е|у|ю|о|ь)$/, '$1')));
}

export function similarFears(current, fears) {
  const words = terms(current.text);
  const matches = [];
  for (const f of fears) {
    if (f.id === current.id || !['no','yes','partial'].includes(f.status)) continue;
    if (current.topic && f.topic && current.topic !== f.topic) continue;
    const previous = terms(f.text);
    const overlap = [...previous].filter(word => words.has(word)).length;
    const ratio = overlap / (words.size + previous.size - overlap || 1);
    const sameTopic = current.topic && current.topic !== 'other' && f.topic === current.topic;
    if (ratio === 1 || (overlap >= 2 && ratio >= 0.3) || (sameTopic && overlap > 0 && ratio >= 0.45)) {
      matches.push({ f, ratio });
    }
  }
  return matches.sort((a,b) => b.ratio - a.ratio || b.f.checkedAt - a.f.checkedAt).map(m => m.f);
}

export function practiceStats(waves) {
  return Object.entries(EXERCISES).map(([id, label]) => {
    // Older clients only recorded the last open tab. It may never have been used.
    const sessions = waves.filter(w => w.exercises?.includes(id));
    const paired = sessions.filter(w => w.exercises.length === 1 && Number.isFinite(w.beforeScore)
      && Number.isFinite(w.afterScore));
    const count = paired.length;
    const avg = key => count ? paired.reduce((sum, w) => sum + w[key], 0) / count : null;
    return { id, label, uses: sessions.length, count, before: avg('beforeScore'), after: avg('afterScore'),
      lighter: paired.filter(w => w.beforeScore > w.afterScore).length };
  }).filter(row => row.uses);
}

export function suggestedPractice(waves) {
  return practiceStats(waves)
    .filter(r => r.count >= 3 && r.lighter > r.count / 2 && r.before > r.after)
    .sort((a,b) => b.lighter / b.count - a.lighter / a.count || b.count - a.count)[0];
}

export function favorites(kit) {
  return kit.filter(i => i.kind === 'favorite' && Object.hasOwn(EXERCISES, i.exercise))
    .sort((a,b) => b.updatedAt - a.updatedAt || a.id.localeCompare(b.id));
}

export function isPhotoId(id) {
  return typeof id === 'string' && /^photo_[a-z0-9]+_[a-z0-9]+$/.test(id);
}

export function validKitItem(item) {
  if (typeof item?.id !== 'string' || !Number.isFinite(item.updatedAt) || !Number.isFinite(item.createdAt)) return false;
  switch (item.kind) {
    case 'favorite': return typeof item.exercise === 'string' && Object.hasOwn(EXERCISES, item.exercise) && item.id === 'fav_' + item.exercise;
    case 'note': return typeof item.text === 'string' && typeof item.author === 'string' && /^note_[a-z0-9_]+$/.test(item.id);
    case 'contact': return item.id === 'contact' && typeof item.name === 'string' && typeof item.phone === 'string' && /^\+?\d{5,15}$/.test(item.phone);
    case 'photo': return isPhotoId(item.id) && typeof item.jpeg === 'string' &&
      item.jpeg.length <= 240000 && /^\/9j\/[a-zA-Z0-9+/]+={0,2}$/.test(item.jpeg);
    default: return false;
  }
}
