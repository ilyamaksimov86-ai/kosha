// Visual art & icon module for Коша — authentic Bengal cat (Москва).
// Features warm golden-amber coat, tapered organic forehead 'M' & scarab markings,
// two-tone dark-rimmed leopard rosettes, cream muzzle/eye rings, sleek mascara lines,
// emerald-green almond eyes, brick-red outlined nose, tucked paws, and ringed tail.

import { BUTTERFLY_TASKS } from './data.js';

let svgSeq = 0;
function nextId(prefix) {
  svgSeq += 1;
  return `${prefix}_${svgSeq}`;
}

export function renderKoshaSvg({ mood = 'calm', size = 168, label = 'Коша — бенгальская кошка Москва' } = {}) {
  const id = nextId('kosha');
  const eyes = renderEyes(mood);
  const mouth = renderMouth(mood);

  return `
<svg class="kosha-svg kosha-mood-${mood}" viewBox="0 0 240 212" width="${size}" height="${Math.round(size * 0.883)}" role="img" aria-label="${label}">
  <defs>
    <radialGradient id="${id}_fur" cx="46%" cy="32%" r="66%">
      <stop offset="0%" stop-color="#F7D598"/>
      <stop offset="44%" stop-color="#E4A857"/>
      <stop offset="80%" stop-color="#C78035"/>
      <stop offset="100%" stop-color="#9C5D20"/>
    </radialGradient>
    <radialGradient id="${id}_bodyFur" cx="46%" cy="28%" r="72%">
      <stop offset="0%" stop-color="#EFC37C"/>
      <stop offset="56%" stop-color="#D28E42"/>
      <stop offset="100%" stop-color="#A66424"/>
    </radialGradient>
    <radialGradient id="${id}_earOuter" cx="50%" cy="24%" r="74%">
      <stop offset="0%" stop-color="#C9833A"/>
      <stop offset="58%" stop-color="#7B4820"/>
      <stop offset="100%" stop-color="#3E2312"/>
    </radialGradient>
    <radialGradient id="${id}_earInner" cx="50%" cy="62%" r="58%">
      <stop offset="0%" stop-color="#F3D6BD"/>
      <stop offset="100%" stop-color="#DBA88B"/>
    </radialGradient>
    <radialGradient id="${id}_muzzle" cx="50%" cy="44%" r="60%">
      <stop offset="0%" stop-color="#FFF9EE"/>
      <stop offset="72%" stop-color="#F6E5C9"/>
      <stop offset="100%" stop-color="#E5C596" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${id}_iris" cx="38%" cy="32%" r="66%">
      <stop offset="0%" stop-color="#BFE684"/>
      <stop offset="42%" stop-color="#6DA44D"/>
      <stop offset="82%" stop-color="#3B682F"/>
      <stop offset="100%" stop-color="#1E351A"/>
    </radialGradient>
    <radialGradient id="${id}_shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#5B3A1D" stop-opacity="0.24"/>
      <stop offset="100%" stop-color="#5B3A1D" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${id}_cheek" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#DF7C68" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#DF7C68" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="${id}_headClip">
      <path d="M120 44 C164 44, 192 74, 189 116 C186 150, 160 173, 120 173 C80 173, 54 150, 51 116 C48 74, 76 44, 120 44 Z"/>
    </clipPath>
  </defs>

  <ellipse cx="120" cy="195" rx="66" ry="10.5" fill="url(#${id}_shadow)"/>

  <g class="kosha-body">
    <!-- Curled ringed Bengal tail with dark tip -->
    <g class="kosha-tail">
      <path d="M166 160 C195 166, 213 150, 208 130 C204 114, 190 114, 188 126" fill="none" stroke="#C77F35" stroke-width="14.5" stroke-linecap="round"/>
      <path d="M187 159 Q192 152 197 156" fill="none" stroke="#3B2212" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M201 148 Q208 144 209 138" fill="none" stroke="#3B2212" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M206 126 C203 115, 192 115, 189 125" fill="none" stroke="#341E10" stroke-width="13" stroke-linecap="round"/>
    </g>

    <!-- Soft compact crouched body & cream chest ruff -->
    <path d="M73 154 C71 178, 86 191, 120 191 C154 191, 169 178, 167 154 C153 163, 87 163, 73 154 Z" fill="url(#${id}_bodyFur)"/>
    <ellipse cx="120" cy="176" rx="25" ry="13.5" fill="#FAF0DE" opacity="0.9"/>
    <g opacity="0.88">
      <path d="M81 168 A7.5 5.2 0 1 1 92 174" fill="#9E5522" stroke="#3C2313" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M159 168 A7.5 5.2 0 1 0 148 174" fill="#9E5522" stroke="#3C2313" stroke-width="2.2" stroke-linecap="round"/>
    </g>

    <!-- Rounded Bengal ears with pale ear ocelli -->
    <g class="kosha-ear-left">
      <path d="M62 94 C50 56, 55 24, 73 20 C89 16, 105 37, 113 56 Z" fill="url(#${id}_earOuter)"/>
      <path d="M69 84 C61 57, 65 37, 75 34 C84 32, 95 45, 101 58 Z" fill="url(#${id}_earInner)"/>
      <ellipse cx="64" cy="48" rx="4.2" ry="6.8" transform="rotate(-14 64 48)" fill="#F3D6A4" opacity="0.58"/>
    </g>
    <g class="kosha-ear-right">
      <path d="M178 94 C190 56, 185 24, 167 20 C151 16, 135 37, 127 56 Z" fill="url(#${id}_earOuter)"/>
      <path d="M171 84 C179 57, 175 37, 165 34 C156 32, 145 45, 139 58 Z" fill="url(#${id}_earInner)"/>
      <ellipse cx="176" cy="48" rx="4.2" ry="6.8" transform="rotate(14 176 48)" fill="#F3D6A4" opacity="0.58"/>
    </g>

    <!-- Bengal head -->
    <path d="M120 44 C164 44, 192 74, 189 116 C186 150, 160 173, 120 173 C80 173, 54 150, 51 116 C48 74, 76 44, 120 44 Z" fill="url(#${id}_fur)"/>

    <!-- Clipped organic Bengal coat pattern -->
    <g clip-path="url(#${id}_headClip)">
      <!-- Cream eye rings & muzzle glow -->
      <ellipse cx="96" cy="109" rx="19" ry="14" fill="#FFF8EC" opacity="0.65"/>
      <ellipse cx="144" cy="109" rx="19" ry="14" fill="#FFF8EC" opacity="0.65"/>
      <ellipse cx="120" cy="144" rx="34" ry="26" fill="url(#${id}_muzzle)"/>

      <!-- Tapered organic Bengal forehead 'M' / scarab -->
      <g fill="#452715" opacity="0.82">
        <path d="M117.5 44 C118.5 58, 119 68, 120 79 C121 68, 121.5 58, 122.5 44 Z"/>
        <path d="M107.5 47 C109 59, 110.5 70, 113 80 C112 69, 111.5 58, 111.5 47 Z"/>
        <path d="M132.5 47 C131 59, 129.5 70, 127 80 C128 69, 128.5 58, 128.5 47 Z"/>
        <!-- Graceful inner brow arcs -->
        <path d="M94 56 C98 66, 102 76, 106 84 C100 84, 94 84, 90 82 C96 81, 100 79, 101 76 C99 69, 96 62, 94 56 Z"/>
        <path d="M146 56 C142 66, 138 76, 134 84 C140 84, 146 84, 150 82 C144 81, 140 79, 139 76 C141 69, 144 62, 146 56 Z"/>
      </g>

      <!-- Two-tone Leopard Rosettes cleanly spaced from mascara lines -->
      <g transform="translate(69 83) rotate(-22)">
        <ellipse cx="0" cy="0" rx="10.5" ry="6.2" fill="#9E5623" opacity="0.9"/>
        <path d="M-9.5 -1.5 A10.5 6.2 0 1 1 8 4.4" fill="none" stroke="#3D2312" stroke-width="2.7" stroke-linecap="round"/>
      </g>
      <g transform="translate(60 111) rotate(-6)">
        <ellipse cx="0" cy="0" rx="8.2" ry="5" fill="#9E5623" opacity="0.88"/>
        <path d="M-7.2 -1 A8.2 5 0 1 1 6.2 3.5" fill="none" stroke="#3D2312" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <g transform="translate(74 146) rotate(-14)">
        <ellipse cx="0" cy="0" rx="7" ry="4.2" fill="#9E5623" opacity="0.86"/>
        <path d="M-6 -1 A7 4.2 0 1 1 5.2 3" fill="none" stroke="#3D2312" stroke-width="2.2" stroke-linecap="round"/>
      </g>

      <g transform="translate(171 83) rotate(22)">
        <ellipse cx="0" cy="0" rx="10.5" ry="6.2" fill="#9E5623" opacity="0.9"/>
        <path d="M9.5 -1.5 A10.5 6.2 0 1 0 -8 4.4" fill="none" stroke="#3D2312" stroke-width="2.7" stroke-linecap="round"/>
      </g>
      <g transform="translate(180 111) rotate(6)">
        <ellipse cx="0" cy="0" rx="8.2" ry="5" fill="#9E5623" opacity="0.88"/>
        <path d="M7.2 -1 A8.2 5 0 1 0 -6.2 3.5" fill="none" stroke="#3D2312" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <g transform="translate(166 146) rotate(14)">
        <ellipse cx="0" cy="0" rx="7" ry="4.2" fill="#9E5623" opacity="0.86"/>
        <path d="M6 -1 A7 4.2 0 1 0 -5.2 3" fill="none" stroke="#3D2312" stroke-width="2.2" stroke-linecap="round"/>
      </g>

      <!-- Sleek Bengal mascara lines below eye outer corners -->
      <g fill="none" stroke="#3D2312" stroke-linecap="round" opacity="0.78">
        <path d="M84 119 Q75 123 65 123" stroke-width="2.3"/>
        <path d="M87 125 Q79 130 70 132" stroke-width="1.9"/>
        <path d="M156 119 Q165 123 175 123" stroke-width="2.3"/>
        <path d="M153 125 Q161 130 170 132" stroke-width="1.9"/>
      </g>
    </g>

    <!-- Soft warm cheek blush -->
    <ellipse cx="86" cy="130" rx="12" ry="6.5" fill="url(#${id}_cheek)"/>
    <ellipse cx="154" cy="130" rx="12" ry="6.5" fill="url(#${id}_cheek)"/>

    <!-- Cream whisker pads -->
    <ellipse cx="109" cy="140" rx="13.5" ry="10" fill="#FFF8EB" opacity="0.93"/>
    <ellipse cx="131" cy="140" rx="13.5" ry="10" fill="#FFF8EB" opacity="0.93"/>
    <ellipse cx="120" cy="149" rx="11" ry="6.8" fill="#FAF0DE" opacity="0.92"/>

    <g fill="#7A5233" opacity="0.48">
      <circle cx="102" cy="139" r="1.15"/>
      <circle cx="106" cy="142" r="1.15"/>
      <circle cx="101" cy="143" r="1.05"/>
      <circle cx="138" cy="139" r="1.15"/>
      <circle cx="134" cy="142" r="1.15"/>
      <circle cx="139" cy="143" r="1.05"/>
    </g>

    <!-- Eyes -->
    <g class="kosha-eyes">${eyes.replaceAll('IRIS_REF', `url(#${id}_iris)`)}</g>

    <!-- Brick-red outlined Bengal nose -->
    <path d="M113 127 C113 123.8, 127 123.8, 127 127 C127 131.1, 122.4 134.5, 120 134.5 C117.6 134.5, 113 131.1, 113 127 Z"
          fill="#C2644F" stroke="#3D2312" stroke-width="1.6" stroke-linejoin="round"/>
    <ellipse cx="118.2" cy="127.3" rx="2.4" ry="1.1" fill="#F2B8A8" opacity="0.65"/>

    <!-- Mouth -->
    ${mouth}

    <!-- Crisp delicate whiskers -->
    <g stroke="#5C412B" stroke-width="1.4" stroke-linecap="round" opacity="0.52">
      <path d="M96 137 L52 130"/>
      <path d="M95 142 L50 142"/>
      <path d="M97 147 L56 153"/>
      <path d="M144 137 L188 130"/>
      <path d="M145 142 L190 142"/>
      <path d="M143 147 L184 153"/>
    </g>

    <!-- Cute tucked front paws -->
    <g>
      <ellipse cx="97" cy="187" rx="13.5" ry="7.2" fill="#ECC386" stroke="#9B632D" stroke-width="1.1"/>
      <path d="M93 187 L93 192 M99 187 L99 192" stroke="#6E4420" stroke-width="1.15" stroke-linecap="round" opacity="0.58"/>
      <ellipse cx="143" cy="187" rx="13.5" ry="7.2" fill="#ECC386" stroke="#9B632D" stroke-width="1.1"/>
      <path d="M141 187 L141 192 M147 187 L147 192" stroke="#6E4420" stroke-width="1.15" stroke-linecap="round" opacity="0.58"/>
    </g>
  </g>
</svg>`.trim();
}

function renderEyes(mood) {
  if (mood === 'sleeping') {
    return `
      <path d="M84 110 Q95 118 106 110" fill="none" stroke="#311D10" stroke-width="3.7" stroke-linecap="round"/>
      <path d="M134 110 Q145 118 156 110" fill="none" stroke="#311D10" stroke-width="3.7" stroke-linecap="round"/>
    `;
  }
  if (mood === 'happy') {
    return `
      <path d="M84 112 Q95 101 106 112" fill="none" stroke="#311D10" stroke-width="3.7" stroke-linecap="round"/>
      <path d="M134 112 Q145 101 156 112" fill="none" stroke="#311D10" stroke-width="3.7" stroke-linecap="round"/>
    `;
  }
  if (mood === 'breathing') {
    return `
      <path d="M85 110 Q95 115 105 110" fill="none" stroke="#311D10" stroke-width="3.3" stroke-linecap="round"/>
      <path d="M135 110 Q145 115 155 110" fill="none" stroke="#311D10" stroke-width="3.3" stroke-linecap="round"/>
    `;
  }
  if (mood === 'worried') {
    return `
      <path d="M82 109 C85 99, 103 99, 107 109 C104 119, 86 119, 82 109 Z" fill="IRIS_REF" stroke="#2D1B0F" stroke-width="2.4"/>
      <ellipse cx="95" cy="109" rx="4.2" ry="6.2" fill="#1A1713"/>
      <circle cx="92" cy="105.5" r="2.4" fill="#FFFFFF"/>
      <circle cx="98" cy="112" r="1.1" fill="#FFFFFF" opacity="0.75"/>
      <path d="M84 96 Q94 93 105 98" fill="none" stroke="#3D2312" stroke-width="2.1" stroke-linecap="round" opacity="0.7"/>

      <path d="M158 109 C155 99, 137 99, 133 109 C136 119, 154 119, 158 109 Z" fill="IRIS_REF" stroke="#2D1B0F" stroke-width="2.4"/>
      <ellipse cx="145" cy="109" rx="4.2" ry="6.2" fill="#1A1713"/>
      <circle cx="142" cy="105.5" r="2.4" fill="#FFFFFF"/>
      <circle cx="148" cy="112" r="1.1" fill="#FFFFFF" opacity="0.75"/>
      <path d="M156 96 Q146 93 135 98" fill="none" stroke="#3D2312" stroke-width="2.1" stroke-linecap="round" opacity="0.7"/>
    `;
  }
  if (mood === 'listening') {
    return `
      <path d="M81 108 C85 97, 104 97, 108 109 C104 120, 86 120, 81 108 Z" fill="IRIS_REF" stroke="#2D1B0F" stroke-width="2.4"/>
      <ellipse cx="95" cy="109" rx="4.5" ry="6.7" fill="#1A1713"/>
      <circle cx="91.8" cy="105" r="2.6" fill="#FFFFFF"/>
      <circle cx="98.2" cy="112.5" r="1.15" fill="#FFFFFF" opacity="0.78"/>

      <path d="M159 108 C155 97, 136 97, 132 109 C136 120, 154 120, 159 108 Z" fill="IRIS_REF" stroke="#2D1B0F" stroke-width="2.4"/>
      <ellipse cx="145" cy="109" rx="4.5" ry="6.7" fill="#1A1713"/>
      <circle cx="141.8" cy="105" r="2.6" fill="#FFFFFF"/>
      <circle cx="148.2" cy="112.5" r="1.15" fill="#FFFFFF" opacity="0.78"/>
    `;
  }
  return `
    <path d="M81 108 C85 98, 103 98, 107 109 C103 119, 86 119, 81 108 Z" fill="IRIS_REF" stroke="#2D1B0F" stroke-width="2.4"/>
    <ellipse cx="95" cy="109" rx="3.9" ry="6.3" fill="#1A1713"/>
    <circle cx="92" cy="105.2" r="2.3" fill="#FFFFFF"/>
    <circle cx="97.8" cy="112.2" r="1" fill="#FFFFFF" opacity="0.75"/>

    <path d="M159 108 C155 98, 137 98, 133 109 C137 119, 154 119, 159 108 Z" fill="IRIS_REF" stroke="#2D1B0F" stroke-width="2.4"/>
    <ellipse cx="145" cy="109" rx="3.9" ry="6.3" fill="#1A1713"/>
    <circle cx="142" cy="105.2" r="2.3" fill="#FFFFFF"/>
    <circle cx="147.8" cy="112.2" r="1" fill="#FFFFFF" opacity="0.75"/>
  `;
}

function renderMouth(mood) {
  if (mood === 'worried') {
    return `<path d="M114 141 Q120 138 126 141" fill="none" stroke="#3D2312" stroke-width="2.2" stroke-linecap="round"/>`;
  }
  if (mood === 'happy') {
    return `<path d="M120 134.5 L120 138.5 M110 139 Q115 146.5 120 138.5 Q125 146.5 130 139" fill="none" stroke="#3D2312" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  if (mood === 'listening') {
    return `<path d="M120 134.5 L120 138.5 M113.5 139.5 Q117 143 120 139 Q123 143 126.5 139.5" fill="none" stroke="#3D2312" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  return `<path d="M120 134.5 L120 138.5 M111.5 139 Q115.8 144.5 120 138.5 Q124.2 144.5 128.5 139" fill="none" stroke="#3D2312" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`;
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
