// Jednoduché inline SVG ikony a vlajky států (bez externích obrázků, fungují i na Windows, kde emoji vlajky nejsou)
const svg = (d: string, vb = '0 0 24 24') => `<svg class="ico" viewBox="${vb}" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

export const IKONY = {
  // golfová jamka s praporkem
  jamka: svg('<path d="M12 18V3l7 3.5-7 3.5"/><ellipse cx="12" cy="19" rx="8" ry="2.5"/><ellipse cx="12" cy="19" rx="2" ry=".7" fill="currentColor"/>'),
  // letící míček (longest drive)
  odpal: svg('<path d="M3 20c2.5-9 7.5-14 14-14.5"/><circle cx="19" cy="6" r="2.5"/><path d="M3 20h18M12 18v2M17 18v2"/>'),
  spendlik: svg('<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'),
  kalendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  hory: svg('<path d="M2 20l7-12 4 7 3-4 6 9z"/>'),
  web: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>'),
  mail: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
  // talíř s příborem (catering)
  talir: svg('<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="3"/><path d="M3 3v5a1.5 1.5 0 0 0 3 0V3M4.5 8v13M21 3c-1.7 0-3 2-3 5s1.3 3.5 3 3.5V21"/>'),
  // stopky (startovka)
  stopky: svg('<circle cx="12" cy="14" r="7"/><path d="M12 14V10.5M10 2h4M12 2v5M18.5 7.5l1.5-1.5"/>'),
  // nářadí – klíč (další informace)
  plus: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
  naradi: svg('<path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2.1 2.1 0 0 1-3-3z"/><path d="M14.7 6.3 17 4l3 3-2.3 2.3"/>'),
  pohar: svg('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 21v-1.5a3 3 0 0 1 6 0V21"/>'),
  // golfista ve švihu, medaile (statistiky hráče)
  golfista: svg('<circle cx="9" cy="4" r="2.2"/><path d="M8.5 8.5 8 14l3 3.2V22M8 14l-2.5 8M8.5 8.5l5.5 1.8L20 2.5"/><circle cx="18" cy="21" r=".9" fill="currentColor"/>'),
  odznak: svg('<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><path d="M12 7.5l1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z"/>'),
  medaile: svg('<path d="M8.5 9.8 5 2h5l2 4.5L14 2h5l-3.5 7.8"/><circle cx="12" cy="15.5" r="6.2"/><path d="M10.8 14l1.6-1.2V18.4"/>'),
  // statistiky na homepage: skupina hráčů, mince (GolfCoiny), golfový míček na týčku, houska
  hraci: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4M18 14.6c2.1.9 3.5 2.8 3.5 5.4"/>'),
  mince: svg('<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6.8" stroke-width="1"/><path d="M14.6 10.2a3 3 0 1 0 .3 2.6h-2.4"/>'),
  micek: svg('<circle cx="12" cy="9" r="7"/><path d="M8.5 19h7M12 19v3"/><path d="M10 7h.01M14 7h.01M12 10h.01M9 12h.01M15 12h.01"/>'),
  pecivo: svg('<path d="M2.5 15C2.5 9.5 6.8 6 12 6s9.5 3.5 9.5 9c0 2.2-2 3-4 3h-11c-2 0-4-.8-4-3z"/><path d="M8 9.5c1 1.2 1.3 2.7 1 4.5M12 9c1 1.3 1.3 3 1 5M16 9.5c1 1.2 1.3 2.7 1 4.5"/>'),
  // list papíru (leták)
  dokument: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
  // články: autor, zhlédnutí, Facebook, odkaz, hotovo
  autor: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>'),
  oko: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  facebook: svg('<path d="M15 3h-2a4 4 0 0 0-4 4v3H6v4h3v7h4v-7h3l1-4h-4V7.5a.5.5 0 0 1 .5-.5H15z"/>'),
  odkaz: svg('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4"/>'),
  sipkaNahoru: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  sipkaDolu: svg('<path d="M12 5v14M5 12l7 7 7-7"/>'),
  // pletená houska (Kollinger housky) – barevný obrázek
  houska: '<svg class="pec" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><ellipse cx="24" cy="38" rx="18" ry="3" fill="#000" opacity=".08"/><path d="M5 27c0-8 8.5-14 19-14s19 6 19 14c0 6-8.5 9-19 9S5 33 5 27z" fill="#D99A3E"/><path d="M8 25c1-6 8-10 16-10s15 4 16 10c-4 3-10 4-16 4s-12-1-16-4z" fill="#E9B45C"/><path d="M13 17.5c2 3 2.5 7 1.5 11M20 15c2.2 3.5 2.6 8 1.6 13M27.5 15c2 3.6 2.4 8.2 1.3 13.2M34.5 17.4c1.6 3.2 1.9 7 .8 11" fill="none" stroke="#A8661F" stroke-width="2" stroke-linecap="round"/><g fill="#FFF6DD"><circle cx="16" cy="21" r=".9"/><circle cx="23.5" cy="19" r=".9"/><circle cx="31" cy="21" r=".9"/><circle cx="19.5" cy="24.5" r=".8"/><circle cx="27" cy="24" r=".8"/></g></svg>',
  // koláček s náplní – barevný obrázek
  kolac: '<svg class="pec" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><ellipse cx="24" cy="39" rx="17" ry="3" fill="#000" opacity=".08"/><circle cx="24" cy="24" r="17" fill="#D99A3E"/><circle cx="24" cy="23" r="15.5" fill="#EBB968"/><circle cx="24" cy="23" r="8.5" fill="#7B2D4F"/><circle cx="24" cy="23" r="8.5" fill="none" stroke="#C98A3A" stroke-width="2"/><path d="M20.5 19.5c1.5-1.4 3.6-1.8 5.4-1" stroke="#B4577C" stroke-width="1.8" fill="none" stroke-linecap="round"/><g fill="#FFF6DD"><circle cx="13" cy="17" r="1"/><circle cx="34.5" cy="16" r="1"/><circle cx="35" cy="30" r="1"/><circle cx="14" cy="31" r="1"/><circle cx="24" cy="10.5" r="1"/><circle cx="24" cy="36" r="1"/></g></svg>',
  // stránka Partner: hrací karta, peníze (bankovka a mince)
  karta: svg('<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 9.5h20M6 15h4M15 15h3"/>'),
  penize: svg('<rect x="2" y="4" width="20" height="11" rx="2"/><circle cx="12" cy="9.5" r="2.6"/><path d="M5.5 9.5h.01M18.5 9.5h.01M4 18h16M6 21h12"/>'),
  // hlavní menu: klubovna, podání rukou, historie, stupně vítězů, fotoaparát, výsledková listina, noviny, letadlo
  klub: svg('<path d="M3 21h18M5 21v-9l7-5 7 5v9M10 21v-5h4v5"/><path d="M12 7V2l4 1.5L12 5"/>'),
  ruce: svg('<path d="M2 6l4-1 5 1.5M22 6l-4-1-4.5 1-5 4.2a1.6 1.6 0 0 0 2.2 2.3L13 11l6 5.2"/><path d="M2 15l3 .5 5.4 4.3a2 2 0 0 0 2.6-.1l5.8-3.6L22 15"/>'),
  historie: svg('<path d="M3.5 9A9 9 0 1 1 3 12.5"/><path d="M3 4v5h5M12 7.5V12l3 2"/>'),
  // koruna (Síň slávy)
  koruna: svg('<path d="M3 7.5l4.5 4L12 4.5l4.5 7 4.5-4-1.7 8.5H4.7z"/><path d="M4.7 20h14.6"/>'),
  stupne: svg('<path d="M9 21V8h6v13M9 13H3v8h18v-5h-6"/><path d="M12 2v2.5"/>'),
  fotak: svg('<path d="M4 7h3.5L9 4.5h6L16.5 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="4"/>'),
  listina: svg('<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 2.5h6v3H9zM8 11h.01M11.5 11H16M8 16h.01M11.5 16H16"/>'),
  noviny: svg('<path d="M4 4h13v14.5a2.5 2.5 0 0 0 2.5 2.5H6a2 2 0 0 1-2-2z"/><path d="M17 9h4v9.5a2 2 0 0 1-4 0M7.5 8h6M7.5 12h6M7.5 16h4"/>'),
  letadlo: svg('<path d="M10.5 13.5 3 11l1.5-1.5 7 .5L16 5.5c1.2-1.2 3-1.8 4-1.5.3 1-.3 2.8-1.5 4L14 12.5l.5 7L13 21z"/><path d="M10.5 13.5 7 17l-3-.5M7 17l.5 3"/>'),
  // tlačítka tour v menu: MAXX a BARCELÓ (MASTERS má pohar, EPIC golfista)
  diamant: svg('<path d="M6.5 4h11L22 9.5 12 21 2 9.5z"/><path d="M2 9.5h20M9 9.5l3 11.5 3-11.5M6.5 4 9 9.5 12 4l3 5.5L17.5 4"/>'),
  lahev: svg('<path d="M10 2h4v5.5c0 1.8 2.5 2.7 2.5 5.5V20a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2v-7c0-2.8 2.5-3.7 2.5-5.5z"/><path d="M10 5h4M7.5 13.5h9M7.5 18h9"/>'),
  // menu Klub: Legendy na golfu (hvězda), Texas (klobouk)
  hvezda: svg('<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1-5.4-3-5.4 3 1.1-6.1-4.5-4.2 6.1-.8z"/>'),
  klobouk: svg('<path d="M2 14.5c2.8 3 6 4.5 10 4.5s7.2-1.5 10-4.5c-1.8.6-3.5.8-5 .5"/><path d="M2 14.5c1.8.6 3.5.8 5 .5L8.2 7.5C8.5 5.5 10.5 5 12 6.5 13.5 5 15.5 5.5 15.8 7.5L17 15c-3.2 1.2-6.8 1.2-10 0z"/>'),
  telefon: svg('<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>'),
};

// Vlajky 3:2 (zjednodušené)
const pruhy = (barvy: string[], svisle = false) => {
  const n = barvy.length;
  return barvy.map((c, i) => svisle
    ? `<rect x="${(i * 30) / n}" y="0" width="${30 / n + 0.1}" height="20" fill="${c}"/>`
    : `<rect x="0" y="${(i * 20) / n}" width="30" height="${20 / n + 0.1}" fill="${c}"/>`).join('');
};
const VLAJKY: Record<string, string> = {
  Česko: `<rect width="30" height="10" fill="#fff"/><rect y="10" width="30" height="10" fill="#D7141A"/><path d="M0 0l15 10L0 20z" fill="#11457E"/>`,
  Slovensko: `${pruhy(['#fff', '#0B4EA2', '#EE1C25'])}<path d="M7 4.5h7v6.5c0 2.7-1.8 4-3.5 4.8C8.8 15 7 13.7 7 11z" fill="#EE1C25" stroke="#fff" stroke-width=".8"/><path d="M10.5 6v7.5M8.8 8h3.4M9.3 10h2.4" stroke="#fff" stroke-width=".9"/><path d="M7.6 13.4c.8-1 1.8-1 2.9 0 1.1-1 2.1-1 2.9 0" fill="#0B4EA2"/>`,
  Rakousko: pruhy(['#ED2939', '#fff', '#ED2939']),
  Německo: pruhy(['#000', '#DD0000', '#FFCE00']),
  Polsko: pruhy(['#fff', '#DC143C']),
  Maďarsko: pruhy(['#CE2939', '#fff', '#477050']),
  Itálie: pruhy(['#009246', '#fff', '#CE2B37'], true),
  Francie: pruhy(['#0055A4', '#fff', '#EF4135'], true),
  Irsko: pruhy(['#169B62', '#fff', '#FF883E'], true),
  Slovinsko: pruhy(['#fff', '#0000FF', '#FF0000']),
  Chorvatsko: pruhy(['#FF0000', '#fff', '#171796']),
  Španělsko: `<rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/>`,
  Turecko: `<rect width="30" height="20" fill="#E30A17"/><circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.3" cy="10" r="4" fill="#E30A17"/><path d="M15.6 10l3.9-1.3-2.4 3.3V8l2.4 3.3z" fill="#fff"/>`,
  Maroko: `<rect width="30" height="20" fill="#C1272D"/><path d="M15 5.2l1.4 4.3h4.5l-3.6 2.7 1.4 4.3-3.7-2.7-3.7 2.7 1.4-4.3-3.6-2.7h4.5z" fill="none" stroke="#006233" stroke-width="1"/>`,
  Skotsko: `<rect width="30" height="20" fill="#005EB8"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="3.2"/>`,
  Thajsko: pruhy(['#A51931', '#F4F5F8', '#2D2A4A', '#2D2A4A', '#F4F5F8', '#A51931']),
  Vietnam: `<rect width="30" height="20" fill="#DA251D"/><path d="M15 4.5l1.6 4.9h5.2l-4.2 3 1.6 4.9-4.2-3-4.2 3 1.6-4.9-4.2-3h5.2z" fill="#FFFF00"/>`,
  UAE: `${pruhy(['#00732F', '#fff', '#000'])}<rect width="8" height="20" fill="#FF0000"/>`,
};
VLAJKY.SAE = VLAJKY.UAE;
export function vlajka(stat: string, w = 30): string {
  const v = VLAJKY[stat];
  if (!v) return '';
  return `<svg class="vlajka" viewBox="0 0 30 20" width="${w}" height="${(w * 2) / 3}" role="img" aria-label="${stat}"><title>${stat}</title>${v}</svg>`;
}

// Více e-mailů / telefonů v jednom poli (oddělené čárkou, středníkem, lomítkem nebo svislítkem)
export const rozdel = (v: unknown, tel = false) =>
  String(v ?? '').split(tel ? /[;,|]+/ : /[;,|/\s]+/).map((x) => x.trim()).filter(Boolean);
export const telHref = (t: string) => 'tel:' + t.replace(/[^\d+]/g, '');
export const webText = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '');
export const webHref = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
