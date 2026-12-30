// Visual art & icon module for Коша — authentic Bengal cat (Москва).
// Supports two portrait styles derived from real photos of Moskva:
// 'pixar' (warm 3D CGI) and 'disney' (classic 2D hand-drawn).

import { BUTTERFLY_TASKS } from './data.js';

const MOOD_TO_SPRITE = {
  calm: 'calm',
  listening: 'calm',
  worried: 'worried',
  happy: 'happy',
  breathing: 'sleeping',
  sleeping: 'sleeping',
};

export function renderKoshaSvg({
  mood = 'calm',
  size = 168,
  style = 'pixar',
  label = 'Коша — бенгальская кошка Москва',
} = {}) {
  const safeStyle = style === 'disney' ? 'disney' : 'pixar';
  const spriteMood = MOOD_TO_SPRITE[mood] || 'calm';
  const src = `./assets/kosha/${safeStyle}-${spriteMood}.webp`;

  return `<img class="kosha-img kosha-mood-${mood} kosha-style-${safeStyle}" src="${src}" width="${size}" height="${size}" alt="${label}" decoding="async" draggable="false">`;
}

export function renderButterflyIcon(color = '#A9C2A1', size = 24) {
  return `
<svg class="butterfly-icon" viewBox="0 0 32 28" width="${size}" height="${Math.round(size * 0.875)}" aria-hidden="true">
  <path d="M15.2 14 C11 6, 3 5, 4.2 12.2 C5 16.5, 11.2 16.2 15.2 14.8 Z" fill="${color}" opacity="0.92"/>
  <path d="M16.8 14 C21 6, 29 5, 27.8 12.2 C27 16.5, 20.8 16.2 16.8 14.8 Z" fill="${color}" opacity="0.92"/>
  <path d="M15 15.6 C10.4 16.4, 6.2 21.8, 9.8 24.4 C12.8 26.5, 15.2 21.5, 15.6 16.4 Z" fill="${color}" opacity="0.72"/>
  <path d="M17 15.6 C21.6 16.4, 25.8 21.8, 22.2 24.4 C19.2 26.5, 16.8 21.5, 16.4 16.4 Z" fill="${color}" opacity="0.72"/>
  <rect x="15.2" y="9.5" width="1.6" height="10.8" rx="0.8" fill="#5A4B3E" opacity="0.78"/>
</svg>`.trim();
}

export function renderButterfliesOrbit(count = 0, radius = 108) {
  const safe = Math.max(0, Math.min(10, Number(count) || 0));
  if (!safe) return '';
  const slots = [
    { angle: -155, dist: 1.0, size: 22, delay: 0 },
    { angle: -24, dist: 1.04, size: 21, delay: -1.4 },
    { angle: 162, dist: 1.06, size: 20, delay: -2.6 },
    { angle: 26, dist: 0.96, size: 22, delay: -0.7 },
    { angle: -95, dist: 1.08, size: 19, delay: -1.9 },
    { angle: 92, dist: 1.02, size: 19, delay: -3.1 },
    { angle: -130, dist: 0.9, size: 18, delay: -0.3 },
    { angle: -52, dist: 0.92, size: 18, delay: -2.2 },
    { angle: 132, dist: 0.92, size: 18, delay: -1.1 },
    { angle: 58, dist: 1.08, size: 20, delay: -2.8 },
  ];
  return Array.from({ length: safe }, (_, i) => {
    const slot = slots[i];
    const rad = (slot.angle * Math.PI) / 180;
    const x = Math.round(Math.cos(rad) * radius * slot.dist);
    const y = Math.round(Math.sin(rad) * radius * slot.dist * 0.88);
    const color = BUTTERFLY_TASKS[i]?.color || '#A9C2A1';
    return `<span class="orbit-butterfly" style="--bx:${x}px;--by:${y}px;--delay:${slot.delay}s">${renderButterflyIcon(color, slot.size)}</span>`;
  }).join('');
}

export function renderTangledThreadSvg(progress = 0) {
  const p = Math.max(0, Math.min(1, progress));
  const tangleOpacity = Math.max(0.1, 1 - p * 0.9);
  const calmOpacity = Math.min(1, p * 1.15);
  const amp = Math.round((1 - p) * 24);
  return `
<svg class="tangle-svg" viewBox="0 0 320 96" width="100%" height="96" aria-hidden="true">
  <path d="M 4 50 C 52 ${50 - amp}, 94 ${50 + amp}, 148 ${50 - amp * 0.6} C 204 ${50 + amp * 0.5}, 256 ${50 - amp * 0.3}, 316 50"
        fill="none" stroke="#8E7963" stroke-width="1.8" stroke-linecap="round" opacity="${calmOpacity.toFixed(2)}"/>
  <g fill="none" stroke="#4D4238" stroke-width="1.65" stroke-linecap="round" opacity="${tangleOpacity.toFixed(2)}" transform="translate(160 48) scale(${(1 - p * 0.35).toFixed(2)}) translate(-160 -48)">
    <path d="M 60 50 C 86 12, 148 16, 144 48 C 140 82, 92 78, 114 34 C 136 -6, 198 18, 182 54 C 166 88, 118 76, 134 40 C 150 6, 212 10, 206 50 C 200 84, 152 80, 168 38 C 184 0, 238 22, 224 58 C 212 86, 158 70, 148 48 C 138 26, 204 16, 258 50"/>
    <path d="M 102 44 C 122 14, 174 12, 192 42 C 210 72, 132 82, 124 46 C 118 22, 188 22, 202 52" opacity="0.62"/>
  </g>
</svg>`.trim();
}

export function icon(name, size = 20) {
  const paths = {
    pencil: '<path d="m5 15 12-12q2-2 4 2L9 18l-5 2zM15 6l3 3M12 21h9"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h2m4 0h2m-8 3h2"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8m-7-5v13M12 8Q4 8 6 4T12 8Q20 8 18 4T12 8"/>',
    heart: '<path d="M12 21C9 17 2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-7 9-10 13Z"/>',
    paw: '<ellipse cx="12" cy="16" rx="6" ry="4"/><ellipse cx="5" cy="10" rx="1.6" ry="2.1"/><ellipse cx="10" cy="6" rx="1.6" ry="2.2"/><ellipse cx="15" cy="6" rx="1.6" ry="2.2"/><ellipse cx="20" cy="10" rx="1.6" ry="2.1"/>',
    rain: '<path d="M6 14a5 5 0 1 1 1-10 6 6 0 0 1 11 4 3 3 0 0 1 0 6M8 16l-1 3m6-3-2 5m7-5-1 3"/>',
    fire: '<path d="M12 2c2 7-8 8-7 14a7 7 0 0 0 14-1c0-3-1-5-2-6l-2 3c1-5-1-8-3-10Zm0 12q-5 6 0 7 5-1 0-7Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    path: '<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    wave: '<path d="M2 12c2.5-4 5.5-4 8 0s5.5 4 8 0 3.5-2.5 4-2"/><path d="M2 17c2.5-3 5.5-3 8 0s5.5 3 8 0 3.5-2 4-1.5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
    arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
    cloudOff: '<path d="M22.61 16.95A5 5 0 0 0 18 10h-1.26a8 8 0 0 0-7.05-6M5 5a8 8 0 0 0 4 15h9a5 5 0 0 0 1.7-.3"/><path d="M1 1l22 22"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    volumeOn: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    volumeOff: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M23 9l-6 6M17 9l6 6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5"/><path d="M12 3v12"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    chevronDown: '<path d="M6 9l6 6 6-6"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  };
  const body = paths[name] || paths.sparkle;
  return `<svg class="ui-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}
