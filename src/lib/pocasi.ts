// Počasí pro celý web (box u turnaje a hřiště, pruh na homepage). Běží v prohlížeči návštěvníka.
// Zdroj se mění jen tady: jiná služba = nový obsah funkce predpoved() a konstanty ZDROJ, stránky zůstanou beze změny.
export interface Misto { lat: number | string; lng: number | string; }
/** kod = WMO kód počasí (0 jasno … 99 bouřky); služba s vlastními kódy je musí převést */
export interface Den { datum: string; kod: number; min: number; max: number; srazky: number; }
export interface Predpoved { ted: { teplota: number; kod: number; jeDen: boolean } | null; dny: Den[]; }

export const ZDROJ = { nazev: 'Open-Meteo', url: 'https://open-meteo.com/' };

/** Předpověď na 14 dnů od dneška pro víc míst jedním dotazem, ve stejném pořadí jako místa. */
export async function predpoved(mista: Misto[]): Promise<Predpoved[]> {
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${mista.map((m) => m.lat).join()}&longitude=${mista.map((m) => m.lng).join()}&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FPrague&forecast_days=14`);
  if (!r.ok) throw new Error(`počasí: HTTP ${r.status}`);
  // jedno místo = objekt, víc míst = pole
  return [await r.json()].flat().map(({ current: c, daily: d }) => ({
    ted: c ? { teplota: Math.round(c.temperature_2m), kod: c.weather_code, jeDen: c.is_day !== 0 } : null,
    dny: d.time.map((datum: string, i: number) => ({ datum, kod: d.weather_code[i], min: Math.round(d.temperature_2m_min[i]), max: Math.round(d.temperature_2m_max[i]), srazky: d.precipitation_probability_max[i] ?? 0 })),
  }));
}

const KODY: Record<number, string> = { 0: 'jasno', 1: 'skoro jasno', 2: 'polojasno', 3: 'zataženo', 45: 'mlha', 48: 'mlha', 51: 'mrholení', 53: 'mrholení', 55: 'mrholení', 56: 'mrznoucí mrholení', 57: 'mrznoucí mrholení', 61: 'déšť', 63: 'déšť', 65: 'silný déšť', 66: 'mrznoucí déšť', 67: 'mrznoucí déšť', 71: 'sněžení', 73: 'sněžení', 75: 'sněžení', 77: 'sněžení', 80: 'přeháňky', 81: 'přeháňky', 82: 'přeháňky', 85: 'sněhové přeháňky', 86: 'sněhové přeháňky', 95: 'bouřky', 96: 'bouřky', 99: 'bouřky' };
export const popisPocasi = (kod: number): string => KODY[kod] ?? '';

export const DNY = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];

// Ikona podle WMO kódu: sluníčko, polojasno, mrak, mlha, déšť, sníh, bouřka (noc = měsíc).
// Výchozí barvy jsou na tmavé pozadí, na světlém se přebarví přes --mrak, --mrak-zadni, --snih a --mesic.
const SUN = '<circle cx="24" cy="24" r="9" fill="var(--slunce,#FFD23F)"/><g stroke="var(--slunce,#FFD23F)" stroke-width="3" stroke-linecap="round"><path d="M24 4v5M24 39v5M4 24h5M39 24h5M9.9 9.9l3.5 3.5M34.6 34.6l3.5 3.5M9.9 38.1l3.5-3.5M34.6 13.4l3.5-3.5"/></g>';
const MOON = '<path d="M30 8a16 16 0 1 0 10 28A13 13 0 0 1 30 8z" fill="var(--mesic,#F4E9B0)"/>';
const PREDNI = 'var(--mrak,#EEF3F0)', ZADNI = 'var(--mrak-zadni,#C9D6CF)';
const CLOUD = (y = 0, c = PREDNI) => `<path transform="translate(0 ${y})" d="M14 38h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 7.5 7.5 0 0 0-1 18z" fill="${c}"/>`;
export function ikonaPocasi(kod: number, jeDen = true): string {
  const sun = jeDen ? SUN : MOON;
  let g: string;
  if (kod === 0) g = sun;
  else if (kod <= 2) g = `<g transform="translate(-6 -8) scale(.8)">${sun}</g>${CLOUD(4)}`;
  else if (kod === 3) g = CLOUD(-2, ZADNI) + CLOUD(4);
  else if (kod === 45 || kod === 48) g = CLOUD(-6, ZADNI) + `<g stroke="${PREDNI}" stroke-width="3" stroke-linecap="round"><path d="M10 38h28M14 44h22"/></g>`;
  else if (kod >= 71 && kod <= 77 || kod === 85 || kod === 86) g = CLOUD(-6) + '<g fill="var(--snih,#fff)"><circle cx="17" cy="40" r="2.5"/><circle cx="25" cy="44" r="2.5"/><circle cx="33" cy="40" r="2.5"/></g>';
  else if (kod >= 95) g = CLOUD(-6, '#9FB0A7') + '<path d="M26 32l-6 9h6l-3 7 9-11h-6l3-5z" fill="var(--slunce,#FFD23F)"/>';
  else g = CLOUD(-6) + '<g stroke="var(--dest,#7CC4FF)" stroke-width="3" stroke-linecap="round"><path d="M17 37l-2 6M25 37l-2 6M33 37l-2 6"/></g>';
  return `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">${g}</svg>`;
}
