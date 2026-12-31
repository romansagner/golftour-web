// Obrázky odznaků (SVG): šestiúhelník s lemem v barvě úrovně, nejvyšší úroveň má tvar broušeného diamantu.
import { UROVNE } from './odznaky';

// světlý, střední a tmavý odstín lemu, pole světlé a tmavé, kresba
const BARVY: Record<string, string[]> = {
  zadna: ['#EDF2F2', '#DCE5E5', '#C9D5D5', '#F6F9F9', '#EAF0F0', '#B3C2C2'],
  zelena: ['#A5E8B4', '#2FA457', '#12602F', '#1B7A40', '#0B4423', '#E4FBE9'],
  bronz: ['#F8CFA4', '#C07A3E', '#6E3A14', '#8A4F22', '#4B260B', '#FFE7CF'],
  stribro: ['#FFFFFF', '#AEBAC4', '#66747F', '#7C8A96', '#3F4B55', '#FFFFFF'],
  zlato: ['#FFF3B0', '#EDB91C', '#956400', '#C08A05', '#6B4700', '#FFF6CC'],
};
// kresby v poli 64 × 64; bez výplně, tahem v barvě kresby (třída f = výplň)
const KRESBY: Record<string, string> = {
  ucastnik: '<circle cx="25" cy="12" r="5" class="f"/><path d="M24 22 22 37l9 8v14M22 37l-7 21M24 22l15 5 15-20"/><circle cx="50" cy="56" r="3" class="f"/>',
  verny: '<rect x="9" y="13" width="46" height="42" rx="6"/><path d="M9 25h46M21 7v11M43 7v11"/><path class="f" d="M32 48c-8-5-11-8-11-12 0-5 7-7 11-2 4-5 11-3 11 2 0 4-3 7-11 12z"/>',
  cestovatel: '<path d="M8 17l16-6 16 6 16-6v36l-16 6-16-6-16 6z"/><path d="M24 11v36M40 17v36"/>',
  chodec: '<path class="f" d="M17 8c6 0 9 6 8 14-.5 5-2 8-2 11h-10c0-4-3-8-3-14 0-6 2-11 7-11zM13 37h10c0 5-1 9-5 9s-5-4-5-9zM46 18c-6 0-9 6-8 14 .5 5 2 8 2 11h10c0-4 3-8 3-14 0-6-2-11-7-11zM40 47h10c0 5-1 9-5 9s-5-4-5-9z"/>',
  par: '<path class="f" d="M30 8l22 9-22 9z"/><path d="M30 8v42"/><ellipse cx="30" cy="51" rx="20" ry="6"/>',
  birdie: '<path class="f" d="M57 21l-8-3c-2-6-11-8-15-1-3 5-8 8-15 8L6 20c1 16 11 27 25 27 12 0 19-9 19-20z"/><path d="M27 46l-3 10M36 46l1 10"/>',
  eagle: '<path class="f" d="M32 21c2-5 5-7 9-6l-3 5c8-1 16-5 23-13 0 11-4 19-11 24l3 1c-4 5-9 8-14 8l5 14-12-5-12 5 5-14c-5 0-10-3-14-8l3-1C7 26 3 18 3 7c8 9 17 13 26 14z"/>',
  hio: '<circle cx="32" cy="28" r="9" class="f"/><path d="M32 5v6M20 8l3 6M44 8l-3 6"/><path class="f" d="M12 51a20 6 0 1 0 40 0a20 6 0 1 0-40 0z"/>',
  body40: '<path d="M18 14 6 36h17M18 26v22M36 14c-6 0-8 7-8 17s2 17 8 17 8-7 8-17-2-17-8-17zM55 24v14M48 31h14"/>',
  skore: '<rect x="12" y="8" width="40" height="48" rx="5"/><path d="M12 21h40M20 31h10M20 40h10M20 48h10"/><path d="M36 40l5 5 8-12"/>',
  vitez: '<path class="f" d="M19 8h26v14c0 8-6 13-13 13s-13-5-13-13z"/><path d="M19 13H9c0 9 4 13 11 14M45 13h10c0 9-4 13-11 14M32 35v11M21 55h22M25 55c0-6 3-9 7-9s7 3 7 9"/>',
  sampion: '<path class="f" d="M8 18l12 11L32 10l12 19 12-11-5 27H13z"/><path d="M14 54h36"/>',
  vsestranny: '<path class="f" d="M32 6l7 14 15 2-11 11 3 15-14-7-14 7 3-15L10 22l15-2z"/><path d="M12 56h40"/>',
  serie: '<circle cx="11" cy="46" r="6" class="f"/><circle cx="27" cy="36" r="6" class="f"/><circle cx="43" cy="26" r="6" class="f"/><path d="M50 8h8v8M57 9 48 18"/><path d="M8 58h48"/>',
  hcp: '<path d="M7 14l15 14 10-8 22 24M54 30v14H40"/><path d="M8 57h48"/>',
  stupne: '<path class="f" d="M23 58V26h18v32zM5 58V38h14v20zM45 58V44h14v14z"/><circle cx="32" cy="12" r="6" class="f"/>',
  longest: '<circle cx="50" cy="15" r="7" class="f"/><path d="M7 50c6-19 17-30 33-33M7 58h50M25 52v6M41 52v6M15 25h9M10 35h7"/>',
  nearest: '<circle cx="32" cy="34" r="23"/><circle cx="32" cy="34" r="12"/><circle cx="32" cy="34" r="4" class="f"/><path d="M32 4v14M32 50v11"/>',
};

