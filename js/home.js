import { icon, renderButterflyIcon } from './kosha-art.js';
import { companionGift, giftArt } from './companion.js';
import { preference } from './moments.js';
import { EXERCISES } from './insights.js';
import { BUTTERFLY_TASKS } from './data.js';

const leaves=`<g stroke="var(--stem)" stroke-width="1.5" fill="none">
  <path d="M28 238Q31 179 6 144 M24 192Q30 181 41 177 M27 211Q12 198 0 198"/>
  <g fill="var(--leaf)" stroke="none">
  <path d="M19 170Q-5 157 4 136Q21 141 19 170 M24 195Q22 170 49 169Q46 188 24 195 M27 212Q-3 214 -6 193Q20 193 27 212"/>
  <path d="M16 180Q-4 185 -9 166Q5 162 16 180M26 231Q32 201 59 207Q56 228 26 231"/>
  </g></g>`;
const hills = `<svg viewBox="0 0 390 272" aria-hidden="true" class="landscape" preserveAspectRatio="none">
  <defs>
   <linearGradient id="sun-disc" x2="0" y2="1"><stop stop-color="var(--sun-high)"/><stop offset="1" stop-color="var(--sun-low)"/></linearGradient>
   <linearGradient id="ground" x2="0" y2="1"><stop stop-color="var(--lawn)"/><stop offset="1" stop-color="var(--paper)"/></linearGradient>
   <radialGradient id="shadow"><stop stop-color="#685d403d"/><stop offset="1" stop-color="#685d4000"/></radialGradient>
  </defs>
  <circle cx="195" cy="137" r="118" fill="url(#sun-disc)"/>
  <circle cx="195" cy="137" r="128" fill="none" stroke="#d9a77047" stroke-dasharray="2 5" stroke-linecap="round"/>
  <path d="M0 149Q60 112 133 158T292 147Q363 107 390 119V247H0Z" fill="var(--far)"/>
  <path d="M0 142Q69 151 109 185Q165 216 238 187T390 131V240H0Z" fill="var(--middle)"/>
  <path d="M0 198Q72 172 142 202T285 195Q360 157 390 175V227H0Z" fill="var(--near)"/>
  <path d="M0 222Q181 176 390 216V272H0Z" fill="url(#ground)"/>
  <ellipse cx="194" cy="232" rx="124" ry="15" fill="url(#shadow)"/>
  <g opacity=".78">${leaves}<g transform="translate(390 -15) scale(-.85 1)">${leaves}</g></g>
  <g fill="#fffdf5"><circle cx="66" cy="201" r="4"/><circle cx="78" cy="215" r="3"/><circle cx="310" cy="183" r="3"/></g>
  <g fill="none" class="birds" stroke="#9d8163" stroke-width="1.5" stroke-linecap="round"><path d="M300 51q5-2 9 4 1-7 9-9M329 73q4-2 7 3 1-5 6-6"/></g>
</svg>`;

// The portrait styles have different ear roots and curled tails. Isolate the
// moving parts in the source artwork's 512 x 512 coordinate system.
const joints = {
  pixar: {
    ear: 'M168 60H280V124L208 168H168Z', pivot: '246px 145px',
    tip: 'M127 437Q148 428 155 400Q184 375 189 406Q189 438 165 458L139 462Z',
    tailRoot: '145px 453px', coat: '#563622',
  },
  disney: {
    ear: 'M150 82H251V136L187 176H150Z', pivot: '218px 155px',
    tip: 'M122 440Q147 434 151 401Q165 362 187 395Q204 433 172 460L141 463Z',
    tailRoot: '147px 453px', coat: '#9e633a',
  },
};

function portrait(data, mood) {
  const style = data.profile.artStyle === 'disney' ? 'disney' : 'pixar';
  const joint = joints[style];
  const source = './assets/kosha/' + style;
  return `<svg class="moscow" viewBox="0 0 512 512" aria-hidden="true" style="--ear-root:${joint.pivot};--tail-root:${joint.tailRoot}">
    <defs>
      <image id="pose" href="${source}-${mood}.webp" width="512" height="512"/>
      <clipPath id="ear"><path d="${joint.ear}"/></clipPath>
      <clipPath id="face"><ellipse cx="324" cy="211" rx="115" ry="57" transform="rotate(-12 324 211)"/></clipPath>
      <clipPath id="tail"><path d="${joint.tip}"/></clipPath>
      <clipPath id="body"><path clip-rule="evenodd" d="M0 0H512V512H0Z ${joint.ear}"/></clipPath>
    </defs>
    <use href="#pose" clip-path="url(#body)"/>
    <g class="ear-twitch"><use href="#pose" clip-path="url(#ear)"/></g>
    <path fill="${joint.coat}" d="${joint.tip}"/>
    <g class="tail-flick"><use href="#pose" clip-path="url(#tail)"/></g>
    ${mood === 'calm' ? `<image class="blink" clip-path="url(#face)" href="${source}-happy.webp" width="512" height="512"/>` : ''}
  </svg>`;
}