const sest = (r: number) => Array.from({ length: 6 }, (_, i) => [60 + r * Math.sin((i * Math.PI) / 3), 60 - r * Math.cos((i * Math.PI) / 3)].map((x) => x.toFixed(1)).join(' ')).join('L');
const kresba = (klic: string, barva: string, x: number, y: number, m: number) =>
  `<g transform="translate(${x} ${y}) scale(${m})" fill="none" stroke="${barva}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${KRESBY[klic].replaceAll('class="f"', `fill="${barva}"`)}</g>`;
const prechod = (id: string, barvy: string[], smer = 'x1="0" y1="0" x2="1" y2="1"') =>
  `<linearGradient id="${id}" ${smer}>${barvy.map((b, i) => `<stop offset="${i / (barvy.length - 1)}" stop-color="${b}"/>`).join('')}</linearGradient>`;

function sestiuhelnik(klic: string, uroven: string) {
  const [s, m, t, p1, p2, k] = BARVY[uroven];
  const lem = uroven === 'zadna' ? prechod('a', [s, m]) : prechod('a', [s, m, t, m, s]);
  return `<defs>${lem}${prechod('b', [t, m, s])}${prechod('c', [p1, p2], 'x1="0" y1="0" x2="0" y2="1"')}</defs>`
    + `<g stroke-linejoin="round"><path d="M${sest(54)}z" fill="url(#a)" stroke="url(#a)" stroke-width="8"/><path d="M${sest(46)}z" fill="url(#b)" stroke="url(#b)" stroke-width="5"/><path d="M${sest(42)}z" fill="url(#c)" stroke="url(#c)" stroke-width="5"/></g>`
    + kresba(klic, k, 32.5, 32.5, 0.86);
}
function diamant(klic: string) {
  // obrys, horní ploška a fasety broušeného kamene
  const f = (d: string, b: string) => `<path d="M${d}z" fill="${b}"/>`;
  return `<defs>${prechod('a', ['#FFFFFF', '#5CC8F5', '#1E6FB8', '#8FE3FF', '#FFFFFF'])}${prechod('c', ['#F4FDFF', '#BDEBFB'], 'x1="0" y1="0" x2="0" y2="1"')}</defs>`
    + `<path d="M30 7h60l26 32-56 76L4 39z" fill="url(#a)" stroke="url(#a)" stroke-width="7" stroke-linejoin="round"/>`
    + f('30 7L4 39L24 41L38 18', '#7FD6F7') + f('90 7L116 39L96 41L82 18', '#4FB4E6') + f('30 7L90 7L82 18L38 18', '#E3F8FF')
    + f('4 39L60 115L24 41', '#3E9DD8') + f('116 39L60 115L96 41', '#1F6FB5') + f('24 41L60 115L60 94L34 58', '#A9E4FA') + f('96 41L60 115L60 94L86 58', '#5DB9E8')
    + `<path d="M38 18h44l14 23-10 17-26 36-26-36-10-17z" fill="url(#c)"/>`
    + `<path d="M30 7L38 18h44L90 7M4 39l20 2 14-23M116 39l-20 2-14-23M24 41l10 17 26 36 26-36 10-17M60 94v21" fill="none" stroke="#fff" stroke-width="1.2" opacity=".8"/>`
    + kresba(klic, '#0B3E73', 37, 23, 0.72)
    + `<path d="M104 4l2.2 6.8L113 13l-6.8 2.2L104 22l-2.2-6.8L95 13l6.8-2.2z" fill="#fff" stroke="#8FD9F7" stroke-width=".8"/>`;
}
export const odznakSvg = (klic: string, uroven: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${uroven === UROVNE.at(-1) ? diamant(klic) : sestiuhelnik(klic, uroven)}</svg>`;