function sky(weather, period) {
  const dark = period === 'night';
  const clouds = weather !== 'clear' ?
    '<i class="cloud-bank"></i><i class="cloud-bank far"></i>' : '';
  const stars = dark ? [[13,28],[32,8],[72,20],[81,38],[93,10]].map(([x,y]) =>
    `<span class="sky-star" style="left:${x}%;top:${y}%">${icon('sparkle',14)}</span>`).join('') : '';
  const drops = weather === 'snow' || weather === 'rain' ?
    Array.from({length:22}, (_,i) => `<i style="left:${(i*23)%100}%;animation-delay:-${i*0.43}s;top:${i*17%74}%"></i>`).join('') : '';
  return `<div class="sky ${weather}" aria-hidden="true">${stars}${clouds}<div class="precipitation">${drops}</div></div>`;
}

function garden(data) {
  // The selected find lives on the gift button. Keep the other finds in the grass.
  if (!preference(data, 'garden')) return '';
  const selected = preference(data,'selected');
  const finds = data.gifts.filter(g => g.id !== selected);
  const cushion = data.gifts.some(g => g.id === 'star') ?
    `<svg viewBox="0 0 230 40" class="cushion">
       <path fill="#b97550" d="M4 5Q115 17 226 5Q218 17 226 28Q115 49 4 28Q12 18 4 5Z"/>
       <ellipse cx="115" cy="16" rx="108" ry="14" fill="#dba47a"/>
       <path fill="none" stroke="#f8d1ac" stroke-dasharray="3 3" d="M11 21Q115 41 219 21"/>
     </svg>` : '';
  return `<div class="finds" aria-hidden="true">${cushion}${finds.map(g =>
    `<span class="find-${g.id}">${giftArt(g.id,27)}</span>`).join('')}</div>`;
}

export function homeScene(data, hello, petted) {
  const dark = hello.period === 'night';
  const mood = petted ? 'happy' : hello.mood;
  const places = [[15,23],[77,32],[9,46],[66,8],[22,51],[85,50],[34,9],[46,19],[60,25],[5,11]];
  const collected = BUTTERFLY_TASKS.filter(task => data.butterflies[task.id]?.checks?.[0] && data.butterflies[task.id]?.checks?.[1]);
  const butterflies = collected.length ? collected : dark ? [] : [{color:'#d48848'}];
  return `<div class="meadow${petted ? ' petted' : ''}">
    ${hills}${sky(preference(data,'weather'),hello.period)}
    ${garden(data)}
    ${butterflies.map((b,i) => `<span class="flutter" style="left:${places[i][0]}%;top:${places[i][1]}%;animation-delay:-${i * 1.2}s">${renderButterflyIcon(b.color,i ? 20 : 29)}</span>`).join('')}
    <button type="button" class="kosha-tap" data-pet-kosha aria-label="Погладить Кошу Москву">
      ${portrait(data, mood)}
    </button>
    ${petted ? `<span class="pet-spark">${icon('heart',28)}</span>` : ''}
    ${companionGift(data)}
  </div>`;
}

export function homeActions(first, saved) {
  const hint = first === 'sigh' ? 'Начать дыхание сразу' : 'Сразу начать · ' + EXERCISES[first];
  return `<div class="home-choices">
    <button type="button" data-quick="${first}">
      ${icon('wave',28)}<span>Меня накрывает<small>${hint}</small></span>${icon('back',19)}
    </button>
    <button type="button" data-nav="quiet">
      ${icon('paw',26)}<span>Просто побудь со мной<small>Без заданий и оценок</small></span>${icon('back',19)}
    </button>
    <button type="button" data-start-fear>
      ${icon('pencil',26)}<span>Записать мысль<small>Вернуться к ней позже</small></span>${icon('back',19)}
    </button>
  </div>

  <div class="home-tools">
    <button type="button" data-start-wave aria-label="Волна с оценкой"><span>${icon('wave',21)}</span>Волна</button>
    <button type="button" data-nav="capsule" aria-label="Капсула · ${saved ? 'сохранена' : 'записать'}">
      <span>${icon('mail',21)}${saved ? `<i>${icon('check',12)}</i>` : ''}</span>Капсула
    </button>
    <button type="button" data-kit><span>${icon('plus',21)}</span>Аптечка</button>
    <button type="button" data-nav="night" aria-label="Сон · Уснуть с Кошей"><span>${icon('moon',21)}</span>Сон</button>
  </div>`;
}
